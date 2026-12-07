import { useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, ExternalLink, PhoneCall, ShieldAlert, ShieldCheck } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Badge, Button, Card, Input, Select } from '../components/common';
import { useCases } from '../hooks/useCases';
import { intelligenceService } from '../services/intelligenceService';
import { FRAUD_INCIDENT_CATEGORIES } from '../utils/constants';
import { formatCurrencyINR } from '../utils/formatters';

const ENTITY_TYPES = [
  { value: '', label: 'Select Regulated Entity Type (if applicable)' },
  { value: 'SCHEDULED_COMMERCIAL_BANK', label: 'Scheduled Commercial Bank (SBI, HDFC, ICICI, etc.)' },
  { value: 'PAYMENTS_BANK', label: 'Payments Bank' },
  { value: 'SMALL_FINANCE_BANK', label: 'Small Finance Bank' },
  { value: 'REGIONAL_RURAL_BANK', label: 'Regional Rural Bank' },
  { value: 'COOPERATIVE_BANK', label: 'Co-operative Bank' },
  { value: 'NBFC', label: 'NBFC' },
  { value: 'WALLET_PPI', label: 'Prepaid Wallet / PPI' },
];

export function FraudTriagePage() {
  const { cases } = useCases();

  const [form, setForm] = useState({
    case_id: '',
    incident_category: 'UPI_FRAUD',
    amount_involved: '',
    bank_or_payment_provider: '',
    regulated_entity_type: 'SCHEDULED_COMMERCIAL_BANK',
    transaction_reference: '',
    incident_date_time: '',
    bank_communication_received_date: '',
    bank_contacted: false,
    bank_notified_date: '',
    bank_complaint_reference: '',
    credentials_shared: false,
    ongoing_suspicious_activity: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const intake_data = {
        incident_category: form.incident_category,
        amount_involved: form.amount_involved ? Number(form.amount_involved) : undefined,
        bank_or_payment_provider: form.bank_or_payment_provider.trim() || undefined,
        regulated_entity_type: form.regulated_entity_type || undefined,
        transaction_reference: form.transaction_reference.trim() || undefined,
        incident_date_time: form.incident_date_time || undefined,
        bank_communication_received_date: form.bank_communication_received_date || undefined,
        bank_contacted: form.bank_contacted,
        bank_notified_date: form.bank_contacted && form.bank_notified_date ? form.bank_notified_date : undefined,
        bank_complaint_reference:
          form.bank_contacted && form.bank_complaint_reference.trim()
            ? form.bank_complaint_reference.trim()
            : undefined,
        credentials_shared: form.credentials_shared,
        ongoing_suspicious_activity: form.ongoing_suspicious_activity,
      };

      const res = await intelligenceService.evaluateFraudTriage({
        case_id: form.case_id || undefined,
        intake_data,
      });
      setResult(res);
      toast.success(`Fraud triage completed (${res.triage_reference}).`);
    } catch (err) {
      toast.error(err.message || 'Unable to run fraud triage.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout title="Scam & Fraud Triage">
      <div className="gs-stack-lg">
        <div>
          <h1 className="gs-page-title">Scam &amp; Cyber Fraud Triage</h1>
          <p className="gs-page-subtitle">
            Immediate RBI Circular &amp; Cybercrime 1930 action guidance for unauthorized debits,
            UPI fraud, fake sellers, and impersonation scams.
          </p>
        </div>

        {/* Security Notice */}
        <div className="gs-banner gs-banner-danger">
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Security Rule — Never Enter Sensitive Credentials:</strong> Do NOT enter OTPs,
            UPI PINs, ATM PINs, CVV codes, passwords, or full 16-digit card numbers anywhere in
            GraahakSaarthi. Active financial cyberfraud should also be reported immediately by
            dialing <strong>1930</strong>.
          </div>
        </div>

        <Card title="Incident Triage Intake">
          <form onSubmit={handleSubmit} className="gs-stack">
            <div className="gs-grid-3">
              <Select
                label="Incident Category"
                options={FRAUD_INCIDENT_CATEGORIES}
                value={form.incident_category}
                onChange={(e) => setForm((p) => ({ ...p, incident_category: e.target.value }))}
              />
              <Input
                label="Amount Involved (INR)"
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 25000"
                value={form.amount_involved}
                onChange={(e) => setForm((p) => ({ ...p, amount_involved: e.target.value }))}
              />
              <Select
                label="Link to Existing Case (Optional)"
                placeholder="Standalone triage (no linked case)"
                options={cases.map((c) => ({
                  value: c.id,
                  label: `${c.referenceNumber} — ${c.title}`,
                }))}
                value={form.case_id}
                onChange={(e) => setForm((p) => ({ ...p, case_id: e.target.value }))}
              />
            </div>

            <div className="gs-grid-3">
              <Input
                label="Bank / Payment Provider Name"
                placeholder="e.g. State Bank of India / PhonePe"
                value={form.bank_or_payment_provider}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bank_or_payment_provider: e.target.value }))
                }
              />
              <Select
                label="Regulated Entity Type"
                options={ENTITY_TYPES}
                value={form.regulated_entity_type}
                onChange={(e) => setForm((p) => ({ ...p, regulated_entity_type: e.target.value }))}
              />
              <Input
                label="UTR / UPI Reference ID (No Card Numbers)"
                placeholder="e.g. UTR123456789"
                value={form.transaction_reference}
                onChange={(e) => setForm((p) => ({ ...p, transaction_reference: e.target.value }))}
              />
            </div>

            <div className="gs-grid-2">
              <Input
                label="Incident Date"
                type="date"
                value={form.incident_date_time}
                onChange={(e) => setForm((p) => ({ ...p, incident_date_time: e.target.value }))}
              />
              <Input
                label="Bank SMS / Email Alert Received Date"
                type="date"
                value={form.bank_communication_received_date}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bank_communication_received_date: e.target.value }))
                }
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={form.bank_contacted}
                  onChange={(e) => setForm((p) => ({ ...p, bank_contacted: e.target.checked }))}
                />
                <span>Already notified bank / payment provider</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={form.credentials_shared}
                  onChange={(e) => setForm((p) => ({ ...p, credentials_shared: e.target.checked }))}
                />
                <span>OTP / PIN / credentials were shared or compromised</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={form.ongoing_suspicious_activity}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, ongoing_suspicious_activity: e.target.checked }))
                  }
                />
                <span>Ongoing unauthorized activity happening now</span>
              </label>
            </div>

            {form.bank_contacted && (
              <div className="gs-grid-2">
                <Input
                  label="Date Bank Was Notified"
                  type="date"
                  value={form.bank_notified_date}
                  onChange={(e) => setForm((p) => ({ ...p, bank_notified_date: e.target.value }))}
                />
                <Input
                  label="Bank Complaint / Dispute Docket No."
                  placeholder="e.g. TDF-994812"
                  value={form.bank_complaint_reference}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, bank_complaint_reference: e.target.value }))
                  }
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" variant="primary" icon={PhoneCall} loading={submitting}>
                Evaluate Emergency Fraud Triage
              </Button>
            </div>
          </form>
        </Card>

        {result && (
          <div className="gs-stack-lg">
            <Card
              title={`Triage Assessment (${result.triage_reference})`}
              subtitle={
                form.amount_involved
                  ? `Amount Reported: ${formatCurrencyINR(form.amount_involved)}`
                  : undefined
              }
              action={
                <div style={{ display: 'flex', gap: 8 }}>
                  <Badge tone={result.severity === 'CRITICAL' || result.severity === 'HIGH' ? 'danger' : 'warning'}>
                    Severity: {result.severity}
                  </Badge>
                  <Badge tone="info">Urgency: {result.urgency}</Badge>
                </div>
              }
            >
              <div className="gs-stack">
                <div>
                  <div className="gs-text-xs" style={{ fontWeight: 700, marginBottom: 6 }}>
                    Immediate Priority Actions:
                  </div>
                  <div className="gs-stack" style={{ gap: 8 }}>
                    {(result.immediate_actions || []).map((act) => (
                      <div
                        key={act.priority}
                        style={{
                          padding: 12,
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--color-border)',
                          backgroundColor: 'var(--color-surface-muted)',
                        }}
                      >
                        <div className="gs-row-between">
                          <strong>Step {act.priority}</strong>
                          <Badge tone="warning">{act.timeframe}</Badge>
                        </div>
                        <p className="gs-text-sm" style={{ marginTop: 4 }}>
                          {act.action}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {result.rbi_liability_assessment && (
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-muted)',
                    }}
                  >
                    <div className="gs-row-between" style={{ marginBottom: 6 }}>
                      <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <ShieldCheck size={16} color="var(--color-secondary-blue)" />
                        RBI Circular Liability Assessment
                      </strong>
                      <Badge tone="info">{result.rbi_liability_assessment.assessment_status}</Badge>
                    </div>
                    <p className="gs-text-sm">{result.rbi_liability_assessment.explanation}</p>
                    <p className="gs-text-xs gs-muted" style={{ marginTop: 4 }}>
                      {result.rbi_liability_assessment.statutory_clause} —{' '}
                      {result.rbi_liability_assessment.caveat}
                    </p>
                  </div>
                )}

                {(result.missing_information || []).length > 0 && (
                  <div className="gs-banner gs-banner-warning">
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div className="gs-text-xs">
                      <strong>Missing Facts:</strong> {result.missing_information.join(' · ')}
                    </div>
                  </div>
                )}

                <div>
                  <div className="gs-text-xs" style={{ fontWeight: 700, marginBottom: 6 }}>
                    Official Reporting Channels:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {(result.recommended_reporting_channels || []).map((ch, idx) =>
                      ch.official_url ? (
                        <a
                          key={idx}
                          href={ch.official_url}
                          target="_blank"
                          rel="noreferrer"
                          className="gs-btn gs-btn-secondary gs-btn-sm"
                        >
                          {ch.channel_name} {ch.helpline ? `(${ch.helpline})` : ''}{' '}
                          <ExternalLink size={12} />
                        </a>
                      ) : (
                        <Badge key={idx} tone="neutral">
                          {ch.channel_name}
                        </Badge>
                      )
                    )}
                  </div>
                </div>

                <p className="gs-text-xs gs-muted">
                  {result.limitations_and_disclaimers?.no_universal_zero_liability}{' '}
                  {result.limitations_and_disclaimers?.no_recovery_guarantee}
                </p>
              </div>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
