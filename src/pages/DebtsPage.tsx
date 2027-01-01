import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit3,
  History,
  Percent,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { Debt, DebtType, Movement } from '../types/finance';
import { LedgerError } from '../engine/accounting';
import { useMobileApp } from '../context/MobileAppContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  MoneyInput,
  ProgressBar,
  SectionHeader,
  Select,
  StatCard,
  Textarea,
} from '../components/ui';
import { cn, formatCOP, formatDateCO, todayISODate } from '../utils/format';

const DEBT_TYPE_LABELS: Record<DebtType, string> = {
  tarjeta_credito: 'Tarjeta de crédito',
  prestamo: 'Préstamo bancario',
  persona: 'Préstamo personal',
  credito_educativo: 'Crédito educativo',
  hipoteca: 'Hipoteca / vivienda',
  otro: 'Otro',
};

function makeRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface DebtFormState {
  name: string;
  creditor: string;
  type: DebtType;
  original_amount: string;
  initial_paid: string;
  monthly_installment: string;
  has_interest: boolean;
  interest_rate_monthly: string;
  total_installments: string;
  initial_installments_paid: string;
  due_day: string;
  start_date: string;
  target_end_date: string;
  notes: string;
}

const emptyDebtForm = (): DebtFormState => ({
  name: '',
  creditor: '',
  type: 'prestamo',
  original_amount: '',
  initial_paid: '',
  monthly_installment: '',
  has_interest: false,
  interest_rate_monthly: '0',
  total_installments: '',
  initial_installments_paid: '0',
  due_day: '',
  start_date: todayISODate(),
  target_end_date: '',
  notes: '',
});

interface PaymentFormState {
  amount: string;
  principal_amount: string;
  interest_amount: string;
  installments_covered: string;
  date: string;
  account_id: string;
  description: string;
  notes: string;
  split_manually: boolean;
}

