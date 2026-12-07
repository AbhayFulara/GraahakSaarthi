import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  FileWarning,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CaseWorkspaceLayout } from '../components/case/CaseWorkspaceLayout';
import { Badge, Button, Card, ErrorState, Select, Spinner, Textarea } from '../components/common';
import { useCaseDetails } from '../hooks/useCaseDetails';
import { useDocuments } from '../hooks/useDocuments';
import { intelligenceService } from '../services/intelligenceService';
import { MVP_ISSUE_CATEGORIES } from '../utils/constants';
import { formatCurrencyINR, getCategoryLabel } from '../utils/formatters';

export function CaseAnalysisPage() {
  const { id: caseId } = useParams();
  const { caseData, loading, error, refreshCase } = useCaseDetails(caseId);
  const { documents } = useDocuments(caseId);

  const [analysis, setAnalysis] = useState(null);
  const [running, setRunning] = useState(false);
  const [aiError, setAiError] = useState(null);

  const [contradictions, setContradictions] = useState([]);
  const [sellerClaimInput, setSellerClaimInput] = useState('');
  const [checkingContradictions, setCheckingContradictions] = useState(false);

  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState('WHATSAPP_OR_CHAT');
  const [chatAnalysis, setChatAnalysis] = useState(null);
  const [analyzingChat, setAnalyzingChat] = useState(false);

  const [darkText, setDarkText] = useState('');
  const [darkScreenType, setDarkScreenType] = useState('CHECKOUT');
  const [darkDocId, setDarkDocId] = useState('');
  const [darkResult, setDarkResult] = useState(null);
  const [analyzingDark, setAnalyzingDark] = useState(false);

  useEffect(() => {
    if (caseData?.aiAnalysis && !analysis) {
      setAnalysis(caseData.aiAnalysis);
    }
  }, [caseData, analysis]);

  useEffect(() => {
    if (caseId) {
      intelligenceService
        .getFindings(caseId)
        .then((res) => {
          if (Array.isArray(res?.contradictions)) setContradictions(res.contradictions);
          if (!analysis && res?.runs?.[0]?.output_payload) {
            setAnalysis(res.runs[0].output_payload);
          }
        })
        .catch(() => {});
    }
  }, [caseId]);

  const handleRunContradictionCheck = async () => {
    setCheckingContradictions(true);
    try {
      const res = await intelligenceService.detectContradictions(caseId, sellerClaimInput);
      setContradictions(res.contradictions || []);
      toast.success('Evidence & statement discrepancy check completed.');
    } catch (err) {
      toast.error(err.message || 'Contradiction check failed.');
    } finally {
      setCheckingContradictions(false);
    }
  };

  const handleContradictionStatus = async (cId, status) => {
    try {
      await intelligenceService.updateContradictionStatus(caseId, cId, status);
      setContradictions((prev) =>
        prev.map((c) => (c.id === cId ? { ...c, verification_status: status } : c))
      );
      toast.success('Updated discrepancy verification status.');
    } catch (err) {
      toast.error(err.message || 'Could not update status.');
    }
  };

  const handleAnalyzeChat = async (e) => {
    e.preventDefault();
    if (chatText.trim().length < 5) {
      toast.error('Paste WhatsApp, email, or customer-support text to analyze.');
      return;
    }
    setAnalyzingChat(true);
    try {
      const res = await intelligenceService.analyzeConversation({
        transcript_text: chatText,
        source_channel: chatChannel,
        case_id: caseId,
      });
      setChatAnalysis(res);
      toast.success('Conversation analyzed cleanly.');
    } catch (err) {
      toast.error(err.message || 'Conversation analysis failed.');
    } finally {
      setAnalyzingChat(false);
    }
  };

  const handleAnalyzeDarkPattern = async (e) => {
    e.preventDefault();
    setAnalyzingDark(true);
    try {
      const res = await intelligenceService.analyzeDarkPattern({
        description_or_text: darkText,
        screen_type: darkScreenType,
        case_id: darkDocId ? caseId : undefined,
        document_id: darkDocId || undefined,
      });
      setDarkResult(res);
      toast.success('Dark-pattern screening completed.');
    } catch (err) {
      toast.error(err.message || 'Dark-pattern check failed.');
    } finally {
      setAnalyzingDark(false);
    }
  };

  const handleRunAnalysis = async () => {
    setRunning(true);
    setAiError(null);
    try {
      const result = await intelligenceService.analyzeCase(caseId);
      setAnalysis(result);
      if (result.status === 'OFFLINE_FALLBACK') {
        toast.error('AI microservice is offline. Start FastAPI on port 8000.');
      } else {
        toast.success('AI case analysis completed.');
      }
    } catch (err) {
      setAiError(err.message || 'Unable to run AI analysis.');
      toast.error(err.message || 'Unable to run AI analysis.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <CaseWorkspaceLayout
      title="AI Case Analysis"
      caseData={caseData}
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/case/${caseId}/evidence`}>
            <Button variant="secondary" size="sm" icon={Upload}>
              Documents ({documents.length})
            </Button>
          </Link>
          <Button
            variant="accent"
            size="sm"
            icon={analysis ? RefreshCw : Sparkles}
            loading={running}
            onClick={handleRunAnalysis}
          >
            {analysis ? 'Re-run AI Analysis' : 'Run AI Case Analysis'}
          </Button>
        </div>
      }
    >
      {loading && <Spinner centered label="Loading case intelligence workspace..." />}

      {!loading && error && (
        <ErrorState title="Unable to load case details" description={error} onRetry={refreshCase} />
      )}

      {!loading && !error && caseData && (
        <div className="gs-stack-lg">
          <div className="gs-banner gs-banner-info">
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Assistive Case Intelligence:</strong> Findings below combine your recorded case
              narrative, attached documents, timeline, and Consumer Protection Act, 2019 RAG retrieval.
              AI observations are assistive and never constitute verified legal conclusions.
            </div>
          </div>

          {aiError && (
            <div className="gs-banner gs-banner-danger">
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{aiError}</span>
            </div>
          )}

          {/* Case Context Summary */}
          <Card
            title="Case Input Context"
            subtitle="Verified consumer facts stored in MySQL"
            action={
              <div style={{ display: 'flex', gap: 8 }}>
                <Badge tone="info">{documents.length} Document(s)</Badge>
                {analysis?.ai_mode && <Badge tone="success">{analysis.ai_mode}</Badge>}
              </div>
            }
          >
            <div className="gs-grid-3">
              <div>
                <span className="gs-text-xs gs-muted">Dispute Category</span>
                <div style={{ fontWeight: 600 }}>
                  {getCategoryLabel(caseData.category, MVP_ISSUE_CATEGORIES)} ({caseData.backendCategory})
                </div>
              </div>
              <div>
                <span className="gs-text-xs gs-muted">Consideration / Claimed Amount</span>
                <div style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                  {formatCurrencyINR(caseData.amountInvolved)}
                </div>
              </div>
              <div>
                <span className="gs-text-xs gs-muted">Timeline Events</span>
                <div style={{ fontWeight: 600 }}>
                  {(caseData.timelineEvents || []).length} event(s)
                </div>
              </div>
            </div>
          </Card>

          {!analysis && !running && (
            <Card>
              <div style={{ textAlign: 'center', paddingBlock: 24 }}>
                <BrainCircuit
                  size={34}
                  color="var(--color-secondary-blue)"
                  style={{ marginInline: 'auto', marginBottom: 10 }}
                />
                <h2 className="gs-section-title">Ready for AI Case Intelligence</h2>
                <p className="gs-text-sm gs-muted" style={{ maxWidth: 520, margin: '8px auto 18px' }}>
                  Click below to run hybrid Consumer Protection Act, 2019 RAG retrieval, fact
                  extraction, missing-proof detection, and consistency checks on this case.
                </p>
                <Button variant="primary" icon={Sparkles} onClick={handleRunAnalysis}>
                  Run AI Case Analysis
                </Button>
              </div>
            </Card>
          )}

          {running && <Spinner centered label="Analyzing case facts and retrieving CPA 2019 sections..." />}

          {analysis && !running && (
            <>
              <div className="gs-grid-2">
                <Card
                  title="1. Identified Issue"
                  action={<Badge tone="info">{analysis.identified_issue?.category || caseData.backendCategory}</Badge>}
                >
                  <p className="gs-text-sm" style={{ lineHeight: 1.6 }}>
                    {analysis.identified_issue?.summary}
                  </p>
                </Card>

                <Card
                  title="2. Confidence &amp; Verification Status"
                  action={
                    <Badge tone="warning">
                      {analysis.confidence_and_verification?.verification_status || 'ASSISTIVE_OBSERVATION'}
                    </Badge>
                  }
                >
                  <div className="gs-stack" style={{ gap: 6 }}>
                    <div className="gs-text-sm">
                      <strong>Grounding Level:</strong>{' '}
                      {analysis.confidence_and_verification?.confidence_level || 'CORPUS_GROUNDED'}
                    </div>
                    <div className="gs-text-xs gs-muted">
                      {analysis.confidence_and_verification?.disclaimer}
                    </div>
                  </div>
                </Card>

                <Card title="3. Extracted Facts &amp; Identifiers">
                  <div className="gs-stack" style={{ gap: 6 }}>
                    <div className="gs-text-sm">
                      <strong>Merchant:</strong> {analysis.extracted_facts?.merchant_name || 'Not specified'}
                    </div>
                    <div className="gs-text-sm">
                      <strong>Amounts Detected:</strong>{' '}
                      {(analysis.extracted_facts?.detected_amounts || []).join(', ') || 'None detected in text'}
                    </div>
                    <div className="gs-text-sm">
                      <strong>Dates Detected:</strong>{' '}
                      {(analysis.extracted_facts?.detected_dates || []).join(', ') || 'None detected in text'}
                    </div>
                    <div className="gs-text-sm">
                      <strong>Reference / Order IDs:</strong>{' '}
                      {(analysis.extracted_facts?.detected_reference_ids || []).join(', ') || 'None detected'}
                    </div>
                  </div>
                </Card>

                <Card title="4. Evidence Observations &amp; Seller Statements">
                  <div className="gs-stack" style={{ gap: 8 }}>
                    {(analysis.evidence_observations || []).length === 0 ? (
                      <p className="gs-text-sm gs-muted">No attached documents observed yet.</p>
                    ) : (
                      analysis.evidence_observations.map((obs, idx) => (
                        <div key={idx} className="gs-text-sm" style={{ display: 'flex', gap: 8 }}>
                          <CheckCircle2 size={15} color="var(--color-accent-green)" style={{ marginTop: 3, flexShrink: 0 }} />
                          <span>
                            <strong>{obs.filename}:</strong> {obs.observation}
                          </span>
                        </div>
                      ))
                    )}
                    {(analysis.seller_statements || []).length > 0 && (
                      <div style={{ paddingTop: 6, borderTop: '1px solid var(--color-border)' }}>
                        <div className="gs-text-xs" style={{ fontWeight: 700, marginBottom: 4 }}>
                          Seller / Support Statements Noted in Narrative:
                        </div>
                        {analysis.seller_statements.map((st, i) => (
                          <div key={i} className="gs-text-xs gs-muted">
                            • {st}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>

                <Card title="5. Missing Evidence Gaps">
                  {(analysis.missing_proof || []).length === 0 ? (
                    <p className="gs-text-sm gs-muted">No critical missing document gaps flagged.</p>
                  ) : (
                    <div className="gs-stack" style={{ gap: 8 }}>
                      {analysis.missing_proof.map((m, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                          <FileWarning size={16} color="var(--color-warning)" style={{ marginTop: 2, flexShrink: 0 }} />
                          <div>
                            <div className="gs-text-sm" style={{ fontWeight: 700 }}>
                              {m.title} <Badge tone="warning">{m.priority}</Badge>
                            </div>
                            <div className="gs-text-xs gs-muted">{m.reason}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card title="6. Possible Inconsistencies">
                  {(analysis.possible_inconsistencies || []).length === 0 ? (
                    <p className="gs-text-sm gs-muted">No date or evidence inconsistencies flagged.</p>
                  ) : (
                    <div className="gs-stack" style={{ gap: 8 }}>
                      {analysis.possible_inconsistencies.map((inc, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                          <AlertTriangle size={16} color="var(--color-danger)" style={{ marginTop: 2, flexShrink: 0 }} />
                          <div className="gs-text-sm">{inc.explanation}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              <Card
                title="7. Important Findings &amp; CPA 2019 Statutory Citations"
                subtitle="Grounded in the indexed Consumer Protection Act, 2019 text"
              >
                <div className="gs-stack">
                  {(analysis.important_findings || []).map((f, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: 14,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface-muted)',
                      }}
                    >
                      <div className="gs-row-between" style={{ marginBottom: 6 }}>
                        <strong style={{ color: 'var(--color-navy)' }}>{f.title}</strong>
                        <Badge tone="info">{f.verification_status || 'CORPUS_MATCH'}</Badge>
                      </div>
                      <p className="gs-text-sm" style={{ lineHeight: 1.55 }}>
                        {f.explanation}
                      </p>
                      <div className="gs-text-xs gs-muted" style={{ marginTop: 6, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <BookOpen size={12} /> Source: {f.official_source}
                        </span>
                        {f.epistemic_label && <Badge tone="neutral">{f.epistemic_label}</Badge>}
                        {f.supporting_evidence && <span>Basis: {f.supporting_evidence}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {(analysis.why_this_finding || []).length > 0 && (
                <Card
                  title="8. Why This Finding? — Evidence &amp; Legal Provenance"
                  subtitle="Separates confirmed case facts, OCR extracts, official law excerpts, and AI inferences"
                >
                  <div className="gs-stack">
                    {analysis.why_this_finding.map((item, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: 12,
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--color-border)',
                        }}
                      >
                        <div className="gs-row-between" style={{ marginBottom: 4 }}>
                          <strong className="gs-text-sm" style={{ color: 'var(--color-navy)' }}>
                            {item.finding}
                          </strong>
                          <Badge tone="info">{item.epistemic_label}</Badge>
                        </div>
                        <div className="gs-text-xs gs-muted">
                          <div><strong>Evidence Basis:</strong> {item.user_evidence_basis}</div>
                          <div><strong>Official Source:</strong> {item.official_source}</div>
                          <div><strong>Relevance:</strong> {item.relevance}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {(analysis.deterministic_facts || []).length > 0 && (
                <Card
                  title="9. Statutory Pecuniary Jurisdiction &amp; Filing Fee"
                  subtitle="Exact calculations per Consumer Protection Jurisdiction Rules, 2021 & Commissions Rules, 2020"
                >
                  <div className="gs-stack">
                    {analysis.deterministic_facts.map((fact, idx) => (
                      <div
                        key={idx}
                        className="gs-text-sm"
                        style={{
                          padding: 12,
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-navy-soft)',
                          border: '1px solid var(--color-border-strong)',
                        }}
                      >
                        <div style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                          Consideration Amount: Rs. {Number(fact.amount_inr || 0).toLocaleString('en-IN')}
                        </div>
                        <div style={{ marginTop: 4 }}><strong>Commission:</strong> {fact.forum}</div>
                        <div><strong>Official Filing Fee:</strong> {fact.fee_display}</div>
                        <div className="gs-text-xs gs-muted" style={{ marginTop: 4 }}>{fact.limitation}</div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {(analysis.precedents || []).length > 0 && (
                <Card
                  title="10. Relevant Supreme Court Consumer Precedents"
                  subtitle="Retrieved via Hybrid RRF from 188 Supreme Court rulings (verify applicability to your facts)"
                >
                  <div className="gs-stack">
                    {analysis.precedents.map((pc) => (
                      <div
                        key={pc.case_id}
                        style={{
                          padding: 12,
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-surface-muted)',
                          border: '1px solid var(--color-border)',
                        }}
                      >
                        <div className="gs-row-between" style={{ marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                          <strong className="gs-text-sm" style={{ color: 'var(--color-navy)' }}>
                            [{pc.case_id}] {pc.case_name} ({pc.court}, {pc.year})
                          </strong>
                          <Badge tone="neutral">Precedent</Badge>
                        </div>
                        <div className="gs-text-xs gs-muted">
                          <div><strong>Issue:</strong> {pc.issue}</div>
                          <div style={{ marginTop: 3 }}><strong>Holding:</strong> {pc.holding}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}

          {/* Evidence Conflict & Contradiction Check */}
          <Card
            title="Evidence Contradiction &amp; Refund Discrepancy Check"
            subtitle="Compares claimed amounts, seller refund statements, payment receipts, and timeline dates conservatively."
          >
            <div className="gs-stack">
              <div className="gs-grid-2">
                <Textarea
                  label="Seller Statement / Refund Claim to Cross-Check (Optional)"
                  rows={2}
                  placeholder="e.g. Seller emailed claiming Rs. 8,499 refund was processed on 18 Aug 2026"
                  value={sellerClaimInput}
                  onChange={(e) => setSellerClaimInput(e.target.value)}
                />
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <Button
                    variant="secondary"
                    icon={AlertTriangle}
                    loading={checkingContradictions}
                    onClick={handleRunContradictionCheck}
                  >
                    Detect Discrepancies
                  </Button>
                </div>
              </div>

              {contradictions.length > 0 && (
                <div className="gs-stack">
                  {contradictions.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        padding: 14,
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface-muted)',
                      }}
                    >
                      <div className="gs-row-between" style={{ marginBottom: 6 }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <Badge tone="warning">{c.severity}</Badge>
                          <strong>{c.title}</strong>
                        </div>
                        <Badge tone={c.verification_status === 'CONFIRMED_BY_USER' ? 'success' : 'neutral'}>
                          {c.verification_status}
                        </Badge>
                      </div>
                      <p className="gs-text-sm gs-muted" style={{ marginBottom: 8 }}>{c.explanation}</p>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleContradictionStatus(c.id, 'CONFIRMED_BY_USER')}
                        >
                          Confirm Issue
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleContradictionStatus(c.id, 'DISMISSED')}
                        >
                          Dismiss
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Conversation Evidence Analyzer */}
          <Card
            title="Conversation Evidence Analyzer (WhatsApp / Email / Chat)"
            subtitle="Extracts commitments, refusals, refund mentions, and dates as unverified user-supplied claims."
          >
            <form onSubmit={handleAnalyzeChat} className="gs-stack">
              <div style={{ maxWidth: 320 }}>
                <Select
                  label="Conversation Channel"
                  options={[
                    { value: 'WHATSAPP_OR_CHAT', label: 'WhatsApp / Support Chat' },
                    { value: 'EMAIL', label: 'Email Thread' },
                    { value: 'CALL_TRANSCRIPT', label: 'Call Recording Transcript' },
                  ]}
                  value={chatChannel}
                  onChange={(e) => setChatChannel(e.target.value)}
                />
              </div>
              <Textarea
                label="Paste Conversation Transcript"
                rows={4}
                placeholder="Paste messages with dates, seller replies, refund promises, or warranty denials..."
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
              />
              <div>
                <Button type="submit" variant="primary" loading={analyzingChat}>
                  Extract Promises, Refusals &amp; Dates
                </Button>
              </div>
            </form>

            {chatAnalysis && (
              <div className="gs-stack" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--color-border)' }}>
                <div className="gs-text-xs gs-muted">{chatAnalysis.caution_note}</div>
                <div className="gs-grid-2">
                  <div>
                    <strong className="gs-text-sm">Promises / Commitments ({chatAnalysis.promises_and_commitments?.length || 0})</strong>
                    <ul className="gs-text-xs gs-muted" style={{ paddingLeft: 16 }}>
                      {(chatAnalysis.promises_and_commitments || []).map((p, i) => (
                        <li key={i}>Line {p.line}: {p.excerpt}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <strong className="gs-text-sm">Refusals / Rejections ({chatAnalysis.refusals_or_rejections?.length || 0})</strong>
                    <ul className="gs-text-xs gs-muted" style={{ paddingLeft: 16 }}>
                      {(chatAnalysis.refusals_or_rejections || []).map((r, i) => (
                        <li key={i}>Line {r.line}: {r.excerpt}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* Dark Pattern Analyzer */}
          <Card
            title="Dark Pattern Screen Analyzer (CCPA Guidelines 2023)"
            subtitle="Screens checkout/pricing/subscription screenshots or text for possible manipulative design indicators."
          >
            <form onSubmit={handleAnalyzeDarkPattern} className="gs-stack">
              <div className="gs-grid-2">
                <Select
                  label="Screen Type"
                  options={[
                    { value: 'CHECKOUT', label: 'Checkout / Cart Screen' },
                    { value: 'PRICING', label: 'Pricing / Fee Breakdown' },
                    { value: 'SUBSCRIPTION', label: 'Subscription / Cancellation Flow' },
                    { value: 'ADVERTISEMENT', label: 'Offer / Countdown Ad' },
                  ]}
                  value={darkScreenType}
                  onChange={(e) => setDarkScreenType(e.target.value)}
                />
                <Select
                  label="Inspect Attached Screenshot (Optional OCR)"
                  placeholder="None — analyze pasted text"
                  options={documents.map((d) => ({ value: d.id, label: d.fileName }))}
                  value={darkDocId}
                  onChange={(e) => setDarkDocId(e.target.value)}
                />
              </div>
              <Textarea
                label="Checkout Copy / Manipulative Text Observed"
                rows={3}
                placeholder="e.g. Countdown 'Offer ends in 2 min', pre-checked insurance add-on, sudden platform fee at final step..."
                value={darkText}
                onChange={(e) => setDarkText(e.target.value)}
              />
              <div>
                <Button type="submit" variant="secondary" loading={analyzingDark}>
                  Screen Against CCPA Dark Patterns Guidelines
                </Button>
              </div>
            </form>

            {darkResult && (
              <div className="gs-stack" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--color-border)' }}>
                <Badge tone="info">{darkResult.status}</Badge>
                {(darkResult.possible_patterns || []).map((p, i) => (
                  <div key={i} className="gs-banner gs-banner-warning">
                    <div>
                      <strong>{p.title}:</strong> {p.explanation} (Matched: {(p.matched_indicators || []).join(', ')})
                    </div>
                  </div>
                ))}
                <p className="gs-text-xs gs-muted">{darkResult.disclaimer}</p>
              </div>
            )}
          </Card>
        </div>
      )}
    </CaseWorkspaceLayout>
  );
}
