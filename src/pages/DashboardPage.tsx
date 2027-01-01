import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  PiggyBank,
  Plus,
  Repeat,
  Scale,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMobileApp } from '../context/MobileAppContext';
import type { MovementType } from '../types/finance';
import {
  cn,
  formatCOP,
  formatCompactCOP,
  formatDateCO,
} from '../utils/format';
import { Badge, Button, Card } from '../components/ui';

export interface DashboardPageProps {
  onQuickMovement?: (type: MovementType) => void;
}

const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--bg-surface)',
  border: '1px solid var(--border-soft)',
  borderRadius: '14px',
  boxShadow: '0 8px 24px -6px rgba(108, 57, 194, 0.2)',
  fontSize: '12px',
  color: 'var(--text-main)',
  padding: '8px 12px',
};

export const DashboardPage: React.FC<DashboardPageProps> = ({ onQuickMovement }) => {
  const {
    profile,
    accounts,
    activePeriod,
    getDashboard,
    getBudgets,
    getReports,
    confirmRecurringOccurrence,
    setRoute,
    openQuickCreate,
    showToast,
  } = useMobileApp();

  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  const dashboard = useMemo(
    () => getDashboard(activePeriod.year, activePeriod.month),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getDashboard, activePeriod.year, activePeriod.month]
  );

  const budgetSummary = useMemo(
    () => getBudgets(activePeriod.year, activePeriod.month),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getBudgets, activePeriod.year, activePeriod.month]
  );

  const reports = useMemo(
    () => getReports({ year: activePeriod.year, month: activePeriod.month }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getReports, activePeriod.year, activePeriod.month]
  );

  const hasAnyData =
    accounts.length > 0 ||
    dashboard.recent_movements.length > 0 ||
    dashboard.kpis.month_income > 0 ||
    dashboard.kpis.month_expense > 0;

  const { kpis, charts } = dashboard;

  // Build cumulative savings evolution from cashflow_history + current total savings
  const savingsEvolutionData = useMemo(() => {
    const history = reports.cashflow_history ?? [];
    if (history.length === 0) return [];
    const totalDelta = history.reduce((acc, row) => acc + (row.savings_net ?? 0), 0);
    let running = Math.max(0, kpis.total_savings - totalDelta);
    return history.map((row) => {
      running = Math.max(0, running + (row.savings_net ?? 0));
      return {
        label: row.label,
        ahorro_acumulado: running,
        ahorro_mes: row.savings_net ?? 0,
      };
    });
  }, [reports.cashflow_history, kpis.total_savings]);

  const budgetPercentLabel =
    budgetSummary.global_limit > 0
      ? `${Math.round(budgetSummary.global_percent)}%`
      : 'Sin definir';

  const handleConfirmRecurring = (occId: number, name: string) => {
    setConfirmingId(occId);
    try {
      confirmRecurringOccurrence(occId);
      showToast(`Ingreso "${name}" confirmado`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo confirmar el ingreso.';
      showToast(msg, 'error');
    } finally {
      setConfirmingId(null);
    }
  };

  const triggerMovement = (type: MovementType) => {
    if (onQuickMovement) {
      onQuickMovement(type);
    } else {
      openQuickCreate();
    }
  };

  const kpiCards: Array<{
    label: string;
    value: string;
    subtitle?: string;
    icon: React.ReactNode;
    iconBg: string;
    valueColor?: string;
  }> = [
    {
      label: 'Total disponible',
      value: formatCOP(kpis.total_available),
      subtitle: `${accounts.length} ${accounts.length === 1 ? 'cuenta' : 'cuentas'}`,
      icon: <Wallet className="h-4 w-4" />,
      iconBg: 'bg-lilac-100 text-[#7C5CFA]',
    },
    {
      label: 'Ingresos del mes',
      value: formatCOP(kpis.month_income),
      subtitle: dashboard.period.label,
      icon: <ArrowDownLeft className="h-4 w-4" />,
      iconBg: 'bg-emerald-50 text-emerald-600',
      valueColor: 'text-emerald-700',
    },
    {
      label: 'Gastos del mes',
      value: formatCOP(kpis.month_expense),
      subtitle: dashboard.period.label,
      icon: <ArrowUpRight className="h-4 w-4" />,
      iconBg: 'bg-[#FDEBF2] text-[#D13F74]',
      valueColor: 'text-[#C83E72]',
    },
    {
      label: 'Dinero en ahorros',
      value: formatCOP(kpis.total_savings),
      subtitle: `Aportes mes: ${formatCompactCOP(kpis.month_savings_deposits)}`,
      icon: <PiggyBank className="h-4 w-4" />,
      iconBg: 'bg-[#F0E8FF] text-[#6B46C1]',
    },
    {
      label: 'Deudas pendientes',
      value: formatCOP(kpis.total_debt),
      subtitle: kpis.total_debt > 0 ? 'Saldo por pagar' : 'Libre de deudas',
      icon: <CreditCard className="h-4 w-4" />,
      iconBg: 'bg-rose-50 text-rose-500',
    },
    {
      label: 'Cuotas deudas pagadas',
      value: formatCOP(kpis.month_debt_payments),
      subtitle: 'En este ciclo',
      icon: <CheckCircle2 className="h-4 w-4" />,
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Balance mensual',
      value: formatCOP(kpis.month_balance),
      subtitle: kpis.month_balance >= 0 ? 'Flujo positivo' : 'Gastos superan ingresos',
      icon: <Scale className="h-4 w-4" />,
      iconBg: kpis.month_balance >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500',
      valueColor: kpis.month_balance >= 0 ? 'text-emerald-700' : 'text-rose-600',
    },
    {
      label: '% Presupuesto',
      value: budgetPercentLabel,
      subtitle:
        budgetSummary.global_limit > 0
          ? `${formatCompactCOP(budgetSummary.total_spent)} de ${formatCompactCOP(budgetSummary.global_limit)}`
          : 'Configura tu límite',
      icon: <Target className="h-4 w-4" />,
      iconBg:
        budgetSummary.global_alert_level === 'excedido_100'
          ? 'bg-rose-50 text-rose-600'
          : budgetSummary.global_alert_level === 'alerta_90'
            ? 'bg-amber-50 text-amber-600'
            : 'bg-lilac-100 text-[#7C5CFA]',
    },
  ];

  const hasAlerts =
    dashboard.budget_alerts.length > 0 ||
    dashboard.upcoming_fixed.length > 0 ||
    dashboard.pending_recurring.length > 0;

  return (
    <div className="space-y-5">
      {/* Hero header with Patrimonio neto chip */}
      <section className="gradient-lilac relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_14px_34px_-10px_rgba(124,92,250,0.45)] sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-12 left-10 h-28 w-28 rounded-full bg-[#FFE8F0]/25 blur-2xl" />

        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white/85">
              Hola{profile.name ? `, ${profile.name}` : ''} · {dashboard.period.label}
            </p>
            <p className="mt-1 text-xs font-medium text-white/80">Total en tus cuentas</p>
            <p className="tabular-nums mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {formatCOP(kpis.total_liquidity)}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Patrimonio neto:</span>
                <span className="tabular-nums">{formatCOP(kpis.net_worth)}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1 sm:flex-col sm:items-end">
            <button
              type="button"
              onClick={() => triggerMovement('expense')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl bg-white px-3.5 text-xs font-bold text-[#6B46C1] shadow-sm transition active:scale-95"
            >
              <ArrowUpRight className="h-4 w-4 text-[#D13F74]" />
              Registrar gasto
            </button>
            <button
              type="button"
              onClick={() => triggerMovement('income')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl bg-white/20 px-3.5 text-xs font-bold text-white ring-1 ring-white/30 backdrop-blur-sm transition active:scale-95"
            >
              <ArrowDownLeft className="h-4 w-4" />
              Registrar ingreso
            </button>
          </div>
        </div>
      </section>

      {/* First-launch empty state (zero fake data!) */}
      {!hasAnyData && (
        <Card className="border-dashed border-[#D8C8F2] bg-gradient-to-br from-[#FAF7FF] to-[#FFF5F8] p-5 text-center sm:p-6">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-3xl bg-white text-[#7C5CFA] shadow-soft">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-extrabold text-plum-900">
            Tu espacio financiero está listo
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-lavender-600">
            Aún no tienes cuentas ni movimientos. Empieza agregando tu primera cuenta real o registrando un movimiento.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button
              onClick={() => setRoute('cuentas')}
              icon={<Plus className="h-4 w-4" />}
            >
              Agregar mi primera cuenta
            </Button>
            <Button
              variant="secondary"
              onClick={() => triggerMovement('expense')}
              icon={<ArrowUpRight className="h-4 w-4 text-[#D13F74]" />}
            >
              Registrar gasto
            </Button>
            <Button
              variant="pink"
              onClick={() => triggerMovement('income')}
              icon={<ArrowDownLeft className="h-4 w-4" />}
            >
              Registrar ingreso
            </Button>
          </div>
        </Card>
      )}

      {/* Alerts panel */}
      {hasAlerts && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-extrabold text-plum-900">Alertas y recordatorios</h2>

          {dashboard.budget_alerts.map((alert, idx) => {
            const isExceeded = alert.alert_level === 'excedido_100';
            const is90 = alert.alert_level === 'alerta_90';
            return (
              <div
                key={`b-alert-${idx}`}
                className={cn(
                  'flex items-start gap-3 rounded-2xl border p-3.5 text-xs',
                  isExceeded
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : is90
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-lilac-200 bg-lilac-50 text-lilac-900'
                )}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {alert.scope === 'global' ? 'Presupuesto global' : alert.name} ·{' '}
                    <span className="tabular-nums">{Math.round(alert.percent)}%</span>
                  </p>
                  <p className="mt-0.5 opacity-90">{alert.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setRoute('presupuestos')}
                  className="shrink-0 rounded-xl bg-white/80 px-2.5 py-1.5 font-bold text-plum-800 shadow-sm"
                >
                  Ver
                </button>
              </div>
            );
          })}

          {dashboard.pending_recurring.map((occ) => (
            <div
              key={`rec-${occ.id}`}
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm">
                  <Repeat className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-emerald-950">
                    Ingreso por confirmar: {occ.name}
                  </p>
                  <p className="tabular-nums text-[11px] text-emerald-800">
                    {formatCOP(occ.expected_amount)} · {formatDateCO(occ.expected_date)}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                loading={confirmingId === occ.id}
                onClick={() => handleConfirmRecurring(occ.id, occ.name)}
                className="bg-emerald-600 from-emerald-500 to-emerald-600 text-white"
              >
                Confirmar
              </Button>
            </div>
          ))}

          {dashboard.upcoming_fixed.map((fix) => {
            const isOverdue = fix.display_status === 'vencido';
            return (
              <div
                key={`fix-${fix.id}`}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border p-3.5',
                  isOverdue
                    ? 'border-rose-200 bg-rose-50/90 text-rose-900'
                    : 'border-amber-200 bg-amber-50/85 text-amber-900'
                )}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
                    <CalendarClock className={cn('h-4 w-4', isOverdue ? 'text-rose-500' : 'text-amber-600')} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">
                      {isOverdue ? 'Pago vencido' : 'Pago próximo'}: {fix.name}
                    </p>
                    <p className="tabular-nums text-[11px] opacity-90">
                      {formatCOP(fix.expected_amount)} · Vence {formatDateCO(fix.due_date)}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setRoute('pagos_fijos')}
                >
                  Ir a pagar
                </Button>
              </div>
            );
          })}
        </section>
      )}

      {/* 8 KPI cards — responsive 2-col phone grid with ZERO COP truncation */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-plum-900">Resumen del mes</h2>
          <span className="text-[11px] font-medium text-lavender-600">
            {formatDateCO(dashboard.period.start_date)} – {formatDateCO(dashboard.period.end_date)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="flex flex-col justify-between rounded-2xl border border-[#ECE5F9] bg-white p-3.5 shadow-card sm:p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-[10px] font-bold uppercase tracking-wide text-lavender-600 sm:text-[11px]">
                  {card.label}
                </p>
                <div
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl sm:h-8 sm:w-8',
                    card.iconBg
                  )}
                >
                  {card.icon}
                </div>
              </div>
              <p
                className={cn(
                  'tabular-nums mt-2 break-words text-[15px] font-extrabold leading-snug tracking-tight text-plum-900 sm:text-lg',
                  card.valueColor
                )}
              >
                {card.value}
              </p>
              {card.subtitle && (
                <p className="mt-1 text-[11px] leading-tight text-lavender-600">
                  {card.subtitle}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 5 Recharts responsive mobile charts */}
      <section className="space-y-4">
        <h2 className="text-sm font-extrabold text-plum-900">Gráficas del mes</h2>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Chart 1: Gastos por categorías (donut + FULL wrapping legend!) */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-plum-900">Gastos por categorías</h3>
                <p className="text-xs text-lavender-600">Distribución en {dashboard.period.label}</p>
              </div>
              <Badge variant="pink">{charts.expense_by_category.length}</Badge>
            </div>
            {charts.expense_by_category.length === 0 ? (
              <div className="flex h-44 items-center justify-center rounded-2xl bg-[#FAF8FF] text-center text-xs text-lavender-600">
                Aún no hay gastos registrados en este periodo.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={charts.expense_by_category}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {charts.expense_by_category.map((entry, idx) => (
                          <Cell key={`cat-${idx}`} fill={entry.color || '#9B6DF5'} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number) => formatCOP(value)}
                        contentStyle={CHART_TOOLTIP_STYLE}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {/* Full wrapping legend — category names never clip! */}
                <div className="flex flex-wrap gap-x-3 gap-y-2 border-t border-[#F0EBF8] pt-3">
                  {charts.expense_by_category.map((item, idx) => (
                    <div
                      key={`legend-${idx}`}
                      className="flex items-center gap-1.5 text-[11px] text-plum-800"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color || '#9B6DF5' }}
                      />
                      <span className="font-semibold">{item.name}</span>
                      <span className="tabular-nums text-lavender-600">
                        ({Math.round(item.percent)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Chart 2: Ingresos vs gastos mensuales */}
          <Card className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-plum-900">Ingresos vs gastos mensuales</h3>
              <p className="text-xs text-lavender-600">Últimos 6 ciclos</p>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.income_vs_expense_6m}
                  margin={{ top: 8, right: 6, left: -10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7657A8' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCOP(v)}
                    tick={{ fontSize: 10, fill: '#7657A8' }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      formatCOP(value),
                      name === 'income' ? 'Ingresos' : 'Gastos',
                    ]}
                    contentStyle={CHART_TOOLTIP_STYLE}
                  />
                  <Bar dataKey="income" name="income" fill="#7C5CFA" radius={[6, 6, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="expense" name="expense" fill="#F48FB1" radius={[6, 6, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-center gap-4 text-[11px] font-semibold text-plum-700">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#7C5CFA]" />
                Ingresos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F48FB1]" />
                Gastos
              </span>
            </div>
          </Card>

          {/* Chart 3: Evolución de ahorros */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-plum-900">Evolución de ahorros</h3>
                <p className="text-xs text-lavender-600">Saldo acumulado estimado (6 ciclos)</p>
              </div>
              <TrendingUp className="h-4 w-4 text-[#7C5CFA]" />
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={savingsEvolutionData}
                  margin={{ top: 8, right: 6, left: -10, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="lilaSavingsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B68FF" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#8B68FF" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7657A8' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCOP(v)}
                    tick={{ fontSize: 10, fill: '#7657A8' }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatCOP(value), 'Ahorro acumulado']}
                    contentStyle={CHART_TOOLTIP_STYLE}
                  />
                  <Area
                    type="monotone"
                    dataKey="ahorro_acumulado"
                    stroke="#7C5CFA"
                    strokeWidth={2.5}
                    fill="url(#lilaSavingsGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Chart 4: Evolución de deudas */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-plum-900">Evolución de deudas</h3>
                <p className="text-xs text-lavender-600">Saldo pendiente por ciclo</p>
              </div>
              <TrendingDown className="h-4 w-4 text-[#D13F74]" />
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={charts.net_worth_evolution_6m}
                  margin={{ top: 8, right: 6, left: -10, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="pinkDebtGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E97DA4" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#E97DA4" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7657A8' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v: number) => formatCompactCOP(v)}
                    tick={{ fontSize: 10, fill: '#7657A8' }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatCOP(value), 'Deuda pendiente']}
                    contentStyle={CHART_TOOLTIP_STYLE}
                  />
                  <Area
                    type="monotone"
                    dataKey="debt"
                    stroke="#D13F74"
                    strokeWidth={2.5}
                    fill="url(#pinkDebtGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Chart 5: Comportamiento últimos meses (full width) */}
        <Card className="space-y-3">
          <div>
            <h3 className="text-sm font-bold text-plum-900">Comportamiento últimos meses</h3>
            <p className="text-xs text-lavender-600">
              Balance mensual junto con tus ingresos y gastos
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={charts.income_vs_expense_6m}
                margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7657A8' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v: number) => formatCompactCOP(v)}
                  tick={{ fontSize: 10, fill: '#7657A8' }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatCOP(value),
                    name === 'income' ? 'Ingresos' : name === 'expense' ? 'Gastos' : 'Balance',
                  ]}
                  contentStyle={CHART_TOOLTIP_STYLE}
                />
                <Line type="monotone" dataKey="income" stroke="#10B981" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="expense" stroke="#E97DA4" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="balance" stroke="#7C5CFA" strokeWidth={2.6} dot={{ r: 3.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-semibold text-plum-700">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Ingresos
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E97DA4]" />
              Gastos
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#7C5CFA]" />
              Balance
            </span>
          </div>
        </Card>
      </section>

      {/* Recent movements snippet */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-plum-900">Movimientos recientes</h2>
          <button
            type="button"
            onClick={() => setRoute('movimientos')}
            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-bold text-[#7C5CFA]"
          >
            Ver todos
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {dashboard.recent_movements.length === 0 ? (
          <Card className="py-6 text-center text-xs text-lavender-600">
            Aquí aparecerán tus últimos movimientos.
          </Card>
        ) : (
          <div className="space-y-2">
            {dashboard.recent_movements.slice(0, 6).map((m) => {
              const isIncome = m.type === 'income' || m.type === 'savings_withdrawal';
              const isExpense = m.type === 'expense' || m.type === 'debt_payment';
              return (
                <div
                  key={m.id}
                  onClick={() => setRoute('movimientos')}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#ECE5F9] bg-white px-3.5 py-3 shadow-sm transition active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-plum-900">
                      {m.description || m.category_name || 'Movimiento'}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-lavender-600">
                      {formatDateCO(m.date)} · {m.account_name || 'Cuenta'}
                      {m.category_name ? ` · ${m.category_name}` : ''}
                    </p>
                  </div>
                  <p
                    className={cn(
                      'tabular-nums shrink-0 text-sm font-extrabold',
                      isIncome
                        ? 'text-emerald-600'
                        : isExpense
                          ? 'text-[#C83E72]'
                          : 'text-[#6B46C1]'
                    )}
                  >
                    {isIncome ? '+' : isExpense ? '-' : ''}
                    {formatCOP(m.amount)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default DashboardPage;
