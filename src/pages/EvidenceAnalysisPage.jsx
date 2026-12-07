import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  RefreshCw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CaseWorkspaceLayout } from '../components/case/CaseWorkspaceLayout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Select,
  Spinner,
  Textarea,
} from '../components/common';
import { useCaseDetails } from '../hooks/useCaseDetails';
import { useDocuments } from '../hooks/useDocuments';
import { intelligenceService } from '../services/intelligenceService';
import { EVIDENCE_DOCUMENT_TYPES } from '../utils/constants';
import { normalizeDocType } from '../utils/mappers';

function getScoreTone(level) {
  const u = String(level || '').toUpperCase();
  if (u === 'STRONG') return 'success';
  if (u === 'MODERATE') return 'info';
  return 'warning';
}

export function EvidenceAnalysisPage() {
  const { id: caseId } = useParams();
  const { caseData } = useCaseDetails(caseId);
  const { documents, loading, error, refreshDocuments, updateDocument } = useDocuments(caseId);

  const [evaluation, setEvaluation] = useState(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);

  const [noteDrafts, setNoteDrafts] = useState({});
  const [typeDrafts, setTypeDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [analyzingDocId, setAnalyzingDocId] = useState(null);
  const [docExtractions, setDocExtractions] = useState({});

  const loadEvaluation = useCallback(async () => {
    setEvalLoading(true);
    try {
      const res = await intelligenceService.getEvidenceEvaluation(caseId);
      setEvaluation(res);
    } catch {
      // Non-fatal
    } finally {
      setEvalLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadEvaluation();
  }, [loadEvaluation]);

  const handleRunEvaluation = async () => {
    setEvaluating(true);
    try {
      const res = await intelligenceService.evaluateEvidence(caseId);
      setEvaluation(res);
      toast.success(`Evidence evaluated: ${res.coverage_level} (${res.evidence_coverage_score}/100)`);
    } catch (err) {
      toast.error(err.message || 'Could not evaluate evidence.');
    } finally {
      setEvaluating(false);
    }
  };

  const getNoteValue = (doc) =>
    Object.prototype.hasOwnProperty.call(noteDrafts, doc.id) ? noteDrafts[doc.id] : doc.notes || '';

  const getTypeValue = (doc) =>
    Object.prototype.hasOwnProperty.call(typeDrafts, doc.id)
      ? typeDrafts[doc.id]
      : normalizeDocType(doc.documentType);

  const handleSaveMeta = async (doc) => {
    setSavingId(doc.id);
    try {
      await updateDocument(
        doc.id,
        {
          documentType: getTypeValue(doc),
          notes: getNoteValue(doc).trim(),
        },
        caseId
      );
      toast.success(`Updated "${doc.fileName}". Re-evaluating evidence score...`);
      await handleRunEvaluation();
    } catch (err) {
      toast.error(err.message || 'Could not save document metadata.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAnalyzeDoc = async (doc) => {
    setAnalyzingDocId(doc.id);
    try {
      const res = await intelligenceService.analyzeDocument(caseId, doc.id);
      setDocExtractions((prev) => ({ ...prev, [doc.id]: res }));
      toast.success(`Inspected "${doc.fileName}" (${res.extraction_status}).`);
    } catch (err) {
      toast.error(err.message || 'Unable to inspect document.');
    } finally {
      setAnalyzingDocId(null);
    }
  };

  const pillars = evaluation?.pillar_breakdown || {};

  return (
    <CaseWorkspaceLayout
      title="Evidence Analysis"
      caseData={caseData}
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/case/${caseId}/evidence`}>
            <Button variant="secondary" size="sm" icon={Upload}>
              Manage Evidence
            </Button>
          </Link>
          <Button
            variant="accent"
            size="sm"
            icon={RefreshCw}
            loading={evaluating}
            onClick={handleRunEvaluation}
          >
            Re-evaluate 4 Pillars
          </Button>
        </div>
      }
    >
      <div className="gs-stack-lg">
        {/* 4-Pillar Statutory Score Card */}
        <Card
          title="CPA 2019 4-Pillar Evidence Strength Assessment"
          subtitle="Deterministic coverage score across Purchase, Consideration, Defect/Deficiency, and Written Notice"
          action={
            evaluation && (
              <Badge tone={getScoreTone(evaluation.coverage_level)}>
                {evaluation.coverage_level} · {evaluation.evidence_coverage_score}/100
              </Badge>
            )
          }
        >
          {evalLoading ? (
            <Spinner label="Calculating evidence coverage..." />
          ) : evaluation ? (
            <div className="gs-stack">
              <div className="gs-grid-2">
                {[
                  ['1. Proof of Purchase / Contract', pillars.proof_of_purchase],
                  ['2. Proof of Payment / Consideration', pillars.proof_of_payment],
                  ['3. Proof of Defect / Deficiency', pillars.proof_of_defect_or_deficiency],
                  ['4. Written Notice / Communication', pillars.written_communication],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-muted)',
                    }}
                  >
                    <div className="gs-row-between">
                      <span className="gs-text-sm" style={{ fontWeight: 600 }}>
                        {label}
                      </span>
                      <Badge tone={val?.score > 0 ? 'success' : 'neutral'}>
                        {val?.score ?? 0} / {val?.max ?? 0} pts
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>

              {(evaluation.missing_proofs || []).length > 0 && (
                <div style={{ paddingTop: 6 }}>
                  <div className="gs-text-xs" style={{ fontWeight: 700, marginBottom: 6 }}>
                    Missing Recommended Statutory Proofs ({evaluation.missing_proofs.length}):
                  </div>
                  <div className="gs-stack" style={{ gap: 6 }}>
                    {evaluation.missing_proofs.map((m, idx) => (
                      <div
                        key={idx}
                        className="gs-banner gs-banner-warning"
                        style={{ padding: '10px 12px' }}
                      >
                        <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                        <div className="gs-text-xs">
                          <strong>
                            {m.title} ({m.priority}):
                          </strong>{' '}
                          {m.legal_context}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {evaluation.disclaimer && (
                <p className="gs-text-xs gs-muted">{evaluation.disclaimer}</p>
              )}
            </div>
          ) : (
            <p className="gs-text-sm gs-muted">Click Re-evaluate 4 Pillars to assess evidence coverage.</p>
          )}
        </Card>

        {loading && <Spinner centered label="Loading case documents..." />}

        {!loading && error && (
          <ErrorState title="Unable to load evidence" description={error} onRetry={refreshDocuments} />
        )}

        {!loading && !error && documents.length === 0 && (
          <EmptyState
            icon={FileSearch}
            title="No documents uploaded yet"
            description="Upload invoices, payment receipts, defect photos, or seller chat transcripts in the Evidence Centre."
            action={
              <Link to={`/case/${caseId}/evidence`}>
                <Button variant="primary" icon={Upload}>
                  Go to Evidence Centre
                </Button>
              </Link>
            }
          />
        )}

        {!loading && !error && documents.length > 0 && (
          <div className="gs-stack">
            {documents.map((doc) => {
              const ext = docExtractions[doc.id];
              const mappedProof = (evaluation?.provided_proofs || []).find(
                (p) => String(p.document_id) === String(doc.id)
              );

              return (
                <Card key={doc.id}>
                  <div className="gs-row-between" style={{ marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <h3 style={{ fontSize: '1rem' }}>{doc.fileName}</h3>
                      <p className="gs-text-xs gs-muted" style={{ marginTop: 2 }}>
                        Statutory Pillar: {mappedProof?.pillar || 'supplementary'}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Badge tone={mappedProof?.pillar !== 'supplementary' ? 'success' : 'neutral'}>
                        {mappedProof?.pillar !== 'supplementary' ? 'PILLAR MATCHED' : 'SUPPLEMENTARY'}
                      </Badge>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Sparkles}
                        loading={analyzingDocId === doc.id}
                        onClick={() => handleAnalyzeDoc(doc)}
                      >
                        Inspect / Extract Text
                      </Button>
                    </div>
                  </div>

                  {ext && (
                    <div
                      style={{
                        padding: 12,
                        marginBottom: 12,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface-muted)',
                      }}
                    >
                      <div className="gs-row-between" style={{ marginBottom: 6 }}>
                        <span className="gs-text-xs" style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <CheckCircle2 size={14} color="var(--color-accent-green)" />
                          Extraction Status: {ext.extraction_status}
                        </span>
                        <Badge tone="info">{ext.ai_mode}</Badge>
                      </div>
                      {(ext.observations || []).map((o, i) => (
                        <div key={i} className="gs-text-xs gs-muted">
                          • {o}
                        </div>
                      ))}
                      {ext.extracted_text && (
                        <pre
                          className="gs-text-xs"
                          style={{
                            marginTop: 8,
                            whiteSpace: 'pre-wrap',
                            maxHeight: 160,
                            overflowY: 'auto',
                            padding: 8,
                            backgroundColor: 'var(--color-surface)',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--color-border)',
                          }}
                        >
                          {ext.extracted_text}
                        </pre>
                      )}
                    </div>
                  )}

                  <div className="gs-stack">
                    <div className="gs-grid-2">
                      <Select
                        label="Statutory Document Type"
                        options={EVIDENCE_DOCUMENT_TYPES}
                        value={getTypeValue(doc)}
                        onChange={(e) =>
                          setTypeDrafts((prev) => ({ ...prev, [doc.id]: e.target.value }))
                        }
                      />
                      <Textarea
                        label="Document Description / Notes"
                        rows={2}
                        placeholder="Explain what this document proves..."
                        value={getNoteValue(doc)}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [doc.id]: e.target.value }))
                        }
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Save}
                        loading={savingId === doc.id}
                        onClick={() => handleSaveMeta(doc)}
                      >
                        Save &amp; Re-evaluate
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </CaseWorkspaceLayout>
  );
}