export const DebtsPage: React.FC = () => {
  const {
    accounts,
    allAccounts,
    debtsData,
    getMovements,
    createDebt,
    updateDebt,
    deleteDebt,
    recordDebtPayment,
    updateMovement,
    deleteMovement,
    setRoute,
    showToast,
  } = useMobileApp();

  const { debts, summary } = debtsData;

  const [formOpen, setFormOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [form, setForm] = useState<DebtFormState>(emptyDebtForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Debt | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [payDebt, setPayDebt] = useState<Debt | null>(null);
  const [payForm, setPayForm] = useState<PaymentFormState>({
    amount: '',
    principal_amount: '',
    interest_amount: '0',
    installments_covered: '1',
    date: todayISODate(),
    account_id: '',
    description: '',
    notes: '',
    split_manually: false,
  });
  const [payRequestId, setPayRequestId] = useState<string>(makeRequestId);
  const [payError, setPayError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const [historyDebt, setHistoryDebt] = useState<Debt | null>(null);
  const [editingMovement, setEditingMovement] = useState<Movement | null>(null);
  const [editMovForm, setEditMovForm] = useState({
    amount: '',
    principal_amount: '',
    interest_amount: '',
    installments_covered: '1',
    date: '',
    account_id: '',
    description: '',
    notes: '',
  });
  const [editMovError, setEditMovError] = useState<string | null>(null);
  const [deleteMovTarget, setDeleteMovTarget] = useState<Movement | null>(null);

  const totalInstallmentsPaid = useMemo(
    () => debts.reduce((acc, d) => acc + (d.installments_paid || 0), 0),
    [debts]
  );

  const historyMovements = useMemo(() => {
    if (!historyDebt) return [];
    return getMovements({
      type: 'debt_payment',
      debt_id: historyDebt.id,
      include_linked: false,
      limit: 500,
    }).movements;
  }, [historyDebt, getMovements]);

  const openCreateModal = () => {
    setEditingDebt(null);
    setForm(emptyDebtForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (debt: Debt) => {
    setEditingDebt(debt);
    setForm({
      name: debt.name,
      creditor: debt.creditor || '',
      type: debt.type,
      original_amount: String(debt.original_amount),
      initial_paid: String(debt.initial_paid || 0),
      monthly_installment: debt.monthly_installment > 0 ? String(debt.monthly_installment) : '',
      has_interest: debt.interest_rate_monthly > 0,
      interest_rate_monthly: String(debt.interest_rate_monthly || 0),
      total_installments: debt.total_installments !== null ? String(debt.total_installments) : '',
      initial_installments_paid: String(debt.initial_installments_paid || 0),
      due_day: debt.due_day !== null ? String(debt.due_day) : '',
      start_date: debt.start_date,
      target_end_date: debt.target_end_date || '',
      notes: debt.notes || '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveDebt = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const orig = Number(form.original_amount);
    if (!form.name.trim()) {
      setFormError('Escribe el nombre de la deuda.');
      return;
    }
    if (!Number.isFinite(orig) || orig <= 0) {
      setFormError('El valor inicial debe ser mayor a 0.');
      return;
    }

    const interestRate = form.has_interest ? Number(form.interest_rate_monthly) || 0 : 0;
    const totalInst = form.total_installments.trim() ? Number(form.total_installments) : null;
    const dueDay = form.due_day.trim() ? Number(form.due_day) : null;

    const payload = {
      name: form.name.trim(),
      creditor: form.creditor.trim(),
      type: form.type,
      original_amount: orig,
      initial_paid: Number(form.initial_paid) || 0,
      monthly_installment: Number(form.monthly_installment) || 0,
      interest_rate_monthly: interestRate,
      total_installments: totalInst && totalInst > 0 ? Math.trunc(totalInst) : null,
      initial_installments_paid: Math.max(0, Math.trunc(Number(form.initial_installments_paid) || 0)),
      due_day: dueDay && dueDay >= 1 && dueDay <= 31 ? Math.trunc(dueDay) : null,
      start_date: form.start_date || todayISODate(),
      target_end_date: form.target_end_date.trim() || null,
      notes: form.notes.trim(),
    };

    try {
      setSubmitting(true);
      if (editingDebt) {
        updateDebt(editingDebt.id, payload);
        showToast('Deuda actualizada', 'success');
      } else {
        createDebt(payload);
        showToast('Deuda registrada', 'success');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar la deuda.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDebt = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      deleteDebt(deleteTarget.id);
      showToast('Deuda eliminada', 'info');
      setDeleteTarget(null);
    } catch (err) {
      if (err instanceof LedgerError && err.code === 'DEBT_IN_USE') {
        setDeleteError(err.message);
      } else {
        setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar la deuda.');
      }
    }
  };

  const openPaymentModal = (debt: Debt) => {
    const defaultAmt =
      debt.monthly_installment > 0
        ? Math.min(debt.monthly_installment, debt.remaining_amount)
        : debt.remaining_amount;
    const defaultInterest =
      debt.interest_rate_monthly > 0
        ? Math.min(defaultAmt, Math.round(debt.remaining_amount * (debt.interest_rate_monthly / 100)))
        : 0;
    const defaultPrincipal = Math.max(0, defaultAmt - defaultInterest);

    setPayDebt(debt);
    setPayForm({
      amount: defaultAmt > 0 ? String(defaultAmt) : '',
      principal_amount: defaultPrincipal > 0 ? String(defaultPrincipal) : '',
      interest_amount: String(defaultInterest),
      installments_covered: '1',
      date: todayISODate(),
      account_id: accounts[0] ? String(accounts[0].id) : '',
      description: `Abono a ${debt.name}`,
      notes: '',
      split_manually: defaultInterest > 0,
    });
    setPayRequestId(makeRequestId());
    setPayError(null);
    setDuplicateWarning(null);
  };

  const submitPayment = (allowDuplicate = false) => {
    if (!payDebt) return;
    setPayError(null);
    if (!allowDuplicate) setDuplicateWarning(null);

    const amount = Number(payForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPayError('Ingresa un valor de abono mayor a 0.');
      return;
    }
    if (!payForm.account_id) {
      setPayError('Selecciona la cuenta desde la que realizas el pago.');
      return;
    }

    const interest = payForm.split_manually ? Number(payForm.interest_amount) || 0 : 0;
    const principal = payForm.split_manually
      ? Number(payForm.principal_amount) || 0
      : amount;

    if (payForm.split_manually && Math.abs(principal + interest - amount) > 0.01) {
      setPayError('La suma de capital + intereses debe coincidir con el monto total del abono.');
      return;
    }

    try {
      recordDebtPayment(payDebt.id, {
        amount,
        principal_amount: principal,
        interest_amount: interest,
        installments_covered: Math.max(0, Math.trunc(Number(payForm.installments_covered) || 0)),
        date: payForm.date || todayISODate(),
        account_id: Number(payForm.account_id),
        description: payForm.description.trim() || `Abono a ${payDebt.name}`,
        notes: payForm.notes.trim(),
        client_request_id: payRequestId,
        allow_duplicate: allowDuplicate,
      });
      showToast('Abono registrado correctamente', 'success');
      setPayDebt(null);
      setDuplicateWarning(null);
    } catch (err) {
      if (err instanceof LedgerError && err.code === 'POSSIBLE_DUPLICATE') {
        setDuplicateWarning(err.message);
        return;
      }
      if (err instanceof LedgerError && err.code === 'OVERPAYMENT') {
        setPayError(err.message);
        return;
      }
      setPayError(err instanceof Error ? err.message : 'No se pudo registrar el abono.');
    }
  };

  const openEditMovement = (mov: Movement) => {
    setEditingMovement(mov);
    setEditMovForm({
      amount: String(mov.amount),
      principal_amount: String(mov.principal_amount || mov.amount),
      interest_amount: String(mov.interest_amount || 0),
      installments_covered: String(mov.installments_covered || 1),
      date: mov.date,
      account_id: String(mov.account_id),
      description: mov.description,
      notes: mov.notes || '',
    });
    setEditMovError(null);
  };

  const handleSaveEditedMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMovement) return;
    setEditMovError(null);

    const amount = Number(editMovForm.amount);
    const principal = Number(editMovForm.principal_amount) || 0;
    const interest = Number(editMovForm.interest_amount) || 0;
    if (!Number.isFinite(amount) || amount <= 0) {
      setEditMovError('El monto debe ser mayor a 0.');
      return;
    }
    if (Math.abs(principal + interest - amount) > 0.01) {
      setEditMovError('Capital + intereses debe ser igual al monto total.');
      return;
    }

    try {
      updateMovement(editingMovement.id, {
        amount,
        principal_amount: principal,
        interest_amount: interest,
        installments_covered: Math.max(0, Math.trunc(Number(editMovForm.installments_covered) || 0)),
        date: editMovForm.date,
        account_id: Number(editMovForm.account_id),
        description: editMovForm.description.trim() || editingMovement.description,
        notes: editMovForm.notes.trim(),
      });
      showToast('Abono actualizado', 'success');
      setEditingMovement(null);
    } catch (err) {
      setEditMovError(err instanceof Error ? err.message : 'No se pudo actualizar el abono.');
    }
  };

  const handleDeleteMovement = () => {
    if (!deleteMovTarget) return;
    try {
      deleteMovement(deleteMovTarget.id);
      showToast('Abono eliminado', 'info');
      setDeleteMovTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar el abono.', 'error');
      setDeleteMovTarget(null);
    }
  };

  const liveDebtStatus = historyDebt
    ? debts.find((d) => d.id === historyDebt.id) ?? historyDebt
    : null;

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Mis deudas"
        subtitle="Controla tus préstamos, tarjetas y abonos sin duplicar gastos"
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
            Nueva deuda
          </Button>
        }
      />

      {/* Summary strip (2-col grid on phone) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total pendiente"
          value={formatCOP(summary.total_remaining)}
          subtitle={
            summary.total_monthly_installments > 0
              ? `Cuotas/mes: ${formatCOP(summary.total_monthly_installments)}`
              : undefined
          }
          accent="pink"
          icon={<CreditCard className="h-4 w-4" />}
        />
        <StatCard
          label="Total abonado"
          value={formatCOP(summary.total_paid_principal)}
          subtitle={
            summary.total_paid_interest > 0
              ? `Intereses: ${formatCOP(summary.total_paid_interest)}`
              : 'Sin intereses pagados'
          }
          accent="lilac"
          icon={<Wallet className="h-4 w-4" />}
        />
        <StatCard
          label="Cuotas pagadas"
          value={String(totalInstallmentsPaid)}
          subtitle="Acumulado histórico"
          accent="purple"
          icon={<Calendar className="h-4 w-4" />}
        />
        <StatCard
          label="Activas / Pagadas"
          value={`${summary.active_count} / ${summary.paid_count}`}
          subtitle={`${debts.length} registrada${debts.length === 1 ? '' : 's'}`}
          accent="emerald"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      {/* Empty state */}
      {debts.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-6 w-6" />}
          title="Aún no tienes deudas registradas"
          description="Si manejas préstamos, tarjetas de crédito o compromisos personales, agrégalos aquí para ver tu progreso real."
          action={
            <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
              Agregar mi primera deuda
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {debts.map((debt) => {
            const isPaid = debt.status === 'pagada' || debt.remaining_amount <= 0;
            const totalPaidDisplay = Number((debt.initial_paid + debt.paid_principal).toFixed(2));
            const remainingInstallments =
              debt.total_installments !== null
                ? Math.max(0, debt.total_installments - debt.installments_paid)
                : null;

            return (
              <Card key={debt.id} className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-base font-bold text-plum-900">{debt.name}</h3>
                      <Badge variant={isPaid ? 'green' : 'pink'}>
                        {isPaid ? 'Pagada' : 'Activa'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-lavender-600">
                      {debt.creditor ? `${debt.creditor} · ` : ''}
                      {DEBT_TYPE_LABELS[debt.type]}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-lavender-500">
                      Pendiente
                    </p>
                    <p className="tabular-nums text-base font-extrabold text-plum-900">
                      {formatCOP(debt.remaining_amount)}
                    </p>
                  </div>
                </div>

                {/* Progress */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-lavender-600">
                      Abonado: <strong className="tabular-nums text-plum-800">{formatCOP(totalPaidDisplay)}</strong>
                    </span>
                    <span className="tabular-nums font-bold text-lilac-700">
                      {Math.round(debt.progress_percent)}%
                    </span>
                  </div>
                  <ProgressBar
                    value={debt.progress_percent}
                    variant={isPaid ? 'green' : 'lilac'}
                    height="md"
                  />
                </div>

                {/* Details grid */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF8FF] p-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-lavender-500">Valor inicial</p>
                    <p className="tabular-nums font-bold text-plum-800">
                      {formatCOP(debt.original_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-lavender-500">Cuota mensual</p>
                    <p className="tabular-nums font-bold text-plum-800">
                      {debt.monthly_installment > 0 ? formatCOP(debt.monthly_installment) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-lavender-500">Interés mensual</p>
                    <p className="tabular-nums font-bold text-plum-800">
                      {debt.interest_rate_monthly > 0
                        ? `${debt.interest_rate_monthly}%`
                        : 'Sin intereses'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-lavender-500">Cuotas</p>
                    <p className="tabular-nums font-bold text-plum-800">
                      {debt.total_installments !== null
                        ? `${debt.installments_paid}/${debt.total_installments} (${remainingInstallments} pend.)`
                        : `${debt.installments_paid} pagada${debt.installments_paid === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-lavender-500">Inicio</p>
                    <p className="tabular-nums font-semibold text-plum-800">
                      {formatDateCO(debt.start_date)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-lavender-500">
                      {debt.target_end_date ? 'Meta fin' : debt.due_day ? 'Día corte/pago' : 'Meta fin'}
                    </p>
                    <p className="tabular-nums font-semibold text-plum-800">
                      {debt.target_end_date
                        ? formatDateCO(debt.target_end_date)
                        : debt.due_day
                          ? `Día ${debt.due_day}`
                          : '—'}
                    </p>
                  </div>
                </div>

                {debt.paid_interest > 0 && (
                  <p className="text-[11px] text-lavender-600">
                    Intereses acumulados pagados:{' '}
                    <span className="tabular-nums font-semibold text-plum-800">
                      {formatCOP(debt.paid_interest)}
                    </span>
                  </p>
                )}

                {debt.notes && (
                  <p className="text-xs italic text-lavender-600">{debt.notes}</p>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {!isPaid && (
                    <Button
                      size="sm"
                      variant="primary"
                      icon={<Wallet className="h-3.5 w-3.5" />}
                      onClick={() => openPaymentModal(debt)}
                      className="flex-1 min-w-[140px]"
                    >
                      Registrar abono
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<History className="h-3.5 w-3.5" />}
                    onClick={() => setHistoryDebt(debt)}
                  >
                    Historial
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => openEditModal(debt)}
                    aria-label={`Editar ${debt.name}`}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-500 active:bg-rose-50"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(debt);
                    }}
                    aria-label={`Eliminar ${debt.name}`}
                  >
                    Eliminar
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Debt Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingDebt ? 'Editar deuda' : 'Nueva deuda'}
        subtitle="Registra los datos reales de tu obligación"
      >
        <form onSubmit={handleSaveDebt} className="space-y-4">
          {formError && <AlertBanner variant="danger">{formError}</AlertBanner>}

          <Input
            label="Nombre de la deuda"
            required
            placeholder="Ej. Préstamo Bancolombia"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Entidad o persona"
              placeholder="Ej. Bancolombia, Nu, Mamá"
              value={form.creditor}
              onChange={(e) => setForm((f) => ({ ...f, creditor: e.target.value }))}
            />
            <Select
              label="Tipo"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as DebtType }))}
            >
              {(Object.keys(DEBT_TYPE_LABELS) as DebtType[]).map((key) => (
                <option key={key} value={key}>
                  {DEBT_TYPE_LABELS[key]}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MoneyInput
              label="Valor inicial"
              required
              value={form.original_amount}
              onChange={(val) => setForm((f) => ({ ...f, original_amount: val }))}
            />
            <MoneyInput
              label="Abonado antes de usar la app"
              value={form.initial_paid}
              onChange={(val) => setForm((f) => ({ ...f, initial_paid: val }))}
              hint="Solo si ya habías pagado parte."
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MoneyInput
              label="Cuota mensual estimada"
              value={form.monthly_installment}
              onChange={(val) => setForm((f) => ({ ...f, monthly_installment: val }))}
            />
            <Input
              label="Día de pago del mes (1-31)"
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              placeholder="Ej. 15"
              value={form.due_day}
              onChange={(e) => setForm((f) => ({ ...f, due_day: e.target.value }))}
            />
          </div>

          {/* Has interest toggle */}
          <div className="rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-3.5 space-y-3">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Percent className="h-4 w-4 text-lilac-600" />
                <div>
                  <p className="text-sm font-semibold text-plum-900">¿Tiene intereses?</p>
                  <p className="text-[11px] text-lavender-600">
                    Si lo desactivas, se mostrará como «Sin intereses».
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={form.has_interest}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    has_interest: e.target.checked,
                    interest_rate_monthly: e.target.checked ? f.interest_rate_monthly || '1.5' : '0',
                  }))
                }
                className="h-5 w-5 rounded accent-[#7C5CFA]"
              />
            </label>
            {form.has_interest && (
              <Input
                label="Tasa de interés mensual (%)"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                max={100}
                placeholder="Ej. 1.8"
                value={form.interest_rate_monthly}
                onChange={(e) =>
                  setForm((f) => ({ ...f, interest_rate_monthly: e.target.value }))
                }
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Total de cuotas"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="Ej. 24"
              value={form.total_installments}
              onChange={(e) => setForm((f) => ({ ...f, total_installments: e.target.value }))}
            />
            <Input
              label="Cuotas pagadas previas"
              type="number"
              inputMode="numeric"
              min={0}
              value={form.initial_installments_paid}
              onChange={(e) =>
                setForm((f) => ({ ...f, initial_installments_paid: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Fecha de inicio"
              type="date"
              required
              value={form.start_date}
              onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
            />
            <Input
              label="Fecha meta de finalización"
              type="date"
              value={form.target_end_date}
              onChange={(e) => setForm((f) => ({ ...f, target_end_date: e.target.value }))}
            />
          </div>

          <Textarea
            label="Notas (opcional)"
            placeholder="Condiciones, recordatorios o número de referencia"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          />

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
            <Button variant="secondary" fullWidth onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth loading={submitting}>
              {editingDebt ? 'Guardar cambios' : 'Crear deuda'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Register Payment Modal */}
      <Modal
        open={Boolean(payDebt)}
        onClose={() => setPayDebt(null)}
        title="Registrar abono"
        subtitle={
          payDebt
            ? `${payDebt.name} · Saldo pendiente: ${formatCOP(payDebt.remaining_amount)}`
            : undefined
        }
      >
        {payDebt && (
          <div className="space-y-4">
            <AlertBanner variant="info" title="Sin duplicar gastos">
              Este abono descuenta el dinero de tu cuenta y reduce tu deuda como un pago de deuda,
              sin duplicarse como un gasto corriente en tu resumen.
            </AlertBanner>

            {accounts.length === 0 ? (
              <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p>Necesitas al menos una cuenta activa para registrar un abono.</p>
                <Button
                  size="sm"
                  onClick={() => {
                    setPayDebt(null);
                    setRoute('cuentas');
                  }}
                >
                  Ir a Mis cuentas
                </Button>
              </div>
            ) : (
              <>
                {payError && <AlertBanner variant="danger">{payError}</AlertBanner>}

                {duplicateWarning && (
                  <AlertBanner variant="warning" title="Posible duplicado detectado">
                    <p>{duplicateWarning}</p>
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setDuplicateWarning(null)}
                      >
                        Revisar
                      </Button>
                      <Button size="sm" variant="pink" onClick={() => submitPayment(true)}>
                        Guardar de todos modos
                      </Button>
                    </div>
                  </AlertBanner>
                )}

                <MoneyInput
                  label="Valor total del abono"
                  required
                  value={payForm.amount}
                  onChange={(val) => {
                    const total = Number(val) || 0;
                    setPayForm((f) => {
                      if (!f.split_manually) {
                        return { ...f, amount: val, principal_amount: val, interest_amount: '0' };
                      }
                      const intr = Number(f.interest_amount) || 0;
                      return {
                        ...f,
                        amount: val,
                        principal_amount: String(Math.max(0, total - intr)),
                      };
                    });
                  }}
                />

                {/* Capital vs interest split */}
                <div className="rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-3.5 space-y-3">
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-plum-800">
                    <span>Separar abono a capital e intereses</span>
                    <input
                      type="checkbox"
                      checked={payForm.split_manually}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPayForm((f) => ({
                          ...f,
                          split_manually: checked,
                          principal_amount: checked ? f.principal_amount || f.amount : f.amount,
                          interest_amount: checked ? f.interest_amount || '0' : '0',
                        }));
                      }}
                      className="h-5 w-5 rounded accent-[#7C5CFA]"
                    />
                  </label>
                  {payForm.split_manually && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <MoneyInput
                        label="Abono a capital"
                        value={payForm.principal_amount}
                        onChange={(val) => {
                          const total = Number(payForm.amount) || 0;
                          const princ = Number(val) || 0;
                          setPayForm((f) => ({
                            ...f,
                            principal_amount: val,
                            interest_amount:
                              total >= princ ? String(Number((total - princ).toFixed(2))) : f.interest_amount,
                          }));
                        }}
                      />
                      <MoneyInput
                        label="Intereses pagados"
                        value={payForm.interest_amount}
                        onChange={(val) => {
                          const total = Number(payForm.amount) || 0;
                          const intr = Number(val) || 0;
                          setPayForm((f) => ({
                            ...f,
                            interest_amount: val,
                            principal_amount:
                              total >= intr ? String(Number((total - intr).toFixed(2))) : f.principal_amount,
                          }));
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Cuenta de pago"
                    required
                    value={payForm.account_id}
                    onChange={(e) => setPayForm((f) => ({ ...f, account_id: e.target.value }))}
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatCOP(acc.available_balance)})
                      </option>
                    ))}
                  </Select>
                  <Input
                    label="Fecha del pago"
                    type="date"
                    required
                    value={payForm.date}
                    onChange={(e) => setPayForm((f) => ({ ...f, date: e.target.value }))}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Cuotas que cubre"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={payForm.installments_covered}
                    onChange={(e) =>
                      setPayForm((f) => ({ ...f, installments_covered: e.target.value }))
                    }
                  />
                  <Input
                    label="Descripción"
                    value={payForm.description}
                    onChange={(e) => setPayForm((f) => ({ ...f, description: e.target.value }))}
                  />
                </div>

                <Textarea
                  label="Notas (opcional)"
                  rows={2}
                  value={payForm.notes}
                  onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))}
                />

                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
                  <Button variant="secondary" fullWidth onClick={() => setPayDebt(null)}>
                    Cancelar
                  </Button>
                  <Button fullWidth onClick={() => submitPayment(false)}>
                    Registrar abono
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Debt History Modal */}
      <Modal
        open={Boolean(historyDebt)}
        onClose={() => setHistoryDebt(null)}
        title="Historial de pagos"
        subtitle={
          liveDebtStatus
            ? `${liveDebtStatus.name} · Restante: ${formatCOP(liveDebtStatus.remaining_amount)}`
            : undefined
        }
        size="lg"
      >
        {historyDebt && (
          <div className="space-y-3">
            {historyMovements.length === 0 ? (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="Sin abonos registrados"
                description="Cuando registres un abono a esta deuda aparecerá aquí con su desglose de capital e intereses."
              />
            ) : (
              historyMovements.map((mov) => (
                <div
                  key={mov.id}
                  className="rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-plum-900">{mov.description}</p>
                      <p className="text-xs text-lavender-600">
                        {formatDateCO(mov.date)} · {mov.account_name || 'Cuenta'}
                      </p>
                    </div>
                    <p className="tabular-nums shrink-0 text-sm font-extrabold text-lilac-700">
                      {formatCOP(mov.amount)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-plum-700">
                    <Badge variant="lilac">Capital: {formatCOP(mov.principal_amount)}</Badge>
                    {mov.interest_amount > 0 && (
                      <Badge variant="pink">Interés: {formatCOP(mov.interest_amount)}</Badge>
                    )}
                    {mov.installments_covered > 0 && (
                      <Badge variant="gray">
                        {mov.installments_covered} cuota{mov.installments_covered === 1 ? '' : 's'}
                      </Badge>
                    )}
                  </div>
                  {mov.notes && <p className="text-xs text-lavender-600">{mov.notes}</p>}
                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Edit3 className="h-3.5 w-3.5" />}
                      onClick={() => openEditMovement(mov)}
                    >
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-500 active:bg-rose-50"
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => setDeleteMovTarget(mov)}
                    >
                      Eliminar
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>

      {/* Edit Debt Payment Movement Modal */}
      <Modal
        open={Boolean(editingMovement)}
        onClose={() => setEditingMovement(null)}
        title="Editar abono"
      >
        <form onSubmit={handleSaveEditedMovement} className="space-y-3.5">
          {editMovError && <AlertBanner variant="danger">{editMovError}</AlertBanner>}
          <MoneyInput
            label="Monto total"
            required
            value={editMovForm.amount}
            onChange={(val) => setEditMovForm((f) => ({ ...f, amount: val }))}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MoneyInput
              label="Capital"
              value={editMovForm.principal_amount}
              onChange={(val) => setEditMovForm((f) => ({ ...f, principal_amount: val }))}
            />
            <MoneyInput
              label="Intereses"
              value={editMovForm.interest_amount}
              onChange={(val) => setEditMovForm((f) => ({ ...f, interest_amount: val }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Cuenta"
              value={editMovForm.account_id}
              onChange={(e) => setEditMovForm((f) => ({ ...f, account_id: e.target.value }))}
            >
              {allAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </Select>
            <Input
              label="Fecha"
              type="date"
              value={editMovForm.date}
              onChange={(e) => setEditMovForm((f) => ({ ...f, date: e.target.value }))}
            />
          </div>
          <Input
            label="Cuotas cubiertas"
            type="number"
            min={0}
            value={editMovForm.installments_covered}
            onChange={(e) => setEditMovForm((f) => ({ ...f, installments_covered: e.target.value }))}
          />
          <Input
            label="Descripción"
            value={editMovForm.description}
            onChange={(e) => setEditMovForm((f) => ({ ...f, description: e.target.value }))}
          />
          <Textarea
            label="Notas"
            rows={2}
            value={editMovForm.notes}
            onChange={(e) => setEditMovForm((f) => ({ ...f, notes: e.target.value }))}
          />
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
            <Button variant="secondary" fullWidth onClick={() => setEditingMovement(null)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth>
              Guardar cambios
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Debt Modal (with DEBT_IN_USE feedback) */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        title="Eliminar deuda"
        size="sm"
      >
        <div className="space-y-4">
          {deleteError ? (
            <AlertBanner variant="danger" title="No se puede eliminar">
              {deleteError}
            </AlertBanner>
          ) : (
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <p className="text-sm leading-relaxed text-plum-700">
                ¿Segura que deseas eliminar <strong>{deleteTarget?.name}</strong>? Esta acción no
                se puede deshacer.
              </p>
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
            >
              Cerrar
            </Button>
            {!deleteError && (
              <Button variant="danger" fullWidth onClick={handleDeleteDebt}>
                Eliminar
              </Button>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteMovTarget)}
        onClose={() => setDeleteMovTarget(null)}
        onConfirm={handleDeleteMovement}
        title="Eliminar abono"
        message={`¿Deseas eliminar el abono "${deleteMovTarget?.description ?? ''}" por ${formatCOP(deleteMovTarget?.amount)}? El saldo de la cuenta y de la deuda se recalcularán automáticamente.`}
        confirmText="Eliminar abono"
      />
    </div>
  );
};

export default DebtsPage;
