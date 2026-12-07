const CaseModel = require('../models/caseModel');
const DocumentModel = require('../models/documentModel');
const EvidenceService = require('./evidenceService');
const LossCalculatorService = require('./lossCalculatorService');
const JourneyModel = require('../models/journeyModel');
const IntelligenceModel = require('../models/intelligenceModel');

/**
 * Generates a personalized, non-generic 7-category Action Plan directly from
 * a user's case facts, 4-pillar evidence evaluation, contradictions, journey state,
 * and documented INR financial loss.
 */
class ActionPlanService {
  static async generateForCase(caseId, userId) {
    const caseItem = await CaseModel.findByIdAndUserId(caseId, userId);
    if (!caseItem) {
      const err = new Error(`Case with ID ${caseId} not found.`);
      err.statusCode = 404;
      throw err;
    }

    const [documents, evidenceEval, lossSummary, journey, contradictions] = await Promise.all([
      DocumentModel.findByCaseId(caseId),
      EvidenceService.evaluateCaseEvidence(caseId, null, userId).catch(() => null),
      LossCalculatorService.getLatestLoss(caseId, null, userId).catch(() => null),
      JourneyModel.findByCaseId(caseId).catch(() => null),
      IntelligenceModel.listContradictionsForCase(caseId, userId).catch(() => []),
    ]);

    const actions = [];
    const ext = caseItem.extended_metadata || {};
    const sector = ext.sector_code || 'ECOMMERCE';
    const seller = caseItem.merchant_name || 'Seller / Service Provider';

    // 1. IMMEDIATE_ACTIONS
    if (!documents.length) {
      actions.push({
        id: 'act-upload-first',
        category: 'IMMEDIATE_ACTIONS',
        priority: 'HIGH',
        title: `Preserve and upload primary purchase proof against ${seller}`,
        why_recommended: 'No supporting documents are attached yet; maintaining purchase + payment records is foundational before contacting authorities.',
        target_route: `/case/${caseId}/evidence`,
      });
    } else {
      actions.push({
        id: 'act-inspect-ocr',
        category: 'IMMEDIATE_ACTIONS',
        priority: 'MEDIUM',
        title: `Run OCR & text inspection across ${documents.length} attached document(s)`,
        why_recommended: 'Extracting invoice numbers, dates, GSTINs, and INR figures prevents factual mismatches in your final complaint.',
        target_route: `/case/${caseId}/evidence`,
      });
    }

    // 2. EVIDENCE_TO_COLLECT (from missing proofs in 4-pillar evaluation)
    const missingProofs = evidenceEval?.missing_proofs || [];
    missingProofs.slice(0, 4).forEach((m, idx) => {
      const label = typeof m === 'string' ? m : (m.label || m.proof_name || m.document_type || 'Supporting proof');
      const reason = typeof m === 'object' && m.reason ? m.reason : `Improves your case evidence readiness (${evidenceEval?.coverage_level || 'current'} tier).`;
      actions.push({
        id: `act-evid-${idx}`,
        category: 'EVIDENCE_TO_COLLECT',
        priority: 'HIGH',
        title: `Collect & upload: ${label}`,
        why_recommended: reason,
        target_route: `/case/${caseId}/evidence`,
      });
    });

    // 3. INFORMATION_TO_CONFIRM (from contradictions or missing core fields)
    const unverifiedContradictions = contradictions.filter((c) => c.verification_status === 'UNVERIFIED');
    if (unverifiedContradictions.length > 0) {
      unverifiedContradictions.forEach((c, idx) => {
        actions.push({
          id: `act-confirm-ct-${idx}`,
          category: 'INFORMATION_TO_CONFIRM',
          priority: 'HIGH',
          title: `Verify possible discrepancy: ${c.title}`,
          why_recommended: c.explanation,
          target_route: `/case/${caseId}/analysis`,
        });
      });
    }
    if (!caseItem.claimed_amount || Number(caseItem.claimed_amount) <= 0) {
      actions.push({
        id: 'act-confirm-amount',
        category: 'INFORMATION_TO_CONFIRM',
        priority: 'MEDIUM',
        title: 'Confirm exact INR consideration paid in Overview / Loss Calculator',
        why_recommended: 'Consumer Commission pecuniary tier under CPA 2019 depends on exact consideration paid.',
        target_route: `/case/${caseId}/loss`,
      });
    }

    // 4. SELLER_COMMUNICATION
    if (!journey || journey.journey_state === 'NOT_STARTED' || !journey.provider_contacted) {
      actions.push({
        id: 'act-seller-notice',
        category: 'SELLER_COMMUNICATION',
        priority: 'HIGH',
        title: `Send written grievance / refund notice to ${seller} (keep email or ticket ID)`,
        why_recommended: 'Documented prior written notice and waiting for response establishes cause of action and supports escalation maintainability.',
        target_route: `/case/${caseId}/route`,
      });
    } else if (journey.journey_state === 'WAITING_FOR_PROVIDER') {
      actions.push({
        id: 'act-seller-followup',
        category: 'SELLER_COMMUNICATION',
        priority: 'MEDIUM',
        title: `Monitor ${seller} response deadline before formal escalation`,
        why_recommended: `Your journey state is currently ${journey.journey_state}; record any reply in Timeline when received.`,
        target_route: `/case/${caseId}/timeline`,
      });
    }

    // 5. CONDITIONAL_ESCALATION
    actions.push({
      id: 'act-route-check',
      category: 'CONDITIONAL_ESCALATION',
      priority: 'MEDIUM',
      title: `Confirm ${sector} escalation path via India Consumer Route Engine`,
      why_recommended: `Determines whether pre-litigation NCH (1915), a sector ombudsman (e.g., RBI/IRDAI), or Consumer Commission (e-Jagriti) applies if unresolved.`,
      target_route: `/case/${caseId}/route`,
    });

    // 6. COMPLAINT_PREPARATION
    const netLoss = Number(lossSummary?.net_loss ?? caseItem.claimed_amount ?? 0);
    actions.push({
      id: 'act-draft-prep',
      category: 'COMPLAINT_PREPARATION',
      priority: 'MEDIUM',
      title: `Review Financial Impact (INR ${netLoss.toLocaleString('en-IN')}) & generate Commission Package`,
      why_recommended: 'Ensures chronology, loss calculation, annexures, and edited complaint draft are consistent before exporting PDF/DOCX.',
      target_route: `/case/${caseId}/preparation`,
    });

    // 7. FOLLOW_UP
    actions.push({
      id: 'act-track-ref',
      category: 'FOLLOW_UP',
      priority: 'LOW',
      title: 'Log NCH Docket / Seller Ticket / e-Jagriti Reference Number once submitted externally',
      why_recommended: 'GraahakSaarthi does not auto-submit to external portals; tracking official reference numbers keeps reminders accurate.',
      target_route: `/case/${caseId}/track`,
    });

    const planPayload = {
      case_id: String(caseId),
      sector,
      evidence_score: evidenceEval?.evidence_coverage_score ?? 0,
      evidence_tier: evidenceEval?.coverage_level || 'UNVERIFIED',
      documented_net_loss_inr: netLoss,
      journey_state: journey?.journey_state || 'NOT_STARTED',
      total_actions: actions.length,
      actions,
      disclaimer:
        'This personalized action plan is organized from your recorded facts, documents, and applicable route rules. It does not constitute legal representation.',
    };

    return IntelligenceModel.saveActionPlan(caseId, userId, planPayload);
  }
}

module.exports = ActionPlanService;
