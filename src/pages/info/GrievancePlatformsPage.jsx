import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  Landmark,
  PhoneCall,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { InformationalPageLayout } from '../../components/layout/InformationalPageLayout';
import { Badge, Button, Card } from '../../components/common';

const VERIFIED_DATE = '2026-12-06';

export function GrievancePlatformsPage() {
  return (
    <InformationalPageLayout
      eyebrow="Official Indian Grievance Ecosystem"
      title="Consumer Grievance Platforms: NCH vs e-Jagriti"
      subtitle="Understand how India's official pre-litigation helpline (NCH) and Consumer Commission portal (e-Jagriti) work — and how GraahakSaarthi helps you prepare before approaching them."
    >
      <div className="gs-stack-lg">
        {/* Mandatory Non-Government Portal Disclosure */}
        <div className="gs-banner gs-banner-warning">
          <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Important Clarification:</strong> GraahakSaarthi is an independent AI-powered
            case preparation and intelligence layer — it is <strong>not</strong> a government portal,
            does <strong>not</strong> auto-submit complaints to government websites, and never
            generates official docket or commission case numbers. Always file directly on official
            portals and manually save your official reference number inside GraahakSaarthi for
            tracking. (Official URLs verified as of {VERIFIED_DATE}.)
          </div>
        </div>

        {/* Comparison Overview Table */}
        <Card
          title="NCH vs e-Jagriti vs GraahakSaarthi"
          subtitle="Choosing the right channel depends on your sector, seller response, and whether you seek pre-litigation mediation or formal Consumer Commission relief."
        >
          <div style={{ overflowX: 'auto' }}>
            <table
              className="gs-table"
              style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}
            >
              <thead>
                <tr style={{ borderBottom: '2px solid var(--color-border)' }}>
                  <th style={{ padding: '12px 10px' }}>Platform</th>
                  <th style={{ padding: '12px 10px' }}>Role in Ecosystem</th>
                  <th style={{ padding: '12px 10px' }}>When Appropriate</th>
                  <th style={{ padding: '12px 10px' }}>Key Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td style={{ padding: '12px 10px', fontWeight: 700 }}>
                    National Consumer Helpline (NCH)
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    Government of India pre-litigation grievance assistance mechanism
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    Early-stage seller/service-provider non-resolution, delayed refunds, billing
                    disputes, warranty delays
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    Call <strong>1915</strong> or lodge grievance online, receive docket number, track
                    company response
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td style={{ padding: '12px 10px', fontWeight: 700 }}>
                    e-Jagriti (Consumer Commissions)
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    Official digital Consumer Commission filing &amp; case lifecycle portal
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    Formal Consumer Commission complaints before DCDRC / SCDRC / NCDRC seeking
                    enforceable orders &amp; statutory relief
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    File formal complaint &amp; annexures online, pay applicable commission fee,
                    track hearings &amp; orders
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px 10px', fontWeight: 700 }}>GraahakSaarthi</td>
                  <td style={{ padding: '12px 10px' }}>
                    AI Case Intelligence, Evidence Audit &amp; Preparation Workspace
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    Before &amp; alongside approaching a seller, NCH, regulator, or Consumer
                    Commission
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    Extract proof, build timeline, verify missing evidence, identify sector route,
                    export structured package
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="gs-banner gs-banner-info" style={{ marginTop: 16 }}>
            <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              <strong>Note:</strong> Approaching NCH is an effective pre-litigation option for many
              disputes, but filing with NCH is <strong>not</strong> a mandatory legal prerequisite
              before filing a formal complaint before a Consumer Commission under the Consumer
              Protection Act, 2019. Sector disputes (Banking, Insurance, Telecom) may also have
              dedicated ombudsman or regulator rules.
            </span>
          </div>
        </Card>

        {/* Two Side-by-Side Deep Dives */}
        <div className="gs-grid-2">
          {/* Card A: National Consumer Helpline (NCH) */}
          <Card
            title="A. National Consumer Helpline (NCH)"
            action={<Badge tone="info">Pre-Litigation Assistance</Badge>}
          >
            <div className="gs-stack">
              <p className="gs-text-sm" style={{ lineHeight: 1.65 }}>
                Administered under the Department of Consumer Affairs (Government of India), NCH
                provides an accessible pre-litigation channel where consumers can register grievances
                against companies, e-commerce marketplaces, and service providers without initiating
                formal tribunal litigation.
              </p>

              <div>
                <h3 style={{ fontSize: '0.96rem', marginBottom: 6 }}>Common Issues Handled</h3>
                <ul className="gs-text-sm gs-muted" style={{ paddingLeft: 18, lineHeight: 1.65 }}>
                  <li>E-commerce defective deliveries, return denials, and delayed refunds</li>
                  <li>Warranty repair refusals and poor after-sales service</li>
                  <li>Billing overcharges, hidden fees, and subscription cancellations</li>
                </ul>
              </div>

              <div>
                <h3 style={{ fontSize: '0.96rem', marginBottom: 6 }}>How to Register &amp; Track</h3>
                <ul className="gs-text-sm gs-muted" style={{ paddingLeft: 18, lineHeight: 1.65 }}>
                  <li>Call the national toll-free helpline <strong>1915</strong> or register on the official NCH portal.</li>
                  <li>Upload supporting invoices, payment proofs, and seller correspondence.</li>
                  <li>Save the official NCH Docket Number in GraahakSaarthi&apos;s Case Tracking tab.</li>
                </ul>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 6 }}>
                <a
                  href="https://consumerhelpline.gov.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="gs-btn gs-btn-primary gs-btn-sm"
                >
                  <PhoneCall size={14} /> Visit Official NCH Portal <ExternalLink size={12} />
                </a>
                <Link to="/case/new">
                  <Button variant="secondary" size="sm" icon={FileText}>
                    Prepare Documents with GraahakSaarthi
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          {/* Card B: e-Jagriti */}
          <Card
            title="B. e-Jagriti (Consumer Commissions Portal)"
            action={<Badge tone="success">Formal Commission Filing</Badge>}
          >
            <div className="gs-stack">
              <p className="gs-text-sm" style={{ lineHeight: 1.65 }}>
                <strong>e-Jagriti</strong> is the unified digital portal of India&apos;s Consumer
                Disputes Redressal Commissions — integrating District (DCDRC), State (SCDRC), and
                National (NCDRC) commissions for formal online filing, fee payment, case tracking,
                and hearing orders.
              </p>

              <div>
                <h3 style={{ fontSize: '0.96rem', marginBottom: 6 }}>Key Ecosystem Workflows</h3>
                <ul className="gs-text-sm gs-muted" style={{ paddingLeft: 18, lineHeight: 1.65 }}>
                  <li>Online filing of Consumer Complaints, Appeals, and Revision Petitions</li>
                  <li>Structured submission of Complaint Petition, Affidavit, Memo of Parties, and Annexures</li>
                  <li>Real-time commission scrutiny status, hearing dates, and final order access</li>
                </ul>
              </div>

              <div>
                <h3 style={{ fontSize: '0.96rem', marginBottom: 6 }}>
                  How It Differs from NCH
                </h3>
                <p className="gs-text-sm gs-muted" style={{ lineHeight: 1.65 }}>
                  While NCH facilitates company mediation, Consumer Commissions via e-Jagriti conduct
                  quasi-judicial proceedings capable of passing binding orders for refund,
                  replacement, compensation, and litigation costs.
                </p>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 6 }}>
                <a
                  href="https://e-jagriti.gov.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="gs-btn gs-btn-primary gs-btn-sm"
                >
                  <Landmark size={14} /> Visit Official e-Jagriti Portal <ExternalLink size={12} />
                </a>
                <a
                  href="https://e-jagriti.gov.in/help-docs"
                  target="_blank"
                  rel="noreferrer"
                  className="gs-btn gs-btn-secondary gs-btn-sm"
                >
                  <Scale size={14} /> Official Filing Help Docs <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </Card>
        </div>

        {/* Sector Regulators & Financial Cyber Fraud Notice */}
        <Card
          title="Sector-Specific Regulators & Urgent Cyber Fraud Channels"
          subtitle="Not every dispute goes straight to NCH or Consumer Commission. GraahakSaarthi's deterministic Route Engine checks your sector rules first."
        >
          <div className="gs-grid-3">
            <div style={{ padding: 14, border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Banking &amp; Payments (RBI)</div>
              <p className="gs-text-xs gs-muted" style={{ marginBottom: 8 }}>
                Approach your Bank/NBFC first; escalate under RB-IOS via RBI CMS if unresolved after
                30 days or rejected.
              </p>
              <a href="https://cms.rbi.org.in/" target="_blank" rel="noreferrer" className="gs-text-xs">
                cms.rbi.org.in <ExternalLink size={11} />
              </a>
            </div>
            <div style={{ padding: 14, border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Insurance (IRDAI) &amp; Telecom</div>
              <p className="gs-text-xs gs-muted" style={{ marginBottom: 8 }}>
                Use insurer GRO / Bima Bharosa (IRDAI) or TSP Complaint Centre → Appellate Authority
                (TRAI framework).
              </p>
              <a href="https://bimabharosa.irdai.gov.in/" target="_blank" rel="noreferrer" className="gs-text-xs">
                bimabharosa.irdai.gov.in <ExternalLink size={11} />
              </a>
            </div>
            <div style={{ padding: 14, border: '1px solid var(--color-danger-border)', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-danger-bg)' }}>
              <div style={{ fontWeight: 700, marginBottom: 4, color: 'var(--color-danger)' }}>
                Suspected Cyber / UPI Fraud
              </div>
              <p className="gs-text-xs" style={{ marginBottom: 8 }}>
                Report immediately via helpline <strong>1930</strong> &amp; National Cyber Crime
                Portal + notify your bank without delay.
              </p>
              <a href="https://www.cybercrime.gov.in/" target="_blank" rel="noreferrer" className="gs-text-xs">
                cybercrime.gov.in <ExternalLink size={11} />
              </a>
            </div>
          </div>
        </Card>

        {/* Visual Decision Journey + CTA */}
        <Card>
          <div className="gs-row-between">
            <div>
              <h2 className="gs-section-title">Prepare Your Complete Case Before Filing</h2>
              <p className="gs-text-sm gs-muted" style={{ marginTop: 4 }}>
                Organize your evidence, detect missing proof, compute documented INR loss, and export
                your draft complaint or Consumer Commission preparation package.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/fraud-triage">
                <Button variant="secondary" icon={Building2}>
                  Scam &amp; Fraud Triage
                </Button>
              </Link>
              <Link to="/cases">
                <Button variant="accent" icon={ArrowRight}>
                  Prepare Commission Package
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </InformationalPageLayout>
  );
}
