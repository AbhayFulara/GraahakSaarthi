const pool = require('../config/db');

/**
 * Built-in verified escalation rules catalogue for Indian consumer sectors.
 * Provides fallback in-memory configuration and authoritative statutory grounding.
 *
 * Deadline types strictly distinguish:
 * - STATUTORY: Hard statutory deadlines (e.g. 2-year limitation under Section 69 CPA 2019)
 * - REGULATORY: Regulator-mandated response benchmarks (e.g. 30 days internal grievance before Ombudsman)
 * - RECOMMENDED: Best-practice consumer follow-up reminders (e.g. 7 days after initial contact)
 * - USER_DEFINED: Custom reminders
 */
const VERIFIED_ESCALATION_RULES = [
  // --- BANKING ---
  {
    rule_code: 'ESC_BANK_INTERNAL_FOLLOWUP',
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    triggering_stage: 'PROVIDER_CONTACTED',
    trigger_event: 'PROVIDER_CONTACTED',
    delay_days: 7,
    deadline_type: 'RECOMMENDED',
    effective_from: '2021-11-12',
    effective_to: null,
    rule_version: '2021.1',
    statutory_source: 'Best Practice Consumer Follow-Up Guideline',
    description: 'Recommended reminder to follow up with Bank Branch Manager / Customer Care if no acknowledgment or temporary credit received.',
    verification_status: 'VERIFIED',
    is_active: true,
  },
  {
    rule_code: 'ESC_BANK_OMBUDSMAN_ELIGIBILITY',
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    triggering_stage: 'WAITING_FOR_PROVIDER',
    trigger_event: 'PROVIDER_CONTACTED',
    delay_days: 30,
    deadline_type: 'REGULATORY',
    effective_from: '2026-07-01',
    effective_to: null,
    rule_version: '2026.1',
    statutory_source: 'Reserve Bank - Integrated Ombudsman Scheme, 2026, Clause 10(1)(a)',
    description: 'Regulatory milestone: 30 days mandatory internal grievance window expires (or earlier if rejected); consumer is eligible to file complaint before RBI Integrated Ombudsman.',
    verification_status: 'VERIFIED',
    is_active: true,
  },
  {
    rule_code: 'ESC_BANK_OMBUDSMAN_FILING_WINDOW_2026',
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    triggering_stage: 'ESCALATION_AVAILABLE',
    trigger_event: 'PROVIDER_REJECTED_OR_RESPONSE_RECEIVED',
    delay_days: 90,
    deadline_type: 'REGULATORY',
    effective_from: '2026-07-01',
    effective_to: null,
    rule_version: '2026.1',
    statutory_source: 'Reserve Bank - Integrated Ombudsman Scheme, 2026, Clause 10(2) read with RBI FAQ No. 153',
    description: 'Statutory filing window: Complaint before Banking Ombudsman must generally be filed within 90 days from the date applicable timeline expires or date of last communication from regulated entity, whichever is later.',
    verification_status: 'VERIFIED',
    is_active: true,
  },
  {
    rule_code: 'ESC_BANK_OMBUDSMAN_LIMITATION_2021',
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    triggering_stage: 'ESCALATION_AVAILABLE',
    trigger_event: 'PROVIDER_REJECTED_OR_RESPONSE_RECEIVED',
    delay_days: 365,
    deadline_type: 'REGULATORY',
    effective_from: '2021-11-12',
    effective_to: '2026-06-30',
    rule_version: '2021.1',
    statutory_source: 'Reserve Bank - Integrated Ombudsman Scheme, 2021, Clause 10(2)',
    description: 'Historical limitation period: Complaint before Banking Ombudsman within 1 year from receipt of bank reply or 1 year 30 days if no reply (Historical: superseded on 1 July 2026 by RB-IOS 2026).',
    verification_status: 'SUPERSEDED',
    is_active: false,
  },
  {
    rule_code: 'ESC_CPA_STATUTORY_LIMITATION_BANKING',
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    triggering_stage: 'ESCALATION_AVAILABLE',
    trigger_event: 'INCIDENT_OCCURRED',
    delay_days: 730, // 2 years
    deadline_type: 'STATUTORY',
    effective_from: '2020-07-20',
    effective_to: null,
    rule_version: '2019.1',
    statutory_source: 'Section 69 of the Consumer Protection Act, 2019',
    description: 'Statutory limitation period: Consumer Commission complaint must be filed within 2 years from date on which cause of action arose (delay condonation under Section 69(2)).',
    verification_status: 'VERIFIED',
    is_active: true,
  },

  // --- INSURANCE ---
  {
    rule_code: 'ESC_INSURANCE_GRO_RESOLUTION',
    sector: 'INSURANCE',
    issue_category: 'CLAIM_REJECTION',
    triggering_stage: 'WAITING_FOR_PROVIDER',
    trigger_event: 'PROVIDER_CONTACTED',
    delay_days: 15,
    deadline_type: 'REGULATORY',
    effective_from: '2024-03-20',
    effective_to: null,
    rule_version: '2024.1',
    statutory_source: 'Schedule II, Regulation 11 of IRDAI (Protection of Policyholders\' Interests and Allied Matters of Insurers) Regulations, 2024',
    description: 'Insurer must resolve grievance within 15 days of receipt of representation under 2024 IRDAI Regulations.',
    verification_status: 'VERIFIED',
    is_active: true,
  },
  {
    rule_code: 'ESC_INSURANCE_GRO_RESOLUTION_2017',
    sector: 'INSURANCE',
    issue_category: 'CLAIM_REJECTION',
    triggering_stage: 'WAITING_FOR_PROVIDER',
    trigger_event: 'PROVIDER_CONTACTED',
    delay_days: 15,
    deadline_type: 'REGULATORY',
    effective_from: '2017-04-26',
    effective_to: '2024-03-19',
    rule_version: '2017.1',
    statutory_source: 'Regulation 8(1) of IRDAI (Protection of Policyholders\' Interests) Regulations, 2017',
    description: 'Insurer must resolve grievance within 15 days of receipt (Historical: repealed 20 March 2024 by 2024 Regulations).',
    verification_status: 'SUPERSEDED',
    is_active: false,
  },
  {
    rule_code: 'ESC_INSURANCE_OMBUDSMAN_ELIGIBILITY',
    sector: 'INSURANCE',
    issue_category: 'CLAIM_REJECTION',
    triggering_stage: 'WAITING_FOR_PROVIDER',
    trigger_event: 'PROVIDER_CONTACTED',
    delay_days: 30,
    deadline_type: 'REGULATORY',
    effective_from: '2021-05-18',
    effective_to: null,
    rule_version: '2021.1',
    statutory_source: 'Rule 14(3)(a) of Insurance Ombudsman Rules, 2017 (as amended 2021); award limit up to ₹30 Lakhs under Rule 17(3)',
    description: 'Policyholder may approach Insurance Ombudsman if insurer rejected claim or did not resolve within 30 days of representation. Award limit up to ₹30 Lakhs under Rule 17(3).',
    verification_status: 'VERIFIED',
    is_active: true,
  },
  {
    rule_code: 'ESC_CPA_STATUTORY_LIMITATION_INSURANCE',
    sector: 'INSURANCE',
    issue_category: 'CLAIM_REJECTION',
    triggering_stage: 'ESCALATION_AVAILABLE',
    trigger_event: 'INCIDENT_OCCURRED',
    delay_days: 730, // 2 years
    deadline_type: 'STATUTORY',
    effective_from: '2020-07-20',
    effective_to: null,
    statutory_source: 'Section 69 of the Consumer Protection Act, 2019',
    description: 'Statutory limitation period: Consumer Commission complaint must be filed within 2 years from date of cause of action (claim repudiation).',
    verification_status: 'VERIFIED',
    is_active: true,
  },

  // --- TELECOM ---
  {
    rule_code: 'ESC_TELECOM_NODAL_ESCALATION',
    sector: 'TELECOM',
    issue_category: 'DEFICIENT_SERVICE',
    triggering_stage: 'WAITING_FOR_PROVIDER',
    trigger_event: 'PROVIDER_CONTACTED',
    delay_days: 3,
    deadline_type: 'REGULATORY',
    effective_from: '2007-04-23',
    effective_to: null,
    statutory_source: 'TRAI Telecom Consumers Protection and Redressal of Grievances Regulations, 2007',
    description: 'Regulatory benchmark: Complaint centre must resolve service complaints within 3 days (or 7 days for billing); otherwise eligible for Nodal Officer appeal.',
    verification_status: 'VERIFIED',
    is_active: true,
  },

  // --- E-COMMERCE ---
  {
    rule_code: 'ESC_ECOMMERCE_ACKNOWLEDGEMENT',
    sector: 'ECOMMERCE',
    issue_category: 'DEFECTIVE_PRODUCT',
    triggering_stage: 'WAITING_FOR_PROVIDER',
    trigger_event: 'PROVIDER_CONTACTED',
    delay_days: 2, // 48 hours
    deadline_type: 'REGULATORY',
    effective_from: '2020-07-23',
    effective_to: null,
    statutory_source: 'Consumer Protection (E-Commerce) Rules, 2020, Rule 5(4)(a)',
    description: 'E-commerce marketplace or seller must acknowledge receipt of consumer grievance within forty-eight hours.',
    verification_status: 'VERIFIED',
    is_active: true,
  },
  {
    rule_code: 'ESC_ECOMMERCE_REDRESSAL_WINDOW',
    sector: 'ECOMMERCE',
    issue_category: 'DEFECTIVE_PRODUCT',
    triggering_stage: 'WAITING_FOR_PROVIDER',
    trigger_event: 'PROVIDER_CONTACTED',
    delay_days: 30, // 1 month
    deadline_type: 'REGULATORY',
    effective_from: '2020-07-23',
    effective_to: null,
    statutory_source: 'Consumer Protection (E-Commerce) Rules, 2020, Rule 5(4)(b)',
    description: 'E-commerce entity must redress the grievance within one month from the date of receipt of the grievance.',
    verification_status: 'VERIFIED',
    is_active: true,
  },
  {
    rule_code: 'ESC_CPA_STATUTORY_LIMITATION_ECOMMERCE',
    sector: 'ECOMMERCE',
    issue_category: 'DEFECTIVE_PRODUCT',
    triggering_stage: 'ESCALATION_AVAILABLE',
    trigger_event: 'INCIDENT_OCCURRED',
    delay_days: 730,
    deadline_type: 'STATUTORY',
    effective_from: '2020-07-20',
    effective_to: null,
    statutory_source: 'Section 69 of the Consumer Protection Act, 2019',
    description: 'Statutory limitation period: File consumer dispute on e-Daakhil within 2 years of cause of action.',
    verification_status: 'VERIFIED',
    is_active: true,
  },
];

