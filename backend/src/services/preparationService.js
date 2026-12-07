const crypto = require('crypto');
const PreparationModel = require('../models/preparationModel');
const CaseModel = require('../models/caseModel');
const JourneyModel = require('../models/journeyModel');
const EvidenceModel = require('../models/evidenceModel');
const DocumentModel = require('../models/documentModel');
const TimelineModel = require('../models/timelineModel');
const LossCalculationModel = require('../models/lossCalculationModel');
const RouteEngineService = require('./routeEngineService');

const PREPARATION_DISCLAIMER = Object.freeze({
  nature_of_document: 'This is a preparation aid generated from information recorded in GraahakSaarthi. It is not an official filing, legal opinion, or confirmation that a Consumer Commission will admit the complaint.',
  no_official_filing: 'Saving or generating a preparation package inside GraahakSaarthi does not constitute filing before a District, State, or National Consumer Disputes Redressal Commission.',
  statutory_pecuniary_basis: 'Pecuniary jurisdiction is evaluated strictly on the value of goods or services paid as consideration under Sections 34(1), 47(1)(a)(i), and 58(1)(a)(i) of the Consumer Protection Act, 2019 read with the 2021 Jurisdiction Rules. Compensation, refund, and damages claimed are excluded from pecuniary jurisdiction computation.',
  limitation_notice: 'Under Section 69(1) of the Consumer Protection Act, 2019, the general limitation period is two years from the date on which the cause of action arose. Under Section 69(2), a Consumer Commission may condone delay if sufficient cause is demonstrated.',
  evidence_notice: 'Uploaded documents indexed herein reflect user-supplied records. Inclusion in this preparation package does not certify statutory admissibility or evidential weight under the Indian Evidence Act or Bharatiya Sakshya Adhiniyam.',
});

/**
 * Service for Consumer Commission Preparation Mode.
 *
 * Guarantees:
 * - Scoped strictly to authenticated consumer ownership.
 * - Non-destructive: Does not mutate the case or create real timeline events.
 * - Pecuniary jurisdiction strictly based on consideration paid (CPA 2019 + 2021 Rules).
 * - Limitation evaluated from cause_of_action_date with Section 69(2) condonation caveat.
 * - Evidence inventory masks raw filesystem paths.
 * - Retains version history across repeated package generations.
 */
