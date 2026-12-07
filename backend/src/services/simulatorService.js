const crypto = require('crypto');
const SimulationModel = require('../models/simulationModel');
const CaseModel = require('../models/caseModel');
const JourneyModel = require('../models/journeyModel');
const EvidenceModel = require('../models/evidenceModel');
const DocumentModel = require('../models/documentModel');
const LossCalculationModel = require('../models/lossCalculationModel');
const RouteEngineService = require('./routeEngineService');
const JourneyService = require('./journeyService');
const { evaluateCaseEvidence } = require('./evidenceEngine');
const { calculateConsumerLoss } = require('./lossCalculatorEngine');

const SIMULATOR_DISCLAIMER = Object.freeze({
  nature_of_simulation: 'This simulation is purely hypothetical and explores alternative procedural possibilities based on deterministic rules.',
  no_legal_guarantee: 'A simulated outcome does not predict or guarantee judicial admission, interim relief, or final award by any Consumer Disputes Redressal Commission or Ombudsman.',
  no_case_mutation: 'This simulation has NOT modified your actual case facts, attached documents, or official progression timeline.',
  statutory_basis: 'Pecuniary jurisdiction is evaluated strictly on the value of goods or services paid as consideration (CPA 2019 Sections 34, 47, 58 read with 2021 Rules).',
});

/**
 * Service Layer for What-if Case Simulator.
 *
 * Guarantees:
 * - Deterministic scenario evaluation with zero AI/LLM/external model calls.
 * - Non-destructive: Never mutates actual case records, journeys, or evidence.
 * - Never creates real escalation timeline events.
 * - Enforces authenticated ownership on case-linked simulations.
 * - Clearly differentiates baseline facts, scenario inputs, and simulated projections.
 */