/**
 * Data Access Model for Escalation Rules and Generated Timeline Events.
 */
class EscalationRuleModel {
  /**
   * Find active escalation rules matching sector, issue, and trigger event.
   * Enforces temporal effective-date window and verification status.
   */
  static async findApplicableRules({
    sector,
    issue_category,
    trigger_event,
    as_of_date = null,
  }, connection = null) {
    const client = connection || pool;
    const targetDate = as_of_date || new Date().toISOString().slice(0, 10);

    try {
      const query = `
        SELECT
          id,
          rule_code,
          sector,
          issue_category,
          triggering_stage,
          trigger_event,
          delay_days,
          deadline_type,
          effective_from,
          effective_to,
          statutory_source,
          description,
          verification_status,
          is_active
        FROM escalation_rules
        WHERE (sector = ? OR sector = 'GENERAL')
          AND (issue_category = ? OR issue_category = 'ALL')
          AND trigger_event = ?
          AND is_active = TRUE
          AND verification_status = 'VERIFIED'
          AND effective_from <= ?
          AND (effective_to IS NULL OR effective_to >= ?)
        ORDER BY delay_days ASC
      `;

      const [rows] = await client.query(query, [sector, issue_category, trigger_event, targetDate, targetDate]);
      if (rows && rows.length > 0) {
        return rows.map(this.mapRuleRow);
      }
    } catch (e) {
      // In offline / unit test mock mode
    }

    // Fallback to built-in verified escalation rules catalogue
    return VERIFIED_ESCALATION_RULES.filter((r) => {
      if (r.sector !== sector && r.sector !== 'GENERAL') return false;
      if (r.issue_category !== issue_category && r.issue_category !== 'ALL') return false;
      if (r.trigger_event !== trigger_event) return false;
      if (!r.is_active) return false;
      if (r.verification_status !== 'VERIFIED') return false;
      if (r.effective_from > targetDate) return false;
      if (r.effective_to && r.effective_to < targetDate) return false;
      return true;
    }).sort((a, b) => a.delay_days - b.delay_days);
  }

