/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useAppContext } from './context/AppContext';
import { AppLayout } from './components/layout/AppLayout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import MonthlyPlanPage from './pages/MonthlyPlanPage';
import LogSpendingPage from './pages/LogSpendingPage';
import BudgetProgressPage from './pages/BudgetProgressPage';
import NextMonthPage from './pages/NextMonthPage';

function RequireAuth({ children }: { children: React.ReactElement }) {
  const { user } = useAppContext();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppLayout>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <RequireAuth>
                  <LandingPage />
                </RequireAuth>
              }
            />
            <Route
              path="/monthly-plan"
              element={
                <RequireAuth>
                  <MonthlyPlanPage />
                </RequireAuth>
              }
            />
            <Route
              path="/log-spending"
              element={
                <RequireAuth>
                  <LogSpendingPage />
                </RequireAuth>
              }
            />
            <Route
              path="/budget-progress"
              element={
                <RequireAuth>
                  <BudgetProgressPage />
                </RequireAuth>
              }
            />
            <Route
              path="/next-month"
              element={
                <RequireAuth>
                  <NextMonthPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </AppLayout>
      </AppProvider>
    </BrowserRouter>
  );
}
