import React, { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { Sparkles } from 'lucide-react';
import { useMobileApp } from './context/MobileAppContext';
import type { MobileRoute, MovementType } from './types/finance';
import { MobileLayout, type HubView } from './components/MobileLayout';
import { OnboardingPage } from './pages/OnboardingPage';
import { LockScreenPage } from './pages/LockScreenPage';
import { DashboardPage } from './pages/DashboardPage';
import { AccountsPage } from './pages/AccountsPage';
import { MovementFormModal, MovementsPage } from './pages/MovementsPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { DebtsPage } from './pages/DebtsPage';
import { SavingsPage } from './pages/SavingsPage';
import { FixedPaymentsPage } from './pages/FixedPaymentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { PlanHubPage } from './pages/PlanHubPage';
import { MoreHubPage } from './pages/MoreHubPage';
import { Spinner } from './components/ui';

export const App: React.FC = () => {
  const {
    ready,
    profile,
    isLocked,
    route,
    setRoute,
    quickCreateOpen,
    openQuickCreate,
    closeQuickCreate,
  } = useMobileApp();

  const [hubView, setHubView] = useState<HubView>(null);
  const [quickType, setQuickType] = useState<'expense' | 'income' | 'transfer'>('expense');

  // Hide native splash screen once persisted state finishes loading
  useEffect(() => {
    if (!ready) return;
    if (Capacitor.isNativePlatform()) {
      SplashScreen.hide().catch(() => undefined);
    }
  }, [ready]);

  const handleNavigateRoute = useCallback(
    (next: MobileRoute) => {
      setHubView(null);
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [setRoute]
  );

  // Also close hub overlays when any peer page (like MoreHubPage) calls context setRoute()
  useEffect(() => {
    setHubView(null);
  }, [route]);

  const handleQuickMovement = useCallback(
    (type: MovementType) => {
      const normalized: 'expense' | 'income' | 'transfer' =
        type === 'income' ? 'income' : type === 'transfer' ? 'transfer' : 'expense';
      setQuickType(normalized);
      openQuickCreate();
    },
    [openQuickCreate]
  );

  // 1. Loading splash
  if (!ready) {
    return (
      <div className="safe-top safe-bottom flex min-h-dvh w-full flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="gradient-lilac flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-[0_14px_34px_-10px_rgba(124,92,250,0.45)]">
          <Sparkles className="h-8 w-8" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-plum-900">
            Lila Finanzas
          </h1>
          <p className="mt-1 text-xs text-lavender-600">
            Cargando tus datos locales...
          </p>
        </div>
        <Spinner />
      </div>
    );
  }

  // 2. First launch guided onboarding (zero demo data!)
  if (!profile.onboarding_completed) {
    return <OnboardingPage />;
  }

  // 3. Optional PIN / password lock screen
  if (isLocked) {
    return <LockScreenPage />;
  }

  // 4. Main mobile shell
  const renderContent = () => {
    if (hubView === 'plan') {
      return <PlanHubPage />;
    }
    if (hubView === 'mas') {
      return <MoreHubPage />;
    }

    switch (route) {
      case 'inicio':
        return <DashboardPage onQuickMovement={handleQuickMovement} />;
      case 'cuentas':
        return <AccountsPage />;
      case 'movimientos':
        return <MovementsPage />;
      case 'ingresos_recurrentes':
        return <MovementsPage initialTab="recurrentes" />;
      case 'presupuestos':
        return <BudgetsPage />;
      case 'deudas':
        return <DebtsPage />;
      case 'ahorros':
        return <SavingsPage />;
      case 'pagos_fijos':
        return <FixedPaymentsPage />;
      case 'cierre':
        return <ReportsPage initialTab="cierre" />;
      case 'informes':
        return <ReportsPage />;
      case 'configuracion':
        return <SettingsPage />;
      default:
        return <DashboardPage onQuickMovement={handleQuickMovement} />;
    }
  };

  return (
    <MobileLayout
      hubView={hubView}
      onSelectHub={setHubView}
      onNavigateRoute={handleNavigateRoute}
      onQuickAdd={() => handleQuickMovement('expense')}
    >
      {renderContent()}

      {/* Global quick-add movement modal reachable from the floating '+' button on any tab */}
      <MovementFormModal
        open={quickCreateOpen}
        onClose={closeQuickCreate}
        defaultType={quickType}
      />
    </MobileLayout>
  );
};

export default App;
