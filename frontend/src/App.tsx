import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth, UserRole } from './context/AuthContext';
import { AppLayout } from './components/AppLayout';
import { LoadingState } from './components/UIStates';
import { LoginPage } from './pages/LoginPage';
import {
  StaffDashboardPage,
  ApplyLeavePage,
  MyLeaveBalancePage,
  MyLeaveHistoryPage,
  MyShiftsPage,
} from './pages/StaffPages';
import { ManagerDashboardPage } from './pages/ManagerDashboardPage';
import {
  ApprovalRequestsPage,
  LeaveImpactAnalysisPage,
  DepartmentAvailabilityPage,
  ShiftSchedulingPage,
} from './pages/ManagerWorkflowPages';
import {
  ReplacementRecommendationsPage,
  WhatIfSimulationPage,
  ReportsAnalyticsPage,
} from './pages/ManagerOptimisationPages';
import {
  EmployeeManagementPage,
  DepartmentManagementPage,
  LeavePolicySettingsPage,
  ApprovalWorkflowSettingsPage,
  AuditLogsPage,
  ProfileSettingsPage,
} from './pages/AdminPages';

const queryClient = new QueryClient();

function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: UserRole[];
}) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <LoadingState label="Verifying session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/staff/dashboard" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={
            <Navigate
              to={user?.role === 'STAFF' ? '/staff/dashboard' : '/manager/dashboard'}
              replace
            />
          }
        />
        <Route path="staff/dashboard" element={<StaffDashboardPage />} />
        <Route path="staff/apply-leave" element={<ApplyLeavePage />} />
        <Route path="staff/leave-balance" element={<MyLeaveBalancePage />} />
        <Route path="staff/leave-history" element={<MyLeaveHistoryPage />} />
        <Route path="staff/shifts" element={<MyShiftsPage />} />

        <Route
          path="manager/dashboard"
          element={
            <ProtectedRoute roles={['MANAGER', 'ADMIN']}>
              <ManagerDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="manager/approvals"
          element={
            <ProtectedRoute roles={['MANAGER', 'ADMIN']}>
              <ApprovalRequestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="manager/impact"
          element={
            <ProtectedRoute roles={['MANAGER', 'ADMIN']}>
              <LeaveImpactAnalysisPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="manager/availability"
          element={
            <ProtectedRoute roles={['MANAGER', 'ADMIN']}>
              <DepartmentAvailabilityPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="manager/scheduling"
          element={
            <ProtectedRoute roles={['MANAGER', 'ADMIN']}>
              <ShiftSchedulingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="manager/recommendations"
          element={
            <ProtectedRoute roles={['MANAGER', 'ADMIN']}>
              <ReplacementRecommendationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="manager/simulation"
          element={
            <ProtectedRoute roles={['MANAGER', 'ADMIN']}>
              <WhatIfSimulationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="manager/reports"
          element={
            <ProtectedRoute roles={['MANAGER', 'ADMIN']}>
              <ReportsAnalyticsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="admin/employees"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <EmployeeManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/departments"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <DepartmentManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/policies"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <LeavePolicySettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/workflows"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <ApprovalWorkflowSettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/audit-logs"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AuditLogsPage />
            </ProtectedRoute>
          }
        />
        <Route path="profile" element={<ProfileSettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