  /**
   * Find an escalation rule by code.
   */
  static async findByCode(ruleCode, connection = null) {
    const client = connection || pool;
    try {
      const query = `
        SELECT
          id,
          rule_code,
          sector,
          issue_category,
          triggering_stage,
          trigger_event,
          delay_days,
          deadline_type,
          effective_from,
          effective_to,
          statutory_source,
          description,
          verification_status,
          is_active
        FROM escalation_rules
        WHERE rule_code = ?
        LIMIT 1
      `;
      const [rows] = await client.query(query, [ruleCode]);
      if (rows && rows.length > 0) {
        return this.mapRuleRow(rows[0]);
      }
    } catch (e) {
      // Offline fallback
    }

    const r = VERIFIED_ESCALATION_RULES.find((x) => x.rule_code === ruleCode);
    return r ? { ...r, id: r.rule_code } : null;
  }

  /**
   * Insert an escalation timeline event with idempotency protection.
   */
  static async createEscalationEvent({
    case_id,
    journey_id = null,
    rule_id = null,
    idempotency_key = null,
    event_type,
    event_title,
    event_description = null,
    deadline_type,
    trigger_date,
    deadline_date = null,
    is_completed = false,
    is_system_generated = true,
    source_reference = null,
    metadata = null,
  }, connection = null) {
    const client = connection || pool;
    const finalIdempotencyKey = idempotency_key || `case_${case_id}:event_${event_type}:trig_${trigger_date}`.slice(0, 191);

    // Idempotency check: if existing record exists with this key, return it safely
    const existing = await this.findEventByIdempotencyKey(finalIdempotencyKey, client);
    if (existing) {
      return existing;
    }

    const query = `
      INSERT INTO escalation_timeline_events (
        case_id,
        journey_id,
        rule_id,
        idempotency_key,
        event_type,
        event_title,
        event_description,
        deadline_type,
        trigger_date,
        deadline_date,
        is_completed,
        is_system_generated,
        source_reference,
        metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      case_id,
      journey_id || null,
      rule_id || null,
      finalIdempotencyKey,
      event_type,
      event_title,
      event_description || null,
      deadline_type,
      trigger_date,
      deadline_date || null,
      Boolean(is_completed),
      Boolean(is_system_generated),
      source_reference || null,
      metadata ? JSON.stringify(metadata) : null,
    ];

    try {
      const [result] = await client.query(query, params);
      return {
        id: String(result.insertId),
        case_id: String(case_id),
        journey_id: journey_id ? String(journey_id) : null,
        rule_id: rule_id ? String(rule_id) : null,
        idempotency_key: finalIdempotencyKey,
        event_type,
        event_title,
        event_description,
        deadline_type,
        trigger_date,
        deadline_date,
        is_completed,
        is_system_generated,
        source_reference,
        metadata,
      };
    } catch (err) {
      // Safe concurrency handling: if concurrent recalculation caused duplicate-key collision,
      // return existing milestone without throwing or duplicating.
      if (err.code === 'ER_DUP_ENTRY' || (err.message && (err.message.includes('uq_ete_idempotency_key') || err.message.includes('Duplicate entry')))) {
        const raceExisting = await this.findEventByIdempotencyKey(finalIdempotencyKey, client);
        if (raceExisting) {
          return raceExisting;
        }
      }
      throw err;
    }
  }

  /**
   * Find existing escalation timeline event by its stable idempotency key.
   */
  static async findEventByIdempotencyKey(idempotencyKey, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        case_id,
        journey_id,
        rule_id,
        idempotency_key,
        event_type,
        event_title,
        event_description,
        deadline_type,
        trigger_date,
        deadline_date,
        is_completed,
        is_system_generated,
        source_reference,
        metadata,
        created_at,
        updated_at
      FROM escalation_timeline_events
      WHERE idempotency_key = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [idempotencyKey]);
    return rows.length > 0 ? this.mapEventRow(rows[0]) : null;
  }

  /**
   * Find existing escalation timeline events for a case.
   */
  static async findEventsByCaseId(caseId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        case_id,
        journey_id,
        rule_id,
        event_type,
        event_title,
        event_description,
        deadline_type,
        trigger_date,
        deadline_date,
        is_completed,
        is_system_generated,
        source_reference,
        metadata,
        created_at,
        updated_at
      FROM escalation_timeline_events
      WHERE case_id = ?
      ORDER BY deadline_date ASC, created_at ASC
    `;

    const [rows] = await client.query(query, [caseId]);
    return rows.map(this.mapEventRow);
  }