class PreparationService {
  /**
   * Assemble and persist a preparation package for an owned case.
   */
  static async generatePreparationPackage(caseId, userId) {
    if (!caseId || !userId) {
      const err = new Error('Case ID and authenticated User ID are required.');
      err.statusCode = 400;
      throw err;
    }

    // 1. Verify Case Ownership
    const caseItem = await CaseModel.findByIdAndUserId(caseId, userId);
    if (!caseItem) {
      const notFound = new Error(`Case with ID ${caseId} not found.`);
      notFound.statusCode = 404;
      throw notFound;
    }

    // 2. Load Associated Records Safely
    let journey = null;
    try {
      journey = await JourneyModel.findByCaseIdAndUserId(caseId, userId);
    } catch (e) {
      journey = null;
    }

    let documents = [];
    try {
      documents = await DocumentModel.findByCaseId(caseId);
    } catch (e) {
      documents = [];
    }

    let evidence = null;
    try {
      evidence = await EvidenceModel.findLatestByCaseId(caseId);
    } catch (e) {
      evidence = null;
    }

    let timelineEvents = [];
    try {
      timelineEvents = await TimelineModel.findByCaseId(caseId);
    } catch (e) {
      timelineEvents = [];
    }

    let lossCalc = null;
    try {
      lossCalc = await LossCalculationModel.findLatestByCaseId(caseId);
    } catch (e) {
      lossCalc = null;
    }

    // 3. Assemble Parties Details
    const parties = {
      complainant: {
        user_id: String(userId),
        role: 'CONSUMER / COMPLAINANT',
        notes: 'Full legal name and address to be verified against government photo ID prior to Commission filing.',
      },
      opposite_party: {
        entity_name: caseItem.merchant_name || 'Opposite Party (To be specified)',
        category: caseItem.issue_category || 'GENERAL',
        address: null,
        contact_details: null,
        notes: 'Registered corporate office address and service of notice details must be verified from MCA / official invoice.',
      },
    };

    // 4. Assemble Case Summary
    const caseSummary = {
      case_id: String(caseItem.id),
      title: caseItem.title,
      description: caseItem.description || '',
      issue_category: caseItem.issue_category,
      status: caseItem.status,
      created_at: caseItem.created_at,
      updated_at: caseItem.updated_at,
    };

    // 5. Consideration & Relief Amounts Separation
    // CRITICAL: Separate consideration_paid, refund_claimed, compensation_claimed, other_relief_claimed, total_claimed
    const considerationPaid = journey && journey.consideration_amount !== null && journey.consideration_amount !== undefined
      ? Number(journey.consideration_amount)
      : (caseItem.claimed_amount !== null && caseItem.claimed_amount !== undefined ? Number(caseItem.claimed_amount) : null);

    const directLoss = lossCalc ? Number(lossCalc.direct_loss || 0) : Number(caseItem.claimed_amount || 0);
    const consequentialLoss = lossCalc ? Number(lossCalc.consequential_loss || 0) : 0;
    const emotionalDistressLoss = lossCalc ? Number(lossCalc.emotional_distress_loss || 0) : 0;
    const statutoryInterest = lossCalc ? Number(lossCalc.statutory_interest || 0) : 0;
    const totalClaimedRelief = lossCalc ? Number(lossCalc.total_estimated_claim || 0) : Number(caseItem.claimed_amount || 0);

    const considerationDetails = {
      consideration_paid: considerationPaid,
      currency: 'INR',
      statutory_definition: 'Value of goods or services paid as consideration (CPA 2019 Sections 34(1), 47(1)(a)(i), 58(1)(a)(i))',
      is_ambiguous_or_missing: considerationPaid === null || isNaN(considerationPaid) || considerationPaid <= 0,
    };

    const lossSummary = {
      consideration_paid: considerationPaid,
      refund_claimed: directLoss,
      compensation_claimed: consequentialLoss + emotionalDistressLoss,
      other_relief_claimed: statutoryInterest,
      total_claimed: totalClaimedRelief,
      loss_calculation_record_id: lossCalc ? String(lossCalc.id) : null,
      evaluated_at: lossCalc ? lossCalc.created_at : null,
    };

    // 6. Consumer Commission Pecuniary Jurisdiction Assessment
    // Governed strictly by consideration paid under 2021 Rules
    let jurisdictionAssessment = null;
    if (considerationPaid === null || considerationPaid === undefined || isNaN(Number(considerationPaid))) {
      jurisdictionAssessment = {
        status: 'JURISDICTION_REQUIRES_REVIEW',
        tier: null,
        forum: null,
        pecuniary_basis: 'VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION',
        statutory_reference: 'CPA 2019 Sections 34(1), 47(1)(a)(i), 58(1)(a)(i) read with Consumer Protection (Jurisdiction of Commissions) Rules, 2021',
        message: 'Consideration amount paid is missing or unverified. Forum jurisdiction cannot be deterministically computed without consideration paid.',
        action_required: 'Enter the verified invoice price or consideration amount paid for the goods or services.',
      };
    } else {
      const val = Number(considerationPaid);
      if (val <= 5000000) {
        jurisdictionAssessment = {
          status: 'DETERMINED',
          tier: 'DISTRICT',
          forum: 'District Consumer Disputes Redressal Commission (DCDRC)',
          pecuniary_basis: 'VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION',
          max_consideration_inr: 5000000,
          statutory_reference: 'Section 34(1) CPA 2019 read with Rule 3 Consumer Protection (Jurisdiction of Commissions) Rules, 2021',
          rule_version: '2021.1',
          explanation: 'District Commission has jurisdiction where the value of goods or services paid as consideration does not exceed ₹50 Lakhs.',
        };
      } else if (val <= 20000000) {
        jurisdictionAssessment = {
          status: 'DETERMINED',
          tier: 'STATE',
          forum: 'State Consumer Disputes Redressal Commission (SCDRC)',
          pecuniary_basis: 'VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION',
          min_consideration_inr: 5000001,
          max_consideration_inr: 20000000,
          statutory_reference: 'Section 47(1)(a)(i) CPA 2019 read with Rule 4 Consumer Protection (Jurisdiction of Commissions) Rules, 2021',
          rule_version: '2021.1',
          explanation: 'State Commission has jurisdiction where the value of goods or services paid as consideration exceeds ₹50 Lakhs but does not exceed ₹2 Crores.',
        };
      } else {
        jurisdictionAssessment = {
          status: 'DETERMINED',
          tier: 'NATIONAL',
          forum: 'National Consumer Disputes Redressal Commission (NCDRC)',
          pecuniary_basis: 'VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION',
          min_consideration_inr: 20000001,
          statutory_reference: 'Section 58(1)(a)(i) CPA 2019 read with Rule 5 Consumer Protection (Jurisdiction of Commissions) Rules, 2021',
          rule_version: '2021.1',
          explanation: 'National Commission has jurisdiction where the value of goods or services paid as consideration exceeds ₹2 Crores.',
        };
      }
    }

    // 7. Limitation Period Assessment (Section 69 CPA 2019)
    // Uses cause_of_action_date, NOT provider_contact_date
    const causeOfActionDate = journey && journey.cause_of_action_date
      ? (new Date(journey.cause_of_action_date).toISOString().slice(0, 10))
      : null;

    let limitationAssessment = null;
    const todayStr = new Date().toISOString().slice(0, 10);

    if (!causeOfActionDate) {
      limitationAssessment = {
        status: 'LIMITATION_REQUIRES_REVIEW',
        cause_of_action_date: null,
        statutory_limitation_years: 2,
        statutory_provision: 'Section 69(1) of the Consumer Protection Act, 2019',
        condonation_provision: 'Section 69(2) of the Consumer Protection Act, 2019',
        message: 'Cause of action date is not recorded. Limitation cannot be computed without the exact date on which the deficiency, defect, or dispute arose.',
        action_required: 'Record the date when the cause of action arose (e.g. date of transaction, product breakdown, or breach).',
      };
    } else {
      const coaDateObj = new Date(causeOfActionDate);
      const deadlineObj = new Date(coaDateObj);
      deadlineObj.setFullYear(deadlineObj.getFullYear() + 2);
      const deadlineStr = deadlineObj.toISOString().slice(0, 10);

      const todayObj = new Date(todayStr);
      const isWithinLimitation = todayObj <= deadlineObj;
      const daysRemaining = Math.ceil((deadlineObj - todayObj) / (1000 * 60 * 60 * 24));

      limitationAssessment = {
        status: isWithinLimitation ? 'WITHIN_STATUTORY_LIMITATION' : 'POTENTIALLY_TIME_BARRED_SUBJECT_TO_CONDONATION',
        cause_of_action_date: causeOfActionDate,
        statutory_limitation_deadline: deadlineStr,
        days_remaining: daysRemaining,
        is_within_limitation: isWithinLimitation,
        statutory_provision: 'Section 69(1) of the Consumer Protection Act, 2019',
        condonation_provision: 'Section 69(2) of the Consumer Protection Act, 2019',
        condonation_guaranteed: false,
        condonation_power_note: 'Under Section 69(2), the District, State, or National Commission may entertain a complaint after two years if sufficient cause for delay is shown. Condonation of delay is NOT guaranteed and remains subject to the judicial discretion of the Commission based on proof of sufficient cause.',
        forum_distinction: 'This calculation reflects Consumer Commission Section 69 statutory limitation. It is separate and distinct from Ombudsman prerequisite periods (e.g. 90-day filing window under RB-IOS 2026 Clause 10(2)(a)).',
      };
    }

    // 8. Evidence Inventory Preparation
    // CRITICAL: Do NOT expose filesystem paths or raw storage locations
    const evidenceIndex = documents.map((doc, idx) => ({
      evidence_id: String(doc.id),
      index_number: idx + 1,
      display_name: doc.original_filename || `Document-${doc.id}`,
      document_type: doc.document_type,
      upload_date: doc.created_at,
      description: doc.description || null,
      associated_issue: caseItem.issue_category,
      verification_status: doc.verification_status || 'UPLOADED_UNVERIFIED',
      missing_or_incomplete_info: null,
      admissibility_notice: 'Inclusion in preparation index does not certify legal admissibility under the Indian Evidence Act.',
    }));

    // 9. Missing Evidence Checklist
    const missingEvidenceChecklist = evidence && Array.isArray(evidence.missing_proofs)
      ? evidence.missing_proofs
      : [
          'Purchase invoice / receipt proving consideration paid',
          'Proof of payment debit / bank statement',
          'Written communication with service provider / ticket docket number',
          'Evidence of defect, deficiency, or denial of service',
        ];

    // 10. Chronological Complaint & Provider Communication History
    const factsAndEvents = timelineEvents.map((evt) => ({
      event_id: String(evt.id),
      event_type: evt.event_type,
      event_title: evt.event_title || evt.title || 'Timeline Event',
      event_description: evt.event_description || evt.description || '',
      event_date: evt.event_date || evt.created_at,
      source_type: evt.source_type || 'MANUAL',
    }));

    const journeyStages = journey ? {
      journey_state: journey.journey_state,
      current_stage: journey.current_stage,
      provider_contacted: Boolean(journey.provider_contacted),
      contact_date: journey.contact_date,
      provider_response_received: Boolean(journey.provider_response_received),
      response_satisfactory: journey.response_satisfactory,
      progression_history: journey.progression_history || [],
      unmet_prerequisites: journey.unmet_prerequisites || [],
    } : null;

    // 11. Preparation Warnings & Missing Information
    const preparationWarnings = [];
    const missingInformation = [];

    if (jurisdictionAssessment.status === 'JURISDICTION_REQUIRES_REVIEW') {
      preparationWarnings.push('Pecuniary jurisdiction requires review because the consideration amount paid is unverified.');
      missingInformation.push('Verified consideration paid amount (excluding compensation).');
    }

    if (limitationAssessment.status === 'LIMITATION_REQUIRES_REVIEW') {
      preparationWarnings.push('Limitation assessment requires review because the date cause of action arose is missing.');
      missingInformation.push('Exact date on which the dispute or deficiency arose.');
    } else if (limitationAssessment.status === 'POTENTIALLY_TIME_BARRED_SUBJECT_TO_CONDONATION') {
      preparationWarnings.push('The dispute appears to have exceeded the 2-year statutory limitation period under Section 69(1) CPA 2019. An application for condonation of delay under Section 69(2) is mandatory.');
    }

    if (documents.length === 0) {
      preparationWarnings.push('Zero evidence documents are attached to this case. A Consumer Commission requires documentary proof of consideration and deficiency.');
      missingInformation.push('Tax invoice, payment proof, and written provider communication.');
    }

    if (journey && !journey.provider_contacted) {
      preparationWarnings.push('No record exists of prior formal representation made to the service provider. Approaching the provider first is recommended to substantiate deficiency in service.');
    }

    // 12. Version Number Resolution (Preserve History)
    const latestVersion = await PreparationModel.getLatestVersionNumber(caseId, userId);
    const versionNumber = latestVersion + 1;
    const preparationReference = `PREP-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

    // 13. Assemble Package Data
    const packageData = {
      preparation_reference: preparationReference,
      case_id: String(caseId),
      user_id: String(userId),
      version_number: versionNumber,
      generated_at: new Date().toISOString(),
      case_summary: caseSummary,
      parties: parties,
      facts_and_events: factsAndEvents,
      complaint_journey: journeyStages,
      evidence_index: evidenceIndex,
      missing_evidence_checklist: missingEvidenceChecklist,
      loss_summary: lossSummary,
      consideration_details: considerationDetails,
      jurisdiction_assessment: jurisdictionAssessment,
      limitation_assessment: limitationAssessment,
      legal_references: {
        act: 'Consumer Protection Act, 2019 (Act No. 35 of 2019)',
        pecuniary_rules: 'Consumer Protection (Jurisdiction of the District Commission, the State Commission and the National Commission) Rules, 2021',
        limitation_section: 'Section 69 of the Consumer Protection Act, 2019',
        pecuniary_sections: 'Sections 34(1), 47(1)(a)(i), 58(1)(a)(i) of the Consumer Protection Act, 2019',
        evaluated_at: new Date().toISOString(),
      },
      missing_information: missingInformation,
      preparation_warnings: preparationWarnings,
      filing_disclaimer: PREPARATION_DISCLAIMER,
    };

    // 14. Persist Preparation Package
    const created = await PreparationModel.createPreparationPackage({
      preparation_reference: preparationReference,
      case_id: caseId,
      user_id: userId,
      version_number: versionNumber,
      package_data: packageData,
    });

    return {
      preparation_id: created.id,
      ...packageData,
    };
  }

  /**
   * Retrieve all preparation packages for an owned case.
   */
  static async getPreparationPackagesByCaseId(caseId, userId) {
    const caseItem = await CaseModel.findByIdAndUserId(caseId, userId);
    if (!caseItem) {
      const err = new Error(`Case with ID ${caseId} not found.`);
      err.statusCode = 404;
      throw err;
    }

    const packages = await PreparationModel.findByCaseIdAndUserId(caseId, userId);
    return packages.map((p) => ({
      preparation_id: p.id,
      preparation_reference: p.preparation_reference,
      case_id: p.case_id,
      version_number: p.version_number,
      generated_at: p.package_data.generated_at,
      jurisdiction: p.package_data.jurisdiction_assessment,
      limitation: p.package_data.limitation_assessment,
      evidence_count: (p.package_data.evidence_index || []).length,
      warnings_count: (p.package_data.preparation_warnings || []).length,
    }));
  }

  /**
   * Retrieve a specific preparation package by ID or reference with ownership check.
   */
  static async getPreparationPackageById(idOrRef, userId) {
    const pkg = await PreparationModel.findByIdAndUserId(idOrRef, userId);
    if (!pkg) {
      const err = new Error(`Preparation package not found.`);
      err.statusCode = 404;
      throw err;
    }

    return {
      preparation_id: pkg.id,
      ...pkg.package_data,
    };
  }

  /**
   * Retrieve just the evidence index for a specific preparation package.
   */
  static async getPreparationEvidenceIndex(idOrRef, userId) {
    const pkg = await PreparationModel.findByIdAndUserId(idOrRef, userId);
    if (!pkg) {
      const err = new Error(`Preparation package not found.`);
      err.statusCode = 404;
      throw err;
    }

    return {
      preparation_id: pkg.id,
      preparation_reference: pkg.preparation_reference,
      case_id: pkg.case_id,
      evidence_index: pkg.package_data.evidence_index || [],
      missing_evidence_checklist: pkg.package_data.missing_evidence_checklist || [],
      admissibility_disclaimer: PREPARATION_DISCLAIMER.evidence_notice,
    };
  }
}

module.exports = PreparationService;
