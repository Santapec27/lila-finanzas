import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Edit3,
  List,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type {
  FixedDisplayStatus,
  FixedPayment,
  FixedPaymentOccurrence,
  Frequency,
} from '../types/finance';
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
  SectionHeader,
  Select,
  Tabs,
  Textarea,
} from '../components/ui';
import {
  cn,
  formatCOP,
  formatDateCO,
  getDaysInMonth,
  getMonthNameES,
  parseISODate,
  todayISODate,
} from '../utils/format';

const FREQUENCY_LABELS: Record<Frequency, string> = {
  semanal: 'Semanal',
  quincenal: 'Quincenal',
  mensual: 'Mensual',
  anual: 'Anual',
  personalizada: 'Personalizada',
};

const STATUS_META: Record<
  FixedDisplayStatus,
  { label: string; variant: 'red' | 'amber' | 'green' | 'gray'; dot: string }
> = {
  vencido: { label: 'Vencido', variant: 'red', dot: 'bg-rose-500' },
  pendiente: { label: 'Pendiente', variant: 'amber', dot: 'bg-amber-400' },
  pagado: { label: 'Pagado', variant: 'green', dot: 'bg-emerald-500' },
  omitido: { label: 'Omitido', variant: 'gray', dot: 'bg-slate-400' },
};

const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

interface FixedFormState {
  name: string;
  account_id: string;
  category_id: string;
  debt_id: string;
  amount: string;
  frequency: Frequency;
  custom_interval_days: string;
  due_day: string;
  next_due_date: string;
  reminder_days: string;
  is_active: boolean;
  notes: string;
}

