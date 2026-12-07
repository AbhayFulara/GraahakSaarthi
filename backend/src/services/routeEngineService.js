const RouteCatalogueModel = require('../models/routeCatalogueModel');
const LegalModel = require('../models/legalModel');
const CaseModel = require('../models/caseModel');
const { validateVerificationMetadata } = require('../utils/verificationHelper');

const LEGAL_SAFEGUARDS_DISCLAIMER = Object.freeze({
  nature_of_information: 'This grievance route recommendation is generated deterministically based on statutory provisions and regulator guidelines. It does not constitute formal legal advice.',
  no_filing_guarantee: 'GraahakSaarthi does not officially file complaints on your behalf. Submitting a complaint through an official regulator or ombudsman portal must be completed directly by the consumer or an authorized representative.',
  no_acceptance_guarantee: 'Identification of an applicable authority does not guarantee that the authority or ombudsman will admit or uphold the complaint.',
  statutory_deadlines_vs_followup: 'Recommended escalation timeframes (e.g., 30 days for internal banking grievance before escalating to RBI Ombudsman) represent administrative prerequisite periods and must not be confused with general statutory limitation periods (e.g., 2 years under Section 69 of the Consumer Protection Act, 2019).',
  forum_distinction: 'Complaints to sector regulators (e.g. RBI, IRDAI, TRAI, FSSAI, DGCA) focus on regulatory compliance, while Consumer Commissions (DCDRC/SCDRC/NCDRC) have statutory jurisdiction to award financial compensation, damages, and punitive relief for deficiency in service.',
  pecuniary_jurisdiction_basis: 'Under Sections 34(1), 47(1)(a)(i), and 58(1)(a)(i) of the Consumer Protection Act, 2019 and the 2021 Rules, Consumer Commission pecuniary jurisdiction is determined strictly by the value of goods or services paid as consideration, NOT by the compensation claimed or total relief sought.',
});

/**
 * Authoritative RBI Integrated Ombudsman Scheme version definitions.
 * Models statutory transition: RB-IOS 2021 was replaced on 1 July 2026 by RB-IOS 2026.
 * Official RBI References:
 * - Scheme PDF: https://rbidocs.rbi.org.in/rdocs/content/pdfs/RBIOS2026.pdf
 * - Official FAQ: https://www.rbi.org.in/Scripts/FAQView.aspx?Id=153
 * - Notification / Press Release: https://www.rbi.org.in/commonman/English/Scripts/PressReleases.aspx?Id=3407
 */
const BANKING_OMBUDSMAN_VERSIONS = [
  {
    scheme_code: 'RB_IOS_2026',
    scheme_name: 'Reserve Bank - Integrated Ombudsman Scheme, 2026',
    version_tag: '2026.1',
    publication_date: '2026-05-15',
    effective_from: '2026-07-01',
    effective_to: null,
    verification_status: 'VERIFIED',
    official_source_url: 'https://rbidocs.rbi.org.in/rdocs/content/pdfs/RBIOS2026.pdf',
    supporting_faq_url: 'https://www.rbi.org.in/Scripts/FAQView.aspx?Id=153',
    press_release_url: 'https://www.rbi.org.in/commonman/English/Scripts/PressReleases.aspx?Id=3407',
    source_publisher: 'Reserve Bank of India',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
    compensation_limits: {
      consequential_loss_max_inr: 3000000, // ₹30 Lakhs
      harassment_mental_anguish_max_inr: 300000, // ₹3 Lakhs
      currency: 'INR',
      statutory_clause: 'Clause 15(1) of RB-IOS 2026',
      notes: 'Consequential loss suffered directly up to ₹30 Lakhs; plus up to ₹3 Lakhs for loss of time, expenses, and harassment/mental anguish.',
    },
    maintainability_conditions: {
      prior_provider_contact_required: true,
      waiting_period_days: 30,
      waiting_period_description: 'Complainant must first approach the concerned regulated entity and possess written proof of that complaint. The applicable waiting period is generally 30 days or the longer period specified by RBI, NPCI, or card-network guidelines, where applicable.',
      rejection_exception: 'If an unsatisfactory reply or rejection has already been received from the regulated entity before the waiting period expires, the complainant may approach the Ombudsman without waiting for the full 30-day or longer period.',
      filing_window_days: 90,
      filing_window_description: 'The RBI Ombudsman complaint must generally be filed within 90 days from the date the applicable timeline expires or the date of the last communication from the regulated entity, whichever is later. Distinct from general limitation under Limitation Act 1963 / Section 69 CPA 2019.',
      covered_entities: [
        'Commercial Banks (Public, Private, Foreign, Small Finance, Payment Banks, RRBs)',
        'Scheduled Primary (Urban) Co-operative Banks',
        'Non-Banking Financial Companies (NBFCs) meeting regulatory asset/deposit criteria',
        'Payment System Participants / Operators (NPCI, Card Networks, Pre-paid Wallets)',
        'Credit Information Companies (CICs)',
      ],
      exclusions: [
        'Commercial disputes between regulated entities',
        'Disputes between partners or directors of an entity',
        'Matters pending before a court, tribunal, or arbitrator',
        'Complaints lacking cause of action against the regulated entity',
        'Complaints previously decided on merits by an Ombudsman',
      ],
      transitional_provisions: 'Came into force on 1 July 2026. Governs all complaints received on or after 1 July 2026. The 2021 scheme continues to govern: (1) complaints received before 1 July 2026; (2) appeals arising from decisions under RB-IOS 2021; (3) execution of awards issued under RB-IOS 2021.',
    },
  },
  {
    scheme_code: 'RB_IOS_2021',
    scheme_name: 'Reserve Bank - Integrated Ombudsman Scheme, 2021',
    version_tag: '2021.1',
    publication_date: '2021-11-12',
    effective_from: '2021-11-12',
    effective_to: '2026-06-30',
    verification_status: 'SUPERSEDED',
    official_source_url: 'https://cms.rbi.org.in',
    source_publisher: 'Reserve Bank of India',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
    compensation_limits: {
      consequential_loss_max_inr: 2000000, // ₹20 Lakhs
      harassment_mental_agony_max_inr: 100000, // ₹1 Lakh
      currency: 'INR',
      statutory_clause: 'Clause 15(1) of RB-IOS 2021',
      notes: 'Consequential loss suffered directly up to ₹20 Lakhs; plus up to ₹1 Lakh for loss of time, expenses, and harassment/mental agony.',
    },
    maintainability_conditions: {
      prior_provider_contact_required: true,
      waiting_period_days: 30,
      rejection_exception: 'Permitted earlier if bank sent written rejection',
      filing_window_days: 365,
      covered_entities: ['Scheduled Commercial Banks', 'NBFCs with deposits >= 100Cr', 'Payment System Participants'],
      exclusions: ['Commercial disputes between banks', 'Pending court cases'],
      transitional_provisions: 'Replaced on 1 July 2026 by RB-IOS 2026. Continues to govern: (1) complaints received before 1 July 2026; (2) appeals arising from decisions under RB-IOS 2021; (3) execution of awards issued under RB-IOS 2021.',
    },
  },
];

