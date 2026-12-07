import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  Calculator,
  CheckSquare,
  FileEdit,
  Route as RouteIcon,
  Scale,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { InformationalPageLayout } from '../../components/layout/InformationalPageLayout';
import { Badge, Button, Card } from '../../components/common';

const PLATFORM_CAPABILITIES = [
  {
    icon: Upload,
    title: 'Structured Evidence Centre & OCR',
    availability: 'Active (Server + OCR)',
    tone: 'success',
    desc: 'Upload PDFs and images into authenticated MySQL-backed case storage with PyMuPDF text extraction, OCR, and entity parsing.',
  },
  {
    icon: BrainCircuit,
    title: 'Evidence-to-Case Intelligence',
    availability: 'Active (AI + Hybrid RAG)',
    tone: 'success',
    desc: 'Runs automated 4-pillar evidence strength evaluation, missing-proof checks, contradiction detection, and CPA 2019 statutory analysis.',
  },
  {
    icon: Scale,
    title: 'Consumer Rights AI Assistant',
    availability: 'Active (Hybrid RAG)',
    tone: 'success',
    desc: 'Case-aware statutory Q&A grounded in indexed Consumer Protection Act, 2019 provisions with verified citations and explicit AI mode disclosure.',
  },
  {
    icon: RouteIcon,
    title: 'India Consumer Route Engine',
    availability: 'Active (Rule Engine)',
    tone: 'success',
    desc: 'Deterministic sector-aware routing covering E-Commerce, Banking (RB-IOS 2026), Insurance (IRDAI), Telecom, Food, Air Travel, and Consumer Commissions.',
  },
  {
    icon: Calculator,
    title: 'Financial Impact & Interest Calculator',
    availability: 'Active (MySQL Snapshot)',
    tone: 'success',
    desc: 'Computes gross/net documented monetary loss and simple interest snapshots while clearly separating documented loss from potential remedies.',
  },
  {
    icon: FileEdit,
    title: 'AI-Assisted Complaint Editor & Export',
    availability: 'Active (PDF & DOCX)',
    tone: 'success',
    desc: 'Generate, edit, preview, copy, print, or export structured complaint packages in PDF and DOCX formats after confirming facts.',
  },
  {
    icon: CheckSquare,
    title: 'Case Tracking, Simulator & Prep',
    availability: 'Active (MySQL Persistence)',
    tone: 'success',
    desc: 'Manage status, escalation milestones, follow-up tasks, What-if simulations, Scam/Fraud Triage, and Commission Preparation packages.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent AI Operating Modes',
    availability: 'Core Design Principle',
    tone: 'info',
    desc: 'Distinguishes user facts, OCR extractions, AI inferences (GEMINI_RAG vs LOCAL_HYBRID_RAG), and official statutory citations without fabrication.',
  },
];

export function CapabilitiesPage() {
  return (
    <InformationalPageLayout
      eyebrow="Platform Capabilities"
      title="Tools Built for Structured Consumer Resolution"
      subtitle="GraahakSaarthi combines deterministic Indian statutory rules, authenticated MySQL persistence, document OCR, and grounded Hybrid RAG."
    >
      <div className="gs-stack-lg">
        <div className="gs-grid-2">
          {PLATFORM_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <Card key={cap.title}>
                <div className="gs-row-between" style={{ marginBottom: 12 }}>
                  <div className="gs-pipeline-icon">
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <Badge tone={cap.tone}>{cap.availability}</Badge>
                </div>
                <h2 style={{ fontSize: '1.08rem', marginBottom: 6 }}>{cap.title}</h2>
                <p className="gs-text-sm gs-muted" style={{ lineHeight: 1.6 }}>
                  {cap.desc}
                </p>
              </Card>
            );
          })}
        </div>

        <Card>
          <div className="gs-row-between">
            <div>
              <h2 className="gs-section-title">Explore the Workspace</h2>
              <p className="gs-text-sm gs-muted" style={{ marginTop: 4 }}>
                Start organizing your consumer complaint and supporting proof today.
              </p>
            </div>
            <Link to="/dashboard">
              <Button variant="accent" icon={ArrowRight}>
                Open Dashboard
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </InformationalPageLayout>
  );
}
