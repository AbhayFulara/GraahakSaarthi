import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, FileCheck2, Printer, ShieldAlert, Sparkles } from 'lucide-react';
import { CaseWorkspaceLayout } from '../components/case/CaseWorkspaceLayout';
import { Badge, Button, Card, ErrorState, Spinner } from '../components/common';
import { useCaseDetails } from '../hooks/useCaseDetails';
import { intelligenceService } from '../services/intelligenceService';
import { formatCurrencyINR, formatDate, formatDateTime } from '../utils/formatters';

export function PreparationPackagePage() {
  const { id: caseId } = useParams();
  const { caseData, loading, error, refreshCase } = useCaseDetails(caseId);

  const [packages, setPackages] = useState([]);
  const [activePkg, setActivePkg] = useState(null);
  const [generating, setGenerating] = useState(false);

  const loadPackages = useCallback(async () => {
    try {
      const list = await intelligenceService.getCasePreparations(caseId);
      setPackages(list || []);
      if (list && list.length > 0 && !activePkg) {
        const full = await intelligenceService.getPreparationById(list[0].preparation_id);
        setActivePkg(full);
      }
    } catch {
      // Non-fatal
    }
  }, [caseId, activePkg]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const pkg = await intelligenceService.generatePreparation(caseId);
      setActivePkg(pkg);
      toast.success(`Generated Commission Preparation Package v${pkg.version_number}`);
      const list = await intelligenceService.getCasePreparations(caseId);
      setPackages(list || []);
    } catch (err) {
      toast.error(err.message || 'Unable to generate preparation package.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSelectPackage = async (prepId) => {
    try {
      const full = await intelligenceService.getPreparationById(prepId);
      setActivePkg(full);
    } catch (err) {
      toast.error(err.message || 'Unable to load preparation package.');
    }
  };

  return (
    <CaseWorkspaceLayout
      title="Consumer Commission Preparation"
      caseData={caseData}
      actions={
        <div className="gs-no-print" style={{ display: 'flex', gap: 8 }}>
          {activePkg && (
            <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>
              Print / Save PDF
            </Button>
          )}
          <Button
            variant="accent"
            size="sm"
            icon={Sparkles}
            loading={generating}
            onClick={handleGenerate}
          >
            Generate Preparation Package
          </Button>
        </div>
      }
    >
      {loading && <Spinner centered label="Loading preparation mode..." />}

      {!loading && error && (
        <ErrorState title="Unable to load case" description={error} onRetry={refreshCase} />
      )}

      {!loading && !error && caseData && (
        <div className="gs-stack-lg">
          {/* Mandatory Non-Filing Disclaimer per TEAM_HANDOFF.md */}
          <div className="gs-banner gs-banner-warning">
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Mandatory Disclosure:</strong> GraahakSaarthi is an assistive
              decision-support tool. Generating or saving a preparation package does not constitute
              formal filing before a District, State, or National Consumer Commission. Official
              complaint filing must be executed directly by the consumer on official government
              portals (e.g. <code>edaakhil.nic.in</code>).
            </div>
          </div>

          {packages.length > 0 && (
            <Card title={`Saved Preparation Versions (${packages.length})`}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {packages.map((p) => (
                  <Button
                    key={p.preparation_id}
                    variant={
                      activePkg?.preparation_reference === p.preparation_reference
                        ? 'primary'
                        : 'secondary'
                    }
                    size="sm"
                    onClick={() => handleSelectPackage(p.preparation_id)}
                  >
                    v{p.version_number} · {p.preparation_reference}
                  </Button>
                ))}
              </div>
            </Card>
          )}

          {!activePkg ? (
            <Card>
              <div style={{ textAlign: 'center', paddingBlock: 24 }}>
                <FileCheck2
                  size={34}
                  color="var(--color-secondary-blue)"
                  style={{ marginInline: 'auto', marginBottom: 10 }}
                />
                <h2 className="gs-section-title">Assemble Commission Preparation Dossier</h2>
                <p className="gs-text-sm gs-muted" style={{ maxWidth: 540, margin: '8px auto 18px' }}>
                  Compiles parties, chronology, sanitized evidence index, consideration-paid
                  pecuniary jurisdiction (DCDRC/SCDRC/NCDRC), and Section 69 limitation check.
                </p>
                <Button variant="primary" icon={Sparkles} loading={generating} onClick={handleGenerate}>
                  Generate Preparation Package
                </Button>
              </div>
            </Card>
          ) : (
            <div className="gs-stack-lg">
              {(activePkg.preparation_warnings || []).length > 0 && (
                <Card title="Preparation Warnings &amp; Readiness Checks">
                  <div className="gs-stack" style={{ gap: 8 }}>
                    {activePkg.preparation_warnings.map((w, i) => (
                      <div key={i} className="gs-banner gs-banner-warning">
                        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span className="gs-text-sm">{w}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <div className="gs-grid-2">
                <Card
                  title="Pecuniary Jurisdiction (2021 Rules)"
                  action={
                    <Badge tone={activePkg.jurisdiction_assessment?.status === 'DETERMINED' ? 'success' : 'warning'}>
                      {activePkg.jurisdiction_assessment?.tier || 'REVIEW'}
                    </Badge>
                  }
                >
                  <div className="gs-stack" style={{ gap: 6 }}>
                    <div style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                      {activePkg.jurisdiction_assessment?.forum || 'Requires Review'}
                    </div>
                    <div className="gs-text-sm">
                      Consideration Paid:{' '}
                      <strong>
                        {formatCurrencyINR(activePkg.consideration_details?.consideration_paid)}
                      </strong>
                    </div>
                    <div className="gs-text-xs gs-muted">
                      {activePkg.jurisdiction_assessment?.explanation ||
                        activePkg.jurisdiction_assessment?.message}
                    </div>
                    <div className="gs-text-xs gs-muted">
                      Basis: {activePkg.jurisdiction_assessment?.statutory_reference}
                    </div>
                  </div>
                </Card>

                <Card
                  title="Section 69 Limitation Assessment"
                  action={
                    <Badge
                      tone={
                        activePkg.limitation_assessment?.is_within_limitation ? 'success' : 'warning'
                      }
                    >
                      {activePkg.limitation_assessment?.status}
                    </Badge>
                  }
                >
                  <div className="gs-stack" style={{ gap: 6 }}>
                    <div className="gs-text-sm">
                      Cause of Action Date:{' '}
                      <strong>
                        {activePkg.limitation_assessment?.cause_of_action_date
                          ? formatDate(activePkg.limitation_assessment.cause_of_action_date)
                          : 'Not recorded (evaluate Journey first)'}
                      </strong>
                    </div>
                    {activePkg.limitation_assessment?.statutory_limitation_deadline && (
                      <div className="gs-text-sm">
                        2-Year Deadline:{' '}
                        <strong>
                          {formatDate(activePkg.limitation_assessment.statutory_limitation_deadline)}
                        </strong>
                      </div>
                    )}
                    <div className="gs-text-xs gs-muted">
                      {activePkg.limitation_assessment?.condonation_power_note ||
                        activePkg.limitation_assessment?.message}
                    </div>
                  </div>
                </Card>
              </div>

              <Card
                title={`Sanitized Evidence Index (${(activePkg.evidence_index || []).length})`}
                subtitle={`Generated ${formatDateTime(activePkg.generated_at)} · Ref ${activePkg.preparation_reference}`}
              >
                {(activePkg.evidence_index || []).length === 0 ? (
                  <p className="gs-text-sm gs-muted">No documents attached yet.</p>
                ) : (
                  <div className="gs-stack" style={{ gap: 8 }}>
                    {activePkg.evidence_index.map((ev) => (
                      <div
                        key={ev.evidence_id}
                        className="gs-row-between"
                        style={{
                          padding: 10,
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--color-border)',
                          backgroundColor: 'var(--color-surface-muted)',
                        }}
                      >
                        <div>
                          <strong>
                            {ev.index_number}. {ev.display_name}
                          </strong>
                          <div className="gs-text-xs gs-muted">{ev.admissibility_notice}</div>
                        </div>
                        <Badge tone="info">{ev.document_type}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      )}
    </CaseWorkspaceLayout>
  );
}
