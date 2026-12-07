import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BookOpen,
  CloudOff,
  ExternalLink,
  MessageSquare,
  Scale,
  Send,
  Sparkles,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Badge, Button, Card, Select, Spinner } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useCases } from '../hooks/useCases';
import { intelligenceService } from '../services/intelligenceService';
import { MVP_ISSUE_CATEGORIES } from '../utils/constants';
import { getCategoryLabel } from '../utils/formatters';

const SUGGESTED_QUESTIONS = [
  'My builder delayed flat possession and wants to forfeit 25% of my Rs. 45,00,000 payment. Which commission has jurisdiction, what is the filing fee, and is 25% forfeiture legal?',
  'An e-commerce app added a Rs. 99 charity donation automatically at checkout and refuses a refund for a defective item. What rules apply?',
  'Who qualifies as a consumer under the Consumer Protection Act, 2019?',
  'What is the time limit (limitation period) under Section 69 to file a consumer complaint?',
];

export function ConsumerRightsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const { cases } = useCases();

  const initialCaseId = searchParams.get('caseId') || '';
  const [selectedCaseId, setSelectedCaseId] = useState(initialCaseId);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [aiHealth, setAiHealth] = useState(null);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    intelligenceService.getSystemHealth().then((res) => setAiHealth(res.ai));
  }, []);

  const selectedCase = useMemo(
    () => (isAuthenticated ? cases.find((c) => c.id === selectedCaseId) || null : null),
    [cases, selectedCaseId, isAuthenticated]
  );

  const handleCaseChange = (e) => {
    const val = e.target.value;
    setSelectedCaseId(val);
    if (val) setSearchParams({ caseId: val });
    else setSearchParams({});
  };

  const submitQuestion = async (textToAsk) => {
    const trimmed = (textToAsk ?? question).trim();
    if (trimmed.length < 2) {
      toast.error('Please enter a consumer rights question.');
      return;
    }

    setAsking(true);
    if (!textToAsk) setQuestion('');

    const entryId = Date.now();
    setMessages((prev) => [
      ...prev,
      {
        id: entryId,
        question: trimmed,
        caseTitle: selectedCase ? `${selectedCase.referenceNumber} — ${selectedCase.title}` : null,
        loading: true,
        result: null,
        error: null,
      },
    ]);

    try {
      const res = await intelligenceService.askRightsAssistant({
        question: trimmed,
        caseId: selectedCase ? selectedCase.id : null,
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === entryId ? { ...m, loading: false, result: res } : m))
      );
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) => (m.id === entryId ? { ...m, loading: false, error: err.message } : m))
      );
    } finally {
      setAsking(false);
    }
  };

  const handleAsk = (e) => {
    e.preventDefault();
    submitQuestion();
  };

  return (
    <AppLayout title="Consumer Rights Assistant">
      <div className="gs-stack-lg">
        <div className="gs-row-between">
          <div>
            <h1 className="gs-page-title">Consumer Rights Assistant (CPA 2019 RAG)</h1>
            <p className="gs-page-subtitle">
              Ask consumer-rights questions grounded directly in the Consumer Protection Act, 2019
              corpus with statutory section citations.
            </p>
          </div>
          {aiHealth && (
            <Badge tone={aiHealth.isHealthy ? 'success' : 'warning'}>
              {aiHealth.isHealthy
                ? `AI Online · ${aiHealth.data?.rag_corpus_chunks || 377} Corpus + ${aiHealth.data?.rag_lite_statutes_count || 134} Statutes + ${aiHealth.data?.rag_lite_cases_count || 188} SC Rulings`
                : 'AI Service Offline'}
            </Badge>
          )}
        </div>

        {aiHealth && !aiHealth.isHealthy && (
          <div className="gs-banner gs-banner-warning">
            <CloudOff size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>AI Microservice Unreachable:</strong> Start the Python FastAPI AI service on
              port 8000 (`uvicorn main:app --port 8000`) to query the CPA 2019 RAG assistant.
            </div>
          </div>
        )}

        <div className="gs-dashboard-grid">
          <Card
            title="Consumer Rights Inquiry"
            subtitle="Answers are retrieved from indexed CPA 2019 statutory provisions — never fabricated."
            action={
              <Badge tone="info">
                <Sparkles size={12} /> Hybrid RAG
              </Badge>
            }
          >
            <div className="gs-stack">
              {isAuthenticated && (
                <Select
                  label="Attach Case Context (Optional)"
                  placeholder="General consumer rights question (no case selected)"
                  options={cases.map((c) => ({
                    value: c.id,
                    label: `${c.referenceNumber} — ${c.title}`,
                  }))}
                  value={selectedCaseId}
                  onChange={handleCaseChange}
                />
              )}

              {selectedCase && (
                <div
                  className="gs-banner gs-banner-info"
                  style={{ justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{selectedCase.title}</div>
                    <div className="gs-text-xs">
                      Category: {getCategoryLabel(selectedCase.category, MVP_ISSUE_CATEGORIES)} ·
                      Seller: {selectedCase.sellerName || '—'}
                    </div>
                  </div>
                  <Link to={`/case/${selectedCase.id}`}>
                    <Button variant="secondary" size="sm">
                      Open Case
                    </Button>
                  </Link>
                </div>
              )}

              {/* Quick Prompt Chips */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={asking}
                    onClick={() => submitQuestion(q)}
                    className="gs-btn gs-btn-secondary gs-btn-sm"
                    style={{ fontSize: '0.78rem', textAlign: 'left' }}
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Conversation Display */}
              <div
                style={{
                  minHeight: 260,
                  maxHeight: 520,
                  overflowY: 'auto',
                  padding: 16,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-surface-muted)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                }}
              >
                {messages.length === 0 ? (
                  <div
                    style={{
                      margin: 'auto',
                      textAlign: 'center',
                      maxWidth: 440,
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    <Scale
                      size={28}
                      color="var(--color-secondary-blue)"
                      style={{ marginInline: 'auto', marginBottom: 8 }}
                    />
                    <div style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                      Ask About Your Indian Consumer Rights
                    </div>
                    <p className="gs-text-xs gs-muted" style={{ marginTop: 4 }}>
                      Select a quick question above or type your own dispute question below. Every
                      answer cites matching Consumer Protection Act, 2019 sections.
                    </p>
                  </div>
                ) : (
                  messages.map((item) => (
                    <div key={item.id} className="gs-stack" style={{ gap: 10 }}>
                      <div
                        style={{
                          padding: 12,
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-brand-navy)',
                          color: '#ffffff',
                          alignSelf: 'flex-end',
                          maxWidth: '88%',
                        }}
                      >
                        <div className="gs-text-xs" style={{ opacity: 0.8, marginBottom: 2 }}>
                          {item.caseTitle || 'General Consumer Inquiry'}
                        </div>
                        <div className="gs-text-sm">{item.question}</div>
                      </div>

                      {item.loading ? (
                        <div style={{ padding: 10 }}>
                          <Spinner label="Retrieving CPA 2019 provisions..." />
                        </div>
                      ) : item.error ? (
                        <div className="gs-banner gs-banner-danger">
                          <CloudOff size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                          <span>{item.error}</span>
                        </div>
                      ) : (
                        item.result && (
                          <div
                            style={{
                              padding: 14,
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--color-surface)',
                              border: '1px solid var(--color-border)',
                              alignSelf: 'flex-start',
                              maxWidth: '96%',
                            }}
                          >
                            <div
                              className="gs-row-between"
                              style={{ marginBottom: 8, gap: 8, flexWrap: 'wrap' }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  fontWeight: 700,
                                  fontSize: '0.82rem',
                                  color: 'var(--color-navy)',
                                }}
                              >
                                <MessageSquare size={14} color="var(--color-accent-green)" />
                                GraahakSaarthi RAG Response
                              </div>
                              <Badge tone="info">{item.result.ai_mode}</Badge>
                            </div>

                            <p
                              className="gs-text-sm"
                              style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}
                            >
                              {item.result.answer}
                            </p>

                            {Array.isArray(item.result.deterministic_facts) &&
                              item.result.deterministic_facts.length > 0 && (
                                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
                                  <div className="gs-text-xs" style={{ fontWeight: 700, marginBottom: 6 }}>
                                    Verified Statutory Jurisdiction &amp; Fee Calculation:
                                  </div>
                                  <div className="gs-stack" style={{ gap: 6 }}>
                                    {item.result.deterministic_facts.map((fact, idx) => (
                                      <div
                                        key={idx}
                                        className="gs-text-xs"
                                        style={{
                                          padding: 10,
                                          borderRadius: 'var(--radius-sm)',
                                          backgroundColor: 'var(--color-navy-soft)',
                                          border: '1px solid var(--color-border-strong)',
                                        }}
                                      >
                                        <div style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                                          Consideration: Rs. {Number(fact.amount_inr || 0).toLocaleString('en-IN')}
                                        </div>
                                        <div style={{ marginTop: 3 }}>
                                          <strong>Forum:</strong> {fact.forum}
                                        </div>
                                        <div>
                                          <strong>Official Fee:</strong> {fact.fee_display}
                                        </div>
                                        <div className="gs-muted" style={{ marginTop: 2 }}>
                                          <strong>Limitation:</strong> {fact.limitation}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                            {Array.isArray(item.result.citations) &&
                              item.result.citations.length > 0 && (
                                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
                                  <div className="gs-text-xs" style={{ fontWeight: 700, marginBottom: 6 }}>
                                    Retrieved Statutory &amp; Guideline Citations ({item.result.citations.length}):
                                  </div>
                                  <div className="gs-stack" style={{ gap: 6 }}>
                                    {item.result.citations.slice(0, 4).map((cit) => (
                                      <div
                                        key={cit.chunk_id}
                                        className="gs-text-xs"
                                        style={{
                                          padding: 8,
                                          borderRadius: 'var(--radius-sm)',
                                          backgroundColor: 'var(--color-surface-muted)',
                                          border: '1px solid var(--color-border)',
                                        }}
                                      >
                                        <div style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                                          [{cit.chunk_id}] {cit.act} — Section/Rule {cit.section_number}: {cit.section_title}
                                        </div>
                                        <div className="gs-muted" style={{ marginTop: 3 }}>
                                          {cit.excerpt}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                            {Array.isArray(item.result.precedents) &&
                              item.result.precedents.length > 0 && (
                                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
                                  <div className="gs-text-xs" style={{ fontWeight: 700, marginBottom: 6 }}>
                                    Relevant Supreme Court Precedents ({item.result.precedents.length}):
                                  </div>
                                  <div className="gs-stack" style={{ gap: 6 }}>
                                    {item.result.precedents.slice(0, 3).map((pc) => (
                                      <div
                                        key={pc.case_id}
                                        className="gs-text-xs"
                                        style={{
                                          padding: 8,
                                          borderRadius: 'var(--radius-sm)',
                                          backgroundColor: 'var(--color-surface-muted)',
                                          border: '1px solid var(--color-border)',
                                        }}
                                      >
                                        <div className="gs-row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                                          <strong style={{ color: 'var(--color-navy)' }}>
                                            [{pc.case_id}] {pc.case_name} ({pc.year})
                                          </strong>
                                          {pc.link && (
                                            <a
                                              href={pc.link}
                                              target="_blank"
                                              rel="noreferrer"
                                              style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 600 }}
                                            >
                                              Judgment Search <ExternalLink size={11} />
                                            </a>
                                          )}
                                        </div>
                                        <div className="gs-muted" style={{ marginTop: 3 }}>
                                          <strong>Issue:</strong> {pc.issue}
                                        </div>
                                        <div style={{ marginTop: 2 }}>
                                          <strong>Holding:</strong> {pc.holding}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                            <p className="gs-text-xs gs-muted" style={{ marginTop: 10 }}>
                              {item.result.disclaimer}
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAsk} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="gs-input"
                  style={{ flex: 1, minWidth: 240 }}
                  placeholder="Ask a question about consumer rights, warranties, refunds, or commissions..."
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  disabled={asking}
                  aria-label="Consumer rights question"
                />
                <Button type="submit" variant="primary" icon={Send} loading={asking}>
                  Ask Assistant
                </Button>
              </form>
            </div>
          </Card>

          <Card title="Official Portals &amp; Legal Sources">
            <div className="gs-stack">
              <div className="gs-text-sm gs-muted">
                GraahakSaarthi grounds all statutory responses in official Indian consumer texts and
                never replaces official filing portals:
              </div>
              {[
                {
                  title: 'Consumer Protection Act, 2019 (Act 35 of 2019)',
                  url: 'https://consumeraffairs.nic.in/acts-and-rules/consumer-protection',
                },
                {
                  title: 'National Consumer Helpline (NCH / 1915)',
                  url: 'https://consumerhelpline.gov.in',
                },
                {
                  title: 'e-Daakhil (Consumer Commission Portal)',
                  url: 'https://edaakhil.nic.in',
                },
                {
                  title: 'RBI Complaint Management System (RB-IOS 2026)',
                  url: 'https://cms.rbi.org.in',
                },
                {
                  title: 'National Cyber Crime Portal (1930)',
                  url: 'https://cybercrime.gov.in',
                },
              ].map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="gs-row-between"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-surface-muted)',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <BookOpen size={15} color="var(--color-secondary-blue)" />
                    {src.title}
                  </span>
                  <ExternalLink size={14} />
                </a>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