export const FixedPaymentsPage: React.FC = () => {
  const {
    accounts,
    categories,
    debtsData,
    fixedPayments,
    activePeriod,
    getFixedForPeriod,
    createFixedPayment,
    updateFixedPayment,
    deleteFixedPayment,
    confirmFixedOccurrence,
    skipFixedOccurrence,
    undoFixedOccurrence,
    setRoute,
    showToast,
  } = useMobileApp();

  const { occurrences, alerts } = useMemo(
    () => getFixedForPeriod(activePeriod.year, activePeriod.month),
    [getFixedForPeriod, activePeriod.year, activePeriod.month]
  );

  const [viewMode, setViewMode] = useState<'calendario' | 'lista'>('calendario');
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FixedPayment | null>(null);
  const [form, setForm] = useState<FixedFormState>({
    name: '',
    account_id: '',
    category_id: '',
    debt_id: '',
    amount: '',
    frequency: 'mensual',
    custom_interval_days: '30',
    due_day: '',
    next_due_date: todayISODate(),
    reminder_days: '3',
    is_active: true,
    notes: '',
  });
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmOcc, setConfirmOcc] = useState<FixedPaymentOccurrence | null>(null);
  const [confirmForm, setConfirmForm] = useState({
    amount: '',
    date: todayISODate(),
    account_id: '',
    notes: '',
  });
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<FixedPayment | null>(null);

  const occByDate = useMemo(() => {
    const map = new Map<string, FixedPaymentOccurrence[]>();
    for (const occ of occurrences) {
      const list = map.get(occ.due_date) ?? [];
      list.push(occ);
      map.set(occ.due_date, list);
    }
    return map;
  }, [occurrences]);

  const calendarCells = useMemo(() => {
    const year = activePeriod.year;
    const month = activePeriod.month;
    const daysCount = getDaysInMonth(year, month);
    const firstDate = parseISODate(`${year}-${String(month).padStart(2, '0')}-01`);
    // Monday-based offset (0 = Mon ... 6 = Sun)
    const offset = (firstDate.getUTCDay() + 6) % 7;
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < offset; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysCount; d++) {
      cells.push({
        iso: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
      });
    }
    return cells;
  }, [activePeriod.year, activePeriod.month]);

  const todayIso = todayISODate();

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      name: '',
      account_id: accounts[0] ? String(accounts[0].id) : '',
      category_id: categories[0] ? String(categories[0].id) : '',
      debt_id: '',
      amount: '',
      frequency: 'mensual',
      custom_interval_days: '30',
      due_day: '',
      next_due_date: todayIso,
      reminder_days: '3',
      is_active: true,
      notes: '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (item: FixedPayment) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      account_id: String(item.account_id),
      category_id: item.category_id ? String(item.category_id) : '',
      debt_id: '',
      amount: String(item.amount),
      frequency: item.frequency,
      custom_interval_days: String(item.custom_interval_days || 30),
      due_day: item.due_day ? String(item.due_day) : '',
      next_due_date: item.next_due_date,
      reminder_days: String(item.reminder_days ?? 3),
      is_active: item.is_active,
      notes: item.notes || '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const amount = Number(form.amount);
    if (!form.name.trim()) {
      setFormError('Escribe el nombre del pago fijo.');
      return;
    }
    if (!form.account_id) {
      setFormError('Selecciona una cuenta.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('El monto debe ser mayor a 0.');
      return;
    }
    if (form.frequency === 'personalizada') {
      const interval = Math.trunc(Number(form.custom_interval_days));
      if (!Number.isFinite(interval) || interval < 1) {
        setFormError('El intervalo personalizado debe ser de al menos 1 día.');
        return;
      }
    }

    const debtRef = form.debt_id
      ? debtsData.debts.find((d) => String(d.id) === form.debt_id)?.name
      : null;
    const notesText = debtRef && !form.notes.includes(debtRef)
      ? [form.notes.trim(), `Deuda asociada: ${debtRef}`].filter(Boolean).join(' · ')
      : form.notes.trim();

    const payload = {
      name: form.name.trim(),
      account_id: Number(form.account_id),
      category_id: form.category_id ? Number(form.category_id) : null,
      amount,
      frequency: form.frequency,
      custom_interval_days:
        form.frequency === 'personalizada'
          ? Math.max(1, Math.trunc(Number(form.custom_interval_days) || 1))
          : null,
      due_day: form.due_day ? Math.max(1, Math.min(31, Math.trunc(Number(form.due_day)))) : null,
      next_due_date: form.next_due_date || todayIso,
      reminder_days: Math.max(0, Math.trunc(Number(form.reminder_days) || 0)),
      is_active: form.is_active,
      notes: notesText,
    };

    try {
      if (editingItem) {
        updateFixedPayment(editingItem.id, payload);
        showToast('Pago fijo actualizado', 'success');
      } else {
        createFixedPayment(payload);
        showToast('Pago fijo creado', 'success');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el pago fijo.');
    }
  };

  const openConfirmModal = (occ: FixedPaymentOccurrence) => {
    setConfirmOcc(occ);
    setConfirmForm({
      amount: String(occ.expected_amount),
      date: todayIso,
      account_id: String(occ.account_id),
      notes: '',
    });
    setConfirmError(null);
  };

  const handleConfirmPayment = () => {
    if (!confirmOcc) return;
    setConfirmError(null);
    const amount = Number(confirmForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setConfirmError('El monto debe ser mayor a 0.');
      return;
    }
    try {
      confirmFixedOccurrence(confirmOcc.id, {
        amount,
        date: confirmForm.date || todayIso,
        account_id: Number(confirmForm.account_id || confirmOcc.account_id),
        notes: confirmForm.notes.trim(),
      });
      showToast('Pago confirmado y registrado como gasto', 'success');
      setConfirmOcc(null);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : 'No se pudo confirmar el pago.');
    }
  };

  const handleSkip = (occ: FixedPaymentOccurrence) => {
    try {
      skipFixedOccurrence(occ.id);
      showToast('Pago omitido para este periodo', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo omitir.', 'error');
    }
  };

  const handleUndo = (occ: FixedPaymentOccurrence) => {
    try {
      undoFixedOccurrence(occ.id);
      showToast('Pago revertido a pendiente', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo revertir.', 'error');
    }
  };

  const handleDeleteTemplate = () => {
    if (!deleteTarget) return;
    try {
      deleteFixedPayment(deleteTarget.id);
      showToast('Pago fijo eliminado', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const renderOccurrenceCard = (occ: FixedPaymentOccurrence) => {
    const meta = STATUS_META[occ.display_status];
    return (
      <div
        key={occ.id}
        className="rounded-2xl border border-[#ECE5F9] bg-white p-3.5 shadow-sm space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-bold text-plum-900">{occ.name}</p>
              <Badge variant={meta.variant}>{meta.label}</Badge>
              {occ.is_due_soon && occ.display_status === 'pendiente' && (
                <Badge variant="pink">Pronto</Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-lavender-600">
              Vence: <strong className="tabular-nums text-plum-700">{formatDateCO(occ.due_date)}</strong>
              {occ.category_name ? ` · ${occ.category_name}` : ''}
              {occ.account_name ? ` · ${occ.account_name}` : ''}
            </p>
          </div>
          <p className="tabular-nums shrink-0 text-sm font-extrabold text-plum-900">
            {formatCOP(occ.expected_amount)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(occ.display_status === 'pendiente' || occ.display_status === 'vencido') && (
            <>
              <Button
                size="sm"
                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                onClick={() => openConfirmModal(occ)}
                className="flex-1 min-w-[140px]"
              >
                Confirmar pago
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<SkipForward className="h-3.5 w-3.5" />}
                onClick={() => handleSkip(occ)}
              >
                Omitir
              </Button>
            </>
          )}
          {(occ.display_status === 'pagado' || occ.display_status === 'omitido') && (
            <Button
              size="sm"
              variant="secondary"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => handleUndo(occ)}
            >
              Revertir a pendiente
            </Button>
          )}
        </div>
      </div>
    );
  };

  const selectedDayList = selectedDayIso ? occByDate.get(selectedDayIso) ?? [] : [];

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Pagos fijos"
        subtitle="Organiza arriendos, servicios y suscripciones con calendario mensual"
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
            Nuevo pago fijo
          </Button>
        }
      />

      {/* Info note */}
      <AlertBanner variant="info">
        Los pagos programados o pendientes no afectan tus saldos reales ni tus reportes hasta que
        tú pulses <strong>Confirmar pago</strong>.
      </AlertBanner>

      {/* Overdue & Due Soon Alert Banners */}
      {alerts.overdue_count > 0 && (
        <AlertBanner variant="danger" title="Pagos vencidos">
          <div className="flex items-center gap-2 text-xs">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              Tienes <strong>{alerts.overdue_count}</strong> pago
              {alerts.overdue_count === 1 ? '' : 's'} vencido
              {alerts.overdue_count === 1 ? '' : 's'} por{' '}
              <strong className="tabular-nums">{formatCOP(alerts.overdue_total)}</strong>.
            </span>
          </div>
        </AlertBanner>
      )}

      {alerts.due_soon_count > 0 && (
        <AlertBanner variant="warning" title="Próximos en los siguientes 7 días">
          <div className="flex items-center gap-2 text-xs">
            <Clock className="h-4 w-4 shrink-0" />
            <span>
              <strong>{alerts.due_soon_count}</strong> pago
              {alerts.due_soon_count === 1 ? '' : 's'} próximo
              {alerts.due_soon_count === 1 ? '' : 's'} por{' '}
              <strong className="tabular-nums">{formatCOP(alerts.due_soon_total)}</strong>.
            </span>
          </div>
        </AlertBanner>
      )}

      {/* View Toggle */}
      <div className="flex items-center justify-between gap-2">
        <Tabs
          value={viewMode}
          onChange={setViewMode}
          items={[
            { id: 'calendario', label: 'Calendario', icon: <CalendarIcon className="h-3.5 w-3.5" /> },
            { id: 'lista', label: 'Lista', icon: <List className="h-3.5 w-3.5" />, badge: occurrences.length },
          ]}
        />
        <span className="tabular-nums text-xs font-semibold text-lavender-600">
          Pend.: {formatCOP(alerts.pending_month_total)}
        </span>
      </div>

      {fixedPayments.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon className="h-6 w-6" />}
          title="No tienes pagos fijos configurados"
          description="Agrega tu arriendo, internet, servicios o suscripciones para recibir alertas antes de cada vencimiento."
          action={
            accounts.length === 0 ? (
              <Button onClick={() => setRoute('cuentas')}>Primero agrega una cuenta</Button>
            ) : (
              <Button icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
                Agregar mi primer pago fijo
              </Button>
            )
          }
        />
      ) : viewMode === 'calendario' ? (
        <div className="space-y-3">
          <Card className="p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-plum-900">
                {getMonthNameES(activePeriod.month)} {activePeriod.year}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-lavender-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-500" /> Vencido
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-400" /> Pend.
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> Pagado
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-lavender-500">
              {WEEKDAYS_SHORT.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell.iso || cell.day === null) {
                  return <div key={`empty-${idx}`} className="h-12 rounded-xl" />;
                }
                const dayItems = occByDate.get(cell.iso) ?? [];
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDayIso;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDayIso(isSelected ? null : cell.iso)}
                    className={cn(
                      'flex h-12 flex-col items-center justify-between rounded-xl border p-1.5 text-xs transition active:scale-95',
                      isSelected
                        ? 'border-[#7C5CFA] bg-lilac-100 text-[#582F9B] font-bold'
                        : isToday
                          ? 'border-blush-300 bg-blush-50 text-plum-900 font-bold'
                          : dayItems.length > 0
                            ? 'border-[#ECE5F9] bg-[#FAF8FF] text-plum-900 font-semibold'
                            : 'border-transparent bg-transparent text-plum-700'
                    )}
                  >
                    <span className="tabular-nums leading-none">{cell.day}</span>
                    <div className="flex items-center gap-0.5">
                      {dayItems.slice(0, 3).map((occ) => (
                        <span
                          key={occ.id}
                          className={cn('h-1.5 w-1.5 rounded-full', STATUS_META[occ.display_status].dot)}
                        />
                      ))}
                      {dayItems.length > 3 && (
                        <span className="text-[9px] font-bold leading-none text-lilac-700">+</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Tappable day detail below calendar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wide text-lavender-600">
                {selectedDayIso
                  ? `Pagos del ${formatDateCO(selectedDayIso)}`
                  : 'Pagos de este mes'}
              </h4>
              {selectedDayIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDayIso(null)}
                  className="text-xs font-semibold text-lilac-700"
                >
                  Ver todo el mes
                </button>
              )}
            </div>

            {selectedDayIso ? (
              selectedDayList.length === 0 ? (
                <Card className="py-5 text-center text-xs text-lavender-600">
                  No hay pagos fijos programados para el {formatDateCO(selectedDayIso)}.
                </Card>
              ) : (
                selectedDayList.map(renderOccurrenceCard)
              )
            ) : occurrences.length === 0 ? (
              <Card className="py-5 text-center text-xs text-lavender-600">
                No hay vencimientos programados en {getMonthNameES(activePeriod.month)}.
              </Card>
            ) : (
              occurrences.map(renderOccurrenceCard)
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {occurrences.length === 0 ? (
            <Card className="py-5 text-center text-xs text-lavender-600">
              No hay vencimientos programados en {getMonthNameES(activePeriod.month)}.
            </Card>
          ) : (
            occurrences.map(renderOccurrenceCard)
          )}
        </div>
      )}

      {/* Templates CRUD list */}
      {fixedPayments.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <h3 className="text-sm font-bold text-plum-900">
            Mis plantillas configuradas ({fixedPayments.length})
          </h3>
          <div className="space-y-2.5">
            {fixedPayments.map((fp) => (
              <Card key={fp.id} className="space-y-2.5 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-plum-900">{fp.name}</p>
                      <Badge variant="lilac">
                        {fp.frequency === 'personalizada'
                          ? `Cada ${fp.custom_interval_days} días`
                          : FREQUENCY_LABELS[fp.frequency]}
                      </Badge>
                      {!fp.is_active && <Badge variant="gray">Pausado</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-lavender-600">
                      {fp.category_name || 'Sin categoría'} · {fp.account_name || 'Cuenta'} ·
                      Próximo: {formatDateCO(fp.next_due_date)}
                    </p>
                  </div>
                  <p className="tabular-nums shrink-0 text-sm font-extrabold text-plum-900">
                    {formatCOP(fp.amount)}
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => openEditModal(fp)}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-500 active:bg-rose-50"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => setDeleteTarget(fp)}
                  >
                    Eliminar
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Fixed Payment Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingItem ? 'Editar pago fijo' : 'Nuevo pago fijo'}
        subtitle="Programa pagos recurrentes con alertas automáticas"
      >
        {accounts.length === 0 ? (
          <div className="space-y-3">
            <AlertBanner variant="warning">
              Necesitas crear al menos una cuenta antes de programar un pago fijo.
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
          <form onSubmit={handleSave} className="space-y-4">
            {formError && <AlertBanner variant="danger">{formError}</AlertBanner>}

            <Input
              label="Nombre"
              required
              placeholder="Ej. Arriendo, Internet, Celular"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <MoneyInput
                label="Monto esperado"
                required
                value={form.amount}
                onChange={(val) => setForm((f) => ({ ...f, amount: val }))}
              />
              <Select
                label="Cuenta"
                required
                value={form.account_id}
                onChange={(e) => setForm((f) => ({ ...f, account_id: e.target.value }))}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Categoría"
                value={form.category_id}
                onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
              >
                <option value="">Sin categoría</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
              {debtsData.debts.length > 0 && (
                <Select
                  label="Deuda asociada (opcional)"
                  value={form.debt_id}
                  onChange={(e) => setForm((f) => ({ ...f, debt_id: e.target.value }))}
                >
                  <option value="">Ninguna</option>
                  {debtsData.debts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Frecuencia"
                value={form.frequency}
                onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value as Frequency }))}
              >
                <option value="semanal">Semanal (cada 7 días)</option>
                <option value="quincenal">Quincenal (cada 15 días)</option>
                <option value="mensual">Mensual</option>
                <option value="anual">Anual</option>
                <option value="personalizada">Personalizada (cada N días)</option>
              </Select>
              {form.frequency === 'personalizada' ? (
                <Input
                  label="Cada cuántos días"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  required
                  value={form.custom_interval_days}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, custom_interval_days: e.target.value }))
                  }
                />
              ) : (
                <Input
                  label="Día de pago fijo (1-31)"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={31}
                  placeholder="Opcional"
                  value={form.due_day}
                  onChange={(e) => setForm((f) => ({ ...f, due_day: e.target.value }))}
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Próxima fecha de pago"
                type="date"
                required
                value={form.next_due_date}
                onChange={(e) => setForm((f) => ({ ...f, next_due_date: e.target.value }))}
              />
              <Input
                label="Días de recordatorio previo"
                type="number"
                inputMode="numeric"
                min={0}
                value={form.reminder_days}
                onChange={(e) => setForm((f) => ({ ...f, reminder_days: e.target.value }))}
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] px-3.5 py-2.5 text-sm font-semibold text-plum-800">
              <span>Pago activo</span>
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="h-5 w-5 rounded accent-[#7C5CFA]"
              />
            </label>

            <Textarea
              label="Notas (opcional)"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <Button variant="secondary" fullWidth onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" fullWidth>
                {editingItem ? 'Guardar cambios' : 'Crear pago fijo'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Occurrence Modal */}
      <Modal
        open={Boolean(confirmOcc)}
        onClose={() => setConfirmOcc(null)}
        title="Confirmar pago"
        subtitle={confirmOcc ? confirmOcc.name : undefined}
      >
        {confirmOcc && (
          <div className="space-y-4">
            {confirmError && <AlertBanner variant="danger">{confirmError}</AlertBanner>}
            <p className="text-xs text-lavender-600">
              Al confirmar, este pago se registrará como un gasto real en tu cuenta en la fecha
              indicada.
            </p>
            <MoneyInput
              label="Monto pagado"
              required
              value={confirmForm.amount}
              onChange={(val) => setConfirmForm((f) => ({ ...f, amount: val }))}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Cuenta"
                value={confirmForm.account_id}
                onChange={(e) => setConfirmForm((f) => ({ ...f, account_id: e.target.value }))}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Fecha real del pago"
                type="date"
                required
                value={confirmForm.date}
                onChange={(e) => setConfirmForm((f) => ({ ...f, date: e.target.value }))}
              />
            </div>
            <Textarea
              label="Notas (opcional)"
              rows={2}
              value={confirmForm.notes}
              onChange={(e) => setConfirmForm((f) => ({ ...f, notes: e.target.value }))}
            />
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <Button variant="secondary" fullWidth onClick={() => setConfirmOcc(null)}>
                Cancelar
              </Button>
              <Button fullWidth onClick={handleConfirmPayment}>
                Confirmar y registrar
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteTemplate}
        title="Eliminar pago fijo"
        message={`¿Deseas eliminar la plantilla "${deleteTarget?.name ?? ''}"?`}
        confirmText="Eliminar"
      />
    </div>
  );
};

export default FixedPaymentsPage;
