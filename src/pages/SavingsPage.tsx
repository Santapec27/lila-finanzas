import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Edit3,
  History,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import type { SavingsGoal, SavingsGoalStatus } from '../types/finance';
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
import { formatCOP, formatDateCO, todayISODate } from '../utils/format';

const GOAL_COLORS = ['#7C5CFA', '#E97DA4', '#9B6DF5', '#70C1B3', '#7FA6EE', '#C084FC', '#F29B7E'];

const STATUS_BADGE: Record<SavingsGoalStatus, { label: string; variant: 'lilac' | 'green' | 'gray' }> = {
  activa: { label: 'Activa', variant: 'lilac' },
  completada: { label: 'Completada', variant: 'green' },
  pausada: { label: 'Pausada', variant: 'gray' },
};

function makeRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sav-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface GoalFormState {
  name: string;
  account_id: string;
  target_amount: string;
  initial_saved: string;
  monthly_target: string;
  target_date: string;
  color: string;
  status: SavingsGoalStatus;
  notes: string;
}

export const SavingsPage: React.FC = () => {
  const {
    accounts,
    savingsData,
    getMovements,
    createSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    depositSavingsGoal,
    withdrawSavingsGoal,
    deleteMovement,
    setRoute,
    showToast,
  } = useMobileApp();

  const { goals, summary } = savingsData;

  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [form, setForm] = useState<GoalFormState>({
    name: '',
    account_id: '',
    target_amount: '',
    initial_saved: '',
    monthly_target: '',
    target_date: '',
    color: GOAL_COLORS[0],
    status: 'activa',
    notes: '',
  });
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [transferMode, setTransferMode] = useState<'deposit' | 'withdraw' | null>(null);
  const [transferGoal, setTransferGoal] = useState<SavingsGoal | null>(null);
  const [transferForm, setTransferForm] = useState({
    amount: '',
    date: todayISODate(),
    account_id: '',
    description: '',
    notes: '',
  });
  const [transferRequestId, setTransferRequestId] = useState<string>(makeRequestId);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null);
  const [deleteMovId, setDeleteMovId] = useState<number | null>(null);

  const historyMovements = useMemo(() => {
    if (!historyGoal) return [];
    return getMovements({
      savings_goal_id: historyGoal.id,
      include_linked: false,
      limit: 500,
    }).movements;
  }, [historyGoal, getMovements]);

  const openCreateModal = () => {
    setEditingGoal(null);
    setForm({
      name: '',
      account_id: accounts[0] ? String(accounts[0].id) : '',
      target_amount: '',
      initial_saved: '',
      monthly_target: '',
      target_date: '',
      color: GOAL_COLORS[goals.length % GOAL_COLORS.length],
      status: 'activa',
      notes: '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setForm({
      name: goal.name,
      account_id: String(goal.account_id),
      target_amount: String(goal.target_amount),
      initial_saved: String(goal.initial_saved || 0),
      monthly_target: goal.monthly_target > 0 ? String(goal.monthly_target) : '',
      target_date: goal.target_date || '',
      color: goal.color || GOAL_COLORS[0],
      status: goal.status,
      notes: goal.notes || '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const targetAmt = Number(form.target_amount);
    if (!form.name.trim()) {
      setFormError('Escribe el nombre de la meta.');
      return;
    }
    if (!form.account_id) {
      setFormError('Selecciona la cuenta donde guardarás este ahorro.');
      return;
    }
    if (!Number.isFinite(targetAmt) || targetAmt <= 0) {
      setFormError('El monto objetivo debe ser mayor a 0.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      account_id: Number(form.account_id),
      target_amount: targetAmt,
      initial_saved: Number(form.initial_saved) || 0,
      monthly_target: Number(form.monthly_target) || 0,
      target_date: form.target_date.trim() || null,
      color: form.color,
      status: form.status,
      notes: form.notes.trim(),
    };

    try {
      if (editingGoal) {
        updateSavingsGoal(editingGoal.id, payload);
        showToast('Meta actualizada', 'success');
      } else {
        createSavingsGoal(payload);
        showToast('Meta de ahorro creada', 'success');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar la meta.');
    }
  };

  const handleDeleteGoal = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      deleteSavingsGoal(deleteTarget.id);
      showToast('Meta eliminada', 'info');
      setDeleteTarget(null);
    } catch (err) {
      if (err instanceof LedgerError && err.code === 'GOAL_IN_USE') {
        setDeleteError(err.message);
      } else {
        setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar la meta.');
      }
    }
  };

  const openTransfer = (goal: SavingsGoal, mode: 'deposit' | 'withdraw') => {
    setTransferGoal(goal);
    setTransferMode(mode);
    setTransferForm({
      amount: mode === 'deposit' && goal.monthly_target > 0 ? String(goal.monthly_target) : '',
      date: todayISODate(),
      account_id: String(goal.account_id),
      description:
        mode === 'deposit' ? `Aporte a ${goal.name}` : `Retiro de ${goal.name}`,
      notes: '',
    });
    setTransferRequestId(makeRequestId());
    setTransferError(null);
    setDuplicateWarning(null);
  };

  const submitTransfer = (allowDuplicate = false) => {
    if (!transferGoal || !transferMode) return;
    setTransferError(null);
    if (!allowDuplicate) setDuplicateWarning(null);

    const amount = Number(transferForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setTransferError('Ingresa un monto mayor a 0.');
      return;
    }

    const input = {
      amount,
      date: transferForm.date || todayISODate(),
      account_id: Number(transferForm.account_id || transferGoal.account_id),
      description:
        transferForm.description.trim() ||
        (transferMode === 'deposit'
          ? `Aporte a ${transferGoal.name}`
          : `Retiro de ${transferGoal.name}`),
      notes: transferForm.notes.trim(),
      client_request_id: transferRequestId,
      allow_duplicate: allowDuplicate,
    };

    try {
      if (transferMode === 'deposit') {
        depositSavingsGoal(transferGoal.id, input);
        showToast('Aporte registrado', 'success');
      } else {
        withdrawSavingsGoal(transferGoal.id, input);
        showToast('Retiro registrado', 'success');
      }
      setTransferGoal(null);
      setTransferMode(null);
      setDuplicateWarning(null);
    } catch (err) {
      if (err instanceof LedgerError && err.code === 'POSSIBLE_DUPLICATE') {
        setDuplicateWarning(err.message);
        return;
      }
      if (err instanceof LedgerError && err.code === 'INSUFFICIENT_SAVINGS') {
        setTransferError(err.message);
        return;
      }
      setTransferError(err instanceof Error ? err.message : 'No se pudo completar la operación.');
    }
  };

  const handleDeleteMovement = () => {
    if (deleteMovId === null) return;
    try {
      deleteMovement(deleteMovId);
      showToast('Movimiento eliminado', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'No se pudo eliminar el movimiento.',
        'error'
      );
    } finally {
      setDeleteMovId(null);
    }
  };

  const liveHistoryGoal = historyGoal
    ? goals.find((g) => g.id === historyGoal.id) ?? historyGoal
    : null;

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Mis ahorros"
        subtitle="Aparta tu dinero por metas sin afectar tu patrimonio neto ni duplicar gastos"
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
            Nueva meta
          </Button>
        }
      />

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total ahorrado"
          value={formatCOP(summary.total_saved)}
          subtitle={`${Math.round(summary.overall_percent)}% del objetivo`}
          accent="lilac"
          icon={<PiggyBank className="h-4 w-4" />}
        />
        <StatCard
          label="Metas activas"
          value={String(summary.active_count)}
          subtitle={`${summary.completed_count} completada${summary.completed_count === 1 ? '' : 's'}`}
          accent="pink"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label="Meta global"
          value={formatCOP(summary.total_target)}
          subtitle={`${goals.length} meta${goals.length === 1 ? '' : 's'}`}
          accent="purple"
          icon={<Target className="h-4 w-4" />}
        />
        <StatCard
          label="Faltante total"
          value={formatCOP(summary.total_remaining)}
          subtitle="Por ahorrar"
          accent="emerald"
          icon={<ArrowUpRight className="h-4 w-4" />}
        />
      </div>

      {/* Empty state */}
      {goals.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="h-6 w-6" />}
          title="Aún no has creado metas de ahorro"
          description="Crea tu fondo de emergencia, un viaje o cualquier objetivo y ve cuánto te falta para alcanzarlo."
          action={
            accounts.length === 0 ? (
              <Button onClick={() => setRoute('cuentas')}>Primero agrega una cuenta</Button>
            ) : (
              <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
                Crear mi primera meta
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {goals.map((goal) => {
            const badge = STATUS_BADGE[goal.status];
            return (
              <Card key={goal.id} className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-white"
                      style={{ backgroundColor: goal.color || '#7C5CFA' }}
                    >
                      <PiggyBank className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-base font-bold text-plum-900">{goal.name}</h3>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-lavender-600">
                        Cuenta: {goal.account_name || '—'}
                      </p>
                      {goal.notes && (
                        <p className="mt-0.5 text-xs text-plum-700/80">{goal.notes}</p>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-lavender-500">
                      Ahorrado
                    </p>
                    <p className="tabular-nums text-base font-extrabold text-plum-900">
                      {formatCOP(goal.current_saved)}
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-lavender-600">
                      Faltan{' '}
                      <strong className="tabular-nums text-blush-600">
                        {formatCOP(goal.remaining_amount)}
                      </strong>
                    </span>
                    <span className="tabular-nums font-bold text-lilac-700">
                      {Math.round(goal.progress_percent)}%
                    </span>
                  </div>
                  <ProgressBar
                    value={goal.progress_percent}
                    color={goal.color || '#7C5CFA'}
                    height="md"
                  />
                </div>

                {/* Key metadata */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF8FF] p-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-lavender-500">Objetivo</p>
                    <p className="tabular-nums font-bold text-plum-800">
                      {formatCOP(goal.target_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-lavender-500">Falta por ahorrar</p>
                    <p className="tabular-nums font-bold text-plum-800">
                      {formatCOP(goal.remaining_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-lavender-500">Fecha objetivo</p>
                    <p className="tabular-nums font-semibold text-plum-800">
                      {goal.target_date ? formatDateCO(goal.target_date) : 'Sin fecha'}
                    </p>
                  </div>
                  {goal.monthly_target > 0 && (
                    <div>
                      <p className="text-[11px] text-lavender-500">Meta mensual</p>
                      <p className="tabular-nums font-semibold text-plum-800">
                        {formatCOP(goal.monthly_target)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<ArrowUpRight className="h-3.5 w-3.5" />}
                    onClick={() => openTransfer(goal, 'deposit')}
                    className="flex-1 min-w-[110px]"
                  >
                    Aportar
                  </Button>
                  <Button
                    size="sm"
                    variant="pink"
                    icon={<ArrowDownLeft className="h-3.5 w-3.5" />}
                    onClick={() => openTransfer(goal, 'withdraw')}
                    disabled={goal.current_saved <= 0}
                    className="flex-1 min-w-[110px]"
                  >
                    Retirar
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<History className="h-3.5 w-3.5" />}
                    onClick={() => setHistoryGoal(goal)}
                  >
                    Historial
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => openEditModal(goal)}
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
                      setDeleteTarget(goal);
                    }}
                  >
                    Eliminar
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingGoal ? 'Editar meta de ahorro' : 'Nueva meta de ahorro'}
        subtitle="Vincula tu meta a la cuenta real donde apartas ese dinero"
      >
        {accounts.length === 0 ? (
          <div className="space-y-3">
            <AlertBanner variant="warning">
              Necesitas crear al menos una cuenta antes de definir una meta de ahorro.
            </AlertBanner>
            <Button
              fullWidth
              onClick={() => {
                setFormOpen(false);
                setRoute('cuentas');
              }}
            >
              Ir a Mis cuentas
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSaveGoal} className="space-y-4">
            {formError && <AlertBanner variant="danger">{formError}</AlertBanner>}

            <Input
              label="Nombre de la meta"
              required
              placeholder="Ej. Fondo de emergencia"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />

            <Select
              label="Cuenta contenedora"
              required
              value={form.account_id}
              onChange={(e) => setForm((f) => ({ ...f, account_id: e.target.value }))}
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatCOP(acc.available_balance)} disp.)
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <MoneyInput
                label="Monto objetivo"
                required
                value={form.target_amount}
                onChange={(val) => setForm((f) => ({ ...f, target_amount: val }))}
              />
              <MoneyInput
                label="Saldo inicial apartado"
                value={form.initial_saved}
                onChange={(val) => setForm((f) => ({ ...f, initial_saved: val }))}
                hint="Si ya tenías dinero guardado."
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <MoneyInput
                label="Aporte mensual sugerido"
                value={form.monthly_target}
                onChange={(val) => setForm((f) => ({ ...f, monthly_target: val }))}
              />
              <Input
                label="Fecha objetivo"
                type="date"
                value={form.target_date}
                onChange={(e) => setForm((f) => ({ ...f, target_date: e.target.value }))}
              />
            </div>

            {editingGoal && (
              <Select
                label="Estado"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as SavingsGoalStatus }))
                }
              >
                <option value="activa">Activa</option>
                <option value="pausada">Pausada</option>
                <option value="completada">Completada</option>
              </Select>
            )}

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-plum-800">Color</span>
              <div className="flex flex-wrap gap-2">
                {GOAL_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Color ${color}`}
                    onClick={() => setForm((f) => ({ ...f, color }))}
                    className={`h-9 w-9 rounded-full border-2 transition ${
                      form.color === color ? 'scale-110 border-plum-900' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <Textarea
              label="Descripción o notas (opcional)"
              placeholder="¿Para qué estás ahorrando?"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
              <Button variant="secondary" fullWidth onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" fullWidth>
                {editingGoal ? 'Guardar cambios' : 'Crear meta'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Deposit / Withdraw Modal */}
      <Modal
        open={Boolean(transferGoal && transferMode)}
        onClose={() => {
          setTransferGoal(null);
          setTransferMode(null);
        }}
        title={transferMode === 'deposit' ? 'Aportar a ahorro' : 'Retirar de ahorro'}
        subtitle={
          transferGoal
            ? `${transferGoal.name} · Ahorrado actual: ${formatCOP(transferGoal.current_saved)}`
            : undefined
        }
      >
        {transferGoal && transferMode && (
          <div className="space-y-4">
            <AlertBanner variant="info" title="Neutro para tu patrimonio neto">
              {transferMode === 'deposit'
                ? 'Aportar solo aparta dinero dentro de tu cuenta: disminuye tu disponible, aumenta tu ahorro y no se cuenta como un gasto ni cambia tu saldo bancario real.'
                : 'Retirar devuelve dinero del apartado a tu saldo disponible: no se cuenta como ingreso ni altera tu saldo bancario real.'}
            </AlertBanner>

            {transferError && <AlertBanner variant="danger">{transferError}</AlertBanner>}

            {duplicateWarning && (
              <AlertBanner variant="warning" title="Posible duplicado detectado">
                <p>{duplicateWarning}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setDuplicateWarning(null)}>
                    Revisar
                  </Button>
                  <Button size="sm" variant="pink" onClick={() => submitTransfer(true)}>
                    Confirmar igual
                  </Button>
                </div>
              </AlertBanner>
            )}

            <MoneyInput
              label={transferMode === 'deposit' ? 'Monto a aportar' : 'Monto a retirar'}
              required
              value={transferForm.amount}
              onChange={(val) => setTransferForm((f) => ({ ...f, amount: val }))}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Cuenta"
                value={transferForm.account_id}
                onChange={(e) => setTransferForm((f) => ({ ...f, account_id: e.target.value }))}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Fecha"
                type="date"
                required
                value={transferForm.date}
                onChange={(e) => setTransferForm((f) => ({ ...f, date: e.target.value }))}
              />
            </div>

            <Input
              label="Descripción"
              value={transferForm.description}
              onChange={(e) => setTransferForm((f) => ({ ...f, description: e.target.value }))}
            />

            <Textarea
              label="Notas (opcional)"
              rows={2}
              value={transferForm.notes}
              onChange={(e) => setTransferForm((f) => ({ ...f, notes: e.target.value }))}
            />

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setTransferGoal(null);
                  setTransferMode(null);
                }}
              >
                Cancelar
              </Button>
              <Button
                fullWidth
                variant={transferMode === 'deposit' ? 'primary' : 'pink'}
                onClick={() => submitTransfer(false)}
              >
                {transferMode === 'deposit' ? 'Confirmar aporte' : 'Confirmar retiro'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* History Modal */}
      <Modal
        open={Boolean(historyGoal)}
        onClose={() => setHistoryGoal(null)}
        title="Historial de ahorro"
        subtitle={
          liveHistoryGoal
            ? `${liveHistoryGoal.name} · Ahorrado: ${formatCOP(liveHistoryGoal.current_saved)}`
            : undefined
        }
        size="lg"
      >
        {historyGoal && (
          <div className="space-y-3">
            {historyMovements.length === 0 ? (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="Sin movimientos todavía"
                description="Tus aportes y retiros en esta meta aparecerán aquí."
              />
            ) : (
              historyMovements.map((mov) => {
                const isDeposit = mov.type === 'savings_deposit';
                return (
                  <div
                    key={mov.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={isDeposit ? 'green' : 'pink'}>
                          {isDeposit ? 'Aporte' : 'Retiro'}
                        </Badge>
                        <span className="text-xs text-lavender-600">{formatDateCO(mov.date)}</span>
                      </div>
                      <p className="mt-1 truncate text-sm font-bold text-plum-900">
                        {mov.description}
                      </p>
                      <p className="text-xs text-lavender-600">{mov.account_name || 'Cuenta'}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <p
                        className={`tabular-nums text-sm font-extrabold ${
                          isDeposit ? 'text-emerald-600' : 'text-blush-600'
                        }`}
                      >
                        {isDeposit ? '+' : '-'}
                        {formatCOP(mov.amount)}
                      </p>
                      <button
                        type="button"
                        onClick={() => setDeleteMovId(mov.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-rose-500 active:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </Modal>

      {/* Delete Goal Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        title="Eliminar meta"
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
              <p className="text-sm text-plum-700">
                ¿Segura que deseas eliminar la meta <strong>{deleteTarget?.name}</strong>?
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
              <Button variant="danger" fullWidth onClick={handleDeleteGoal}>
                Eliminar
              </Button>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteMovId !== null}
        onClose={() => setDeleteMovId(null)}
        onConfirm={handleDeleteMovement}
        title="Eliminar movimiento de ahorro"
        message="¿Deseas eliminar este aporte o retiro? El saldo disponible y el progreso de la meta se recalcularán."
        confirmText="Eliminar"
      />
    </div>
  );
};

export default SavingsPage;
