import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FlaskConical, Info, Play, ShieldCheck } from 'lucide-react';
import { CaseWorkspaceLayout } from '../components/case/CaseWorkspaceLayout';
import { Badge, Button, Card, ErrorState, Input, Select, Spinner } from '../components/common';
import { useCaseDetails } from '../hooks/useCaseDetails';
import { intelligenceService } from '../services/intelligenceService';
import { ROUTE_ISSUE_OPTIONS, SECTOR_OPTIONS } from '../utils/constants';
import { formatCurrencyINR, formatDateTime } from '../utils/formatters';

export function WhatIfSimulatorPage() {
  const { id: caseId } = useParams();
  const { caseData, loading, error, refreshCase } = useCaseDetails(caseId);

  const [scenario, setScenario] = useState({
    sector: 'ECOMMERCE',
    issue_category: 'DEFECTIVE_PRODUCT',
    consideration_amount: '',
    provider_contacted: true,
    contact_date: '',
    cause_of_action_date: '',
    provider_response_received: false,
    response_satisfactory: 'false',
    last_communication_date: '',
    missing_evidence_supplied: false,
    additional_expenses: '',
  });

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await intelligenceService.getCaseSimulations(caseId);
      setHistory(res.simulations || []);
    } catch {
      // Non-fatal
    }
  }, [caseId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!caseData) return;
    const sec = caseData.sector || 'ECOMMERCE';
    const issues = ROUTE_ISSUE_OPTIONS[sec] || ROUTE_ISSUE_OPTIONS.ECOMMERCE;
    setScenario((p) => ({
      ...p,
      sector: sec,
      issue_category: issues.find((i) => i.value === caseData.backendCategory)?.value || issues[0].value,
      consideration_amount:
        caseData.amountInvolved !== null && caseData.amountInvolved !== undefined
          ? String(caseData.amountInvolved)
          : '',
      cause_of_action_date: caseData.incidentDate || caseData.purchaseDate || '',
    }));
  }, [caseData]);

  const handleSectorChange = (sec) => {
    const issues = ROUTE_ISSUE_OPTIONS[sec] || ROUTE_ISSUE_OPTIONS.GENERAL;
    setScenario((p) => ({ ...p, sector: sec, issue_category: issues[0].value }));
  };

  const handleRunSimulation = async (e) => {
    e.preventDefault();
    setRunning(true);
    try {
      const payload = {
        case_id: caseId,
        scenario_inputs: {
          sector: scenario.sector,
          issue_category: scenario.issue_category,
          consideration_amount: scenario.consideration_amount
            ? Number(scenario.consideration_amount)
            : undefined,
          provider_contacted: scenario.provider_contacted,
          contact_date: scenario.provider_contacted && scenario.contact_date ? scenario.contact_date : undefined,
          cause_of_action_date: scenario.cause_of_action_date || undefined,
          provider_response_received:
            scenario.provider_contacted && scenario.provider_response_received,
          response_satisfactory:
            scenario.provider_contacted && scenario.provider_response_received
              ? scenario.response_satisfactory === 'true'
              : null,
          last_communication_date:
            scenario.provider_contacted &&
            scenario.provider_response_received &&
            scenario.last_communication_date
              ? scenario.last_communication_date
              : undefined,
          missing_evidence_supplied: scenario.missing_evidence_supplied,
          additional_expenses: scenario.additional_expenses
            ? Number(scenario.additional_expenses)
            : undefined,
        },
      };
      const res = await intelligenceService.evaluateSimulation(payload);
      setResult(res);
      toast.success('Hypothetical simulation completed (actual case unchanged).');
      loadHistory();
    } catch (err) {
      toast.error(err.message || 'Unable to run simulation.');
    } finally {
      setRunning(false);
    }
  };

  const issueOptions = ROUTE_ISSUE_OPTIONS[scenario.sector] || ROUTE_ISSUE_OPTIONS.GENERAL;

  return (
    <CaseWorkspaceLayout title="What-If Case Simulator" caseData={caseData}>
      {loading && <Spinner centered label="Loading simulator..." />}

      {!loading && error && (
        <ErrorState title="Unable to load case" description={error} onRetry={refreshCase} />
      )}

      {!loading && !error && caseData && (
        <div className="gs-stack-lg">
          <div className="gs-banner gs-banner-info">
            <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Non-Destructive Hypothetical Mode:</strong> Explore how supplying missing
              proofs, provider responses, or consideration amounts affect forum jurisdiction and
              escalation eligibility without mutating your actual case.
            </div>
          </div>

          <Card title="Configure Hypothetical Scenario">
            <form onSubmit={handleRunSimulation} className="gs-stack">
              <div className="gs-grid-3">
                <Select
                  label="Simulated Sector"
                  options={SECTOR_OPTIONS}
                  value={scenario.sector}
                  onChange={(e) => handleSectorChange(e.target.value)}
                />
                <Select
                  label="Simulated Issue"
                  options={issueOptions}
                  value={scenario.issue_category}
                  onChange={(e) => setScenario((p) => ({ ...p, issue_category: e.target.value }))}
                />
                <Input
                  label="Simulated Consideration Paid (INR)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={scenario.consideration_amount}
                  onChange={(e) =>
                    setScenario((p) => ({ ...p, consideration_amount: e.target.value }))
                  }
                />
              </div>

              <div className="gs-grid-3">
                <Input
                  label="Cause of Action Date"
                  type="date"
                  value={scenario.cause_of_action_date}
                  onChange={(e) =>
                    setScenario((p) => ({ ...p, cause_of_action_date: e.target.value }))
                  }
                />
                <Input
                  label="Provider Contact Date"
                  type="date"
                  value={scenario.contact_date}
                  onChange={(e) => setScenario((p) => ({ ...p, contact_date: e.target.value }))}
                />
                <Input
                  label="Additional Repair / Other Expenses (INR)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={scenario.additional_expenses}
                  onChange={(e) =>
                    setScenario((p) => ({ ...p, additional_expenses: e.target.value }))
                  }
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={scenario.provider_contacted}
                    onChange={(e) =>
                      setScenario((p) => ({ ...p, provider_contacted: e.target.checked }))
                    }
                  />
                  <span>Provider Contacted</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={scenario.provider_response_received}
                    onChange={(e) =>
                      setScenario((p) => ({ ...p, provider_response_received: e.target.checked }))
                    }
                  />
                  <span>Provider Response Received</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={scenario.missing_evidence_supplied}
                    onChange={(e) =>
                      setScenario((p) => ({ ...p, missing_evidence_supplied: e.target.checked }))
                    }
                  />
                  <span>Simulate All Core Evidence Supplied</span>
                </label>
              </div>

              {scenario.provider_contacted && scenario.provider_response_received && (
                <div className="gs-grid-2">
                  <Select
                    label="Simulated Provider Response"
                    options={[
                      { value: 'false', label: 'Unsatisfactory / Rejected' },
                      { value: 'true', label: 'Satisfactory Resolution' },
                    ]}
                    value={scenario.response_satisfactory}
                    onChange={(e) =>
                      setScenario((p) => ({ ...p, response_satisfactory: e.target.value }))
                    }
                  />
                  <Input
                    label="Last Communication Date"
                    type="date"
                    value={scenario.last_communication_date}
                    onChange={(e) =>
                      setScenario((p) => ({ ...p, last_communication_date: e.target.value }))
                    }
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" icon={Play} loading={running}>
                  Run Hypothetical Simulation
                </Button>
              </div>
            </form>
          </Card>

          {result && (
            <Card
              title={`Simulation Projection (${result.simulation_reference})`}
              action={<Badge tone="warning">Hypothetical · Non-Mutating</Badge>}
            >
              <div className="gs-stack">
                <div className="gs-grid-2">
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-muted)',
                    }}
                  >
                    <div className="gs-text-xs gs-muted">Baseline (Actual Case)</div>
                    <div style={{ fontWeight: 700, marginTop: 4 }}>
                      State: {result.baseline_result?.journey_state || 'NOT_STARTED'}
                    </div>
                    <div className="gs-text-sm">
                      Forum: {result.baseline_result?.consumer_commission_forum?.forum || '—'}
                    </div>
                    <div className="gs-text-sm">
                      Evidence Score:{' '}
                      {result.baseline_result?.evidence_coverage_score ?? 'Not evaluated'}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: 14,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-accent-green-border, var(--color-border))',
                      backgroundColor: 'var(--color-surface-muted)',
                    }}
                  >
                    <div className="gs-text-xs gs-muted">Simulated Outcome</div>
                    <div style={{ fontWeight: 700, color: 'var(--color-navy)', marginTop: 4 }}>
                      State: {result.simulated_result?.journey_state}
                    </div>
                    <div className="gs-text-sm">
                      Forum: {result.simulated_result?.consumer_commission_forum?.forum}
                    </div>
                    <div className="gs-text-sm">
                      Evidence Score:{' '}
                      {result.simulated_result?.evidence_coverage_score ?? 'Unchanged'} (
                      {result.simulated_result?.evidence_level || '—'})
                    </div>
                    <div className="gs-text-sm">
                      Estimated Claim:{' '}
                      {formatCurrencyINR(result.simulated_result?.total_estimated_claim)}
                    </div>
                  </div>
                </div>

                {result.simulated_result?.recommended_next_action && (
                  <div className="gs-banner gs-banner-success">
                    <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div className="gs-text-sm">
                      <strong>Projected Next Action:</strong>{' '}
                      {result.simulated_result.recommended_next_action.title} —{' '}
                      {result.simulated_result.recommended_next_action.action}
                    </div>
                  </div>
                )}

                <p className="gs-text-xs gs-muted">
                  {result.limitations?.nature_of_simulation} {result.limitations?.no_case_mutation}
                </p>
              </div>
            </Card>
          )}

          {history.length > 0 && (
            <Card title={`Saved Scenario History (${history.length})`}>
              <div className="gs-stack" style={{ gap: 8 }}>
                {history.map((item) => (
                  <div
                    key={item.id || item.simulation_reference}
                    className="gs-row-between"
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-muted)',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: '0.9rem' }}>{item.simulation_reference}</strong>
                      <div className="gs-text-xs gs-muted">
                        Projected State: {item.simulated_result?.journey_state} · Forum:{' '}
                        {item.simulated_result?.consumer_commission_forum?.tier}
                      </div>
                    </div>
                    <span className="gs-text-xs gs-muted">{formatDateTime(item.created_at)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {!result && history.length === 0 && (
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FlaskConical size={18} color="var(--color-secondary-blue)" />
                <span className="gs-text-sm gs-muted">
                  Adjust scenario toggles above and run a simulation to compare outcomes.
                </span>
              </div>
            </Card>
          )}
        </div>
      )}
    </CaseWorkspaceLayout>
  );
}
