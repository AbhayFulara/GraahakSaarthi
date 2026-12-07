import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, History } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Badge, Button, Card, ErrorState, Spinner } from '../components/common';
import { intelligenceService } from '../services/intelligenceService';
import { formatDate } from '../utils/formatters';

export function LegalKnowledgePage() {
  const [rules, setRules] = useState([]);
  const [currentVersions, setCurrentVersions] = useState([]);
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [r, cv] = await Promise.all([
          intelligenceService.getLegalRules(),
          intelligenceService.getCurrentLegalVersions(),
        ]);
        if (mounted) {
          setRules(r || []);
          setCurrentVersions(cv || []);
        }
      } catch (err) {
        if (mounted) setError(err.message || 'Unable to load legal knowledge rules.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const handleInspectVersions = async (ruleId) => {
    try {
      const data = await intelligenceService.getRuleVersions(ruleId);
      setSelectedHistory(data);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AppLayout title="Legal Rules & Versions">
      <div className="gs-stack-lg">
        <div>
          <h1 className="gs-page-title">Statutory Legal Knowledge &amp; Version Tracking</h1>
          <p className="gs-page-subtitle">
            Verified Indian consumer statutes and regulatory schemes with temporal effective dates
            (e.g., CPA 2019, 2021 Pecuniary Jurisdiction Rules, RB-IOS 2026 vs 2021).
          </p>
        </div>

        {loading && <Spinner centered label="Loading statutory rule versions..." />}

        {!loading && error && <ErrorState title="Unable to load legal rules" description={error} />}

        {!loading && !error && (
          <>
            <Card
              title={`Currently Effective Verified Provisions (${currentVersions.length})`}
              subtitle="Draft unverified rules are quarantined from production routing."
            >
              {currentVersions.length === 0 ? (
                <p className="gs-text-sm gs-muted">
                  No rule versions seeded yet (run backend Phase 1 migration).
                </p>
              ) : (
                <div className="gs-stack" style={{ gap: 10 }}>
                  {currentVersions.map((v) => (
                    <div
                      key={v.version_id || v.id}
                      style={{
                        padding: 14,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface-muted)',
                      }}
                    >
                      <div className="gs-row-between" style={{ marginBottom: 4 }}>
                        <strong style={{ color: 'var(--color-navy)' }}>
                          {v.title} (v{v.version_tag})
                        </strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <Badge tone="info">{v.sector}</Badge>
                          <Badge tone="success">{v.verification_status}</Badge>
                        </div>
                      </div>
                      <p className="gs-text-sm">{v.summary}</p>
                      <div className="gs-text-xs gs-muted" style={{ marginTop: 6 }}>
                        Effective from: {formatDate(v.effective_from)} · Citation:{' '}
                        {v.statutory_reference}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title={`Registered Statutory Instruments (${rules.length})`}>
              <div className="gs-grid-2">
                {rules.map((r) => (
                  <div
                    key={r.id || r.rule_code}
                    style={{
                      padding: 14,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-muted)',
                    }}
                  >
                    <div className="gs-row-between" style={{ marginBottom: 6 }}>
                      <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <BookOpen size={15} color="var(--color-secondary-blue)" />
                        {r.short_name || r.title}
                      </strong>
                      <Badge tone="neutral">{r.sector}</Badge>
                    </div>
                    <p className="gs-text-xs gs-muted" style={{ marginBottom: 10 }}>
                      {r.description}
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={History}
                      onClick={() => handleInspectVersions(r.rule_code || r.id)}
                    >
                      View Version History
                    </Button>
                  </div>
                ))}
              </div>
            </Card>

            {selectedHistory && (
              <Card
                title={`Version History: ${selectedHistory.rule?.title}`}
                subtitle={`Enacting Body: ${selectedHistory.rule?.enacting_body || 'India'}`}
              >
                <div className="gs-stack" style={{ gap: 10 }}>
                  {(selectedHistory.versions || []).map((ver) => (
                    <div
                      key={ver.id}
                      style={{
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface-muted)',
                      }}
                    >
                      <div className="gs-row-between">
                        <strong>
                          Version {ver.version_tag} — {ver.statutory_reference}
                        </strong>
                        <Badge tone={ver.verification_status === 'VERIFIED' ? 'success' : 'neutral'}>
                          {ver.verification_status}
                        </Badge>
                      </div>
                      <p className="gs-text-sm" style={{ marginTop: 4 }}>
                        {ver.summary}
                      </p>
                      <div className="gs-text-xs gs-muted" style={{ marginTop: 4 }}>
                        Effective: {formatDate(ver.effective_from)}{' '}
                        {ver.effective_to ? `to ${formatDate(ver.effective_to)}` : '(Current)'}
                        {ver.official_source_url && (
                          <>
                            {' · '}
                            <a href={ver.official_source_url} target="_blank" rel="noreferrer">
                              Official Source <ExternalLink size={11} />
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
