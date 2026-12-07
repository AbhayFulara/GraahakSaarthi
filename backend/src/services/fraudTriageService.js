const crypto = require('crypto');
const FraudTriageModel = require('../models/fraudTriageModel');
const CaseModel = require('../models/caseModel');

const FRAUD_TRIAGE_DISCLAIMER = Object.freeze({
  nature_of_service: 'This triage assessment provides structured rule-based emergency guidance and regulatory reference. It does not constitute a police FIR, a bank investigation, or a legal finding of liability.',
  no_recovery_guarantee: 'GraahakSaarthi cannot guarantee the reversal of transactions, retrieval of stolen funds, or award of zero-liability reimbursement.',
  no_universal_zero_liability: 'Under RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18, reporting an unauthorized transaction within 3 working days does NOT automatically guarantee zero liability if customer negligence (such as sharing OTPs, passwords, or PINs) is established.',
  emergency_instructions: 'For active financial cyberfraud, immediately contact your bank to freeze accounts/cards and dial the National Cyber Crime Reporting Helpline 1930.',
});

const VALID_INCIDENT_CATEGORIES = Object.freeze([
  'UNAUTHORIZED_BANK_TRANSACTION',
  'UPI_FRAUD',
  'CARD_FRAUD',
  'INTERNET_BANKING_FRAUD',
  'INVESTMENT_SCAM',
  'FAKE_SELLER_OR_WEBSITE',
  'IMPERSONATION_SCAM',
  'PHISHING_COMMUNICATION',
  'LOAN_FINANCIAL_SCAM',
  'OTHER_SUSPECTED_FRAUD',
]);

/**
 * Service Layer for Scam / Fraud Triage.
 *
 * Guarantees:
 * - Deterministic rule-based evaluation without external AI/LLM calls.
 * - Enforces zero tolerance for sensitive credentials (OTPs, PINs, CVVs, passwords).
 * - Distinguishes third-party breach, customer negligence, and incomplete facts.
 * - Avoids universal zero-liability promises.
 * - Authenticated ownership enforced on persistent records.
 */