class SimulatorService {
  /**
   * Run a what-if case simulation and persist the scenario record.
   */
  static async evaluateSimulation({
    userId,
    caseId = null,
    scenarioInputs = {},
  }) {
    if (!userId) {
      const error = new Error('User authentication required for simulation.');
      error.statusCode = 401;
      throw error;
    }

    let originalCase = null;
    let baselineJourney = null;
    let baselineEvidence = null;
    let baselineLoss = null;

    // 1. If caseId is provided, verify ownership and load existing facts
    if (caseId) {
      originalCase = await CaseModel.findByIdAndUserId(caseId, userId);
      if (!originalCase) {
        const error = new Error(`Case with ID ${caseId} not found.`);
        error.statusCode = 404;
        throw error;
      }

      try {
        baselineJourney = await JourneyModel.findByCaseIdAndUserId(caseId, userId);
      } catch (e) {
        baselineJourney = null;
      }

      try {
        baselineEvidence = await EvidenceModel.findLatestByCaseId(caseId);
      } catch (e) {
        baselineEvidence = null;
      }

      try {
        baselineLoss = await LossCalculationModel.findLatestByCaseId(caseId);
      } catch (e) {
        baselineLoss = null;
      }
    }

    // 2. Resolve baseline parameters
    const baselineSector = (baselineJourney && baselineJourney.sector) || (originalCase && originalCase.issue_category) || scenarioInputs.sector || 'GENERAL';
    const baselineIssue = (baselineJourney && baselineJourney.issue_category) || (originalCase && originalCase.issue_category) || scenarioInputs.issue_category || 'ALL';
    const baselineContacted = baselineJourney ? Boolean(baselineJourney.provider_contacted) : false;
    const baselineContactDate = baselineJourney ? (baselineJourney.contact_date ? new Date(baselineJourney.contact_date).toISOString().slice(0, 10) : null) : null;
    const baselineCoaDate = baselineJourney ? (baselineJourney.cause_of_action_date ? new Date(baselineJourney.cause_of_action_date).toISOString().slice(0, 10) : null) : null;
    const baselineResponseReceived = baselineJourney ? Boolean(baselineJourney.provider_response_received) : false;
    const baselineResponseSatisfactory = baselineJourney ? baselineJourney.response_satisfactory : null;
    const baselineConsideration = baselineJourney && baselineJourney.consideration_amount !== null
      ? Number(baselineJourney.consideration_amount)
      : (originalCase ? Number(originalCase.claimed_amount || 0) : Number(scenarioInputs.consideration_amount || 0));
    const baselineJourneyState = baselineJourney ? baselineJourney.journey_state : 'NOT_STARTED';
    const baselineCurrentStage = baselineJourney ? baselineJourney.current_stage : 'IDENTIFY_PROVIDER';
    const baselineForum = RouteEngineService.determineConsumerCommissionForum(baselineConsideration);

    const baselineResult = caseId ? {
      sector: baselineSector,
      issue_category: baselineIssue,
      provider_contacted: baselineContacted,
      contact_date: baselineContactDate,
      cause_of_action_date: baselineCoaDate,
      provider_response_received: baselineResponseReceived,
      response_satisfactory: baselineResponseSatisfactory,
      consideration_amount: baselineConsideration,
      journey_state: baselineJourneyState,
      current_stage: baselineCurrentStage,
      consumer_commission_forum: baselineForum,
      evidence_coverage_score: baselineEvidence ? Number(baselineEvidence.strength_score) : null,
      evidence_level: baselineEvidence ? baselineEvidence.strength_level : null,
      total_estimated_claim: baselineLoss ? Number(baselineLoss.total_estimated_claim) : null,
      is_hypothetical: false,
    } : null;

    // 3. Construct simulated scenario parameters by applying overrides to baseline
    const simulatedSector = scenarioInputs.sector ? String(scenarioInputs.sector).trim().toUpperCase() : baselineSector;
    const simulatedIssue = scenarioInputs.issue_category ? String(scenarioInputs.issue_category).trim().toUpperCase() : baselineIssue;

    const simulatedContacted = scenarioInputs.provider_contacted !== undefined
      ? Boolean(scenarioInputs.provider_contacted)
      : baselineContacted;

    const simulatedContactDate = scenarioInputs.contact_date !== undefined
      ? scenarioInputs.contact_date
      : baselineContactDate;

    const simulatedCoaDate = scenarioInputs.cause_of_action_date !== undefined
      ? scenarioInputs.cause_of_action_date
      : baselineCoaDate;

    const simulatedResponseReceived = scenarioInputs.provider_response_received !== undefined
      ? Boolean(scenarioInputs.provider_response_received)
      : baselineResponseReceived;

    const simulatedResponseSatisfactory = scenarioInputs.response_satisfactory !== undefined
      ? (scenarioInputs.response_satisfactory === null ? null : Boolean(scenarioInputs.response_satisfactory))
      : baselineResponseSatisfactory;

    const simulatedConsideration = scenarioInputs.consideration_amount !== undefined
      ? Number(scenarioInputs.consideration_amount)
      : baselineConsideration;

    const simulatedLastCommDate = scenarioInputs.last_communication_date !== undefined
      ? scenarioInputs.last_communication_date
      : (baselineJourney ? baselineJourney.last_communication_date : null);

    const simulatedWrittenProof = scenarioInputs.has_written_proof_of_complaint !== undefined
      ? Boolean(scenarioInputs.has_written_proof_of_complaint)
      : true;

    const simulatedCourt = scenarioInputs.is_matter_in_court_or_arbitration !== undefined
      ? Boolean(scenarioInputs.is_matter_in_court_or_arbitration)
      : false;

    const simulatedTurnaroundDays = scenarioInputs.applicable_turnaround_days !== undefined
      ? Number(scenarioInputs.applicable_turnaround_days)
      : null;

    const simulatedAsOf = scenarioInputs.as_of_date || new Date().toISOString().slice(0, 10);

    // 4. Deterministic evaluation of simulated parameters
    // 4a. Route evaluation
    const simulatedRoute = await RouteEngineService.evaluateRoute({
      sectorCode: simulatedSector,
      issueCategoryCode: simulatedIssue,
      asOfDate: simulatedAsOf,
    });

    // 4b. Forum evaluation based strictly on consideration paid
    const simulatedForum = RouteEngineService.determineConsumerCommissionForum(simulatedConsideration);

    // 4c. Journey state evaluation
    const simulatedJourneySynthesis = JourneyService.synthesizeJourneyState({
      provider_contacted: simulatedContacted,
      contact_date: simulatedContactDate,
      cause_of_action_date: simulatedCoaDate,
      provider_response_received: simulatedResponseReceived,
      response_satisfactory: simulatedResponseSatisfactory,
      last_communication_date: simulatedLastCommDate,
      has_written_proof_of_complaint: simulatedWrittenProof,
      applicable_turnaround_days: simulatedTurnaroundDays,
      is_matter_in_court_or_arbitration: simulatedCourt,
      as_of_date: simulatedAsOf,
      routeEval: simulatedRoute,
      commissionForum: simulatedForum,
    });

    // 4d. Evidence simulation
    let simulatedEvidenceScore = baselineEvidence ? Number(baselineEvidence.strength_score) : null;
    let simulatedEvidenceLevel = baselineEvidence ? baselineEvidence.strength_level : null;
    let simulatedMissingProofs = baselineEvidence ? (baselineEvidence.missing_proofs || []) : [];

    if (scenarioInputs.missing_evidence_supplied !== undefined) {
      let docTypes = [];
      if (caseId) {
        try {
          const existingDocs = await DocumentModel.findByCaseId(caseId);
          docTypes = existingDocs.map((d) => d.document_type);
        } catch (e) {
          docTypes = [];
        }
      }

      if (Array.isArray(scenarioInputs.missing_evidence_supplied)) {
        for (const type of scenarioInputs.missing_evidence_supplied) {
          if (!docTypes.includes(type)) {
            docTypes.push(type);
          }
        }
      } else if (scenarioInputs.missing_evidence_supplied === true) {
        // Consumer hypothetical: all standard proofs supplied
        docTypes = ['TAX_INVOICE', 'PAYMENT_RECEIPT', 'DEFECT_EVIDENCE', 'COMMUNICATION_RECORD'];
      }

      const hypotheticalDocs = docTypes.map((t, idx) => ({ id: `hypo_${idx}`, document_type: t }));
      const hypoEvaluation = evaluateCaseEvidence({
        caseRecord: { issue_category: simulatedIssue },
        documents: hypotheticalDocs,
      });

      simulatedEvidenceScore = hypoEvaluation.evidence_coverage_score;
      simulatedEvidenceLevel = hypoEvaluation.coverage_level;
      simulatedMissingProofs = hypoEvaluation.missing_proofs;
    }

    // 4e. Financial loss simulation
    let simulatedTotalClaim = baselineLoss ? Number(baselineLoss.total_estimated_claim) : simulatedConsideration;
    if (scenarioInputs.consideration_amount !== undefined || scenarioInputs.additional_expenses !== undefined) {
      const expenses = Number(scenarioInputs.additional_expenses || 0);
      const lossCalc = calculateConsumerLoss({
        purchaseAmount: simulatedConsideration,
        repairReplacementExpenses: expenses,
        refundsReceived: Number(scenarioInputs.refunds_received || 0),
      });
      simulatedTotalClaim = lossCalc.total_estimated_claim;
    }

    const simulatedResult = {
      sector: simulatedSector,
      issue_category: simulatedIssue,
      provider_contacted: simulatedContacted,
      contact_date: simulatedContactDate,
      cause_of_action_date: simulatedCoaDate,
      provider_response_received: simulatedResponseReceived,
      response_satisfactory: simulatedResponseSatisfactory,
      consideration_amount: simulatedConsideration,
      journey_state: simulatedJourneySynthesis.journey_state,
      current_stage: simulatedJourneySynthesis.current_stage,
      consumer_commission_forum: simulatedForum,
      applicable_authority: simulatedRoute.applicable_authority,
      recommended_next_action: simulatedJourneySynthesis.recommended_next_action,
      evidence_coverage_score: simulatedEvidenceScore,
      evidence_level: simulatedEvidenceLevel,
      missing_proofs: simulatedMissingProofs,
      total_estimated_claim: simulatedTotalClaim,
      is_hypothetical: true,
    };

    // 5. Compute Changes / Differences
    const changesDetected = {
      state_changed: baselineResult ? (baselineResult.journey_state !== simulatedResult.journey_state) : true,
      stage_changed: baselineResult ? (baselineResult.current_stage !== simulatedResult.current_stage) : true,
      forum_changed: baselineResult ? (baselineResult.consumer_commission_forum.tier !== simulatedResult.consumer_commission_forum.tier) : false,
      evidence_score_changed: baselineResult && baselineResult.evidence_coverage_score !== null
        ? (baselineResult.evidence_coverage_score !== simulatedResult.evidence_coverage_score)
        : (simulatedResult.evidence_coverage_score !== null),
      claim_amount_changed: baselineResult ? (baselineResult.consideration_amount !== simulatedResult.consideration_amount) : false,
    };

    const routeChanges = {
      previous_sector: baselineResult ? baselineResult.sector : null,
      simulated_sector: simulatedResult.sector,
      previous_authority: (originalCase && originalCase.merchant_name) || 'Provider Grievance Cell',
      simulated_authority: simulatedRoute.applicable_authority ? simulatedRoute.applicable_authority.name : 'Unknown Authority',
      route_status: simulatedRoute.status,
    };

    const eligibilityChanges = {
      previous_journey_state: baselineResult ? baselineResult.journey_state : null,
      simulated_journey_state: simulatedResult.journey_state,
      previous_stage: baselineResult ? baselineResult.current_stage : null,
      simulated_stage: simulatedResult.current_stage,
      prerequisites_satisfied: simulatedJourneySynthesis.journey_state === 'ESCALATION_AVAILABLE',
      unmet_prerequisites: simulatedJourneySynthesis.escalation_prerequisites ? simulatedJourneySynthesis.escalation_prerequisites.unmet_prerequisites : [],
      undetermined_conditions: simulatedJourneySynthesis.escalation_prerequisites ? simulatedJourneySynthesis.escalation_prerequisites.undetermined_conditions : [],
    };

    const evidenceChanges = {
      previous_score: baselineResult ? baselineResult.evidence_coverage_score : null,
      simulated_score: simulatedResult.evidence_coverage_score,
      previous_level: baselineResult ? baselineResult.evidence_level : null,
      simulated_level: simulatedResult.evidence_level,
      remaining_missing_proofs: simulatedMissingProofs,
    };

    const jurisdictionChanges = {
      previous_tier: baselineForum.tier,
      simulated_tier: simulatedForum.tier,
      previous_forum: baselineForum.forum,
      simulated_forum: simulatedForum.forum,
      pecuniary_basis: 'VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION',
      max_consideration_inr: simulatedForum.max_consideration_inr || null,
      tier_shifted: baselineForum.tier !== simulatedForum.tier,
    };

    const deadlineChanges = {
      turnaround_days: simulatedTurnaroundDays || (simulatedRoute.applicable_scheme ? simulatedRoute.applicable_scheme.maintainability_conditions.waiting_period_days : 30),
      ombudsman_filing_deadline: simulatedJourneySynthesis.escalation_prerequisites && simulatedJourneySynthesis.escalation_prerequisites.backend_validated_facts
        ? simulatedJourneySynthesis.escalation_prerequisites.backend_validated_facts.ombudsman_filing_deadline || null
        : null,
      is_within_filing_window: simulatedJourneySynthesis.escalation_prerequisites && simulatedJourneySynthesis.escalation_prerequisites.backend_validated_facts
        ? simulatedJourneySynthesis.escalation_prerequisites.backend_validated_facts.is_within_ombudsman_filing_window
        : null,
    };

    const ruleVersionsUsed = {
      cpa_rules_version: '2021.1 (Pecuniary Jurisdiction Rules)',
      rbi_scheme_version: simulatedSector === 'BANKING' ? 'RB-IOS 2026' : null,
      irdai_regulations_version: simulatedSector === 'INSURANCE' ? 'IRDAI Regulations 2024 (Reg 11)' : null,
    };

    const simulationReference = `sim_${crypto.randomBytes(8).toString('hex')}`;

    // 6. Persist simulation snapshot in case_simulations table
    const savedSimulation = await SimulationModel.createSimulation({
      user_id: userId,
      case_id: caseId ? String(caseId) : null,
      simulation_reference: simulationReference,
      scenario_inputs: scenarioInputs,
      baseline_result: baselineResult,
      simulated_result: simulatedResult,
      changes_detected: changesDetected,
      rule_versions: ruleVersionsUsed,
      is_hypothetical: true,
    });

    return {
      simulation_id: String(savedSimulation.id),
      simulation_reference: simulationReference,
      case_id: caseId ? String(caseId) : null,
      scenario_inputs: scenarioInputs,
      baseline_result: baselineResult,
      simulated_result: simulatedResult,
      changes_detected: changesDetected,
      route_changes: routeChanges,
      eligibility_changes: eligibilityChanges,
      evidence_changes: evidenceChanges,
      deadline_changes: deadlineChanges,
      jurisdiction_changes: jurisdictionChanges,
      limitations: SIMULATOR_DISCLAIMER,
      legal_rule_versions_used: ruleVersionsUsed,
      is_hypothetical: true,
      created_at: savedSimulation.created_at,
    };
  }

