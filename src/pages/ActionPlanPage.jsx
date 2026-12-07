import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  CheckSquare,
  ListChecks,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { CaseWorkspaceLayout } from '../components/case/CaseWorkspaceLayout';
import { Badge, Button, Card, ErrorState, Spinner } from '../components/common';
import { useCaseDetails } from '../hooks/useCaseDetails';
import { intelligenceService } from '../services/intelligenceService';
import { formatCurrencyINR } from '../utils/formatters';

const CATEGORY_LABELS = {
  IMMEDIATE_ACTIONS: 'Immediate Actions',
  EVIDENCE_TO_COLLECT: 'Evidence to Collect',
  INFORMATION_TO_CONFIRM: 'Information to Confirm',
  SELLER_COMMUNICATION: 'Seller Communication',
  CONDITIONAL_ESCALATION: 'Conditional Escalation',
  COMPLAINT_PREPARATION: 'Complaint Preparation',
  FOLLOW_UP: 'Follow-Up & Reference Tracking',
};

function priorityTone(priority) {
  if (priority === 'HIGH') return 'danger';
  if (priority === 'MEDIUM') return 'warning';
  return 'info';
}

export function ActionPlanPage() {
  const { id: caseId } = useParams();
  const { caseData, loading, error, refreshCase } = useCaseDetails(caseId);

  const [plan, setPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [convertingId, setConvertingId] = useState(null);
  const [convertedIds, setConvertedIds] = useState(new Set());

  const loadPlan = useCallback(async () => {
    setPlanLoading(true);
    try {
      const data = await intelligenceService.getActionPlan(caseId);
      setPlan(data);
    } catch (err) {
      toast.error(err.message || 'Could not load action plan.');
    } finally {
      setPlanLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const handleRegenerate = async () => {
    setGenerating(true);
    try {
      const data = await intelligenceService.generateActionPlan(caseId);
      setPlan(data);
      toast.success('Personalized action plan refreshed from latest case facts and evidence.');
    } catch (err) {
      toast.error(err.message || 'Unable to regenerate action plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleConvertToTask = async (action) => {
    setConvertingId(action.id);
    try {
      await intelligenceService.convertActionToTask(caseId, {
        title: action.title,
        why_recommended: action.why_recommended,
      });
      setConvertedIds((prev) => new Set([...prev, action.id]));
      toast.success('Added action to your Case Tracking tasks.');
    } catch (err) {
      toast.error(err.message || 'Could not add task.');
    } finally {
      setConvertingId(null);
    }
  };

  return (
    <CaseWorkspaceLayout
      title="Personalized Action Plan"
      caseData={caseData}
      actions={
        <Button
          variant="accent"
          size="sm"
          icon={RefreshCw}
          loading={generating}
          onClick={handleRegenerate}
        >
          Regenerate Action Plan
        </Button>
      }
    >
      {loading && <Spinner centered label="Loading case details..." />}

      {!loading && error && (
        <ErrorState title="Unable to load case" description={error} onRetry={refreshCase} />
      )}

      {!loading && !error && caseData && (
        <div className="gs-stack-lg">
          {planLoading && !plan && <Spinner centered label="Building personalized action plan..." />}

          {plan && (
            <>
              <div className="gs-grid-3">
                <Card title="Evidence Readiness">
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                    {plan.evidence_score ?? 0}/100
                  </div>
                  <Badge tone="info">{plan.evidence_tier || 'UNVERIFIED'}</Badge>
                </Card>

                <Card title="Documented Net Loss">
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-accent-green)' }}>
                    {formatCurrencyINR(plan.documented_net_loss_inr || 0)}
                  </div>
                  <div className="gs-text-xs gs-muted">Sector: {plan.sector || 'ECOMMERCE'}</div>
                </Card>

                <Card title="Journey State">
                  <div style={{ fontWeight: 700, color: 'var(--color-secondary-blue)' }}>
                    {plan.journey_state || 'NOT_STARTED'}
                  </div>
                  <div className="gs-text-xs gs-muted">{plan.total_actions || 0} tailored action(s)</div>
                </Card>
              </div>

              <Card
                title="Case-Specific Recommended Actions"
                subtitle={plan.disclaimer}
                action={<Badge tone="neutral">{plan.plan_reference}</Badge>}
              >
                <div className="gs-stack">
                  {(plan.actions || []).map((act) => {
                    const isConverted = convertedIds.has(act.id);
                    return (
                      <div
                        key={act.id}
                        style={{
                          padding: 16,
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--color-border)',
                          backgroundColor: 'var(--color-surface-muted)',
                        }}
                      >
                        <div className="gs-row-between" style={{ marginBottom: 6 }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <Badge tone={priorityTone(act.priority)}>{act.priority}</Badge>
                            <Badge tone="neutral">
                              {CATEGORY_LABELS[act.category] || act.category}
                            </Badge>
                          </div>

                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {act.target_route && (
                              <Link to={act.target_route}>
                                <Button variant="secondary" size="sm" icon={ArrowRight}>
                                  Open Step
                                </Button>
                              </Link>
                            )}
                            <Button
                              variant={isConverted ? 'ghost' : 'primary'}
                              size="sm"
                              icon={isConverted ? CheckSquare : Plus}
                              disabled={isConverted}
                              loading={convertingId === act.id}
                              onClick={() => handleConvertToTask(act)}
                            >
                              {isConverted ? 'Added to Tasks' : 'Add as Task'}
                            </Button>
                          </div>
                        </div>

                        <div style={{ fontWeight: 700, color: 'var(--color-navy)', marginBottom: 4 }}>
                          <ListChecks size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                          {act.title}
                        </div>
                        <p className="gs-text-sm gs-muted" style={{ lineHeight: 1.55 }}>
                          <strong>Why recommended:</strong> {act.why_recommended}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </>
          )}
        </div>
      )}
    </CaseWorkspaceLayout>
  );
}