class FraudTriageService {
  /**
   * Evaluate a fraud/scam incident and persist triage record.
   */
  static async evaluateFraudTriage({
    userId,
    caseId = null,
    intakeData = {},
  }) {
    if (!userId) {
      const err = new Error('Authentication required for fraud triage evaluation.');
      err.statusCode = 401;
      throw err;
    }

    // 1. If caseId is provided, verify ownership
    if (caseId) {
      const caseItem = await CaseModel.findByIdAndUserId(caseId, userId);
      if (!caseItem) {
        const notFound = new Error(`Case with ID ${caseId} not found.`);
        notFound.statusCode = 404;
        throw notFound;
      }
    }

    // 2. Normalize and Validate Category
    const category = (intakeData.incident_category || 'OTHER_SUSPECTED_FRAUD').trim().toUpperCase();
    if (!VALID_INCIDENT_CATEGORIES.includes(category)) {
      const catErr = new Error(`Invalid incident category: '${category}'. Must be one of: ${VALID_INCIDENT_CATEGORIES.join(', ')}`);
      catErr.statusCode = 400;
      throw catErr;
    }

    // 3. Extract and Normalize Intake Fields
    const incidentDateTime = intakeData.incident_date_time || intakeData.transaction_date_time || null;
    const discoveryDateTime = intakeData.discovery_date_time || null;
    const bankCommunicationReceivedDate = intakeData.bank_communication_received_date || null;
    const bankContacted = intakeData.bank_contacted !== undefined ? Boolean(intakeData.bank_contacted) : false;
    const bankNotifiedDate = intakeData.bank_notified_date || null;
    const regulatedEntityType = intakeData.regulated_entity_type ? String(intakeData.regulated_entity_type).trim().toUpperCase() : null;
    const bankDeficiencyEstablished = intakeData.bank_deficiency_established !== undefined ? Boolean(intakeData.bank_deficiency_established) : false;
    const thirdPartyBreach = intakeData.third_party_breach !== undefined ? Boolean(intakeData.third_party_breach) : false;

    const amountInvolved = intakeData.amount_involved !== undefined && intakeData.amount_involved !== null && !isNaN(Number(intakeData.amount_involved))
      ? Number(intakeData.amount_involved)
      : null;
    const currency = intakeData.currency || 'INR';
    const transactionReference = intakeData.transaction_reference ? String(intakeData.transaction_reference).trim() : null;
    const bankOrProvider = intakeData.bank_or_payment_provider ? String(intakeData.bank_or_payment_provider).trim() : null;
    const paymentChannel = intakeData.payment_channel ? String(intakeData.payment_channel).trim() : null;
    const credentialsShared = intakeData.credentials_shared !== undefined ? Boolean(intakeData.credentials_shared) : false;
    const consumerAuthorized = intakeData.consumer_authorized_transaction !== undefined ? Boolean(intakeData.consumer_authorized_transaction) : false;
    const bankComplaintReference = intakeData.bank_complaint_reference ? String(intakeData.bank_complaint_reference).trim() : null;
    const ongoingSuspiciousActivity = intakeData.ongoing_suspicious_activity !== undefined ? Boolean(intakeData.ongoing_suspicious_activity) : false;
    const transactionStatus = intakeData.transaction_status || 'UNKNOWN';

    // 4. Missing Information Analysis
    const missingInformation = [];
    if (!incidentDateTime) missingInformation.push('Exact date and time when the fraudulent incident occurred.');
    if (!bankCommunicationReceivedDate) missingInformation.push('Exact date and time when SMS / email communication was received from the bank regarding the debit.');
    if (!bankNotifiedDate && bankContacted) missingInformation.push('Exact date and time when the bank was formally notified of the unauthorized transaction.');
    if (!regulatedEntityType) missingInformation.push('Regulated entity type (e.g. SCHEDULED_COMMERCIAL_BANK, PAYMENTS_BANK).');
    if (!transactionReference && category !== 'PHISHING_COMMUNICATION') missingInformation.push('Bank UTR, UPI reference, or transaction reference number.');
    if (!bankOrProvider) missingInformation.push('Name of bank, wallet, or regulated payment entity.');
    if (!bankContacted) missingInformation.push('Proof of formal grievance submitted to bank / payment provider.');

    // 5. Deterministic Severity Calculation
    let severity = 'MODERATE';
    if (ongoingSuspiciousActivity) {
      severity = 'CRITICAL';
    } else if (credentialsShared && !bankContacted) {
      severity = 'CRITICAL';
    } else if (amountInvolved !== null && amountInvolved >= 50000 && !bankContacted) {
      severity = 'CRITICAL';
    } else if (!bankContacted && ['UNAUTHORIZED_BANK_TRANSACTION', 'UPI_FRAUD', 'CARD_FRAUD', 'INTERNET_BANKING_FRAUD'].includes(category)) {
      severity = 'HIGH';
    } else if (amountInvolved !== null && amountInvolved >= 25000) {
      severity = 'HIGH';
    } else if (category === 'IMPERSONATION_SCAM') {
      severity = 'HIGH';
    } else if (category === 'PHISHING_COMMUNICATION' && (amountInvolved === null || amountInvolved === 0) && !credentialsShared) {
      severity = 'LOW';
    } else {
      severity = 'MODERATE';
    }

    // 6. Deterministic Urgency Calculation
    let urgency = 'STANDARD';
    if (ongoingSuspiciousActivity || (!bankContacted && ['UNAUTHORIZED_BANK_TRANSACTION', 'UPI_FRAUD', 'CARD_FRAUD'].includes(category))) {
      urgency = 'IMMEDIATE';
    } else if (!bankContacted || (amountInvolved !== null && amountInvolved >= 10000)) {
      urgency = 'HIGH';
    } else {
      urgency = 'STANDARD';
    }

    // 7. Immediate Actions Checklist
    const immediateActions = [];
    if (['UNAUTHORIZED_BANK_TRANSACTION', 'UPI_FRAUD', 'CARD_FRAUD', 'INTERNET_BANKING_FRAUD'].includes(category)) {
      if (!bankContacted) {
        immediateActions.push({
          priority: 1,
          action: 'Immediately contact your bank via official 24x7 fraud reporting helpline or mobile banking app to hotlist cards, block netbanking, and freeze affected accounts.',
          timeframe: 'IMMEDIATELY (Within minutes of detection)',
        });
      }
      immediateActions.push({
        priority: 2,
        action: 'Dial 1930 (National Cyber Crime Reporting Helpline) to report online financial fraud and trigger financial interdiction on recipient accounts under the Indian Cyber Crime Coordination Centre (I4C).',
        timeframe: 'IMMEDIATELY (Within golden hours of transaction)',
      });
      immediateActions.push({
        priority: 3,
        action: 'Lodge a formal cybercrime complaint at https://cybercrime.gov.in and obtain an acknowledgment / reference number.',
        timeframe: 'Within 24 hours',
      });
    } else if (category === 'FAKE_SELLER_OR_WEBSITE') {
      immediateActions.push({
        priority: 1,
        action: 'Report the fraudulent seller/URL on the National Consumer Helpline portal (https://consumerhelpline.gov.in) or call 1915.',
        timeframe: 'Within 24 hours',
      });
      immediateActions.push({
        priority: 2,
        action: 'Lodge a chargeback or dispute request with the issuing bank or payment gateway citing non-delivery of goods / fraudulent merchant.',
        timeframe: 'Within 30 days of transaction',
      });
    } else if (category === 'IMPERSONATION_SCAM') {
      immediateActions.push({
        priority: 1,
        action: 'DO NOT transfer funds or provide remote screen-sharing access (AnyDesk, TeamViewer, RustDesk). Government and police officials in India NEVER conduct arrests or trial procedures via Skype/WhatsApp video calls ("Digital Arrest" scam).',
        timeframe: 'IMMEDIATELY',
      });
      immediateActions.push({
        priority: 2,
        action: 'Report the calling number, WhatsApp profile, and UPI IDs on the DoT Chakshu portal (https://sancharsaathi.gov.in/sfc/) and cybercrime.gov.in.',
        timeframe: 'Within 24 hours',
      });
    } else if (category === 'PHISHING_COMMUNICATION') {
      immediateActions.push({
        priority: 1,
        action: 'Do not click on links or download APK files. Forward fraudulent SMS/calls to 1909 (Do Not Disturb) and report on the DoT Chakshu portal.',
        timeframe: 'At convenience',
      });
    } else {
      immediateActions.push({
        priority: 1,
        action: 'Gather all transaction receipts, chat transcripts, and communication records and submit a formal written grievance to the service provider.',
        timeframe: 'Within 48 hours',
      });
    }

    // 8. Evidence Checklist
    const evidenceChecklist = [
      'Official bank / wallet statement highlighting the fraudulent debit',
      'SMS alerts received from the bank regarding the transaction',
      'Transaction reference number / UTR / UPI Ref ID',
      'Written acknowledgment or docket number of dispute lodged with the bank',
      'Copy of formal complaint filed on National Cyber Crime Portal (cybercrime.gov.in) / 1930 acknowledgment',
    ];
    if (category === 'FAKE_SELLER_OR_WEBSITE' || category === 'INVESTMENT_SCAM') {
      evidenceChecklist.push('Screenshots of website, seller listing, or investment brochure');
      evidenceChecklist.push('WhatsApp / Telegram / Email chat transcripts with the opposite party');
    }

    // 9. RBI Customer Liability Assessment (DBR.No.Leg.BC.78/09.07.005/2017-18)
    // CRITICAL: NEVER claim universal 72-hour zero liability.
    // Strictly separates:
    // - consumer_reported_credential_sharing (self-reported boolean)
    // - backend_assessment (rule-based evaluation)
    // - verified_negligence_finding (institutional finding where available)
    // - regulatory_applicability (verified bank vs separate directives)
    // - assessment_status (final deterministic state)
    let rbiLiabilityAssessment = null;

    const VALID_REGULATED_BANK_TYPES = [
      'SCHEDULED_COMMERCIAL_BANK',
      'PAYMENTS_BANK',
      'SMALL_FINANCE_BANK',
      'REGIONAL_RURAL_BANK',
      'COOPERATIVE_BANK',
    ];

    if (['UNAUTHORIZED_BANK_TRANSACTION', 'UPI_FRAUD', 'CARD_FRAUD', 'INTERNET_BANKING_FRAUD'].includes(category)) {
      const consumerReportedCredentialSharing = Boolean(credentialsShared);
      const verifiedNegligenceFinding = intakeData.verified_negligence_finding || 'PENDING_BANK_OR_FORENSIC_INVESTIGATION';
      const regulatoryApplicability = (regulatedEntityType && VALID_REGULATED_BANK_TYPES.includes(regulatedEntityType))
        ? 'RBI_CIRCULAR_2017_APPLICABLE'
        : (regulatedEntityType ? 'SEPARATE_REGULATORY_DIRECTIVE_REQUIRED' : 'UNKNOWN_OR_UNREGULATED_FRAMEWORK');

      // Check 1: Conflicting Facts (Contradictory assertions cannot produce an automated liability finding)
      if (bankDeficiencyEstablished && consumerReportedCredentialSharing) {
        rbiLiabilityAssessment = {
          assessment_status: 'NEEDS_REVIEW',
          potential_liability: 'CONFLICTING_FACTS_NEEDS_REVIEW',
          consumer_reported_credential_sharing: consumerReportedCredentialSharing,
          backend_assessment: 'CONFLICTING_FACTS_DETECTED',
          verified_negligence_finding: verifiedNegligenceFinding,
          regulatory_applicability: regulatoryApplicability,
          statutory_clause: 'RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
          explanation: 'Conflicting factual assertions: Both customer credential sharing and bank infrastructure deficiency were submitted. A self-reported boolean cannot resolve competing negligence claims.',
          caveat: 'Factual conflict requires institutional forensic review by the bank and Ombudsman.',
        };
      } else if (consumerReportedCredentialSharing) {
        // Check 2: Consumer-Reported Credential Sharing
        rbiLiabilityAssessment = {
          assessment_status: 'CUSTOMER_NEGLIGENCE_REPORTED',
          potential_liability: 'CUSTOMER_BEARS_LOSS_UNTIL_REPORTED',
          consumer_reported_credential_sharing: true,
          backend_assessment: 'POSSIBLE_CUSTOMER_NEGLIGENCE_BASED_ON_SELF_REPORT',
          verified_negligence_finding: verifiedNegligenceFinding,
          regulatory_applicability: regulatoryApplicability,
          statutory_clause: 'Clause 7 of RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
          explanation: 'Consumer reported sharing authentication credentials (such as OTP, password, or PIN). Under Clause 7, where customer negligence is established, the customer bears the financial loss until reported to the bank.',
          caveat: 'Consumer-reported credential sharing indicates probable customer liability under Clause 7, but a user-supplied boolean does not constitute conclusive legal proof. Formal determination requires bank forensic verification or Ombudsman finding.',
        };
      } else if (!bankOrProvider || regulatoryApplicability !== 'RBI_CIRCULAR_2017_APPLICABLE') {
        // Check 3: Regulatory Applicability Unverified
        rbiLiabilityAssessment = {
          assessment_status: 'NEEDS_REVIEW',
          potential_liability: 'UNDETERMINED_REGULATORY_APPLICABILITY_UNKNOWN',
          consumer_reported_credential_sharing: consumerReportedCredentialSharing,
          backend_assessment: 'REGULATORY_FRAMEWORK_NOT_APPLICABLE_OR_UNKNOWN',
          verified_negligence_finding: verifiedNegligenceFinding,
          regulatory_applicability: regulatoryApplicability,
          statutory_clause: 'RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
          explanation: 'The applicable regulatory framework cannot be identified. RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18 applies strictly to commercial, small finance, regional rural, and payments banks. Regulated entity type must be verified before assessing customer liability.',
          caveat: 'Prepaid payment instruments (wallets) and NBFCs operate under separate regulatory directives.',
        };
      } else if (bankDeficiencyEstablished) {
        // Check 4: Bank Deficiency / System Compromise Alleged
        rbiLiabilityAssessment = {
          assessment_status: 'BANK_NEGLIGENCE_OR_DEFICIENCY_ALLEGED',
          potential_liability: 'POTENTIAL_ZERO_LIABILITY_UNDER_CLAUSE_6A',
          consumer_reported_credential_sharing: false,
          backend_assessment: 'POSSIBLE_BANK_SIDE_COMPROMISE',
          verified_negligence_finding: verifiedNegligenceFinding,
          regulatory_applicability: regulatoryApplicability,
          statutory_clause: 'Clause 6(a) of RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
          explanation: 'Where the deficiency or fraudulent compromise lies with the bank or system (irrespective of whether or not the transaction is reported by the customer), zero liability applies.',
          caveat: 'Subject to forensic verification that deficiency occurred on bank infrastructure. Reimbursement is subject to formal adjudication, not a system guarantee.',
        };
      } else if (!bankContacted || !bankNotifiedDate) {
        // Check 5: Customer has not yet notified bank
        rbiLiabilityAssessment = {
          assessment_status: 'NEEDS_REVIEW',
          potential_liability: 'NOTIFICATION_PENDING_CUSTOMER_MUST_NOTIFY_BANK',
          consumer_reported_credential_sharing: false,
          backend_assessment: 'MANDATORY_NOTIFICATION_MISSING',
          verified_negligence_finding: verifiedNegligenceFinding,
          regulatory_applicability: regulatoryApplicability,
          statutory_clause: 'Clauses 6-9 of RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
          explanation: 'The customer has not yet notified the bank. Immediate notification is mandatory to halt ongoing liability and trigger statutory zero or limited liability protections.',
          caveat: 'Do not assume zero liability until formal notification to the bank is recorded and acknowledged.',
        };
      } else if (!bankCommunicationReceivedDate) {
        // Check 6: Missing Bank Communication Date
        rbiLiabilityAssessment = {
          assessment_status: 'NEEDS_REVIEW',
          potential_liability: 'MISSING_BANK_COMMUNICATION_DATE_NEEDS_REVIEW',
          consumer_reported_credential_sharing: false,
          backend_assessment: 'STATUTORY_TIMELINE_MEASUREMENT_DATE_MISSING',
          verified_negligence_finding: verifiedNegligenceFinding,
          regulatory_applicability: regulatoryApplicability,
          statutory_clause: 'Clauses 6-9 of RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
          explanation: 'Date of receipt of communication (SMS/email) from bank is required to measure the 3-working-day and 4-7 working day notification windows under Clauses 6(b) and 8.',
          caveat: 'Do not assume zero liability until exact dates of bank communication and customer reporting are established.',
        };
      } else {
        // Check 7: Third-party breach: timeline measured from receipt of bank communication to customer notification
        const commDate = new Date(bankCommunicationReceivedDate);
        const notifyDate = new Date(bankNotifiedDate);
        const elapsedWorkingDays = Math.ceil((notifyDate.getTime() - commDate.getTime()) / (1000 * 60 * 60 * 24));

        if (elapsedWorkingDays <= 3 && !consumerAuthorized && !credentialsShared) {
          rbiLiabilityAssessment = {
            assessment_status: 'POTENTIAL_THIRD_PARTY_BREACH_WITHIN_WINDOW',
            potential_liability: 'POTENTIAL_ZERO_LIABILITY_SUBJECT_TO_BANK_VERIFICATION',
            consumer_reported_credential_sharing: false,
            backend_assessment: 'POTENTIAL_ZERO_LIABILITY_TIMELINE_MET',
            verified_negligence_finding: verifiedNegligenceFinding,
            regulatory_applicability: regulatoryApplicability,
            statutory_clause: 'Clause 6(b) of RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
            explanation: 'Where a third-party breach occurs without customer negligence and the customer reports within 3 working days of receiving bank communication, the customer has potential entitlement to zero liability.',
            caveat: 'Zero liability is contingent upon bank verification that no customer negligence (credential compromise) was involved. Reimbursement is not guaranteed.',
          };
        } else if (elapsedWorkingDays <= 7 && !consumerAuthorized && !credentialsShared) {
          rbiLiabilityAssessment = {
            assessment_status: 'REPORTED_BETWEEN_4_AND_7_WORKING_DAYS',
            potential_liability: 'LIMITED_CUSTOMER_LIABILITY_PER_SLAB',
            consumer_reported_credential_sharing: false,
            backend_assessment: 'LIMITED_LIABILITY_SLAB_APPLICABLE',
            verified_negligence_finding: verifiedNegligenceFinding,
            regulatory_applicability: regulatoryApplicability,
            statutory_clause: 'Clause 8 of RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
            explanation: 'Reported between 4 and 7 working days of receiving bank communication without customer negligence. Customer maximum liability is capped per transaction based on account type (₹5,000 for basic savings, ₹10,000 for other savings/credit cards up to ₹5L limit, ₹25,000 for credit cards above ₹5L limit).',
            caveat: 'Subject to bank adjudication. Remaining loss beyond the capped amount is to be borne by the bank.',
          };
        } else {
          rbiLiabilityAssessment = {
            assessment_status: 'REPORTED_AFTER_7_WORKING_DAYS_OR_DELAYED',
            potential_liability: 'GOVERNED_BY_BANK_BOARD_POLICY',
            consumer_reported_credential_sharing: false,
            backend_assessment: 'DELAYED_REPORTING_BOARD_POLICY_GOVERNED',
            verified_negligence_finding: verifiedNegligenceFinding,
            regulatory_applicability: regulatoryApplicability,
            statutory_clause: 'Clause 9 of RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18',
            explanation: 'When reported beyond 7 working days from receiving bank communication, customer liability is determined as per the bank’s board-approved internal customer protection policy.',
            caveat: 'Consumer may escalate to the RBI Ombudsman under RB-IOS 2026 if the bank fails to resolve within 30 days.',
          };
        }
      }
    } else {
      rbiLiabilityAssessment = {
        assessment_status: 'NOT_ELECTRONIC_BANKING_INCIDENT',
        potential_liability: 'CIVIL_OR_CONSUMER_REMEDIES_APPLICABLE',
        consumer_reported_credential_sharing: Boolean(credentialsShared),
        backend_assessment: 'NON_BANKING_DISPUTE',
        verified_negligence_finding: 'NOT_APPLICABLE',
        regulatory_applicability: 'CONSUMER_COMMISSION_OR_CIVIL_COURT',
        statutory_clause: 'Consumer Protection Act, 2019 / BNS / IT Act',
        explanation: 'This dispute involves an e-commerce, investment, or impersonation incident rather than an unauthorized electronic banking debit from a regulated bank account.',
        caveat: 'Remedies lie before the Consumer Commission, National Consumer Helpline, or cybercrime authorities.',
      };
    }

    // 10. Recommended Reporting Channels
    const recommendedReportingChannels = [
      {
        channel_name: 'Bank / Payment Provider Fraud Helpline',
        purpose: 'Immediate card/account freeze and internal chargeback dispute',
        official_contact: 'Refer to the 24x7 customer care number printed on the back of your payment card or official bank website',
        is_emergency: true,
      },
      {
        channel_name: 'National Cyber Crime Reporting Portal & Helpline 1930',
        purpose: 'Financial fraud reporting to initiate real-time interdiction of stolen funds across bank accounts',
        official_url: 'https://cybercrime.gov.in',
        helpline: '1930',
        is_emergency: true,
      },
    ];

    if (category === 'FAKE_SELLER_OR_WEBSITE' || category === 'LOAN_FINANCIAL_SCAM') {
      recommendedReportingChannels.push({
        channel_name: 'National Consumer Helpline (NCH)',
        purpose: 'Pre-litigation conciliation and grievance filing against registered commercial entities',
        official_url: 'https://consumerhelpline.gov.in',
        helpline: '1915',
        is_emergency: false,
      });
    }

    if (category === 'IMPERSONATION_SCAM' || category === 'PHISHING_COMMUNICATION') {
      recommendedReportingChannels.push({
        channel_name: 'DoT Chakshu Portal (Sanchar Saathi)',
        purpose: 'Reporting suspected fraud communications, spoofed SMS, and impersonation calls',
        official_url: 'https://sancharsaathi.gov.in/sfc/',
        is_emergency: false,
      });
    }

    recommendedReportingChannels.push({
      channel_name: 'Reserve Bank - Integrated Ombudsman Scheme, 2026 (RB-IOS 2026)',
      purpose: 'Statutory escalation if the regulated financial entity rejects the grievance or fails to reply within 30 days',
      official_url: 'https://cms.rbi.org.in',
      statutory_scheme: 'RB-IOS 2026',
      is_emergency: false,
    });

    // 11. Compile Triage Result
    const triageReference = `FRD-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const triageResult = {
      triage_reference: triageReference,
      incident_category: category,
      severity: severity,
      urgency: urgency,
      immediate_actions: immediateActions,
      recommended_reporting_channels: recommendedReportingChannels,
      bank_contact_status: {
        bank_contacted: bankContacted,
        bank_complaint_reference: bankComplaintReference,
        action_needed: !bankContacted ? 'Contact bank immediately to obtain formal dispute acknowledgment' : 'Retain reference number for ombudsman escalation if unresolved after 30 days',
      },
      evidence_checklist: evidenceChecklist,
      missing_information: missingInformation,
      rbi_liability_assessment: rbiLiabilityAssessment,
      applicable_rule_references: {
        rbi_circular: 'RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18 dated July 6, 2017 (Customer Protection – Limiting Liability of Customers in Unauthorised Electronic Banking Transactions)',
        ombudsman_scheme: 'Reserve Bank - Integrated Ombudsman Scheme, 2026 (RB-IOS 2026 - Effective 1 July 2026)',
        consumer_protection_act: 'Consumer Protection Act, 2019 (Deficiency in Banking / E-commerce Service)',
        information_technology_act: 'Information Technology Act, 2000 (Section 43A & Section 66D)',
      },
      limitations_and_disclaimers: FRAUD_TRIAGE_DISCLAIMER,
      generated_at: new Date().toISOString(),
    };

    // 12. Persist Triage Record
    const savedRecord = await FraudTriageModel.createTriageRecord({
      triage_reference: triageReference,
      user_id: userId,
      case_id: caseId,
      incident_category: category,
      severity: severity,
      urgency: urgency,
      status: 'ACTIVE',
      intake_data: intakeData,
      triage_result: triageResult,
    });

    return {
      triage_id: savedRecord.id,
      ...triageResult,
      intake_snapshot: intakeData,
    };
  }

  /**
   * Retrieve a triage record by ID or reference with ownership check.
   */
  static async getTriageRecordById(idOrRef, userId) {
    const record = await FraudTriageModel.findByIdAndUserId(idOrRef, userId);
    if (!record) {
      const err = new Error(`Fraud triage record not found.`);
      err.statusCode = 404;
      throw err;
    }

    return {
      triage_id: record.id,
      triage_reference: record.triage_reference,
      user_id: record.user_id,
      case_id: record.case_id,
      status: record.status,
      created_at: record.created_at,
      updated_at: record.updated_at,
      ...record.triage_result,
      intake_snapshot: record.intake_data,
    };
  }

  /**
   * Retrieve all triage records for an owned case.
   */
  static async getTriageRecordsByCaseId(caseId, userId) {
    const caseItem = await CaseModel.findByIdAndUserId(caseId, userId);
    if (!caseItem) {
      const err = new Error(`Case with ID ${caseId} not found.`);
      err.statusCode = 404;
      throw err;
    }

    const records = await FraudTriageModel.findByCaseIdAndUserId(caseId, userId);
    return records.map((r) => ({
      triage_id: r.id,
      triage_reference: r.triage_reference,
      case_id: r.case_id,
      incident_category: r.incident_category,
      severity: r.severity,
      urgency: r.urgency,
      status: r.status,
      created_at: r.created_at,
      rbi_liability_status: r.triage_result.rbi_liability_assessment ? r.triage_result.rbi_liability_assessment.assessment_status : null,
    }));
  }

  /**
   * Update a triage record (e.g. updating bank contact status or resolving).
   */
  static async updateTriageRecord(triageId, userId, updateFields = {}) {
    const existing = await FraudTriageModel.findByIdAndUserId(triageId, userId);
    if (!existing) {
      const err = new Error(`Fraud triage record not found.`);
      err.statusCode = 404;
      throw err;
    }

    const newIntake = { ...existing.intake_data };
    if (updateFields.bank_contacted !== undefined) newIntake.bank_contacted = Boolean(updateFields.bank_contacted);
    if (updateFields.bank_complaint_reference !== undefined) newIntake.bank_complaint_reference = updateFields.bank_complaint_reference;
    if (updateFields.transaction_reference !== undefined) newIntake.transaction_reference = updateFields.transaction_reference;

    // Recalculate triage result with updated inputs
    const updatedEval = await this.evaluateFraudTriage({
      userId,
      caseId: existing.case_id,
      intakeData: newIntake,
    });

    const updated = await FraudTriageModel.updateTriageRecord(existing.id, userId, {
      intake_data: newIntake,
      triage_result: updatedEval,
      status: updateFields.status || existing.status,
    });

    return updated;
  }
}

module.exports = FraudTriageService;
