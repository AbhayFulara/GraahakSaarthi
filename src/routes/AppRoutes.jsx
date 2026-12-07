import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { NotFoundPage } from '../pages/NotFoundPage';
import { HomePage } from '../pages/HomePage';
import { HowItWorksPage } from '../pages/info/HowItWorksPage';
import { CapabilitiesPage } from '../pages/info/CapabilitiesPage';
import { DisputesPage } from '../pages/info/DisputesPage';
import { TrustPage } from '../pages/info/TrustPage';
import { GrievancePlatformsPage } from '../pages/info/GrievancePlatformsPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { DashboardPage } from '../pages/DashboardPage';
import { MyCasesPage } from '../pages/MyCasesPage';
import { NewCaseWizardPage } from '../pages/NewCaseWizardPage';
import { CaseOverviewPage } from '../pages/CaseOverviewPage';
import { EvidenceUploadPage } from '../pages/EvidenceUploadPage';
import { DocumentsLibraryPage } from '../pages/DocumentsLibraryPage';
import { EvidenceAnalysisPage } from '../pages/EvidenceAnalysisPage';
import { CaseTimelinePage } from '../pages/CaseTimelinePage';
import { CaseAnalysisPage } from '../pages/CaseAnalysisPage';
import { ConsumerRightsPage } from '../pages/ConsumerRightsPage';
import { GrievanceRoutePage } from '../pages/GrievanceRoutePage';
import { ActionPlanPage } from '../pages/ActionPlanPage';
import { FinancialLossPage } from '../pages/FinancialLossPage';
import { ComplaintEditorPage } from '../pages/ComplaintEditorPage';
import { CaseTrackingPage } from '../pages/CaseTrackingPage';
import { WhatIfSimulatorPage } from '../pages/WhatIfSimulatorPage';
import { PreparationPackagePage } from '../pages/PreparationPackagePage';
import { FraudTriagePage } from '../pages/FraudTriagePage';
import { LegalKnowledgePage } from '../pages/LegalKnowledgePage';
import { SettingsPage } from '../pages/SettingsPage';

export function AppRoutes() {
  return (
    <Routes>
      {/* Homepage & Public Informational Pages */}
      <Route path="/" element={<HomePage />} />
      <Route path="/how-it-works" element={<HowItWorksPage />} />
      <Route path="/about" element={<HowItWorksPage />} />
      <Route path="/capabilities" element={<CapabilitiesPage />} />
      <Route path="/features" element={<CapabilitiesPage />} />
      <Route path="/disputes" element={<DisputesPage />} />
      <Route path="/grievance-platforms" element={<GrievancePlatformsPage />} />
      <Route path="/trust" element={<TrustPage />} />
      <Route path="/privacy" element={<TrustPage />} />
      <Route path="/terms" element={<TrustPage />} />
      <Route path="/welcome" element={<Navigate to="/" replace />} />

      {/* Public Auth & Knowledge / Triage Tools */}
      <Route path="/auth/login" element={<LoginPage />} />
      <Route path="/auth/register" element={<RegisterPage />} />
      <Route path="/legal" element={<LegalKnowledgePage />} />
      <Route path="/fraud-triage" element={<FraudTriagePage />} />
      <Route path="/assistant" element={<ConsumerRightsPage />} />

      {/* Protected Main Workspace */}
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/cases" element={<ProtectedRoute><MyCasesPage /></ProtectedRoute>} />
      <Route path="/documents" element={<ProtectedRoute><DocumentsLibraryPage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

      {/* Protected Case Creation & Case Workspace */}
      <Route path="/case/new" element={<ProtectedRoute><NewCaseWizardPage /></ProtectedRoute>} />
      <Route path="/case/:id" element={<ProtectedRoute><CaseOverviewPage /></ProtectedRoute>} />
      <Route path="/case/:id/evidence" element={<ProtectedRoute><EvidenceUploadPage /></ProtectedRoute>} />
      <Route path="/case/:id/upload" element={<ProtectedRoute><EvidenceUploadPage /></ProtectedRoute>} />
      <Route path="/case/:id/evidence-analysis" element={<ProtectedRoute><EvidenceAnalysisPage /></ProtectedRoute>} />
      <Route path="/case/:id/timeline" element={<ProtectedRoute><CaseTimelinePage /></ProtectedRoute>} />
      <Route path="/case/:id/analysis" element={<ProtectedRoute><CaseAnalysisPage /></ProtectedRoute>} />
      <Route path="/case/:id/route" element={<ProtectedRoute><GrievanceRoutePage /></ProtectedRoute>} />
      <Route path="/case/:id/action-plan" element={<ProtectedRoute><ActionPlanPage /></ProtectedRoute>} />
      <Route path="/case/:id/loss" element={<ProtectedRoute><FinancialLossPage /></ProtectedRoute>} />
      <Route path="/case/:id/draft" element={<ProtectedRoute><ComplaintEditorPage /></ProtectedRoute>} />
      <Route path="/case/:id/track" element={<ProtectedRoute><CaseTrackingPage /></ProtectedRoute>} />
      <Route path="/case/:id/simulator" element={<ProtectedRoute><WhatIfSimulatorPage /></ProtectedRoute>} />
      <Route path="/case/:id/preparation" element={<ProtectedRoute><PreparationPackagePage /></ProtectedRoute>} />

      {/* Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
