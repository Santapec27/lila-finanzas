import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Home,
  LayoutGrid,
  Lock,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { useMobileApp } from '../context/MobileAppContext';
import type { MobileRoute } from '../types/finance';
import { cn } from '../utils/format';
import { MonthSelector } from './ui';

export type HubView = 'plan' | 'mas' | null;

export interface MobileLayoutProps {
  children: React.ReactNode;
  hubView: HubView;
  onSelectHub: (hub: HubView) => void;
  onNavigateRoute: (route: MobileRoute) => void;
  onQuickAdd: () => void;
}

interface DrawerItem {
  id: MobileRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}

// All 9 core apartados requested in the spec
const DRAWER_ITEMS: DrawerItem[] = [
  { id: 'inicio', label: 'Inicio', icon: Home },
  { id: 'cuentas', label: 'Mis cuentas', icon: Wallet },
  { id: 'movimientos', label: 'Movimientos', icon: Receipt },
  { id: 'presupuestos', label: 'Presupuestos', icon: Target },
  { id: 'deudas', label: 'Mis deudas', icon: CreditCard },
  { id: 'ahorros', label: 'Mis ahorros', icon: PiggyBank },
  { id: 'pagos_fijos', label: 'Pagos fijos', icon: CalendarClock },
  { id: 'informes', label: 'Informes', icon: BarChart3 },
  { id: 'configuracion', label: 'Configuración', icon: Settings },
];

const ROUTE_TITLES: Record<MobileRoute, string> = {
  inicio: 'Inicio',
  cuentas: 'Mis cuentas',
  movimientos: 'Movimientos',
  presupuestos: 'Presupuestos',
  deudas: 'Mis deudas',
  ahorros: 'Mis ahorros',
  pagos_fijos: 'Pagos fijos',
  ingresos_recurrentes: 'Recurrentes',
  cierre: 'Cierre de mes',
  informes: 'Informes',
  configuracion: 'Configuración',
};

const ROUTES_WITH_MONTH_SELECTOR = new Set<MobileRoute>([
  'inicio',
  'movimientos',
  'presupuestos',
  'pagos_fijos',
  'ingresos_recurrentes',
  'cierre',
  'informes',
]);