  /**
   * Retrieve an existing simulation by ID for the authenticated user.
   */
  static async getSimulationById(simulationId, userId) {
    if (!userId) {
      const error = new Error('User authentication required.');
      error.statusCode = 401;
      throw error;
    }

    const simulation = await SimulationModel.findByIdAndUserId(simulationId, userId);
    if (!simulation) {
      const error = new Error(`Simulation with ID ${simulationId} not found.`);
      error.statusCode = 404;
      throw error;
    }

    return {
      ...simulation,
      limitations: SIMULATOR_DISCLAIMER,
    };
  }

  /**
   * Retrieve all simulations associated with a case for the authenticated user.
   */
  static async getSimulationsForCase(caseId, userId) {
    if (!userId) {
      const error = new Error('User authentication required.');
      error.statusCode = 401;
      throw error;
    }

    // Verify case ownership
    const caseItem = await CaseModel.findByIdAndUserId(caseId, userId);
    if (!caseItem) {
      const error = new Error(`Case with ID ${caseId} not found.`);
      error.statusCode = 404;
      throw error;
    }

    const simulations = await SimulationModel.findByCaseIdAndUserId(caseId, userId);
    return {
      case_id: String(caseId),
      total_simulations: simulations.length,
      simulations: simulations.map((s) => ({
        ...s,
        limitations: SIMULATOR_DISCLAIMER,
      })),
    };
  }
}

module.exports = SimulatorService;
