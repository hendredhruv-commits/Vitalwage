import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { CompanyDataProvider } from './context/CompanyDataContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PublicLayout } from './components/layout/PublicLayout';
import { PortalLayout } from './components/layout/PortalLayout';
import { LandingPage } from './pages/public/LandingPage';
import { RoleSignInPage } from './pages/public/RoleSignInPage';
import { AboutPage } from './pages/public/AboutPage';
import { FeaturesPage } from './pages/public/FeaturesPage';
import { DemoAccessPage } from './pages/public/DemoAccessPage';
import { CeoOverviewPage } from './pages/ceo/CeoOverviewPage';
import { CeoFinancialsPage } from './pages/ceo/CeoFinancialsPage';
import { SalaryProtectionPage } from './pages/ceo/SalaryProtectionPage';
import { PayrollRiskAlertsPage } from './pages/ceo/PayrollRiskAlertsPage';
import { BusinessRecoveryPage } from './pages/ceo/BusinessRecoveryPage';
import { ProductionAnalysisPage } from './pages/ceo/ProductionAnalysisPage';
import { WhatIfSimulatorPage } from './pages/ceo/WhatIfSimulatorPage';
import { ForecastReportsPage } from './pages/ceo/ForecastReportsPage';
import {
  CeoAnnouncementsPage,
  CeoCommunicationPage,
  CeoEmployeeSalariesPage,
  CeoGrievancesPage,
  CeoSettingsPage,
  CeoWorkforcePage,
} from './pages/ceo/CeoGovernancePages';
import {
  ManagerAnnouncementsPage,
  ManagerEmployeesPage,
  ManagerGrievancesPage,
  ManagerInstructionsPage,
  ManagerInventoryPage,
  ManagerOverviewPage,
  ManagerPayrollPage,
  ManagerProductionPage,
  ManagerRecoveryPage,
  ManagerReportsPage,
} from './pages/manager/ManagerPortalPages';
import {
  EmployeeAnnouncementsPage,
  EmployeeAssistantPage,
  EmployeeDashboardPage,
  EmployeeGrievanceTrackingPage,
  EmployeeMySalaryPage,
  EmployeeNotificationsPage,
  EmployeePaymentHistoryPage,
  EmployeeProfilePage,
  EmployeeSalaryHistoryPage,
  EmployeeSubmitGrievancePage,
} from './pages/employee/EmployeePortalPages';
import type { UserRole } from './types/domain';

function RoleGuard({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const { user, authLoading, getDefaultPortalPath } = useAuth();

  if (authLoading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#07142B] text-slate-200 text-sm">
        Opening workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (user.role !== role) {
    return <Navigate to={getDefaultPortalPath(user.role)} replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      {/* First Page: Three-Role Sign-In Selection Screen */}
      <Route path="/" element={<LandingPage />} />

      {/* Role-Specific Firebase Sign-In Screen */}
      <Route path="/signin/:department" element={<RoleSignInPage />} />
      <Route path="/login" element={<Navigate to="/" replace />} />

      {/* Informational & Demo Pages */}
      <Route element={<PublicLayout />}>
        <Route path="/about" element={<AboutPage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/demo" element={<DemoAccessPage />} />
      </Route>

      {/* Portal 1: CEO / Admin Department */}
      <Route
        path="/ceo"
        element={
          <RoleGuard role="ceo">
            <PortalLayout expectedRole="ceo" />
          </RoleGuard>
        }
      >
        <Route index element={<CeoOverviewPage />} />
        <Route path="financials" element={<CeoFinancialsPage />} />
        <Route path="salary-protection" element={<SalaryProtectionPage />} />
        <Route path="risk-alerts" element={<PayrollRiskAlertsPage />} />
        <Route path="recovery" element={<BusinessRecoveryPage />} />
        <Route path="production" element={<ProductionAnalysisPage />} />
        <Route path="workforce" element={<CeoWorkforcePage />} />
        <Route path="employee-salaries" element={<CeoEmployeeSalariesPage />} />
        <Route path="what-if" element={<WhatIfSimulatorPage />} />
        <Route path="forecast-reports" element={<ForecastReportsPage />} />
        <Route path="communication" element={<CeoCommunicationPage />} />
        <Route path="announcements" element={<CeoAnnouncementsPage />} />
        <Route path="grievances" element={<CeoGrievancesPage />} />
        <Route path="settings" element={<CeoSettingsPage />} />
      </Route>

      {/* Portal 2: Management Department */}
      <Route
        path="/manager"
        element={
          <RoleGuard role="manager">
            <PortalLayout expectedRole="manager" />
          </RoleGuard>
        }
      >
        <Route index element={<ManagerOverviewPage />} />
        <Route path="employees" element={<ManagerEmployeesPage />} />
        <Route path="payroll" element={<ManagerPayrollPage />} />
        <Route path="production" element={<ManagerProductionPage />} />
        <Route path="inventory" element={<ManagerInventoryPage />} />
        <Route path="recovery" element={<ManagerRecoveryPage />} />
        <Route path="instructions" element={<ManagerInstructionsPage />} />
        <Route path="reports" element={<ManagerReportsPage />} />
        <Route path="grievances" element={<ManagerGrievancesPage />} />
        <Route path="announcements" element={<ManagerAnnouncementsPage />} />
      </Route>

      {/* Portal 3: Workers & Employees */}
      <Route
        path="/employee"
        element={
          <RoleGuard role="employee">
            <PortalLayout expectedRole="employee" />
          </RoleGuard>
        }
      >
        <Route index element={<EmployeeDashboardPage />} />
        <Route path="salary" element={<EmployeeMySalaryPage />} />
        <Route path="salary-history" element={<EmployeeSalaryHistoryPage />} />
        <Route path="payment-history" element={<EmployeePaymentHistoryPage />} />
        <Route path="notifications" element={<EmployeeNotificationsPage />} />
        <Route path="announcements" element={<EmployeeAnnouncementsPage />} />
        <Route path="submit-grievance" element={<EmployeeSubmitGrievancePage />} />
        <Route path="grievances" element={<EmployeeGrievanceTrackingPage />} />
        <Route path="assistant" element={<EmployeeAssistantPage />} />
        <Route path="profile" element={<EmployeeProfilePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <CompanyDataProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </CompanyDataProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