export const MobileLayout: React.FC<MobileLayoutProps> = ({
  children,
  hubView,
  onSelectHub,
  onNavigateRoute,
  onQuickAdd,
}) => {
  const {
    profile,
    route,
    activePeriod,
    setActivePeriod,
    lockApp,
    toasts,
    dismissToast,
    quickCreateOpen,
    closeQuickCreate,
    hapticLight,
    themeMode,
    resolvedTheme,
    setThemeMode,
  } = useMobileApp();

  const [drawerOpen, setDrawerOpen] = useState(false);

  const cycleThemeMode = () => {
    const order = ['system', 'dark', 'light'] as const;
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    setThemeMode(next);
  };

  // Android hardware back button handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listenerHandle: { remove: () => Promise<void> } | null = null;

    CapacitorApp.addListener('backButton', () => {
      if (quickCreateOpen) {
        closeQuickCreate();
        return;
      }
      if (drawerOpen) {
        setDrawerOpen(false);
        return;
      }
      if (hubView !== null) {
        onSelectHub(null);
        return;
      }
      if (route !== 'inicio') {
        onNavigateRoute('inicio');
        return;
      }
      void CapacitorApp.exitApp();
    })
      .then((handle) => {
        listenerHandle = handle;
      })
      .catch(() => undefined);

    return () => {
      if (listenerHandle) {
        void listenerHandle.remove().catch(() => undefined);
      }
    };
  }, [quickCreateOpen, closeQuickCreate, drawerOpen, hubView, onSelectHub, route, onNavigateRoute]);

  const pageTitle =
    hubView === 'plan'
      ? 'Planificación'
      : hubView === 'mas'
        ? 'Más opciones'
        : ROUTE_TITLES[route] ?? 'Lila Finanzas';

  const showMonthSelector =
    hubView === null && ROUTES_WITH_MONTH_SELECTOR.has(route);

  const isPlanActive =
    hubView === 'plan' ||
    (hubView === null &&
      (route === 'presupuestos' ||
        route === 'deudas' ||
        route === 'ahorros' ||
        route === 'pagos_fijos'));

  const isMoreActive =
    hubView === 'mas' ||
    (hubView === null &&
      (route === 'informes' ||
        route === 'cierre' ||
        route === 'configuracion' ||
        route === 'ingresos_recurrentes'));

  const handleDrawerSelect = (target: MobileRoute) => {
    setDrawerOpen(false);
    onNavigateRoute(target);
  };

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-transparent text-plum-900">
      {/* Toast container */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="safe-top pointer-events-none fixed inset-x-0 top-2 z-[90] flex flex-col items-center gap-2 px-4"
        >
          {toasts.map((toast) => {
            const colors =
              toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : toast.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-900'
                  : toast.type === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-lilac-200 bg-white text-plum-900';
            return (
              <div
                key={toast.id}
                className={cn(
                  'animate-toast pointer-events-auto flex w-full max-w-sm items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-lg',
                  colors
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="h-4 w-4 shrink-0 opacity-80" />
                  <span className="truncate">{toast.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Cerrar aviso"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Top safe-area header */}
      <header className="safe-top sticky top-0 z-40 border-b border-[#ECE5F9]/90 bg-[#FAF8FF]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setDrawerOpen(true);
              }}
              aria-label="Abrir menú"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#ECE5F9] bg-white text-plum-800 shadow-sm transition active:scale-95 active:bg-lilac-50"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-base font-extrabold tracking-tight text-plum-900 sm:text-lg">
                  {pageTitle}
                </span>
              </div>
              {profile.name && (
                <p className="truncate text-[11px] font-medium text-lavender-600">
                  Lila Finanzas · {profile.name}
                </p>
              )}
            </div>
          </div>

          {showMonthSelector && (
            <div className="shrink-0">
              <MonthSelector
                year={activePeriod.year}
                month={activePeriod.month}
                cycleStartDay={profile.cycle_start_day}
                onChange={setActivePeriod}
              />
            </div>
          )}
        </div>
      </header>

      {/* Main scrollable content */}
      <main className="pb-nav mx-auto w-full max-w-5xl px-3.5 pt-4 sm:px-5 sm:pt-5">
        {children}
      </main>

      {/* Elevated floating quick-add movement button */}
      <div
        className="pointer-events-none fixed inset-x-0 z-40 flex justify-end px-4 sm:px-6"
        style={{
          bottom: 'calc(4.9rem + max(0.75rem, env(safe-area-inset-bottom)))',
        }}
      >
        <div className="mx-auto flex w-full max-w-5xl justify-end">
          <button
            type="button"
            onClick={() => {
              hapticLight();
              onQuickAdd();
            }}
            aria-label="Registrar nuevo movimiento"
            className="gradient-lilac pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full text-white shadow-[0_10px_28px_-6px_rgba(124,92,250,0.55)] ring-4 ring-white/90 transition-transform duration-150 active:scale-95"
          >
            <Plus className="h-7 w-7 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* Fixed 5-tab bottom navigation bar */}
      <nav
        aria-label="Navegación principal"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#ECE5F9] bg-white/95 backdrop-blur-md shadow-[0_-6px_24px_-8px_rgba(108,57,194,0.12)]"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-5 items-center px-1 pt-1.5">
          <BottomTab
            label="Inicio"
            icon={Home}
            active={hubView === null && route === 'inicio'}
            onClick={() => onNavigateRoute('inicio')}
          />
          <BottomTab
            label="Cuentas"
            icon={Wallet}
            active={hubView === null && route === 'cuentas'}
            onClick={() => onNavigateRoute('cuentas')}
          />
          <BottomTab
            label="Movim."
            icon={Receipt}
            active={hubView === null && route === 'movimientos'}
            onClick={() => onNavigateRoute('movimientos')}
          />
          <BottomTab
            label="Plan"
            icon={Target}
            active={isPlanActive}
            onClick={() => {
              hapticLight();
              onSelectHub('plan');
            }}
          />
          <BottomTab
            label="Más"
            icon={LayoutGrid}
            active={isMoreActive}
            onClick={() => {
              hapticLight();
              onSelectHub('mas');
            }}
          />
        </div>
      </nav>

      {/* Slide-over drawer listing ALL 9 exact apartados */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[65] flex"
          style={{ backgroundColor: 'var(--backdrop)' }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <aside
            aria-label="Menú lateral"
            style={{ backgroundColor: 'var(--bg-surface)', opacity: 1 }}
            className="safe-top safe-bottom flex h-full w-[82vw] max-w-[310px] flex-col border-r border-[#ECE5F9] bg-white shadow-2xl"
          >
            {/* Brand header */}
            <div className="flex items-center justify-between border-b border-[#F0EBF8] px-4 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="gradient-lilac flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-soft">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-extrabold text-plum-900">
                    Lila Finanzas
                  </p>
                  <p className="truncate text-xs font-medium text-lavender-600">
                    {profile.name || '100% privada y local'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-plum-700 active:bg-lilac-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Navigation items */}
            <div className="flex-1 overflow-y-auto px-3 py-3">
              <div className="space-y-1">
                {DRAWER_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = hubView === null && route === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleDrawerSelect(item.id)}
                      className={cn(
                        'flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-sm font-semibold transition active:scale-[0.99]',
                        active
                          ? 'bg-gradient-to-r from-[#F3EDFF] to-[#FDEBF2] text-[#6B46C1] shadow-sm'
                          : 'text-plum-800 hover:bg-lilac-50'
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                          active ? 'bg-white text-[#7C5CFA] shadow-sm' : 'bg-[#F5F1FD] text-lavender-600'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-[#F0EBF8] pt-3">
                <button
                  type="button"
                  onClick={() => handleDrawerSelect('ingresos_recurrentes')}
                  className={cn(
                    'flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-xs font-semibold transition',
                    hubView === null && route === 'ingresos_recurrentes'
                      ? 'bg-lilac-100 text-[#6B46C1]'
                      : 'text-lavender-600 hover:bg-lilac-50'
                  )}
                >
                  <Repeat className="h-4 w-4 shrink-0" />
                  <span>Ingresos recurrentes</span>
                </button>
              </div>
            </div>

            {/* Footer with theme switcher, privacy badge & optional Lock button */}
            <div className="border-t border-[#F0EBF8] px-4 py-3 space-y-2.5">
              <button
                type="button"
                onClick={cycleThemeMode}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-[#E2D8F2] bg-[#FAF8FF] px-3.5 text-xs font-bold text-plum-800 transition active:bg-lilac-100"
              >
                <span className="inline-flex items-center gap-2">
                  {themeMode === 'system' ? (
                    <Smartphone className="h-4 w-4 text-[#7C5CFA]" />
                  ) : resolvedTheme === 'dark' ? (
                    <Moon className="h-4 w-4 text-[#7C5CFA]" />
                  ) : (
                    <Sun className="h-4 w-4 text-[#7C5CFA]" />
                  )}
                  <span>Tema</span>
                </span>
                <span className="text-[11px] font-semibold text-lavender-600">
                  {themeMode === 'system'
                    ? `Sistema (${resolvedTheme === 'dark' ? 'Oscuro' : 'Claro'})`
                    : themeMode === 'dark'
                      ? 'Oscuro'
                      : 'Claro'}
                </span>
              </button>
              {profile.has_pin_lock && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    lockApp();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-[#E2D8F2] bg-[#FAF8FF] text-xs font-bold text-plum-800 transition active:bg-lilac-100"
                >
                  <Lock className="h-4 w-4 text-[#7C5CFA]" />
                  <span>Bloquear app</span>
                </button>
              )}
              <div className="flex items-center justify-between px-1 text-[11px] text-lavender-600">
                <span>100% en tu dispositivo</span>
                <span className="tabular-nums font-semibold">Ciclo día {profile.cycle_start_day}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

interface BottomTabProps {
  label: string;
  icon: React.FC<{ className?: string }>;
  active: boolean;
  onClick: () => void;
}

const BottomTab: React.FC<BottomTabProps> = ({ label, icon: Icon, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={cn(
      'flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1 text-[11px] font-semibold transition active:scale-95',
      active ? 'text-[#6B46C1]' : 'text-lavender-600'
    )}
  >
    <span
      className={cn(
        'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
        active ? 'bg-gradient-to-r from-[#EDE5FF] to-[#FDEBF2] text-[#7C5CFA]' : 'bg-transparent'
      )}
    >
      <Icon className={cn('h-[18px] w-[18px]', active && 'stroke-[2.4]')} />
    </span>
    <span className="truncate max-w-full leading-none">{label}</span>
  </button>
);

export default MobileLayout;