  /**
   * Find existing event by case ID and event type (to prevent duplicates).
   */
  static async findEventByCaseIdAndType(caseId, eventType, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        case_id,
        journey_id,
        rule_id,
        event_type,
        event_title,
        event_description,
        deadline_type,
        trigger_date,
        deadline_date,
        is_completed,
        is_system_generated,
        source_reference,
        metadata,
        created_at,
        updated_at
      FROM escalation_timeline_events
      WHERE case_id = ? AND event_type = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [caseId, eventType]);
    return rows.length > 0 ? this.mapEventRow(rows[0]) : null;
  }

  static mapRuleRow(row) {
    if (!row) return null;
    return {
      id: String(row.id),
      rule_code: row.rule_code,
      sector: row.sector,
      issue_category: row.issue_category,
      triggering_stage: row.triggering_stage,
      trigger_event: row.trigger_event,
      delay_days: Number(row.delay_days),
      deadline_type: row.deadline_type,
      effective_from: row.effective_from,
      effective_to: row.effective_to,
      statutory_source: row.statutory_source,
      description: row.description,
      verification_status: row.verification_status,
      is_active: Boolean(row.is_active),
    };
  }

  static mapEventRow(row) {
    if (!row) return null;
    return {
      id: String(row.id),
      case_id: String(row.case_id),
      journey_id: row.journey_id ? String(row.journey_id) : null,
      rule_id: row.rule_id ? String(row.rule_id) : null,
      idempotency_key: row.idempotency_key || null,
      event_type: row.event_type,
      event_title: row.event_title,
      event_description: row.event_description,
      deadline_type: row.deadline_type,
      trigger_date: row.trigger_date,
      deadline_date: row.deadline_date,
      is_completed: Boolean(row.is_completed),
      is_system_generated: Boolean(row.is_system_generated),
      source_reference: row.source_reference,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }
}

EscalationRuleModel.VERIFIED_ESCALATION_RULES = VERIFIED_ESCALATION_RULES;

module.exports = EscalationRuleModel;
