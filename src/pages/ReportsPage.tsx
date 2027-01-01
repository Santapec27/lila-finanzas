import React, { useEffect, useMemo, useState } from 'react';
import {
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
  Area,
  AreaChart,
} from 'recharts';
import {
  ArrowLeftRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  History,
  Lock,
  Percent,
  PiggyBank,
  Plus,
  Save,
  Scale,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { AccountReconciliation } from '../types/finance';
import { useMobileApp } from '../context/MobileAppContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  MoneyInput,
  ProgressBar,
  SectionHeader,
  Select,
  StatCard,
  Tabs,
  Textarea,
} from '../components/ui';
import {
  cn,
  diffDays,
  formatCOP,
  formatCompactCOP,
  formatDateCO,
  getMonthNameES,
  shiftYearMonth,
  todayISODate,
} from '../utils/format';

export type ReportsTabId = 'cierre' | 'estadisticas' | 'calculadoras';

let pendingReportsTab: ReportsTabId | null = null;

export function setPendingReportsTab(tab: ReportsTabId): void {
  pendingReportsTab = tab;
}

export function consumePendingReportsTab(): ReportsTabId | null {
  const val = pendingReportsTab;
  pendingReportsTab = null;
  return val;
}

export interface ReportsPageProps {
  initialTab?: ReportsTabId;
}

const CHART_COLORS = ['#7C5CFA', '#E97DA4', '#9B6DF5', '#70C1B3', '#7FA6EE', '#C084FC', '#F29B7E', '#EC7FA9'];

type CalcId = 'porcentajes' | '4x1000' | 'credito' | 'intereses' | 'ahorro' | 'distribucion';

const CALC_ITEMS: Array<{ id: CalcId; label: string }> = [
  { id: 'porcentajes', label: 'Porcentajes' },
  { id: '4x1000', label: '4x1000' },
  { id: 'credito', label: 'Crédito' },
  { id: 'intereses', label: 'Intereses' },
  { id: 'ahorro', label: 'Ahorro' },
  { id: 'distribucion', label: 'Distribución' },
];

/* -------------------------------------------------------------------------- */
/*                     Reconciliation Account Card Component                  */
/* -------------------------------------------------------------------------- */

