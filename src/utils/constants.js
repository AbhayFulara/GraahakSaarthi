export const BRAND = {
  name: 'GraahakSaarthi',
  tagline: 'Shikayat Se Samadhan Tak.',
};

export const MVP_ISSUE_CATEGORIES = [
  {
    id: 'ecommerce_dispute',
    label: 'E-Commerce Dispute',
    description: 'Order cancellations, platform billing, marketplace seller disputes, or unfair return denials.',
  },
  {
    id: 'defective_damaged_incorrect',
    label: 'Defective, Damaged or Incorrect Product',
    description: 'Received broken, faulty, counterfeit, or wrong items different from what was ordered.',
  },
  {
    id: 'refund_replacement',
    label: 'Refund & Replacement Problem',
    description: 'Delayed refunds, rejected returns within policy window, or unfulfilled replacement promises.',
  },
  {
    id: 'delivery_issue',
    label: 'Delivery-Related Issue',
    description: 'Non-delivery, fake delivery status, extreme delays, or courier tampering.',
  },
  {
    id: 'warranty_rejection',
    label: 'Warranty Rejection',
    description: 'Refusal of valid warranty repair/replacement or unfair service centre excuses.',
  },
  {
    id: 'misleading_description',
    label: 'Misleading Product Description',
    description: 'Product specifications, quantity, features, or pricing advertised misleadingly.',
  },
  {
    id: 'poor_service',
    label: 'Poor Service Delivery',
    description: 'Deficient installation, telecom, subscription, repair, or customer service.',
  },
  {
    id: 'unfair_charges',
    label: 'Unfair Charges',
    description: 'Hidden fees, unauthorized deductions, dark patterns, or overcharging beyond MRP.',
  },
];

export const SECTOR_OPTIONS = [
  { value: 'ECOMMERCE', label: 'E-Commerce & Online Marketplaces' },
  { value: 'BANKING', label: 'Banking & Digital Payments (RBI)' },
  { value: 'INSURANCE', label: 'Insurance (IRDAI / Ombudsman)' },
  { value: 'TELECOM', label: 'Telecom & Broadband (TRAI)' },
  { value: 'REAL_ESTATE', label: 'Real Estate & Housing (RERA)' },
  { value: 'FOOD', label: 'Food Safety & Quality (FSSAI)' },
  { value: 'AIR_TRAVEL', label: 'Airlines & Air Travel (DGCA)' },
  { value: 'GENERAL', label: 'General Consumer Goods & Services' },
];

export const ROUTE_ISSUE_OPTIONS = {
  ECOMMERCE: [
    { value: 'DEFECTIVE_PRODUCT', label: 'Defective / Damaged Product' },
    { value: 'DELAYED_DELIVERY', label: 'Delayed or Non-Delivery' },
    { value: 'UNFAIR_TRADE_PRACTICE', label: 'Unfair Trade Practice / Return Denial' },
  ],
  BANKING: [
    { value: 'UNAUTHORISED_TRANSACTION', label: 'Unauthorised Electronic Transaction' },
    { value: 'FAILED_TRANSACTION', label: 'Failed Transaction / Refund Not Credited' },
    { value: 'DEFICIENCY_IN_SERVICE', label: 'Deficiency in Banking Service' },
  ],
  INSURANCE: [
    { value: 'CLAIM_REJECTION', label: 'Claim Rejection / Repudiation' },
    { value: 'DEFICIENCY_IN_SERVICE', label: 'Policy / Service Deficiency' },
  ],
  TELECOM: [{ value: 'DEFICIENT_SERVICE', label: 'Telecom / Broadband Deficiency' }],
  REAL_ESTATE: [{ value: 'DELAYED_POSSESSION', label: 'Delayed Possession / Builder Default' }],
  FOOD: [{ value: 'ADULTERATED_FOOD', label: 'Adulterated or Unsafe Food' }],
  AIR_TRAVEL: [{ value: 'FLIGHT_CANCELLATION_REFUND', label: 'Flight Cancellation / Refund' }],
  GENERAL: [{ value: 'ALL', label: 'General Consumer Dispute' }],
};