/**
 * Built-in verified statutory catalogue for India Consumer Sectors.
 * Provides fallback in-memory route definitions and authoritative statutory grounding.
 */
const VERIFIED_SECTOR_CATALOGUE = [
  {
    route_code: 'ROUTE_BANKING_UNAUTHORISED_TXN',
    sector_code: 'BANKING',
    issue_category_code: 'UNAUTHORISED_TRANSACTION',
    primary_authority_name: 'Bank Principal Nodal Officer / Internal Grievance Cell',
    primary_authority_type: 'SERVICE_PROVIDER_GRIEVANCE',
    route_rationale: 'Under RBI Customer Protection Circular (DBR.No.Leg.BC.78/09.07.005/2017-18), zero liability applies if fraud is reported within 3 working days. Bank must be given 30 days to resolve before ombudsman escalation.',
    first_recommended_action: 'Immediately notify the bank via official customer care, lodge written dispute with Transaction Dispute Form (TDF), and obtain an acknowledgement / dispute reference number.',
    escalation_path: [
      { step: 1, authority: 'Bank Customer Service / Branch Manager', timeframe_days: 7, action: 'Lodge formal complaint and request temporary credit/shadow reversal' },
      { step: 2, authority: 'Bank Principal Nodal Officer (PNO)', timeframe_days: 23, action: 'Escalate if no resolution received within 7-10 days' },
      { step: 3, authority: 'Reserve Bank of India (RBI) Integrated Ombudsman', timeframe_days: 30, action: 'File complaint on CMS portal (cms.rbi.org.in) after 30 days of bank complaint or on rejection' },
      { step: 4, authority: 'District Consumer Disputes Redressal Commission (DCDRC)', timeframe_days: null, action: 'File consumer complaint under Consumer Protection Act 2019 if deficiency in service caused financial loss' },
    ],
    required_evidence_checklist: [
      'Account statement showing unauthorized debit',
      'SMS / Email notification timestamp from bank',
      'Copy of formal dispute / TDF submitted to bank with acknowledgment',
      'Cyber crime complaint acknowledgment (cybercrime.gov.in / 1930) if applicable',
      'Proof of SIM ownership and physical device custody at time of transaction',
    ],
    official_source_references: [
      { title: 'Reserve Bank - Integrated Ombudsman Scheme, 2026 (Scheme PDF)', url: 'https://rbidocs.rbi.org.in/rdocs/content/pdfs/RBIOS2026.pdf', authority: 'Reserve Bank of India' },
      { title: 'Reserve Bank - Integrated Ombudsman Scheme, 2026 FAQ (No. 153)', url: 'https://www.rbi.org.in/Scripts/FAQView.aspx?Id=153', authority: 'Reserve Bank of India' },
      { title: 'RBI Press Release No. 2026-2027/3407', url: 'https://www.rbi.org.in/commonman/English/Scripts/PressReleases.aspx?Id=3407', authority: 'Reserve Bank of India' },
      { title: 'RBI Customer Protection – Limiting Liability in Unauthorised Electronic Banking Transactions', url: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11040', authority: 'Reserve Bank of India' },
      { title: 'Reserve Bank - Integrated Ombudsman Scheme, 2021 (Historical)', url: 'https://cms.rbi.org.in', authority: 'Reserve Bank of India' },
    ],
    verification_status: 'VERIFIED',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
  },
  {
    route_code: 'ROUTE_INSURANCE_CLAIM_REJECTION',
    sector_code: 'INSURANCE',
    issue_category_code: 'CLAIM_REJECTION',
    primary_authority_name: 'Insurer Grievance Redressal Officer (GRO)',
    primary_authority_type: 'SERVICE_PROVIDER_GRIEVANCE',
    route_rationale: 'Under IRDAI (Protection of Policyholders\' Interests and Allied Matters of Insurers) Regulations, 2024, the insurer must resolve grievances within 15 days. If rejected or unresolved after 30 days, Insurance Ombudsman has jurisdiction under Rule 17(3) of Insurance Ombudsman Rules 2017 for awards up to ₹30 Lakhs.',
    first_recommended_action: 'Submit a formal written appeal to the Insurer Grievance Redressal Officer quoting policy number, claim number, and grounds rebutting the rejection letter.',
    escalation_path: [
      { step: 1, authority: 'Insurer Grievance Redressal Officer (GRO)', timeframe_days: 15, action: 'Submit written representation against claim repudiation (15-day resolution window under 2024 IRDAI Regs)' },
      { step: 2, authority: 'IRDAI Bima Bharosa Portal', timeframe_days: 15, action: 'Register complaint on bimabharosa.irdai.gov.in (Toll-Free 155255 / 1800 4254 732)' },
      { step: 3, authority: 'Insurance Ombudsman', timeframe_days: 30, action: 'File complaint with territorial Insurance Ombudsman under Insurance Ombudsman Rules 2017 (ciobims.co.in) within 1 year of insurer response' },
      { step: 4, authority: 'District Consumer Disputes Redressal Commission (DCDRC)', timeframe_days: null, action: 'File formal consumer complaint claiming policy payout plus interest and compensation for harassment under CPA 2019' },
    ],
    required_evidence_checklist: [
      'Original insurance policy schedule and terms & conditions booklet',
      'Formal Claim Repudiation / Rejection letter from insurer with specific clause citations',
      'Hospital discharge summary, diagnostic reports, and final bill (for health insurance)',
      'FIR, surveyor report, and repair estimate (for motor/property insurance)',
      'Copy of all written correspondence with the insurance company',
    ],
    official_source_references: [
      { title: 'Insurance Ombudsman Rules, 2017 (as amended 2021, Rule 17(3))', url: 'https://www.ciobims.co.in', authority: 'Council for Insurance Ombudsmen' },
      { title: 'IRDAI (Protection of Policyholders\' Interests and Allied Matters of Insurers) Regulations, 2024', url: 'https://irdai.gov.in', authority: 'Insurance Regulatory and Development Authority of India' },
      { title: 'IRDAI (Protection of Policyholders\' Interests) Regulations, 2017 (Historical - Repealed 2024)', url: 'https://irdai.gov.in', authority: 'Insurance Regulatory and Development Authority of India' },
    ],
    verification_status: 'VERIFIED',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
  },
  {
    route_code: 'ROUTE_TELECOM_SERVICE_DEFICIENCY',
    sector_code: 'TELECOM',
    issue_category_code: 'DEFICIENT_SERVICE',
    primary_authority_name: 'Telecom Service Provider Complaint Centre & Nodal Officer',
    primary_authority_type: 'SERVICE_PROVIDER_GRIEVANCE',
    route_rationale: 'Under TRAI Telecom Consumers Protection and Redressal of Grievances Regulations, subscribers must escalate from Complaint Centre to Nodal Officer, then to Appellate Authority within the TSP.',
    first_recommended_action: 'Register complaint with TSP Customer Care / Complaint Centre, secure docket number, and request resolution within TRAI prescribed benchmarks.',
    escalation_path: [
      { step: 1, authority: 'TSP Complaint Centre (Call Centre)', timeframe_days: 3, action: 'Register complaint and obtain Unique Docket Number' },
      { step: 2, authority: 'TSP Nodal Officer', timeframe_days: 10, action: 'Appeal to Nodal Officer citing unresolved Docket Number' },
      { step: 3, authority: 'TSP Appellate Authority', timeframe_days: 30, action: 'File appeal with Appellate Authority within 30 days of Nodal Officer decision' },
      { step: 4, authority: 'Consumer Commission (DCDRC) / DoT PG Portal', timeframe_days: null, action: 'File consumer complaint for financial damages or lodge grievance on CPGRAMS / DoT portal' },
    ],
    required_evidence_checklist: [
      'Customer Relationship Form / Subscription proof showing mobile/broadband number',
      'Unique Docket Number(s) issued by TSP customer care',
      'Billing statements showing wrongful debits or disputed charges',
      'Speed-test / Network outage logs with timestamps',
      'Written correspondence with TSP Nodal Officer',
    ],
    official_source_references: [
      { title: 'TRAI Telecom Consumers Protection and Redressal of Grievances Regulations, 2007', url: 'https://www.trai.gov.in', authority: 'Telecom Regulatory Authority of India' },
    ],
    verification_status: 'VERIFIED',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
  },
  {
    route_code: 'ROUTE_REAL_ESTATE_DELAYED_POSSESSION',
    sector_code: 'REAL_ESTATE',
    issue_category_code: 'DELAYED_POSSESSION',
    primary_authority_name: 'State Real Estate Regulatory Authority (RERA)',
    primary_authority_type: 'SECTOR_REGULATOR',
    route_rationale: 'Under Section 18 of RERA Act, 2016, if promoter fails to give possession according to agreement, allottee is entitled to refund with interest, or monthly delay interest until possession. Parallel jurisdiction in Consumer Commission upheld by Supreme Court.',
    first_recommended_action: 'Issue formal legal notice to promoter demanding compliance with Agreement for Sale, specifying delayed period interest as prescribed under RERA Rules.',
    escalation_path: [
      { step: 1, authority: 'Promoter / Developer Grievance Officer', timeframe_days: 15, action: 'Serve formal demand notice for delay interest or refund' },
      { step: 2, authority: 'State RERA Authority / Adjudicating Officer', timeframe_days: 60, action: 'File complaint in Form M / Form N on State RERA web portal' },
      { step: 3, authority: 'Real Estate Appellate Tribunal (REAT)', timeframe_days: 60, action: 'Appeal against RERA Authority order within 60 days' },
      { step: 4, authority: 'Consumer Commission (DCDRC/SCDRC/NCDRC)', timeframe_days: null, action: 'Alternative remedy under Consumer Protection Act 2019 for refund, interest, and compensation' },
    ],
    required_evidence_checklist: [
      'Registered Agreement for Sale / Builder-Buyer Agreement specifying possession date',
      'All payment receipts, demand letters, and bank account debit proofs',
      'Allotment letter and project brochure',
      'State RERA project registration certificate and project completion deadline record',
      'Written correspondence regarding construction delay and notices sent to builder',
    ],
    official_source_references: [
      { title: 'Real Estate (Regulation and Development) Act, 2016', url: 'https://mohua.gov.in', authority: 'Ministry of Housing and Urban Affairs' },
    ],
    verification_status: 'VERIFIED',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
  },
  {
    route_code: 'ROUTE_FOOD_ADULTERATION_SAFETY',
    sector_code: 'FOOD',
    issue_category_code: 'ADULTERATED_FOOD',
    primary_authority_name: 'Designated Officer / Food Safety Officer (FSSAI)',
    primary_authority_type: 'SECTOR_REGULATOR',
    route_rationale: 'Under Food Safety and Standards Act, 2006, complaints of unsafe, adulterated, or misbranded food are handled by FSSAI Designated Officers for sampling and penalties, while Consumer Commission awards injury compensation.',
    first_recommended_action: 'Preserve food item, packaging, batch number, and purchase receipt. File online report on FSSAI FoSCoS Consumer Grievance Portal.',
    escalation_path: [
      { step: 1, authority: 'Seller / Restaurant Grievance Contact', timeframe_days: 2, action: 'Report defective/contaminated food and retain sample securely' },
      { step: 2, authority: 'FSSAI Consumer Grievance Portal (FoSCoS)', timeframe_days: 15, action: 'Lodge formal safety complaint on foscos.fssai.gov.in (Toll-Free 1800 112 100)' },
      { step: 3, authority: 'District Food Safety Officer / Public Health Lab', timeframe_days: 30, action: 'Request laboratory testing of retained sample' },
      { step: 4, authority: 'District Consumer Disputes Redressal Commission (DCDRC)', timeframe_days: null, action: 'File consumer case claiming medical expenses, compensation for illness/injury, and product liability' },
    ],
    required_evidence_checklist: [
      'Original purchase receipt / tax invoice / delivery app order record',
      'Photographs and video evidence of contaminated food and sealed packaging',
      'Packaging containing FSSAI license number, batch/lot number, and expiry date',
      'Medical consultation slip, prescription, and pharmacy bill if food poisoning occurred',
    ],
    official_source_references: [
      { title: 'Food Safety and Standards Act, 2006', url: 'https://www.fssai.gov.in', authority: 'Food Safety and Standards Authority of India' },
    ],
    verification_status: 'VERIFIED',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
  },
  {
    route_code: 'ROUTE_AIR_TRAVEL_CANCEL_REFUND',
    sector_code: 'AIR_TRAVEL',
    issue_category_code: 'FLIGHT_CANCELLATION_REFUND',
    primary_authority_name: 'Airline Nodal Grievance Officer',
    primary_authority_type: 'SERVICE_PROVIDER_GRIEVANCE',
    route_rationale: 'Under DGCA Civil Aviation Requirements (CAR Section 3, Series M, Part IV), passengers are entitled to immediate refund or alternate flight, plus statutory compensation for cancellations without mandatory prior notice.',
    first_recommended_action: 'Submit refund and statutory compensation request to airline customer care referencing PNR and ticket number.',
    escalation_path: [
      { step: 1, authority: 'Airline Customer Care / Airport Duty Manager', timeframe_days: 7, action: 'Request refund / compensation under DGCA Passenger Charter' },
      { step: 2, authority: 'Airline Appellate Authority / Nodal Officer', timeframe_days: 14, action: 'Escalate to Airline Nodal Officer if unresolved' },
      { step: 3, authority: 'Ministry of Civil Aviation AirSewa Portal', timeframe_days: 30, action: 'File grievance on airsewa.gov.in with PNR and airline response' },
      { step: 4, authority: 'Consumer Commission (DCDRC)', timeframe_days: null, action: 'File complaint for deficient service, lost connecting flights, and mental harassment' },
    ],
    required_evidence_checklist: [
      'E-ticket with PNR number and payment receipt',
      'Cancellation SMS / email notification timestamp from airline',
      'Boarding pass (if denied boarding occurred at gate)',
      'Receipts of consequential expenses (hotel, alternate transport, meals) caused by cancellation',
    ],
    official_source_references: [
      { title: 'DGCA Civil Aviation Requirements – Facilities to be provided to passengers by airlines due to denied boarding, cancellation of flights and delays', url: 'https://www.dgca.gov.in', authority: 'Directorate General of Civil Aviation' },
    ],
    verification_status: 'VERIFIED',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
  },
  {
    route_code: 'ROUTE_ECOMMERCE_DEFECTIVE_PRODUCT',
    sector_code: 'ECOMMERCE',
    issue_category_code: 'DEFECTIVE_PRODUCT',
    primary_authority_name: 'E-Commerce Marketplace Grievance Officer',
    primary_authority_type: 'SERVICE_PROVIDER_GRIEVANCE',
    route_rationale: 'Under Consumer Protection (E-Commerce) Rules, 2020, marketplace entities must appoint a resident Grievance Officer and acknowledge consumer grievances within 48 hours and resolve within 1 month.',
    first_recommended_action: 'Initiate return/replacement on platform within return window; if rejected or closed unfairly, send formal email to designated Grievance Officer.',
    escalation_path: [
      { step: 1, authority: 'Platform Customer Care Support', timeframe_days: 3, action: 'Request return / refund through order dashboard' },
      { step: 2, authority: 'Platform Designated Grievance Officer', timeframe_days: 15, action: 'Submit formal grievance under Consumer Protection (E-Commerce) Rules, 2020' },
      { step: 3, authority: 'National Consumer Helpline (NCH / INGRAM)', timeframe_days: 30, action: 'Lodge complaint via consumerhelpline.gov.in (Toll-Free 1915 / NCH App)' },
      { step: 4, authority: 'District Consumer Disputes Redressal Commission (DCDRC)', timeframe_days: null, action: 'File consumer complaint on e-Daakhil portal (edaakhil.nic.in) against seller and marketplace' },
    ],
    required_evidence_checklist: [
      'Order invoice / tax invoice containing GSTIN, seller name, and product serial number',
      'Unboxing video or clear high-resolution photographs showing defect upon delivery',
      'Screenshots of product description page showing return policy and seller claims',
      'Chat transcript and email threads with customer care refusing return or replacement',
    ],
    official_source_references: [
      { title: 'Consumer Protection (E-Commerce) Rules, 2020', url: 'https://consumeraffairs.nic.in', authority: 'Ministry of Consumer Affairs, Food and Public Distribution' },
      { title: 'National Consumer Helpline Portal', url: 'https://consumerhelpline.gov.in', authority: 'Department of Consumer Affairs' },
    ],
    verification_status: 'VERIFIED',
    verified_by: '1',
    verified_at: '2026-11-14T18:30:00.000Z',
  },
];

/**
 * Service Layer for India Consumer Route Engine.
 *
 * Guarantees:
 * - Deterministic, rule-based routing based on structured input.
 * - Authenticates and validates case ownership when case_id is supplied.
 * - Prevents cross-tenant IDOR access.
 * - Never invents legal paths: returns ROUTE_REQUIRES_REVIEW for unknown inputs.
 * - Attaches official verified statutory rule versions from legal database.
 */
class RouteEngineService {
  /**
   * Evaluate consumer grievance route based on structured inputs.
   *
   * @param {object} params
   * @param {string} params.sectorCode
   * @param {string} params.issueCategoryCode
   * @param {string} [params.jurisdiction='INDIA']
   * @param {string|number} [params.caseId=null]
   * @param {string|number} [params.userId=null]
   */
  static async evaluateRoute({
    sectorCode,
    issueCategoryCode,
    jurisdiction = 'INDIA',
    caseId = null,
    userId = null,
    causeOfActionDate = null,
    asOfDate = null,
    complaintReceivedDate = null,
    isAppealOf2021Decision = false,
    isExecutionOf2021Award = false,
  }) {
    // 1. Case Ownership Verification (when caseId is provided)
    let caseItem = null;
    if (caseId) {
      if (!userId) {
        const authError = new Error('Authentication required to contextualize routing against an existing case.');
        authError.statusCode = 401;
        throw authError;
      }

      caseItem = await CaseModel.findByIdAndUserId(caseId, userId);
      if (!caseItem) {
        const notFoundError = new Error(`Case with ID ${caseId} not found.`);
        notFoundError.statusCode = 404;
        throw notFoundError;
      }
    }

    const normSector = sectorCode.trim().toUpperCase();
    const normIssue = issueCategoryCode.trim().toUpperCase();

    // 2. Query Route from database model or built-in verified catalogue
    let matchedRoute = await RouteCatalogueModel.findRouteBySectorAndIssue(normSector, normIssue);

    if (!matchedRoute) {
      matchedRoute = VERIFIED_SECTOR_CATALOGUE.find(
        (r) => r.sector_code === normSector && r.issue_category_code === normIssue
      );
    }

    // 3. Fallback for unverified or unsupported routes
    if (matchedRoute) {
      const vCheck = validateVerificationMetadata(matchedRoute);
      if (!vCheck.isValid || !vCheck.isVerified) {
        matchedRoute = {
          ...matchedRoute,
          verification_status: 'DRAFT_UNVERIFIED',
          verified_by: null,
          verified_at: null,
        };
      }
    }

    if (!matchedRoute || matchedRoute.verification_status !== 'VERIFIED') {
      return {
        status: 'ROUTE_REQUIRES_REVIEW',
        identified_sector: normSector,
        identified_issue: normIssue,
        message: 'No verified statutory consumer grievance route exists for this specific combination. The dispute requires legal or manual review before routing.',
        applicable_authority: null,
        route_rationale: null,
        recommended_first_action: null,
        escalation_path: [],
        required_evidence_checklist: [],
        applicable_verified_rules: [],
        official_source_references: [],
        case_context: caseItem ? { id: String(caseItem.id), title: caseItem.title, status: caseItem.status } : null,
        disclaimers: LEGAL_SAFEGUARDS_DISCLAIMER,
      };
    }

    // 4. Fetch current verified legal rule versions applicable to this sector and issue
    let applicableRules = [];
    try {
      applicableRules = await LegalModel.findCurrentVersions({
        sector: normSector,
        issue_category: normIssue,
      });
    } catch (e) {
      // In isolated testing or offline mode without legal DB
      applicableRules = [];
    }

    // 5. Attach scheme-specific details & maintainability prerequisites
    let applicableScheme = null;
    let maintainabilityPrerequisites = null;

    if (normSector === 'BANKING') {
      applicableScheme = this.resolveBankingOmbudsmanScheme({
        asOfDate,
        causeOfActionDate,
        complaintReceivedDate: complaintReceivedDate || asOfDate || (new Date().toISOString().slice(0, 10)),
        isAppealOf2021Decision,
        isExecutionOf2021Award,
        disputeDate: causeOfActionDate,
      });
      maintainabilityPrerequisites = applicableScheme.maintainability_conditions;
    } else if (normSector === 'INSURANCE') {
      applicableScheme = {
        scheme_code: 'INSURANCE_OMBUDSMAN_RULES_2017',
        scheme_name: 'Insurance Ombudsman Rules, 2017 (as amended 2021)',
        version_tag: '2021.1',
        publication_date: '2021-05-18',
        effective_from: '2021-05-18',
        effective_to: null,
        verification_status: 'VERIFIED',
        official_source_url: 'https://www.ciobims.co.in',
        source_publisher: 'Council for Insurance Ombudsmen / Ministry of Finance',
        verified_by: '1',
        verified_at: '2026-11-14T18:30:00.000Z',
        compensation_limits: {
          award_max_inr: 3000000, // ₹30 Lakhs
          currency: 'INR',
          statutory_clause: 'Rule 17(3) of Insurance Ombudsman Rules, 2017 (as amended 2021 via G.S.R. 336(E))',
          notes: 'Award shall not exceed ₹30 Lakhs (including interest and expenses).',
        },
        maintainability_conditions: {
          prior_provider_contact_required: true,
          insurer_resolution_window_days: 15,
          statutory_source: 'Schedule II, Regulation 11 of IRDAI (Protection of Policyholders\' Interests and Allied Matters of Insurers) Regulations, 2024',
          historical_statutory_source: 'Regulation 8(1) of IRDAI (Protection of Policyholders\' Interests) Regulations, 2017 (repealed 20 March 2024)',
          ombudsman_waiting_days: 30,
          ombudsman_source: 'Rule 14(3)(a) of Insurance Ombudsman Rules, 2017',
          filing_window_years: 1,
          filing_window_source: 'Rule 14(3)(b) of Insurance Ombudsman Rules, 2017',
          exclusions: ['Claims exceeding ₹30 Lakhs (must approach Consumer Commission)', 'Matters pending before court or arbitration'],
        },
      };
      maintainabilityPrerequisites = applicableScheme.maintainability_conditions;
    }

    // 6. Return structured routing result
    return {
      status: 'ROUTE_IDENTIFIED',
      route_code: matchedRoute.route_code,
      identified_sector: matchedRoute.sector_code,
      identified_issue: matchedRoute.issue_category_code,
      applicable_authority: {
        name: matchedRoute.primary_authority_name,
        type: matchedRoute.primary_authority_type,
      },
      route_rationale: matchedRoute.route_rationale,
      recommended_first_action: matchedRoute.first_recommended_action,
      escalation_path: matchedRoute.escalation_path,
      required_evidence_checklist: matchedRoute.required_evidence_checklist,
      applicable_scheme: applicableScheme,
      maintainability_conditions: maintainabilityPrerequisites,
      applicable_verified_rules: applicableRules,
      official_source_references: matchedRoute.official_source_references,
      verification_status: matchedRoute.verification_status,
      case_context: caseItem ? { id: String(caseItem.id), title: caseItem.title, status: caseItem.status } : null,
      disclaimers: LEGAL_SAFEGUARDS_DISCLAIMER,
    };
  }

  /**
   * Retrieve catalogue summary of supported sectors and grievance categories.
   */
  static async getCatalogue() {
    let routes = await RouteCatalogueModel.findAllRoutes({ verification_status: 'VERIFIED' });
    if (!routes || routes.length === 0) {
      routes = VERIFIED_SECTOR_CATALOGUE;
    }

    // Group catalogue by sector
    const sectorsMap = new Map();
    for (const r of routes) {
      if (!sectorsMap.has(r.sector_code)) {
        sectorsMap.set(r.sector_code, {
          sector_code: r.sector_code,
          issues_supported: [],
        });
      }
      sectorsMap.get(r.sector_code).issues_supported.push({
        issue_category_code: r.issue_category_code,
        primary_authority: r.primary_authority_name,
        authority_type: r.primary_authority_type,
        route_code: r.route_code,
      });
    }

    return Array.from(sectorsMap.values());
  }

  /**
   * Determine the appropriate Consumer Disputes Redressal Commission forum based strictly on the
   * value of goods or services paid as consideration (Sections 34(1), 47(1)(a)(i), 58(1)(a)(i) CPA 2019
   * read with Consumer Protection (Jurisdiction of Commissions) Rules, 2021).
   *
   * @param {number|string|null} considerationAmount - Value of goods/services paid as consideration in INR
   */
  static determineConsumerCommissionForum(considerationAmount) {
    const basis = 'VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION';
    const statutoryReference = 'CPA 2019 Sections 34(1), 47(1)(a)(i), 58(1)(a)(i) read with Consumer Protection (Jurisdiction of Commissions) Rules, 2021';

    if (considerationAmount === null || considerationAmount === undefined || isNaN(Number(considerationAmount))) {
      return {
        forum: 'District Consumer Disputes Redressal Commission (DCDRC)',
        tier: 'DISTRICT',
        pecuniary_basis: basis,
        statutory_reference: statutoryReference,
        note: 'Defaulted to District Commission. Forum jurisdiction is governed strictly by the value of goods or services paid as consideration, NOT compensation or damages claimed.',
      };
    }

    const val = Number(considerationAmount);
    if (val <= 5000000) {
      return {
        forum: 'District Consumer Disputes Redressal Commission (DCDRC)',
        tier: 'DISTRICT',
        pecuniary_basis: basis,
        max_consideration_inr: 5000000,
        statutory_reference: statutoryReference,
        note: 'District Commission has jurisdiction where value of goods or services paid as consideration does not exceed ₹50,00,000.',
      };
    } else if (val <= 20000000) {
      return {
        forum: 'State Consumer Disputes Redressal Commission (SCDRC)',
        tier: 'STATE',
        pecuniary_basis: basis,
        min_consideration_inr: 5000001,
        max_consideration_inr: 20000000,
        statutory_reference: statutoryReference,
        note: 'State Commission has jurisdiction where value of goods or services paid as consideration exceeds ₹50,00,000 but does not exceed ₹2,00,00,000.',
      };
    } else {
      return {
        forum: 'National Consumer Disputes Redressal Commission (NCDRC)',
        tier: 'NATIONAL',
        pecuniary_basis: basis,
        min_consideration_inr: 20000001,
        statutory_reference: statutoryReference,
        note: 'National Commission has jurisdiction where value of goods or services paid as consideration exceeds ₹2,00,00,000.',
      };
    }
  }

  /**
   * Resolve applicable RBI Ombudsman scheme based on official transitional provisions.
   * RB-IOS 2026 came into force on 1 July 2026, replacing RB-IOS 2021.
   * Official RBI References:
   * - Scheme PDF: https://rbidocs.rbi.org.in/rdocs/content/pdfs/RBIOS2026.pdf
   * - FAQ No. 153: https://www.rbi.org.in/Scripts/FAQView.aspx?Id=153
   * - Press Release: https://www.rbi.org.in/commonman/English/Scripts/PressReleases.aspx?Id=3407
   *
   * Transitional Rules:
   * 1. Appeals arising from decisions under RB-IOS 2021 remain under RB-IOS 2021.
   * 2. Execution of awards issued under RB-IOS 2021 remain under RB-IOS 2021.
   * 3. Complaints received prior to 1 July 2026 remain under RB-IOS 2021.
   * 4. All complaints received on or after 1 July 2026 are governed by RB-IOS 2026,
   *    even if the underlying consumer dispute arose prior to 1 July 2026.
   *
   * @param {string|object|null} optionsOrDate - ISO date string or transitional options object
   */
  static resolveBankingOmbudsmanScheme(optionsOrDate = null) {
    let scheme = null;
    if (!optionsOrDate) {
      scheme = BANKING_OMBUDSMAN_VERSIONS[0]; // RB-IOS 2026 (Current verified)
    } else if (typeof optionsOrDate === 'object') {
      const {
        complaintReceivedDate = null,
        complaintFilingDate = null,
        isAppealOf2021Decision = false,
        isExecutionOf2021Award = false,
        asOfDate = null,
      } = optionsOrDate;

      // Transitional Rule 1: Appeals from decisions under RB-IOS 2021
      if (isAppealOf2021Decision) {
        scheme = BANKING_OMBUDSMAN_VERSIONS[1]; // RB-IOS 2021
      } else if (isExecutionOf2021Award) {
        // Transitional Rule 2: Execution of awards issued under RB-IOS 2021
        scheme = BANKING_OMBUDSMAN_VERSIONS[1]; // RB-IOS 2021
      } else {
        // Transitional Rule 3 & 4: Date complaint is received by Ombudsman
        const effectiveComplaintDate = complaintReceivedDate || complaintFilingDate;
        if (effectiveComplaintDate) {
          if (effectiveComplaintDate < '2026-07-01') {
            scheme = BANKING_OMBUDSMAN_VERSIONS[1]; // RB-IOS 2021
          } else {
            scheme = BANKING_OMBUDSMAN_VERSIONS[0]; // RB-IOS 2026
          }
        } else {
          // Fallback: evaluate on asOfDate or current date
          const targetDate = asOfDate || new Date().toISOString().slice(0, 10);
          if (targetDate >= '2026-07-01') {
            scheme = BANKING_OMBUDSMAN_VERSIONS[0]; // RB-IOS 2026
          } else {
            scheme = BANKING_OMBUDSMAN_VERSIONS[1]; // RB-IOS 2021
          }
        }
      }
    } else {
      // Direct string date
      const targetDate = String(optionsOrDate);
      if (targetDate >= '2026-07-01') {
        scheme = BANKING_OMBUDSMAN_VERSIONS[0];
      } else {
        scheme = BANKING_OMBUDSMAN_VERSIONS[1];
      }
    }

    // Strict verification metadata enforcement:
    // Built-in fallback records cannot silently become VERIFIED without genuine verification metadata
    if (scheme) {
      const vCheck = validateVerificationMetadata(scheme);
      if (!vCheck.isValid || !vCheck.isVerified) {
        return {
          ...scheme,
          verification_status: 'DRAFT_UNVERIFIED',
          verified_by: null,
          verified_at: null,
        };
      }
    }

    return scheme;
  }
}

RouteEngineService.BANKING_OMBUDSMAN_VERSIONS = BANKING_OMBUDSMAN_VERSIONS;
RouteEngineService.VERIFIED_SECTOR_CATALOGUE = VERIFIED_SECTOR_CATALOGUE;
RouteEngineService.LEGAL_SAFEGUARDS_DISCLAIMER = LEGAL_SAFEGUARDS_DISCLAIMER;

module.exports = RouteEngineService;
