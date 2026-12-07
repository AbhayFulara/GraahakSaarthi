export const UI_TO_BACKEND_CATEGORY = {
  ecommerce_dispute: 'UNFAIR_TRADE_PRACTICE',
  defective_damaged_incorrect: 'DEFECTIVE_PRODUCT',
  refund_replacement: 'DEFECTIVE_PRODUCT',
  delivery_issue: 'DELAYED_DELIVERY',
  warranty_rejection: 'DEFICIENCY_IN_SERVICE',
  misleading_description: 'UNFAIR_TRADE_PRACTICE',
  poor_service: 'DEFICIENCY_IN_SERVICE',
  unfair_charges: 'UNFAIR_TRADE_PRACTICE',
  DEFECTIVE_PRODUCT: 'DEFECTIVE_PRODUCT',
  DELAYED_DELIVERY: 'DELAYED_DELIVERY',
  DEFICIENCY_IN_SERVICE: 'DEFICIENCY_IN_SERVICE',
  UNFAIR_TRADE_PRACTICE: 'UNFAIR_TRADE_PRACTICE',
  GENERAL: 'GENERAL',
};

export const BACKEND_TO_UI_CATEGORY = {
  DEFECTIVE_PRODUCT: 'defective_damaged_incorrect',
  DELAYED_DELIVERY: 'delivery_issue',
  DEFICIENCY_IN_SERVICE: 'warranty_rejection',
  UNFAIR_TRADE_PRACTICE: 'refund_replacement',
  GENERAL: 'ecommerce_dispute',
};

export const UI_TO_DEFAULT_SECTOR = {
  ecommerce_dispute: 'ECOMMERCE',
  defective_damaged_incorrect: 'ECOMMERCE',
  refund_replacement: 'ECOMMERCE',
  delivery_issue: 'ECOMMERCE',
  warranty_rejection: 'ECOMMERCE',
  misleading_description: 'ECOMMERCE',
  poor_service: 'GENERAL',
  unfair_charges: 'ECOMMERCE',
};

export const UI_TO_ROUTE_ISSUE = {
  ECOMMERCE: 'DEFECTIVE_PRODUCT',
  BANKING: 'UNAUTHORISED_TRANSACTION',
  INSURANCE: 'CLAIM_REJECTION',
  TELECOM: 'DEFICIENT_SERVICE',
  REAL_ESTATE: 'DELAYED_POSSESSION',
  FOOD: 'ADULTERATED_FOOD',
  AIR_TRAVEL: 'FLIGHT_CANCELLATION_REFUND',
  GENERAL: 'ALL',
};

export const LEGACY_DOC_TYPE_MAP = {
  invoice: 'TAX_INVOICE',
  receipt: 'PAYMENT_RECEIPT',
  screenshot: 'ORDER_CONFIRMATION',
  warranty: 'WARRANTY_DOCUMENT',
  photo_video: 'DEFECT_EVIDENCE',
  communication: 'COMMUNICATION_RECORD',
  other: 'OTHER',
};

export function normalizeDocType(docType) {
  if (!docType) return 'OTHER';
  return LEGACY_DOC_TYPE_MAP[docType] || String(docType).toUpperCase();
}

export function normalizeCaseStatus(status) {
  const map = {
    Open: 'PENDING',
    'Evidence Pending': 'PENDING',
    'In Progress': 'ANALYZING',
    'Draft Ready': 'ANALYZED',
    'Submitted Externally': 'ANALYZED',
    Resolved: 'RESOLVED',
    Closed: 'CLOSED',
    PENDING: 'PENDING',
    ANALYZING: 'ANALYZING',
    ANALYZED: 'ANALYZED',
    RESOLVED: 'RESOLVED',
    CLOSED: 'CLOSED',
  };
  return map[status] || 'PENDING';
}

export function mapBackendCaseToUi(raw) {
  if (!raw) return null;
  const meta = raw.extended_metadata && typeof raw.extended_metadata === 'object' ? raw.extended_metadata : {};
  return {
    id: String(raw.id),
    referenceNumber: meta.referenceNumber || `GS-${raw.id}`,
    category: meta.uiCategory || raw.issue_category || 'GENERAL',
    backendCategory: raw.issue_category || 'GENERAL',
    sector: meta.sector || UI_TO_DEFAULT_SECTOR[meta.uiCategory] || 'ECOMMERCE',
    title: raw.title || '',
    description: raw.user_narrative || '',
    productName: meta.productName || raw.title || '',
    sellerName: raw.merchant_name || '',
    orderNumber: meta.orderNumber || '',
    purchaseDate: meta.purchaseDate || '',
    incidentDate: meta.incidentDate || '',
    amountInvolved:
      raw.claimed_amount !== undefined && raw.claimed_amount !== null
        ? Number(raw.claimed_amount)
        : null,
    requestedRemedy: meta.requestedRemedy || 'full_refund',
    status: raw.status || 'PENDING',
    requiresAttention: Boolean(meta.requiresAttention),
    nextRecommendedAction: meta.nextRecommendedAction || '',
    lossItems: Array.isArray(meta.lossItems) ? meta.lossItems : [],
    complaintDraft: meta.complaintDraft || null,
    evidenceNotes: meta.evidenceNotes || {},
    aiAnalysis: meta.ai_analysis || null,
    tracking: meta.tracking || {
      currentStatus: raw.status || 'PENDING',
      referenceNumbers: meta.orderNumber
        ? [{ id: 'order_ref', label: 'Order / Reference No.', value: meta.orderNumber }]
        : [],
      milestones: [],
      updates: [],
      nextFollowUpDate: '',
      nextActionNote: '',
    },
    timelineEvents: [],
    recentActivity: Array.isArray(meta.recentActivity) ? meta.recentActivity : [],
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    _raw: raw,
  };
}