export const FRAUD_INCIDENT_CATEGORIES = [
  { value: 'UNAUTHORIZED_BANK_TRANSACTION', label: 'Unauthorized Bank Account Debit' },
  { value: 'UPI_FRAUD', label: 'UPI / QR Code / Collect Request Fraud' },
  { value: 'CARD_FRAUD', label: 'Credit / Debit Card Fraud or Skimming' },
  { value: 'INTERNET_BANKING_FRAUD', label: 'Internet Banking Fraud' },
  { value: 'FAKE_SELLER_OR_WEBSITE', label: 'Fake E-Commerce Seller or Website' },
  { value: 'IMPERSONATION_SCAM', label: 'Digital Arrest / Official Impersonation Scam' },
  { value: 'INVESTMENT_SCAM', label: 'Fake Investment / Task / Crypto Scam' },
  { value: 'PHISHING_COMMUNICATION', label: 'Phishing SMS / WhatsApp / Malware Link' },
  { value: 'LOAN_FINANCIAL_SCAM', label: 'Illegal Loan App / Financial Extortion' },
  { value: 'OTHER_SUSPECTED_FRAUD', label: 'Other Suspected Fraud' },
];

export const REQUESTED_REMEDIES = [
  { value: 'full_refund', label: 'Full Refund of Paid Amount' },
  { value: 'replacement', label: 'Product Replacement' },
  { value: 'free_repair', label: 'Free Warranty Repair / Service' },
  { value: 'refund_extra_charges', label: 'Refund of Unfair / Extra Charges' },
  { value: 'delivery_completion', label: 'Immediate Delivery Completion' },
  { value: 'other', label: 'Other Remedy' },
];

export const EVIDENCE_CLASSIFICATIONS = {
  STRONG: { label: 'STRONG', tone: 'success', description: 'Directly verifies the core claim (70–100 score)' },
  SUPPORTING: { label: 'MODERATE / SUPPORTING', tone: 'info', description: 'Corroborates timeline or payment (40–69 score)' },
  WEAK: { label: 'WEAK', tone: 'warning', description: 'Incomplete or indirect proof (0–39 score)' },
  MISSING: { label: 'MISSING', tone: 'danger', description: 'Recommended statutory proof not yet provided' },
  CONFLICTING: { label: 'CONFLICTING', tone: 'danger', description: 'Contains details inconsistent with other records' },
  UNVERIFIED: { label: 'UNVERIFIED', tone: 'neutral', description: 'Pending evaluation or verification' },
};

export const EVIDENCE_DOCUMENT_TYPES = [
  { value: 'TAX_INVOICE', label: 'Tax Invoice / Retail Bill' },
  { value: 'ORDER_CONFIRMATION', label: 'Order Confirmation / Service Contract' },
  { value: 'PAYMENT_RECEIPT', label: 'Payment Receipt / Bank / UPI Statement' },
  { value: 'DEFECT_EVIDENCE', label: 'Defect / Damage Photo or Video Proof' },
  { value: 'JOB_SHEET_OR_REPORT', label: 'Service Center Job Sheet / Report' },
  { value: 'DELIVERY_PROOF', label: 'Courier Tracking / Delivery Proof' },
  { value: 'COMMUNICATION_RECORD', label: 'Email / Support Chat / Notice Transcript' },
  { value: 'ADVERTISEMENT_OR_OFFER', label: 'Product Listing / Offer / MRP Screenshot' },
  { value: 'WARRANTY_DOCUMENT', label: 'Warranty Card / Policy Document' },
  { value: 'OTHER', label: 'Other Supporting Document' },
];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Lakshadweep',
];

export const SUPPORTED_UPLOAD_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const CASE_STATUSES = [
  'PENDING',
  'ANALYZING',
  'ANALYZED',
  'RESOLVED',
  'CLOSED',
];
