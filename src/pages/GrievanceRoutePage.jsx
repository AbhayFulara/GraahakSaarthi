import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Route as RouteIcon,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { CaseWorkspaceLayout } from '../components/case/CaseWorkspaceLayout';
import { Badge, Button, Card, ErrorState, Input, Select, Spinner } from '../components/common';
import { useCaseDetails } from '../hooks/useCaseDetails';
import { intelligenceService } from '../services/intelligenceService';
import { ROUTE_ISSUE_OPTIONS, SECTOR_OPTIONS } from '../utils/constants';
import { formatCurrencyINR, formatDate } from '../utils/formatters';

export function GrievanceRoutePage() {
  const { id: caseId } = useParams();
  const { caseData, loading, error, refreshCase } = useCaseDetails(caseId);

  const [form, setForm] = useState({
    sector: 'ECOMMERCE',
    issue_category: 'DEFECTIVE_PRODUCT',
    consideration_amount: '',
    provider_contacted: false,
    contact_date: '',
    cause_of_action_date: '',
    provider_response_received: false,
    response_satisfactory: 'false',
    last_communication_date: '',
  });

  const [routeResult, setRouteResult] = useState(null);
  const [journeyResult, setJourneyResult] = useState(null);
  const [escalationTimeline, setEscalationTimeline] = useState(null);
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    if (!caseData) return;
    const defaultSector = caseData.sector || 'ECOMMERCE';
    const sectorIssues = ROUTE_ISSUE_OPTIONS[defaultSector] || ROUTE_ISSUE_OPTIONS.ECOMMERCE;
    const matchedIssue =
      sectorIssues.find((i) => i.value === caseData.backendCategory)?.value || sectorIssues[0].value;

    setForm((prev) => ({
      ...prev,
      sector: defaultSector,
      issue_category: matchedIssue,
      consideration_amount:
        caseData.amountInvolved !== null && caseData.amountInvolved !== undefined
          ? String(caseData.amountInvolved)
          : '',
      cause_of_action_date: caseData.incidentDate || caseData.purchaseDate || '',
    }));
  }, [caseData]);

  const loadExistingJourney = useCallback(async () => {
    try {
      const [j, esc] = await Promise.all([
        intelligenceService.getCaseJourney(caseId),
        intelligenceService.getEscalationTimeline(caseId),
      ]);
      if (j) setJourneyResult(j);
      if (esc) setEscalationTimeline(esc);
    } catch {
      // Optional before initial evaluation
    }
  }, [caseId]);

  useEffect(() => {
    loadExistingJourney();
  }, [loadExistingJourney]);

  const handleSectorChange = (nextSector) => {
    const issues = ROUTE_ISSUE_OPTIONS[nextSector] || [{ value: 'ALL', label: 'General' }];
    setForm((p) => ({
      ...p,
      sector: nextSector,
      issue_category: issues[0].value,
    }));
  };

  const handleEvaluateAll = async (e) => {
    e.preventDefault();
    setEvaluating(true);
    try {
      const routePayload = {
        case_id: caseId,
        sector_code: form.sector,
        issue_category_code: form.issue_category,
        jurisdiction: 'INDIA',
      };

      const journeyPayload = {
        case_id: caseId,
        sector: form.sector,
        issue_category: form.issue_category,
        provider_name: caseData?.sellerName || undefined,
        provider_contacted: form.provider_contacted,
        contact_date: form.provider_contacted && form.contact_date ? form.contact_date : undefined,
        cause_of_action_date: form.cause_of_action_date || undefined,
        provider_response_received: form.provider_contacted && form.provider_response_received,
        response_satisfactory:
          form.provider_contacted && form.provider_response_received
            ? form.response_satisfactory === 'true'
            : null,
        last_communication_date:
          form.provider_contacted && form.provider_response_received && form.last_communication_date
            ? form.last_communication_date
            : undefined,
        consideration_amount: form.consideration_amount ? Number(form.consideration_amount) : 0,
      };

      const [routeRes, journeyRes] = await Promise.all([
        intelligenceService.evaluateRoute(routePayload),
        intelligenceService.evaluateJourney(journeyPayload),
      ]);

      setRouteResult(routeRes);
      setJourneyResult(journeyRes);

      const escRes = await intelligenceService.recalculateEscalation(caseId).catch(() => null);
      if (escRes) setEscalationTimeline(escRes);

      toast.success('Grievance route & escalation journey evaluated.');
    } catch (err) {
      toast.error(err.message || 'Unable to evaluate grievance route.');
    } finally {
      setEvaluating(false);
    }
  };

  const issueOptions = ROUTE_ISSUE_OPTIONS[form.sector] || ROUTE_ISSUE_OPTIONS.GENERAL;

  return (
    <CaseWorkspaceLayout title="Grievance Route Navigator" caseData={caseData}>
      {loading && <Spinner centered label="Loading grievance route engine..." />}

      {!loading && error && (
        <ErrorState title="Unable to load case details" description={error} onRetry={refreshCase} />
      )}

      {!loading && !error && caseData && (
        <div className="gs-stack-lg">
          {/* Mandatory Non-Government Portal Disclosure */}
          <div className="gs-banner gs-banner-warning">
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Important Disclosure:</strong> GraahakSaarthi is an assistive decision-support
              tool, <strong>not</strong> an official government filing portal. Official complaints
              must be filed directly by the consumer on authorized portals (e.g.,{' '}
              <code>consumerhelpline.gov.in</code>, <code>edaakhil.nic.in</code>, or{' '}
              <code>cms.rbi.org.in</code>).
            </div>
          </div>

          {/* Route & Journey Parameters Form */}
          <Card
            title="Configure Statutory Route &amp; Journey Parameters"
            subtitle="Uses deterministic Indian consumer law rules (CPA 2019, E-Commerce Rules 2020, RB-IOS 2026, IRDAI 2024)"
          >
            <form onSubmit={handleEvaluateAll} className="gs-stack">
              <div className="gs-grid-3">
                <Select
                  label="Consumer Sector"
                  options={SECTOR_OPTIONS}
                  value={form.sector}
                  onChange={(e) => handleSectorChange(e.target.value)}
                />
                <Select
                  label="Issue Category"
                  options={issueOptions}
                  value={form.issue_category}
                  onChange={(e) => setForm((p) => ({ ...p, issue_category: e.target.value }))}
                />
                <Input
                  label="Consideration Paid (INR)"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Value paid for goods/service"
                  helperText="Pecuniary jurisdiction uses value paid (not damages claimed)"
                  value={form.consideration_amount}
                  onChange={(e) => setForm((p) => ({ ...p, consideration_amount: e.target.value }))}
                />
              </div>

              <div className="gs-grid-3">
                <Input
                  label="Cause of Action Date"
                  type="date"
                  value={form.cause_of_action_date}
                  onChange={(e) => setForm((p) => ({ ...p, cause_of_action_date: e.target.value }))}
                />
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                    <input
                      type="checkbox"
                      checked={form.provider_contacted}
                      onChange={(e) => setForm((p) => ({ ...p, provider_contacted: e.target.checked }))}
                    />
                    <span>Already contacted seller / provider</span>
                  </label>
                  {form.provider_contacted && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                      <input
                        type="checkbox"
                        checked={form.provider_response_received}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, provider_response_received: e.target.checked }))
                        }
                      />
                      <span>Provider replied / rejected</span>
                    </label>
                  )}
                </div>

                {form.provider_contacted && (
                  <Input
                    label="Date Provider Was Contacted"
                    type="date"
                    value={form.contact_date}
                    onChange={(e) => setForm((p) => ({ ...p, contact_date: e.target.value }))}
                  />
                )}
              </div>

              {form.provider_contacted && form.provider_response_received && (
                <div className="gs-grid-2">
                  <Select
                    label="Was Provider Response Satisfactory?"
                    options={[
                      { value: 'false', label: 'No — Unsatisfactory / Rejected' },
                      { value: 'true', label: 'Yes — Resolved Satisfactorily' },
                    ]}
                    value={form.response_satisfactory}
                    onChange={(e) => setForm((p) => ({ ...p, response_satisfactory: e.target.value }))}
                  />
                  <Input
                    label="Date of Last Communication from Provider"
                    type="date"
                    value={form.last_communication_date}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, last_communication_date: e.target.value }))
                    }
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" icon={Sparkles} loading={evaluating}>
                  Evaluate Grievance Route &amp; Timeline
                </Button>
              </div>
            </form>
          </Card>

          {/* Journey Navigator Output */}
          {journeyResult && (
            <Card
              title="Complaint Journey Status &amp; Next Recommended Action"
              action={<Badge tone="info">{journeyResult.journey_state}</Badge>}
            >
              <div className="gs-stack">
                {journeyResult.recommended_next_action && (
                  <div className="gs-banner gs-banner-info">
                    <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>{journeyResult.recommended_next_action.title}:</strong>{' '}
                      {journeyResult.recommended_next_action.action}
                      {journeyResult.recommended_next_action.rationale && (
                        <div className="gs-text-xs" style={{ marginTop: 4 }}>
                          {journeyResult.recommended_next_action.rationale}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {journeyResult.explanation && (
                  <p className="gs-text-sm">{journeyResult.explanation}</p>
                )}

                {journeyResult.consumer_commission_forum && (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-muted)',
                    }}
                  >
                    <div className="gs-row-between">
                      <strong style={{ color: 'var(--color-navy)' }}>
                        Consumer Commission Forum: {journeyResult.consumer_commission_forum.forum}
                      </strong>
                      <Badge tone="success">{journeyResult.consumer_commission_forum.tier}</Badge>
                    </div>
                    <div className="gs-text-xs gs-muted" style={{ marginTop: 4 }}>
                      {journeyResult.consumer_commission_forum.note} (Consideration:{' '}
                      {formatCurrencyINR(form.consideration_amount || 0)})
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Route Engine Escalation Path */}
          {routeResult && (
            <Card
              title={`Statutory Escalation Path (${routeResult.identified_sector})`}
              subtitle={routeResult.route_rationale || routeResult.message}
              action={<Badge tone="success">{routeResult.status}</Badge>}
            >
              {routeResult.status === 'ROUTE_REQUIRES_REVIEW' ? (
                <div className="gs-banner gs-banner-warning">
                  <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{routeResult.message}</span>
                </div>
              ) : (
                <div className="gs-stack">
                  {(routeResult.escalation_path || []).map((st) => (
                    <div
                      key={st.step}
                      style={{
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-md)',
                        padding: 14,
                        backgroundColor: 'var(--color-surface-muted)',
                        display: 'flex',
                        gap: 14,
                        alignItems: 'flex-start',
                      }}
                    >
                      <span className="gs-step-num">{st.step}</span>
                      <div style={{ flex: 1 }}>
                        <div className="gs-row-between" style={{ marginBottom: 4 }}>
                          <h3 style={{ fontSize: '0.98rem' }}>{st.authority}</h3>
                          {st.timeframe_days && (
                            <Badge tone="info">Window: {st.timeframe_days} days</Badge>
                          )}
                        </div>
                        <p className="gs-text-sm gs-muted">{st.action}</p>
                      </div>
                    </div>
                  ))}

                  {(routeResult.official_source_references || []).length > 0 && (
                    <div style={{ paddingTop: 6 }}>
                      <div className="gs-text-xs" style={{ fontWeight: 700, marginBottom: 6 }}>
                        Official Statutory References:
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {routeResult.official_source_references.map((ref, idx) => (
                          <a
                            key={idx}
                            href={ref.url}
                            target="_blank"
                            rel="noreferrer"
                            className="gs-btn gs-btn-secondary gs-btn-sm"
                          >
                            {ref.title} <ExternalLink size={12} />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}

          {/* Automatic Escalation Milestones */}
          {escalationTimeline && (escalationTimeline.events || escalationTimeline.milestones || []).length > 0 && (
            <Card title="Automatic Escalation Milestones">
              <div className="gs-stack" style={{ gap: 8 }}>
                {(escalationTimeline.events || escalationTimeline.milestones).map((ev, i) => (
                  <div
                    key={ev.id || i}
                    className="gs-row-between"
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-muted)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                        {ev.event_title || ev.title}
                      </div>
                      <div className="gs-text-xs gs-muted">
                        {ev.source_reference || ev.description}
                      </div>
                    </div>
                    {ev.deadline_date && (
                      <Badge tone="info">
                        <Calendar size={12} /> {formatDate(ev.deadline_date)}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {!routeResult && !journeyResult && (
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <RouteIcon size={18} color="var(--color-secondary-blue)" />
                <span className="gs-text-sm gs-muted">
                  Click <strong>Evaluate Grievance Route &amp; Timeline</strong> above to compute
                  your verified escalation path and pecuniary jurisdiction.
                </span>
              </div>
            </Card>
          )}
        </div>
      )}
    </CaseWorkspaceLayout>
  );
}
