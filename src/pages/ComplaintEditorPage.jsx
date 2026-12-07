import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Copy, Download, Eye, FileEdit, Info, Printer, RefreshCw, Save, Sparkles } from 'lucide-react';
import { CaseWorkspaceLayout } from '../components/case/CaseWorkspaceLayout';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  Modal,
  Select,
  Spinner,
  Textarea,
} from '../components/common';
import { useCaseDetails } from '../hooks/useCaseDetails';
import { useDocuments } from '../hooks/useDocuments';
import { intelligenceService } from '../services/intelligenceService';
import { REQUESTED_REMEDIES } from '../utils/constants';
import { formatCurrencyINR, formatDate, formatDateTime } from '../utils/formatters';

export function ComplaintEditorPage() {
  const { id: caseId } = useParams();
  const { caseData, loading, error, refreshCase, saveComplaintDraft } = useCaseDetails(caseId);
  const { documents } = useDocuments(caseId);

  const [saving, setSaving] = useState(false);
  const [exportingFormat, setExportingFormat] = useState(null);
  const [draftFormat, setDraftFormat] = useState('CONSUMER_COMMISSION');
  const [versions, setVersions] = useState([]);
  const [assisting, setAssisting] = useState(false);
  const [aiModeNote, setAiModeNote] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  useEffect(() => {
    if (caseId) {
      intelligenceService.listDraftVersions(caseId).then(setVersions).catch(() => {});
    }
  }, [caseId]);

  const [draft, setDraft] = useState({
    title: '',
    consumerDetails: '',
    sellerDetails: '',
    description: '',
    chronology: '',
    financialImpact: '',
    requestedRemedy: '',
    supportingEvidenceList: '',
  });

  const buildFromLocalRecords = (c, docs) => {
    const remedyLabel =
      REQUESTED_REMEDIES.find((r) => r.value === c.requestedRemedy)?.label ||
      c.requestedRemedy ||
      '';

    const chronologyLines = (c.timelineEvents || [])
      .map((evt) => `${formatDate(evt.eventDate)}: ${evt.title}${evt.description ? ` — ${evt.description}` : ''}`)
      .join('\n');

    const lossTotal = (c.lossItems || []).reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
    const financialText = (c.lossItems || []).length
      ? `${c.lossItems
          .map((i) => `- ${i.label}: ${formatCurrencyINR(i.amount)}`)
          .join('\n')}\nTotal Documented Loss: ${formatCurrencyINR(lossTotal)}`
      : c.amountInvolved !== null && c.amountInvolved !== undefined
      ? `Primary Amount Involved: ${formatCurrencyINR(c.amountInvolved)}`
      : '';

    const evidenceText = docs
      .map((d, idx) => `${idx + 1}. ${d.fileName}${d.notes ? ` (${d.notes})` : ''}`)
      .join('\n');

    return {
      title: c.title || '',
      consumerDetails: '',
      sellerDetails: [c.sellerName, c.orderNumber ? `Order / Ref: ${c.orderNumber}` : '']
        .filter(Boolean)
        .join('\n'),
      description: c.description || '',
      chronology: chronologyLines,
      financialImpact: financialText,
      requestedRemedy: remedyLabel,
      supportingEvidenceList: evidenceText,
    };
  };

  useEffect(() => {
    if (!caseData) return;
    if (caseData.complaintDraft) {
      setDraft({
        title: caseData.complaintDraft.title || '',
        consumerDetails: caseData.complaintDraft.consumerDetails || '',
        sellerDetails: caseData.complaintDraft.sellerDetails || '',
        description: caseData.complaintDraft.description || '',
        chronology: caseData.complaintDraft.chronology || '',
        financialImpact: caseData.complaintDraft.financialImpact || '',
        requestedRemedy: caseData.complaintDraft.requestedRemedy || '',
        supportingEvidenceList: caseData.complaintDraft.supportingEvidenceList || '',
      });
    } else {
      setDraft(buildFromLocalRecords(caseData, documents));
    }
  }, [caseData, documents]);

  const updateField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setReviewConfirmed(false);
  };

  const handleLoadFromCaseRecords = () => {
    if (!caseData) return;
    setDraft((prev) => ({
      ...buildFromLocalRecords(caseData, documents),
      consumerDetails: prev.consumerDetails,
    }));
    setReviewConfirmed(false);
    toast.success('Synced editable fields with your case records.');
  };

  const handleAiAssist = async () => {
    setAssisting(true);
    try {
      const res = await intelligenceService.assistComplaintDraft(caseId);
      const suggested = res?.draft || {};
      setDraft((prev) => ({
        title: suggested.title || prev.title,
        consumerDetails: prev.consumerDetails,
        sellerDetails: suggested.sellerDetails || prev.sellerDetails,
        description: suggested.description || prev.description,
        chronology: suggested.chronology || prev.chronology,
        financialImpact: suggested.financialImpact || prev.financialImpact,
        requestedRemedy: suggested.requestedRemedy || prev.requestedRemedy,
        supportingEvidenceList: suggested.supportingEvidenceList || prev.supportingEvidenceList,
      }));
      setAiModeNote({
        mode: res?.ai_mode || 'RAG_ASSISTED',
        disclaimer: res?.disclaimer || 'Review every factual statement and figure carefully before filing.',
      });
      setReviewConfirmed(false);
      toast.success(`AI draft assistance applied (${res?.ai_mode || 'RAG'}). Review carefully before saving.`);
    } catch (err) {
      toast.error(err.message || 'AI draft assistance could not be completed.');
    } finally {
      setAssisting(false);
    }
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await saveComplaintDraft({ ...draft, draftFormat });
      await intelligenceService
        .saveDraftVersion(caseId, {
          draft_format: draftFormat,
          draft,
          user_confirmed_facts: reviewConfirmed,
        })
        .catch(() => {});
      intelligenceService.listDraftVersions(caseId).then(setVersions).catch(() => {});
      toast.success('Complaint draft & version snapshot saved to your case.');
    } catch (err) {
      toast.error(err.message || 'Could not save complaint draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportFile = async (format) => {
    if (!reviewConfirmed) {
      toast.error('Please confirm you have verified all details before exporting.');
      return;
    }
    setExportingFormat(format);
    try {
      await saveComplaintDraft({ ...draft, draftFormat }).catch(() => {});
      await intelligenceService.exportDraftFile(caseId, format, draft);
      toast.success(`Downloaded ${format.toUpperCase()} complaint file.`);
    } catch (err) {
      toast.error(err.message || `Could not export ${format.toUpperCase()}.`);
    } finally {
      setExportingFormat(null);
    }
  };

  const formatPlainTextComplaint = () => {
    return [
      `COMPLAINT TITLE: ${draft.title || '—'}`,
      `CASE REFERENCE: ${caseData?.referenceNumber || '—'}`,
      '',
      '1. CONSUMER DETAILS',
      draft.consumerDetails || '—',
      '',
      '2. SELLER / PLATFORM DETAILS',
      draft.sellerDetails || '—',
      '',
      '3. ISSUE DESCRIPTION',
      draft.description || '—',
      '',
      '4. CHRONOLOGY OF EVENTS',
      draft.chronology || '—',
      '',
      '5. DOCUMENTED FINANCIAL IMPACT',
      draft.financialImpact || '—',
      '',
      '6. REQUESTED REMEDY',
      draft.requestedRemedy || '—',
      '',
      '7. SUPPORTING EVIDENCE LIST',
      draft.supportingEvidenceList || '—',
    ].join('\n');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(formatPlainTextComplaint());
      toast.success('Complaint text copied to clipboard.');
    } catch {
      toast.error('Unable to copy automatically. Open Preview to select and copy manually.');
    }
  };

  const handlePrint = () => {
    if (!reviewConfirmed) {
      toast.error('Please check the review confirmation box before printing.');
      return;
    }
    window.print();
  };

  return (
    <CaseWorkspaceLayout
      title="Complaint Editor"
      caseData={caseData}
      actions={
        <div className="gs-no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={handleLoadFromCaseRecords}>
            Sync Case Records
          </Button>
          <Button
            variant="accent"
            size="sm"
            icon={Sparkles}
            loading={assisting}
            onClick={handleAiAssist}
          >
            AI Draft Assist
          </Button>
          <Button variant="secondary" size="sm" icon={Eye} onClick={() => setPreviewOpen(true)}>
            Preview
          </Button>
          <Button variant="secondary" size="sm" icon={Copy} onClick={handleCopyText}>
            Copy Text
          </Button>
          <Button variant="primary" size="sm" icon={Save} loading={saving} onClick={handleSaveDraft}>
            Save Draft
          </Button>
        </div>
      }
    >
      {loading && <Spinner centered label="Loading complaint editor..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load complaint editor"
          description={error}
          onRetry={refreshCase}
        />
      )}

      {!loading && !error && caseData && (
        <>
          <div className="gs-stack-lg gs-no-print">
            <div className="gs-banner gs-banner-info">
              <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Structured Complaint Editor:</strong> Draft fields sync from your verified
                case facts, timeline, and financial breakdown. You can use{' '}
                <strong>AI Draft Assist</strong> for CPA 2019–grounded phrasing and edit every
                section freely before exporting or filing on{' '}
                <strong>e-daakhil.nic.in</strong>.
                {aiModeNote && (
                  <div className="gs-text-xs" style={{ marginTop: 6 }}>
                    Mode: <strong>{aiModeNote.mode}</strong> — {aiModeNote.disclaimer}
                  </div>
                )}
              </div>
            </div>

            <Card
              title="Structured Consumer Complaint Draft"
              action={
                caseData.complaintDraft?.updatedAt && (
                  <Badge tone="success">
                    Saved {formatDateTime(caseData.complaintDraft.updatedAt)}
                  </Badge>
                )
              }
            >
              <div className="gs-stack">
                <div style={{ maxWidth: 380 }}>
                  <Select
                    label="Complaint Format"
                    options={[
                      { value: 'CONSUMER_COMMISSION', label: 'Consumer Commission Filing Preparation' },
                      { value: 'NCH_GRIEVANCE', label: 'NCH Pre-Litigation Grievance Summary' },
                      { value: 'SELLER_COMPLAINT', label: 'Seller / Service Provider Formal Notice' },
                      { value: 'FOLLOW_UP_LETTER', label: 'Escalation / Follow-Up Reminder Letter' },
                    ]}
                    value={draftFormat}
                    onChange={(e) => setDraftFormat(e.target.value)}
                  />
                </div>
                <Input
                  label="Complaint Title"
                  value={draft.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="Concise title describing your consumer dispute"
                />

                <div className="gs-grid-2">
                  <Textarea
                    label="Consumer Details"
                    rows={3}
                    value={draft.consumerDetails}
                    onChange={(e) => updateField('consumerDetails', e.target.value)}
                    placeholder="Your full name, contact number, email, and residential city/state"
                  />
                  <Textarea
                    label="Seller Details"
                    rows={3}
                    value={draft.sellerDetails}
                    onChange={(e) => updateField('sellerDetails', e.target.value)}
                    placeholder="Seller legal/store name, platform, order number, and support contact"
                  />
                </div>

                <Textarea
                  label="Issue Description"
                  rows={5}
                  value={draft.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Factual narrative of what went wrong"
                />

                <Textarea
                  label="Chronology"
                  rows={4}
                  value={draft.chronology}
                  onChange={(e) => updateField('chronology', e.target.value)}
                  placeholder="Date-by-date sequence of purchase, issue discovery, and seller contact"
                />

                <div className="gs-grid-2">
                  <Textarea
                    label="Financial Impact"
                    rows={4}
                    value={draft.financialImpact}
                    onChange={(e) => updateField('financialImpact', e.target.value)}
                    placeholder="Itemized documented losses in INR"
                  />
                  <Textarea
                    label="Requested Remedy"
                    rows={4}
                    value={draft.requestedRemedy}
                    onChange={(e) => updateField('requestedRemedy', e.target.value)}
                    placeholder="Refund, replacement, repair, or fee reversal requested"
                  />
                </div>

                <Textarea
                  label="Supporting Evidence List"
                  rows={4}
                  value={draft.supportingEvidenceList}
                  onChange={(e) => updateField('supportingEvidenceList', e.target.value)}
                  placeholder="List of attached invoices, receipts, warranty documents, and screenshots"
                />
              </div>
            </Card>

            <Card title="Review, Copy &amp; Print-Friendly Export">
              <div className="gs-stack">
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={reviewConfirmed}
                    onChange={(e) => setReviewConfirmed(e.target.checked)}
                    style={{ marginTop: 3 }}
                  />
                  <span>
                    I have manually reviewed all consumer details, dates, amounts, and supporting
                    evidence in this draft for factual accuracy.
                  </span>
                </label>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Button variant="primary" icon={Save} loading={saving} onClick={handleSaveDraft}>
                    Save Draft &amp; Version
                  </Button>
                  <Button variant="secondary" icon={Eye} onClick={() => setPreviewOpen(true)}>
                    Preview
                  </Button>
                  <Button variant="secondary" icon={Copy} onClick={handleCopyText}>
                    Copy Complaint Text
                  </Button>
                  <Button
                    variant="accent"
                    icon={Download}
                    loading={exportingFormat === 'pdf'}
                    disabled={!reviewConfirmed}
                    onClick={() => handleExportFile('pdf')}
                  >
                    Export PDF
                  </Button>
                  <Button
                    variant="secondary"
                    icon={Download}
                    loading={exportingFormat === 'docx'}
                    disabled={!reviewConfirmed}
                    onClick={() => handleExportFile('docx')}
                  >
                    Export DOCX
                  </Button>
                  <Button
                    variant="secondary"
                    icon={Printer}
                    disabled={!reviewConfirmed}
                    onClick={handlePrint}
                  >
                    Print View
                  </Button>
                </div>

                {versions.length > 0 && (
                  <div style={{ paddingTop: 8, borderTop: '1px solid var(--color-border)' }}>
                    <div className="gs-text-xs gs-muted" style={{ fontWeight: 700, marginBottom: 4 }}>
                      Saved Draft Versions ({versions.length})
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {versions.slice(0, 5).map((v) => (
                        <Button
                          key={v.id}
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDraft(v.draft_payload);
                            setDraftFormat(v.draft_format || 'CONSUMER_COMMISSION');
                            toast.success(`Loaded Version #${v.version_number}`);
                          }}
                        >
                          v{v.version_number} ({v.draft_format})
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Dedicated Print-Only View */}
          <div className="gs-print-only" style={{ color: '#000000', fontSize: '12pt', lineHeight: 1.5 }}>
            <h1 style={{ fontSize: '16pt', marginBottom: 4 }}>{draft.title || 'Consumer Complaint'}</h1>
            <p style={{ marginBottom: 16 }}>Case Reference: {caseData.referenceNumber}</p>
            <h2 style={{ fontSize: '12pt', marginTop: 12 }}>1. Consumer Details</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{draft.consumerDetails || '—'}</p>
            <h2 style={{ fontSize: '12pt', marginTop: 12 }}>2. Seller Details</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{draft.sellerDetails || '—'}</p>
            <h2 style={{ fontSize: '12pt', marginTop: 12 }}>3. Issue Description</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{draft.description || '—'}</p>
            <h2 style={{ fontSize: '12pt', marginTop: 12 }}>4. Chronology</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{draft.chronology || '—'}</p>
            <h2 style={{ fontSize: '12pt', marginTop: 12 }}>5. Financial Impact</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{draft.financialImpact || '—'}</p>
            <h2 style={{ fontSize: '12pt', marginTop: 12 }}>6. Requested Remedy</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{draft.requestedRemedy || '—'}</p>
            <h2 style={{ fontSize: '12pt', marginTop: 12 }}>7. Supporting Evidence List</h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{draft.supportingEvidenceList || '—'}</p>
          </div>
        </>
      )}

      {/* Preview Modal */}
      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Complaint Draft Preview"
        size="lg"
        footer={
          <>
            <Button variant="secondary" icon={Copy} onClick={handleCopyText}>
              Copy Text
            </Button>
            <Button variant="primary" onClick={() => setPreviewOpen(false)}>
              Close
            </Button>
          </>
        }
      >
        <div className="gs-stack" style={{ fontSize: '0.92rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileEdit size={18} color="var(--color-navy)" />
            <h3 style={{ fontSize: '1.12rem' }}>{draft.title || 'Untitled Complaint'}</h3>
          </div>
          <div>
            <strong>1. Consumer Details</strong>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>{draft.consumerDetails || '—'}</p>
          </div>
          <div>
            <strong>2. Seller Details</strong>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>{draft.sellerDetails || '—'}</p>
          </div>
          <div>
            <strong>3. Issue Description</strong>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>{draft.description || '—'}</p>
          </div>
          <div>
            <strong>4. Chronology</strong>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>{draft.chronology || '—'}</p>
          </div>
          <div>
            <strong>5. Financial Impact</strong>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>{draft.financialImpact || '—'}</p>
          </div>
          <div>
            <strong>6. Requested Remedy</strong>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>{draft.requestedRemedy || '—'}</p>
          </div>
          <div>
            <strong>7. Supporting Evidence List</strong>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>
              {draft.supportingEvidenceList || '—'}
            </p>
          </div>
        </div>
      </Modal>
    </CaseWorkspaceLayout>
  );
}