const ReconciliationCard: React.FC<{
  rec: AccountReconciliation;
  periodIncome: number;
  periodExpense: number;
  onSave: (bankReal: number | null, notes: string) => void;
}> = ({ rec, periodIncome, periodExpense, onSave }) => {
  const [bankInput, setBankInput] = useState<string>(
    rec.bank_real_balance !== null ? String(rec.bank_real_balance) : ''
  );
  const [notes, setNotes] = useState<string>(rec.notes || '');

  useEffect(() => {
    setBankInput(rec.bank_real_balance !== null ? String(rec.bank_real_balance) : '');
    setNotes(rec.notes || '');
  }, [rec.account_id, rec.bank_real_balance, rec.notes]);

  const parsedBank = bankInput.trim() === '' ? null : Number(bankInput);
  const liveDiff =
    parsedBank !== null && Number.isFinite(parsedBank)
      ? Number((parsedBank - rec.calculated_total_balance).toFixed(2))
      : null;

  const isBalanced = liveDiff !== null && Math.abs(liveDiff) < 0.01;

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="h-3.5 w-3.5 shrink-0 rounded-full"
            style={{ backgroundColor: rec.account_color || '#7C5CFA' }}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-plum-900">{rec.account_name}</p>
            <p className="text-[11px] text-lavender-600">
              {rec.reconciled_at
                ? `Últ. conciliación: ${formatDateCO(rec.reconciled_at.slice(0, 10))}`
                : 'Sin conciliar este ciclo'}
            </p>
          </div>
        </div>
        {liveDiff !== null && (
          <Badge variant={isBalanced ? 'green' : 'amber'}>
            {isBalanced ? '$ 0 · Cuadra' : `${liveDiff > 0 ? '+' : ''}${formatCOP(liveDiff)}`}
          </Badge>
        )}
      </div>

      {/* Breakdown inside card */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF8FF] p-3 text-xs">
        <div>
          <p className="text-[11px] text-lavender-500">Ingresos ciclo</p>
          <p className="tabular-nums font-bold text-emerald-700">{formatCOP(periodIncome)}</p>
        </div>
        <div>
          <p className="text-[11px] text-lavender-500">Gastos ciclo</p>
          <p className="tabular-nums font-bold text-rose-600">{formatCOP(periodExpense)}</p>
        </div>
        <div>
          <p className="text-[11px] text-lavender-500">Disponible / Ahorro</p>
          <p className="tabular-nums font-semibold text-plum-800">
            {formatCOP(rec.calculated_available)} / {formatCOP(rec.calculated_savings_held)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-lavender-500">Saldo calculado banco</p>
          <p className="tabular-nums font-extrabold text-lilac-700">
            {formatCOP(rec.calculated_total_balance)}
          </p>
        </div>
      </div>

      <MoneyInput
        label="Saldo real en tu banco"
        placeholder="Escribe el saldo de tu app bancaria"
        value={bankInput}
        onChange={setBankInput}
      />

      {liveDiff !== null && !isBalanced && (
        <p className="text-xs font-medium text-amber-800">
          Diferencia detectada de{' '}
          <strong className="tabular-nums">{formatCOP(liveDiff)}</strong>. Revisa movimientos
          pendientes, comisiones o 4x1000.
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          placeholder="Nota opcional (ej. cuota de manejo)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="flex-1"
        />
        <Button
          variant={isBalanced ? 'primary' : 'secondary'}
          icon={<Save className="h-4 w-4" />}
          onClick={() => onSave(parsedBank, notes.trim())}
        >
          Guardar
        </Button>
      </div>
    </Card>
  );
};

/* -------------------------------------------------------------------------- */
/*                                 ReportsPage                                */
/* -------------------------------------------------------------------------- */

export const ReportsPage: React.FC<ReportsPageProps> = ({ initialTab }) => {
  const {
    profile,
    activePeriod,
    setActivePeriod,
    monthClosures,
    getClosureView,
    getReports,
    getDashboard,
    closeMonth,
    saveReconciliation,
    exportExcel,
    exportPdf,
    showToast,
  } = useMobileApp();

  const [activeTab, setActiveTab] = useState<ReportsTabId>(() => {
    const consumed = consumePendingReportsTab();
    return consumed ?? initialTab ?? 'cierre';
  });

  useEffect(() => {
    const consumed = consumePendingReportsTab();
    if (consumed) {
      setActiveTab(consumed);
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Compare period defaults to previous month
  const defaultCompare = useMemo(
    () => shiftYearMonth(activePeriod.year, activePeriod.month, -1),
    [activePeriod.year, activePeriod.month]
  );
  const [comparePeriod, setComparePeriod] = useState(defaultCompare);

  useEffect(() => {
    setComparePeriod(shiftYearMonth(activePeriod.year, activePeriod.month, -1));
  }, [activePeriod.year, activePeriod.month]);

  const closureView = useMemo(
    () => getClosureView(activePeriod.year, activePeriod.month),
    [getClosureView, activePeriod.year, activePeriod.month]
  );

  const report = useMemo(
    () =>
      getReports({
        year: activePeriod.year,
        month: activePeriod.month,
        compareYear: comparePeriod.year,
        compareMonth: comparePeriod.month,
      }),
    [getReports, activePeriod.year, activePeriod.month, comparePeriod.year, comparePeriod.month]
  );

  const dashboard = useMemo(
    () => getDashboard(activePeriod.year, activePeriod.month),
    [getDashboard, activePeriod.year, activePeriod.month]
  );

  const [closureNotes, setClosureNotes] = useState<string>('');
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    setClosureNotes(closureView.snapshot?.notes || '');
  }, [closureView.snapshot?.notes, activePeriod.year, activePeriod.month]);

  const handleCloseMonth = () => {
    try {
      closeMonth(activePeriod.year, activePeriod.month, closureNotes.trim());
      showToast('Mes guardado y cerrado sin borrar tu historial', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo cerrar el mes.', 'error');
    }
  };

  const handleSaveRec = (accountId: number, bankReal: number | null, notes: string) => {
    try {
      saveReconciliation({
        year: activePeriod.year,
        month: activePeriod.month,
        account_id: accountId,
        bank_real_balance: bankReal,
        notes,
      });
      showToast('Conciliación guardada', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar la conciliación.', 'error');
    }
  };

  const handleExportExcel = async () => {
    try {
      setExportingXlsx(true);
      const res = await exportExcel(activePeriod.year, activePeriod.month);
      showToast(
        res.shared ? `Listo para compartir: ${res.filename}` : `Descargado: ${res.filename}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo exportar Excel.', 'error');
    } finally {
      setExportingXlsx(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setExportingPdf(true);
      const res = await exportPdf(activePeriod.year, activePeriod.month);
      showToast(
        res.shared ? `Listo para compartir: ${res.filename}` : `Descargado: ${res.filename}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo exportar PDF.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const accountStatsMap = useMemo(() => {
    const map = new Map<number, { income: number; expense: number }>();
    for (const row of report.by_account_and_method.by_account) {
      map.set(row.account_id, { income: row.income, expense: row.expense });
    }
    return map;
  }, [report.by_account_and_method.by_account]);

  const cumulativeSavingsSeries = useMemo(() => {
    let running = report.savings_report.items.reduce((acc, g) => acc + (g.initial_saved || 0), 0);
    return report.cashflow_history.map((item) => {
      running = Number((running + item.savings_net).toFixed(2));
      return {
        label: item.label,
        ahorro: Math.max(0, running),
        neto: item.savings_net,
      };
    });
  }, [report.cashflow_history, report.savings_report.items]);

  const hasAnyStatsData =
    report.monthly_summary.income > 0 ||
    report.monthly_summary.expense > 0 ||
    report.debts_report.items.length > 0 ||
    report.savings_report.items.length > 0;

  // Compare month selector options (last 18 months)
  const compareOptions = useMemo(() => {
    const opts: Array<{ year: number; month: number; label: string }> = [];
    for (let i = 1; i <= 18; i++) {
      const shifted = shiftYearMonth(activePeriod.year, activePeriod.month, -i);
      opts.push({
        ...shifted,
        label: `${getMonthNameES(shifted.month)} ${shifted.year}`,
      });
    }
    return opts;
  }, [activePeriod.year, activePeriod.month]);

  /* ---------------------- Calculators State (Tab 3) ---------------------- */
  const [activeCalc, setActiveCalc] = useState<CalcId>('porcentajes');

  // 1. Porcentajes
  const [pctX, setPctX] = useState('15');
  const [pctY, setPctY] = useState('500000');
  const [pctPart, setPctPart] = useState('120000');
  const [pctTotal, setPctTotal] = useState('800000');

  // 2. 4x1000
  const [gmfMode, setGmfMode] = useState<'directo' | 'reverso'>('directo');
  const [gmfAmount, setGmfAmount] = useState('1000000');

  // 3. Cuotas de crédito
  const [loanAmount, setLoanAmount] = useState('5000000');
  const [loanRate, setLoanRate] = useState('1.8');
  const [loanMonths, setLoanMonths] = useState('24');
  const [showAmortization, setShowAmortization] = useState(false);

  // 4. Intereses
  const [intCapital, setIntCapital] = useState('2000000');
  const [intRate, setIntRate] = useState('1');
  const [intMonths, setIntMonths] = useState('12');

  // 5. Ahorro mensual
  const [savMode, setSavMode] = useState<'meses' | 'fecha'>('meses');
  const [savTarget, setSavTarget] = useState('3000000');
  const [savInitial, setSavInitial] = useState('0');
  const [savMonths, setSavMonths] = useState('12');
  const [savDate, setSavDate] = useState('');

  // 6. Distribución de ingresos
  const [distIncome, setDistIncome] = useState('3000000');
  const [distBuckets, setDistBuckets] = useState([
    { id: '1', name: 'Necesidades', pct: 50, color: '#7C5CFA' },
    { id: '2', name: 'Deseos / estilo', pct: 30, color: '#E97DA4' },
    { id: '3', name: 'Ahorro / deudas', pct: 20, color: '#70C1B3' },
  ]);

  const loanCalc = useMemo(() => {
    const P = Math.max(0, Number(loanAmount) || 0);
    const r = Math.max(0, (Number(loanRate) || 0) / 100);
    const n = Math.max(1, Math.min(360, Math.trunc(Number(loanMonths) || 1)));
    const monthly =
      r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPay = monthly * n;
    const totalInt = Math.max(0, totalPay - P);

    const schedule: Array<{ month: number; payment: number; principal: number; interest: number; balance: number }> = [];
    let bal = P;
    for (let m = 1; m <= n; m++) {
      const interest = bal * r;
      const principal = Math.min(bal, monthly - interest);
      bal = Math.max(0, bal - principal);
      schedule.push({
        month: m,
        payment: monthly,
        principal,
        interest,
        balance: bal,
      });
    }
    return { monthly, totalPay, totalInt, schedule };
  }, [loanAmount, loanRate, loanMonths]);

  const interestChart = useMemo(() => {
    const C = Math.max(0, Number(intCapital) || 0);
    const r = Math.max(0, (Number(intRate) || 0) / 100);
    const n = Math.max(1, Math.min(120, Math.trunc(Number(intMonths) || 1)));
    const rows = [];
    for (let m = 0; m <= n; m++) {
      const simple = C * (1 + r * m);
      const compound = C * Math.pow(1 + r, m);
      rows.push({
        mes: m === 0 ? 'Hoy' : `M${m}`,
        simple: Math.round(simple),
        compuesto: Math.round(compound),
      });
    }
    return {
      rows,
      finalSimple: C * (1 + r * n),
      finalCompound: C * Math.pow(1 + r, n),
      gainSimple: C * r * n,
      gainCompound: C * Math.pow(1 + r, n) - C,
    };
  }, [intCapital, intRate, intMonths]);

  const distTotalPct = useMemo(
    () => distBuckets.reduce((sum, b) => sum + (Number(b.pct) || 0), 0),
    [distBuckets]
  );

  const distIncomeNum = Math.max(0, Number(distIncome) || 0);

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Informes y cierre"
        subtitle={`Ciclo: ${formatDateCO(closureView.period.start_date)} – ${formatDateCO(closureView.period.end_date)}`}
      />

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'cierre', label: 'Cierre y Conciliación', icon: <Scale className="h-3.5 w-3.5" /> },
          { id: 'estadisticas', label: 'Estadísticas y Export.', icon: <BarChart3 className="h-3.5 w-3.5" /> },
          { id: 'calculadoras', label: 'Calculadora', icon: <Calculator className="h-3.5 w-3.5" /> },
        ]}
      />

      {/* =========================== TAB 1: CIERRE =========================== */}
      {activeTab === 'cierre' && (
        <div className="space-y-4">
          {closureView.is_closed && closureView.snapshot && (
            <AlertBanner variant="success" title="Mes cerrado (foto histórica guardada)">
              Este ciclo fue cerrado el {formatDateCO(closureView.snapshot.closed_at.slice(0, 10))}.
              Tu historial nunca se borra y puedes seguir consultando o actualizando tu conciliación.
            </AlertBanner>
          )}

          {/* Cycle Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Saldo inicial"
              value={formatCOP(closureView.live.opening_total)}
              subtitle={`Disp: ${formatCOP(closureView.live.opening_available)}`}
              accent="lilac"
            />
            <StatCard
              label="Ingresos ciclo"
              value={formatCOP(closureView.live.total_income)}
              accent="emerald"
            />
            <StatCard
              label="Gastos ciclo"
              value={formatCOP(closureView.live.total_expense)}
              subtitle={
                report.monthly_summary.fees_4x1000 > 0
                  ? `Incl. 4x1000: ${formatCOP(report.monthly_summary.fees_4x1000)}`
                  : undefined
              }
              accent="rose"
            />
            <StatCard
              label="Transferencias"
              value={formatCOP(closureView.live.total_transfers)}
              subtitle={`4x1000: ${formatCOP(report.monthly_summary.fees_4x1000)}`}
              accent="purple"
            />
            <StatCard
              label="Pagos de deudas"
              value={formatCOP(closureView.live.total_debt_payments)}
              accent="pink"
            />
            <StatCard
              label="Ahorros (neto)"
              value={formatCOP(
                closureView.live.total_savings_deposits - closureView.live.total_savings_withdrawals
              )}
              subtitle={`+${formatCompactCOP(closureView.live.total_savings_deposits)} / -${formatCompactCOP(closureView.live.total_savings_withdrawals)}`}
              accent="lilac"
            />
            <StatCard
              label="Saldo final total"
              value={formatCOP(closureView.live.ending_total)}
              accent="purple"
            />
            <StatCard
              label="Disponible final"
              value={formatCOP(closureView.live.ending_available)}
              subtitle={`Ahorro: ${formatCOP(closureView.live.ending_savings)}`}
              accent="emerald"
            />
          </div>

          {/* Mobile card-per-account reconciliation */}
          <div className="space-y-2.5">
            <div>
              <h3 className="text-base font-bold text-plum-900">Conciliación por cuenta</h3>
              <p className="text-xs text-lavender-600">
                Compara el saldo calculado por la app con el saldo real que ves en cada banco.
              </p>
            </div>

            {closureView.reconciliations.length === 0 ? (
              <EmptyState
                icon={<Scale className="h-5 w-5" />}
                title="No hay cuentas para conciliar"
                description="Cuando agregues tus cuentas podrás verificar aquí si tu saldo real cuadra al peso."
              />
            ) : (
              <div className="space-y-3">
                {closureView.reconciliations.map((rec) => {
                  const stats = accountStatsMap.get(rec.account_id) ?? { income: 0, expense: 0 };
                  return (
                    <ReconciliationCard
                      key={rec.account_id}
                      rec={rec}
                      periodIncome={stats.income}
                      periodExpense={stats.expense}
                      onSave={(bankReal, notes) => handleSaveRec(rec.account_id, bankReal, notes)}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Budget vs Actual */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-plum-900">Presupuesto vs Real</h3>
              <Badge
                variant={
                  closureView.live.budget_limit > 0 &&
                  closureView.live.budget_spent > closureView.live.budget_limit
                    ? 'red'
                    : 'lilac'
                }
              >
                {closureView.live.budget_limit > 0
                  ? `${Math.round((closureView.live.budget_spent / closureView.live.budget_limit) * 100)}% usado`
                  : 'Sin presupuesto global'}
              </Badge>
            </div>
            {report.budget_performance.categories.filter((c) => c.limit > 0 || c.spent > 0).length ===
            0 ? (
              <p className="text-xs text-lavender-600">
                Aún no hay gastos o presupuestos registrados para este ciclo.
              </p>
            ) : (
              <div className="space-y-2.5">
                {report.budget_performance.categories
                  .filter((c) => c.limit > 0 || c.spent > 0)
                  .slice(0, 8)
                  .map((cat) => (
                    <div key={cat.category_id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-plum-800">{cat.category_name}</span>
                        <span className="tabular-nums text-lavender-600">
                          <strong className="text-plum-900">{formatCOP(cat.spent)}</strong>
                          {cat.limit > 0 ? ` / ${formatCOP(cat.limit)}` : ''}
                        </span>
                      </div>
                      <ProgressBar
                        value={cat.limit > 0 ? cat.percent : 0}
                        variant={
                          cat.alert_level === 'excedido_100'
                            ? 'red'
                            : cat.alert_level === 'alerta_90'
                              ? 'pink'
                              : cat.alert_level === 'alerta_70'
                                ? 'amber'
                                : 'lilac'
                        }
                        height="sm"
                      />
                    </div>
                  ))}
              </div>
            )}
          </Card>

          {/* Close Month Card */}
          <Card className="space-y-3 border-lilac-200 bg-[#FAF8FF]">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-lilac-700" />
              <h3 className="text-sm font-bold text-plum-900">
                {closureView.is_closed ? 'Actualizar cierre de mes' : 'Guardar y cerrar mes'}
              </h3>
            </div>
            <p className="text-xs text-lavender-600">
              Guarda una fotografía de tus saldos de {getMonthNameES(activePeriod.month)}{' '}
              {activePeriod.year}. Nunca borra ni bloquea tus movimientos históricos.
            </p>
            <Textarea
              label="Notas del cierre (opcional)"
              rows={2}
              placeholder="Ej. Todo conciliado, gasto extraordinario en salud"
              value={closureNotes}
              onChange={(e) => setClosureNotes(e.target.value)}
            />
            <Button
              fullWidth
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={handleCloseMonth}
            >
              {closureView.is_closed ? 'Actualizar foto del mes' : 'Guardar / Cerrar mes'}
            </Button>
          </Card>

          {/* Historical closed months */}
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-lilac-600" />
              <h3 className="text-sm font-bold text-plum-900">Historial de meses cerrados</h3>
            </div>
            {monthClosures.length === 0 ? (
              <p className="text-xs text-lavender-600">
                Todavía no has cerrado ningún mes. Cuando guardes tu primer cierre aparecerá aquí.
              </p>
            ) : (
              <div className="space-y-2">
                {monthClosures.map((snap) => (
                  <button
                    key={snap.id}
                    type="button"
                    onClick={() => setActivePeriod(snap.year, snap.month)}
                    className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#ECE5F9] bg-white p-3 text-left transition active:bg-lilac-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-plum-900">
                        {getMonthNameES(snap.month)} {snap.year}
                      </p>
                      <p className="text-[11px] text-lavender-600">
                        Cerrado el {formatDateCO(snap.closed_at.slice(0, 10))}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-sm font-extrabold text-lilac-700">
                        {formatCOP(snap.ending_total)}
                      </p>
                      <p className="text-[10px] text-lavender-500">Saldo final</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ======================== TAB 2: ESTADÍSTICAS ======================== */}
      {activeTab === 'estadisticas' && (
        <div className="space-y-4">
          {/* Export actions */}
          <Card className="space-y-3 bg-gradient-to-br from-[#F5F0FF] to-[#FDEBF2]">
            <div>
              <h3 className="text-sm font-bold text-plum-900">Exportar reporte en tu dispositivo</h3>
              <p className="text-xs text-lavender-600">
                Se genera 100 % offline con tus datos de {report.period.label}.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="primary"
                loading={exportingXlsx}
                icon={<FileSpreadsheet className="h-4 w-4" />}
                onClick={handleExportExcel}
                fullWidth
              >
                Exportar Excel (.xlsx)
              </Button>
              <Button
                variant="pink"
                loading={exportingPdf}
                icon={<FileText className="h-4 w-4" />}
                onClick={handleExportPdf}
                fullWidth
              >
                Exportar PDF (.pdf)
              </Button>
            </div>
          </Card>

          {!hasAnyStatsData && (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="Aún no hay suficientes datos"
              description="Registra tus cuentas, ingresos y gastos para ver aquí las 8 gráficas analíticas de tus finanzas."
            />
          )}

          {/* 1. Gastos por categoría */}
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-plum-900">1. Gastos por categoría</h3>
            {report.expenses_by_category.length === 0 ? (
              <p className="py-6 text-center text-xs text-lavender-500">Sin gastos en este ciclo.</p>
            ) : (
              <div className="space-y-3">
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={report.expenses_by_category}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={2}
                      >
                        {report.expenses_by_category.map((entry, idx) => (
                          <Cell
                            key={`${entry.name}-${idx}`}
                            fill={entry.color || CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: number) => formatCOP(val)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2">
                  {report.expenses_by_category.map((cat, idx) => (
                    <span
                      key={`${cat.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8FF] px-2.5 py-1 text-[11px] font-medium text-plum-800"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color || CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      {cat.name}: {cat.percent}%
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* 2. Gastos por cuenta */}
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-plum-900">2. Gastos por cuenta</h3>
            {report.by_account_and_method.by_account.length === 0 ? (
              <p className="py-6 text-center text-xs text-lavender-500">Sin cuentas activas.</p>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.by_account_and_method.by_account}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={formatCompactCOP} tick={{ fontSize: 10 }} width={52} />
                    <Tooltip formatter={(val: number) => formatCOP(val)} />
                    <Bar dataKey="expense" name="Gastos" radius={[8, 8, 0, 0]}>
                      {report.by_account_and_method.by_account.map((acc, idx) => (
                        <Cell key={acc.account_id} fill={acc.color || CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* 3. Ingresos por mes */}
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-plum-900">3. Ingresos por mes</h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.cashflow_history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={formatCompactCOP} tick={{ fontSize: 10 }} width={52} />
                  <Tooltip formatter={(val: number) => formatCOP(val)} />
                  <Bar dataKey="income" name="Ingresos" fill="#70C1B3" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 4. Evolución patrimonio */}
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-plum-900">4. Evolución del patrimonio neto</h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dashboard.charts.net_worth_evolution_6m}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={formatCompactCOP} tick={{ fontSize: 10 }} width={52} />
                  <Tooltip formatter={(val: number) => formatCOP(val)} />
                  <Area
                    type="monotone"
                    dataKey="net_worth"
                    name="Patrimonio neto"
                    stroke="#7C5CFA"
                    fill="#E6DAFF"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 5. Evolución deudas */}
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-plum-900">5. Evolución de deudas</h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dashboard.charts.net_worth_evolution_6m}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={formatCompactCOP} tick={{ fontSize: 10 }} width={52} />
                  <Tooltip formatter={(val: number) => formatCOP(val)} />
                  <Line
                    type="monotone"
                    dataKey="debt"
                    name="Deuda total"
                    stroke="#E97DA4"
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 6. Ahorros acumulados */}
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-plum-900">6. Ahorros acumulados</h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cumulativeSavingsSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={formatCompactCOP} tick={{ fontSize: 10 }} width={52} />
                  <Tooltip formatter={(val: number) => formatCOP(val)} />
                  <Area
                    type="monotone"
                    dataKey="ahorro"
                    name="Ahorro acumulado"
                    stroke="#70C1B3"
                    fill="#D7F3EC"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 7. Comparación Mes A vs Mes B */}
          <Card className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-lilac-600" />
                <h3 className="text-sm font-bold text-plum-900">7. Comparación Mes A vs Mes B</h3>
              </div>
              <Select
                aria-label="Mes para comparar"
                value={`${comparePeriod.year}-${comparePeriod.month}`}
                onChange={(e) => {
                  const [y, m] = e.target.value.split('-').map(Number);
                  setComparePeriod({ year: y, month: m });
                }}
                className="sm:w-48"
              >
                {compareOptions.map((opt) => (
                  <option key={`${opt.year}-${opt.month}`} value={`${opt.year}-${opt.month}`}>
                    vs {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            {report.comparison && (
              <>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-2xl bg-[#FAF8FF] p-3">
                    <p className="text-[11px] text-lavender-500">Ingresos</p>
                    <p className="tabular-nums text-sm font-bold text-plum-900">
                      {formatCOP(report.comparison.current.income)}
                    </p>
                    <p
                      className={cn(
                        'tabular-nums text-[11px] font-semibold',
                        report.comparison.diff.income >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      )}
                    >
                      {report.comparison.diff.income >= 0 ? '+' : ''}
                      {formatCOP(report.comparison.diff.income)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#FFF5F8] p-3">
                    <p className="text-[11px] text-lavender-500">Gastos</p>
                    <p className="tabular-nums text-sm font-bold text-plum-900">
                      {formatCOP(report.comparison.current.expense)}
                    </p>
                    <p
                      className={cn(
                        'tabular-nums text-[11px] font-semibold',
                        report.comparison.diff.expense <= 0 ? 'text-emerald-600' : 'text-rose-600'
                      )}
                    >
                      {report.comparison.diff.expense >= 0 ? '+' : ''}
                      {formatCOP(report.comparison.diff.expense)}
                    </p>
                  </div>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        {
                          metrica: 'Ingresos',
                          mesA: report.comparison.current.income,
                          mesB: report.comparison.previous.income,
                        },
                        {
                          metrica: 'Gastos',
                          mesA: report.comparison.current.expense,
                          mesB: report.comparison.previous.expense,
                        },
                        {
                          metrica: 'Balance',
                          mesA: report.comparison.current.balance,
                          mesB: report.comparison.previous.balance,
                        },
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" />
                      <XAxis dataKey="metrica" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={formatCompactCOP} tick={{ fontSize: 10 }} width={52} />
                      <Tooltip formatter={(val: number) => formatCOP(val)} />
                      <Bar
                        dataKey="mesA"
                        name={report.period.label}
                        fill="#7C5CFA"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="mesB"
                        name={report.compare_period?.label || 'Mes B'}
                        fill="#F6A6C1"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {report.comparison.category_diffs.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-lavender-500">
                      Mayores variaciones por categoría
                    </p>
                    {report.comparison.category_diffs.slice(0, 5).map((cd) => (
                      <div
                        key={cd.category_name}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="truncate pr-2 text-plum-800">{cd.category_name}</span>
                        <span
                          className={cn(
                            'tabular-nums shrink-0 font-bold',
                            cd.diff > 0 ? 'text-rose-600' : cd.diff < 0 ? 'text-emerald-600' : 'text-lavender-500'
                          )}
                        >
                          {cd.diff > 0 ? '+' : ''}
                          {formatCOP(cd.diff)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </Card>

          {/* 8. Top categorías ranking */}
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-plum-900">8. Top categorías de gasto</h3>
            {report.expenses_by_category.length === 0 ? (
              <p className="py-4 text-center text-xs text-lavender-500">
                Sin gastos categorizados en este ciclo.
              </p>
            ) : (
              <div className="space-y-3">
                {report.expenses_by_category.slice(0, 8).map((cat, idx) => (
                  <div key={`${cat.name}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-2 font-semibold text-plum-900">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lilac-100 text-[10px] font-bold text-lilac-800">
                          {idx + 1}
                        </span>
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="tabular-nums shrink-0 font-bold text-plum-900">
                        {formatCOP(cat.amount)}{' '}
                        <span className="text-[11px] font-medium text-lavender-500">
                          ({cat.percent}%)
                        </span>
                      </span>
                    </div>
                    <ProgressBar
                      value={cat.percent}
                      color={cat.color || CHART_COLORS[idx % CHART_COLORS.length]}
                      height="sm"
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ======================== TAB 3: CALCULADORAS ======================== */}
      {activeTab === 'calculadoras' && (
        <div className="space-y-4">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {CALC_ITEMS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCalc(c.id)}
                className={cn(
                  'min-h-[40px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition',
                  activeCalc === c.id
                    ? 'border-[#7C5CFA] bg-[#7C5CFA] text-white shadow-sm'
                    : 'border-[#E2D8F2] bg-white text-plum-700'
                )}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* 1. Porcentajes */}
          {activeCalc === 'porcentajes' && (
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <Percent className="h-4 w-4 text-lilac-600" />
                <h3 className="text-base font-bold text-plum-900">Calculadora de porcentajes</h3>
              </div>
              <div className="space-y-3 rounded-2xl bg-[#FAF8FF] p-3.5">
                <p className="text-xs font-bold text-plum-800">¿Cuánto es X % de Y?</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    label="Porcentaje (%)"
                    type="number"
                    inputMode="decimal"
                    value={pctX}
                    onChange={(e) => setPctX(e.target.value)}
                  />
                  <MoneyInput label="Valor base" value={pctY} onChange={setPctY} />
                </div>
                <div className="rounded-xl bg-white p-3 text-center">
                  <p className="text-[11px] text-lavender-500">Resultado</p>
                  <p className="tabular-nums text-xl font-extrabold text-lilac-700">
                    {formatCOP(((Number(pctX) || 0) / 100) * (Number(pctY) || 0))}
                  </p>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl bg-[#FFF5F8] p-3.5">
                <p className="text-xs font-bold text-plum-800">¿Qué porcentaje es X de un total Y?</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <MoneyInput label="Parte" value={pctPart} onChange={setPctPart} />
                  <MoneyInput label="Total" value={pctTotal} onChange={setPctTotal} />
                </div>
                <div className="rounded-xl bg-white p-3 text-center">
                  <p className="text-[11px] text-lavender-500">Proporción</p>
                  <p className="tabular-nums text-xl font-extrabold text-blush-600">
                    {(Number(pctTotal) || 0) > 0
                      ? `${(((Number(pctPart) || 0) / (Number(pctTotal) || 1)) * 100).toFixed(2)}%`
                      : '0%'}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* 2. 4x1000 */}
          {activeCalc === '4x1000' && (
            <Card className="space-y-4">
              <h3 className="text-base font-bold text-plum-900">Calculadora 4x1000 (GMF)</h3>
              <Tabs
                value={gmfMode}
                onChange={setGmfMode}
                items={[
                  { id: 'directo', label: 'Directo (te descuentan)' },
                  { id: 'reverso', label: 'Reverso (monto bruto)' },
                ]}
              />
              <MoneyInput
                label={
                  gmfMode === 'directo'
                    ? 'Valor que vas a retirar o transferir'
                    : 'Valor neto que deseas recibir o enviar'
                }
                value={gmfAmount}
                onChange={setGmfAmount}
              />
              {(() => {
                const amt = Math.max(0, Number(gmfAmount) || 0);
                if (gmfMode === 'directo') {
                  const tax = Math.round(amt * 0.004);
                  return (
                    <div className="grid grid-cols-2 gap-3">
                      <StatCard label="Impuesto 4x1000" value={formatCOP(tax)} accent="pink" />
                      <StatCard label="Total debitado" value={formatCOP(amt + tax)} accent="lilac" />
                    </div>
                  );
                }
                const gross = Math.round(amt / 0.996);
                const tax = gross - amt;
                return (
                  <div className="grid grid-cols-2 gap-3">
                    <StatCard label="Debes enviar (bruto)" value={formatCOP(gross)} accent="lilac" />
                    <StatCard label="Impuesto estimado" value={formatCOP(tax)} accent="pink" />
                  </div>
                );
              })()}
              <AlertBanner variant="info" title="Nota sobre exención">
                En Colombia puedes marcar una cuenta bancaria como exenta del 4x1000 hasta el tope
                mensual vigente (350 UVT). Verifica con tu banco antes de asumir el cobro.
              </AlertBanner>
            </Card>
          )}

          {/* 3. Cuotas de crédito */}
          {activeCalc === 'credito' && (
            <Card className="space-y-4">
              <h3 className="text-base font-bold text-plum-900">Simulador de cuotas de crédito</h3>
              <MoneyInput label="Monto del crédito" value={loanAmount} onChange={setLoanAmount} />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Tasa mensual (%)"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={loanRate}
                  onChange={(e) => setLoanRate(e.target.value)}
                />
                <Input
                  label="Plazo (meses)"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={360}
                  value={loanMonths}
                  onChange={(e) => setLoanMonths(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <StatCard label="Cuota mensual" value={formatCOP(loanCalc.monthly)} accent="lilac" />
                <StatCard label="Total intereses" value={formatCOP(loanCalc.totalInt)} accent="pink" />
                <StatCard label="Total a pagar" value={formatCOP(loanCalc.totalPay)} accent="purple" />
              </div>

              <Button
                variant="secondary"
                fullWidth
                icon={showAmortization ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                onClick={() => setShowAmortization((v) => !v)}
              >
                {showAmortization ? 'Ocultar amortización' : 'Ver plan de amortización'}
              </Button>

              {showAmortization && (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {loanCalc.schedule.slice(0, 60).map((row) => (
                    <div
                      key={row.month}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8FF] px-3 py-2 text-[11px]"
                    >
                      <span className="font-bold text-lilac-700">Mes {row.month}</span>
                      <span className="tabular-nums text-plum-700">
                        Cap: {formatCompactCOP(row.principal)} · Int: {formatCompactCOP(row.interest)}
                      </span>
                      <span className="tabular-nums font-bold text-plum-900">
                        Saldo: {formatCompactCOP(row.balance)}
                      </span>
                    </div>
                  ))}
                  {loanCalc.schedule.length > 60 && (
                    <p className="text-center text-[11px] text-lavender-500">
                      Mostrando los primeros 60 meses de {loanCalc.schedule.length}.
                    </p>
                  )}
                </div>
              )}
            </Card>
          )}

          {/* 4. Intereses */}
          {activeCalc === 'intereses' && (
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-lilac-600" />
                <h3 className="text-base font-bold text-plum-900">Interés simple vs compuesto</h3>
              </div>
              <MoneyInput label="Capital inicial" value={intCapital} onChange={setIntCapital} />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Tasa mensual (%)"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={intRate}
                  onChange={(e) => setIntRate(e.target.value)}
                />
                <Input
                  label="Tiempo (meses)"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={120}
                  value={intMonths}
                  onChange={(e) => setIntMonths(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  label="Simple (final)"
                  value={formatCOP(interestChart.finalSimple)}
                  subtitle={`+${formatCOP(interestChart.gainSimple)}`}
                  accent="pink"
                />
                <StatCard
                  label="Compuesto (final)"
                  value={formatCOP(interestChart.finalCompound)}
                  subtitle={`+${formatCOP(interestChart.gainCompound)}`}
                  accent="emerald"
                />
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={interestChart.rows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0EBF8" />
                    <XAxis dataKey="mes" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={formatCompactCOP} tick={{ fontSize: 10 }} width={52} />
                    <Tooltip formatter={(val: number) => formatCOP(val)} />
                    <Line
                      type="monotone"
                      dataKey="simple"
                      name="Interés simple"
                      stroke="#E97DA4"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="compuesto"
                      name="Interés compuesto"
                      stroke="#7C5CFA"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {/* 5. Ahorro mensual */}
          {activeCalc === 'ahorro' && (
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <PiggyBank className="h-4 w-4 text-lilac-600" />
                <h3 className="text-base font-bold text-plum-900">Calculadora de ahorro mensual</h3>
              </div>
              <Tabs
                value={savMode}
                onChange={setSavMode}
                items={[
                  { id: 'meses', label: 'Por meses' },
                  { id: 'fecha', label: 'Por fecha objetivo' },
                ]}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <MoneyInput label="Meta total" value={savTarget} onChange={setSavTarget} />
                <MoneyInput label="Ya tengo ahorrado" value={savInitial} onChange={setSavInitial} />
              </div>
              {savMode === 'meses' ? (
                <Input
                  label="¿En cuántos meses?"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={savMonths}
                  onChange={(e) => setSavMonths(e.target.value)}
                />
              ) : (
                <Input
                  label="Fecha objetivo"
                  type="date"
                  value={savDate}
                  onChange={(e) => setSavDate(e.target.value)}
                />
              )}
              {(() => {
                const remaining = Math.max(0, (Number(savTarget) || 0) - (Number(savInitial) || 0));
                let months = Math.max(1, Number(savMonths) || 1);
                if (savMode === 'fecha' && savDate) {
                  const days = Math.max(1, diffDays(todayISODate(), savDate));
                  months = Math.max(1, Math.ceil(days / 30.4375));
                }
                const perMonth = remaining / months;
                const perWeek = perMonth / 4.33;
                return (
                  <div className="grid grid-cols-2 gap-3">
                    <StatCard
                      label="Ahorro mensual"
                      value={formatCOP(perMonth)}
                      subtitle={`${months} mes${months === 1 ? '' : 'es'}`}
                      accent="lilac"
                    />
                    <StatCard
                      label="Equivalente semanal"
                      value={formatCOP(perWeek)}
                      subtitle={`Falta: ${formatCompactCOP(remaining)}`}
                      accent="pink"
                    />
                  </div>
                );
              })()}
            </Card>
          )}

          {/* 6. Distribución de ingresos */}
          {activeCalc === 'distribucion' && (
            <Card className="space-y-4">
              <h3 className="text-base font-bold text-plum-900">Distribución de ingresos</h3>
              <MoneyInput
                label="Ingreso mensual a distribuir"
                value={distIncome}
                onChange={setDistIncome}
              />

              <div className="flex flex-wrap gap-2">
                {[
                  { label: '50 / 30 / 20', vals: [50, 30, 20], names: ['Necesidades', 'Deseos / estilo', 'Ahorro / deudas'] },
                  { label: '60 / 20 / 20', vals: [60, 20, 20], names: ['Esenciales', 'Estilo de vida', 'Ahorro'] },
                  { label: '70 / 20 / 10', vals: [70, 20, 10], names: ['Gastos fijos', 'Ahorro', 'Ocio'] },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setDistBuckets([
                        { id: '1', name: preset.names[0], pct: preset.vals[0], color: '#7C5CFA' },
                        { id: '2', name: preset.names[1], pct: preset.vals[1], color: '#E97DA4' },
                        { id: '3', name: preset.names[2], pct: preset.vals[2], color: '#70C1B3' },
                      ])
                    }
                    className="min-h-[36px] rounded-full border border-lilac-200 bg-lilac-50 px-3 text-xs font-semibold text-lilac-800"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {distTotalPct !== 100 && (
                <AlertBanner variant="warning">
                  Los porcentajes suman <strong>{distTotalPct}%</strong>. Ajusta los valores para
                  completar exactamente <strong>100%</strong>.
                </AlertBanner>
              )}

              <div className="space-y-2.5">
                {distBuckets.map((bucket, idx) => (
                  <div
                    key={bucket.id}
                    className="flex items-center gap-2 rounded-2xl bg-[#FAF8FF] p-2.5"
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: bucket.color }}
                    />
                    <input
                      type="text"
                      value={bucket.name}
                      onChange={(e) =>
                        setDistBuckets((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, name: e.target.value } : b))
                        )
                      }
                      className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-[#E2D8F2] bg-white px-2.5 text-xs font-semibold text-plum-900"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={100}
                      value={bucket.pct}
                      onChange={(e) =>
                        setDistBuckets((prev) =>
                          prev.map((b, i) =>
                            i === idx ? { ...b, pct: Math.max(0, Number(e.target.value) || 0) } : b
                          )
                        )
                      }
                      className="tabular-nums min-h-[38px] w-16 rounded-lg border border-[#E2D8F2] bg-white px-2 text-center text-xs font-bold text-plum-900"
                    />
                    <span className="text-xs font-bold text-lavender-500">%</span>
                    {distBuckets.length > 2 && (
                      <button
                        type="button"
                        aria-label="Quitar categoría"
                        onClick={() => setDistBuckets((prev) => prev.filter((_, i) => i !== idx))}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() =>
                    setDistBuckets((prev) => [
                      ...prev,
                      {
                        id: String(Date.now()),
                        name: 'Otro',
                        pct: 0,
                        color: CHART_COLORS[prev.length % CHART_COLORS.length],
                      },
                    ])
                  }
                >
                  Agregar rubro
                </Button>
              </div>

              <div className="space-y-2 rounded-2xl bg-[#FAF8FF] p-3">
                {distBuckets.map((b) => (
                  <div key={b.id} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-plum-800">
                      {b.name} ({b.pct}%)
                    </span>
                    <span className="tabular-nums font-extrabold text-lilac-700">
                      {formatCOP((distIncomeNum * (Number(b.pct) || 0)) / 100)}
                    </span>
                  </div>
                ))}
              </div>

              {distIncomeNum > 0 && (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distBuckets.map((b) => ({
                          name: b.name,
                          value: (distIncomeNum * (Number(b.pct) || 0)) / 100,
                          color: b.color,
                        }))}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={76}
                        paddingAngle={2}
                      >
                        {distBuckets.map((b) => (
                          <Cell key={b.id} fill={b.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: number) => formatCOP(val)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* Subtle footer note using profile info */}
      <p className="text-center text-[11px] text-lavender-500">
        {profile.name ? `${profile.name} · ` : ''}Cálculos realizados 100 % offline en tu dispositivo.
      </p>
    </div>
  );
};

export default ReportsPage;
