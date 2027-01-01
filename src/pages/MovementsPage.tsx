import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  CreditCard,
  Filter,
  Pencil,
  PiggyBank,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  SkipForward,
  Tags,
  Trash2,
} from 'lucide-react';
import { useMobileApp } from '../context/MobileAppContext';
import {
  DEFAULT_INCOME_TYPES,
  type Category,
  type Frequency,
  type Movement,
  type MovementInput,
  type MovementType,
  type PaymentMethod,
  type RecurringIncome,
  type RecurringIncomeOccurrence,
} from '../types/finance';
import {
  calc4x1000,
  cn,
  formatCOP,
  formatDateCO,
  getCycleRange,
  todayISODate,
} from '../utils/format';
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

export type MovementsTab = 'todos' | 'expense' | 'income' | 'transfer' | 'recurrentes';

export interface MovementsPageProps {
  initialTab?: MovementsTab;
}

const MOVEMENT_TYPE_META: Record<
  MovementType,
  { label: string; badgeVariant: 'pink' | 'green' | 'lilac' | 'amber' | 'gray'; sign: string }
> = {
  expense: { label: 'Gasto', badgeVariant: 'pink', sign: '-' },
  income: { label: 'Ingreso', badgeVariant: 'green', sign: '+' },
  transfer: { label: 'Transferencia', badgeVariant: 'lilac', sign: '' },
  debt_payment: { label: 'Abono deuda', badgeVariant: 'amber', sign: '-' },
  savings_deposit: { label: 'Aporte ahorro', badgeVariant: 'lilac', sign: '' },
  savings_withdrawal: { label: 'Retiro ahorro', badgeVariant: 'green', sign: '+' },
};

const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'debito', label: 'Tarjeta débito' },
  { value: 'credito', label: 'Tarjeta crédito' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'nequi', label: 'Nequi / Billetera' },
  { value: 'pse', label: 'PSE' },
  { value: 'otro', label: 'Otro' },
];

const FREQUENCY_OPTIONS: Array<{ value: Frequency; label: string }> = [
  { value: 'semanal', label: 'Semanal' },
  { value: 'quincenal', label: 'Quincenal' },
  { value: 'mensual', label: 'Mensual' },
  { value: 'anual', label: 'Anual' },
  { value: 'personalizada', label: 'Personalizada' },
];

const CATEGORY_COLORS = [
  '#8B7CF6',
  '#F48FB1',
  '#70C1B3',
  '#7B9CFF',
  '#C084FC',
  '#EC7FA9',
  '#B388FF',
  '#F29B7E',
  '#6BB5E8',
  '#9575CD',
  '#F694B8',
  '#B8A8D8',
];

function freshRequestId(): string {
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/* -------------------------------------------------------------------------- */
/*                     Reusable Movement Form Bottom-Sheet                    */
/* -------------------------------------------------------------------------- */

export interface MovementFormModalProps {
  open: boolean;
  onClose: () => void;
  editingMovement?: Movement | null;
  defaultType?: 'expense' | 'income' | 'transfer';
  onSaved?: () => void;
}

export const MovementFormModal: React.FC<MovementFormModalProps> = ({
  open,
  onClose,
  editingMovement = null,
  defaultType = 'expense',
  onSaved,
}) => {
  const {
    accounts,
    categories,
    createMovement,
    updateMovement,
    showToast,
    setRoute,
  } = useMobileApp();

  const [type, setType] = useState<MovementType>(defaultType);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISODate());
  const [description, setDescription] = useState('');
  const [accountId, setAccountId] = useState<string>('');
  const [toAccountId, setToAccountId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [incomeType, setIncomeType] = useState<string>(DEFAULT_INCOME_TYPES[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transferencia');
  const [apply4x1000, setApply4x1000] = useState(false);
  const [countFeeAsExpense, setCountFeeAsExpense] = useState(true);
  const [notes, setNotes] = useState('');
  const [clientRequestId, setClientRequestId] = useState<string>(freshRequestId);

  const [formError, setFormError] = useState('');
  const [duplicatePending, setDuplicatePending] = useState<MovementInput | null>(null);
  const [duplicateMessage, setDuplicateMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError('');
    setDuplicatePending(null);
    setDuplicateMessage('');
    setClientRequestId(freshRequestId());

    if (editingMovement) {
      setType(editingMovement.type);
      setAmount(String(editingMovement.amount));
      setDate(editingMovement.date || todayISODate());
      setDescription(editingMovement.description || '');
      setAccountId(String(editingMovement.account_id));
      setToAccountId(editingMovement.to_account_id ? String(editingMovement.to_account_id) : '');
      setCategoryId(editingMovement.category_id ? String(editingMovement.category_id) : '');
      setIncomeType(editingMovement.income_type || DEFAULT_INCOME_TYPES[0]);
      setPaymentMethod(editingMovement.payment_method || 'transferencia');
      setApply4x1000((editingMovement.fee_amount ?? 0) > 0);
      setCountFeeAsExpense(editingMovement.count_fee_as_expense ?? true);
      setNotes(editingMovement.notes || '');
    } else {
      setType(defaultType);
      setAmount('');
      setDate(todayISODate());
      setDescription('');
      setAccountId(accounts[0] ? String(accounts[0].id) : '');
      setToAccountId(accounts[1] ? String(accounts[1].id) : '');
      setCategoryId(categories[0] ? String(categories[0].id) : '');
      setIncomeType(DEFAULT_INCOME_TYPES[0]);
      setPaymentMethod('transferencia');
      setApply4x1000(false);
      setCountFeeAsExpense(true);
      setNotes('');
    }
  }, [open, editingMovement, defaultType, accounts, categories]);

  const numericAmount = Number(amount || '0');
  const computedFee = apply4x1000 && numericAmount > 0 ? calc4x1000(numericAmount) : 0;

  const submitPayload = (payload: MovementInput) => {
    try {
      if (editingMovement) {
        updateMovement(editingMovement.id, payload);
        showToast('Movimiento actualizado', 'success');
      } else {
        createMovement(payload);
        showToast('Movimiento registrado', 'success');
      }
      onSaved?.();
      onClose();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'POSSIBLE_DUPLICATE') {
        setDuplicatePending(payload);
        setDuplicateMessage(
          err instanceof Error
            ? err.message
            : 'Parece que ya registraste un movimiento muy similar hoy. ¿Deseas guardarlo de todas formas?'
        );
        return;
      }
      setFormError(err instanceof Error ? err.message : 'No pudimos guardar el movimiento.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (accounts.length === 0) {
      setFormError('Primero debes crear al menos una cuenta en "Mis cuentas".');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Ingresa un monto mayor a $ 0.');
      return;
    }
    if (!accountId) {
      setFormError('Selecciona una cuenta.');
      return;
    }
    if (type === 'transfer') {
      if (!toAccountId) {
        setFormError('Selecciona la cuenta de destino.');
        return;
      }
      if (toAccountId === accountId) {
        setFormError('La cuenta origen y destino deben ser diferentes.');
        return;
      }
    }

    const payload: MovementInput = {
      type,
      amount: numericAmount,
      date,
      description: description.trim() || (type === 'income' ? incomeType : ''),
      account_id: Number(accountId),
      to_account_id: type === 'transfer' ? Number(toAccountId) : null,
      category_id: type === 'expense' && categoryId ? Number(categoryId) : null,
      income_type: type === 'income' ? incomeType : null,
      payment_method: type === 'expense' ? paymentMethod : null,
      apply_4x1000: type === 'transfer' && apply4x1000,
      fee_amount: type === 'transfer' && apply4x1000 ? computedFee : 0,
      count_fee_as_expense:
        type === 'transfer' && apply4x1000 ? countFeeAsExpense : undefined,
      notes: notes.trim(),
      client_request_id: editingMovement ? editingMovement.client_request_id : clientRequestId,
    };

    submitPayload(payload);
  };

  const handleConfirmDuplicate = () => {
    if (!duplicatePending) return;
    const retryPayload: MovementInput = {
      ...duplicatePending,
      allow_duplicate: true,
      client_request_id: freshRequestId(),
    };
    setDuplicatePending(null);
    setDuplicateMessage('');
    submitPayload(retryPayload);
  };

  const canSwitchType = !editingMovement;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingMovement ? 'Editar movimiento' : 'Nuevo movimiento'}
      subtitle={
        editingMovement
          ? 'El tipo de movimiento está bloqueado al editar'
          : 'Registra un gasto, ingreso o transferencia real'
      }
    >
      {accounts.length === 0 ? (
        <div className="space-y-4 py-4 text-center">
          <p className="text-sm text-plum-800">
            Para registrar movimientos primero agrega tu primera cuenta.
          </p>
          <Button
            fullWidth
            onClick={() => {
              onClose();
              setRoute('cuentas');
            }}
          >
            Ir a Mis cuentas
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <AlertBanner variant="danger">{formError}</AlertBanner>}

          {duplicatePending && (
            <AlertBanner variant="warning" title="Posible movimiento duplicado">
              <p className="text-xs">{duplicateMessage}</p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setDuplicatePending(null);
                    setDuplicateMessage('');
                  }}
                >
                  Revisar
                </Button>
                <Button size="sm" onClick={handleConfirmDuplicate}>
                  Guardar de todas formas
                </Button>
              </div>
            </AlertBanner>
          )}

          {/* Type selector (locked on edit!) */}
          {canSwitchType ? (
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#ECE5F9] bg-[#F5F1FD] p-1">
              {(
                [
                  { id: 'expense', label: 'Gasto', Icon: ArrowUpRight },
                  { id: 'income', label: 'Ingreso', Icon: ArrowDownLeft },
                  { id: 'transfer', label: 'Transfer.', Icon: ArrowLeftRight },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = type === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setType(id);
                      setFormError('');
                    }}
                    className={cn(
                      'flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition',
                      active
                        ? id === 'expense'
                          ? 'bg-white text-[#C83E72] shadow-sm'
                          : id === 'income'
                            ? 'bg-white text-emerald-700 shadow-sm'
                            : 'bg-white text-[#6B46C1] shadow-sm'
                        : 'text-lavender-600'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] px-3.5 py-2.5">
              <span className="text-xs font-semibold text-lavender-600">Tipo</span>
              <Badge variant={MOVEMENT_TYPE_META[type].badgeVariant}>
                {MOVEMENT_TYPE_META[type].label}
              </Badge>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MoneyInput
              label="Monto"
              required
              value={amount}
              onChange={setAmount}
              placeholder="0"
            />
            <Input
              type="date"
              label="Fecha"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <Input
            label="Descripción"
            placeholder={
              type === 'expense'
                ? 'Ej: Mercado, transporte, café...'
                : type === 'income'
                  ? 'Ej: Pago de nómina, venta...'
                  : 'Ej: Paso a Nequi'
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label={type === 'transfer' ? 'Cuenta origen' : 'Cuenta'}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              required
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatCOP(acc.available_balance)})
                </option>
              ))}
            </Select>

            {type === 'transfer' ? (
              <Select
                label="Cuenta destino"
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                required
              >
                <option value="">Selecciona destino</option>
                {accounts
                  .filter((a) => String(a.id) !== accountId)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
              </Select>
            ) : type === 'expense' ? (
              <Select
                label="Categoría"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">Sin categoría</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            ) : type === 'income' ? (
              <Select
                label="Tipo de ingreso"
                value={incomeType}
                onChange={(e) => setIncomeType(e.target.value)}
              >
                {DEFAULT_INCOME_TYPES.map((it) => (
                  <option key={it} value={it}>
                    {it}
                  </option>
                ))}
              </Select>
            ) : null}
          </div>

          {type === 'expense' && (
            <Select
              label="Medio de pago"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          )}

          {/* 4x1000 automatic calculation toggle (transfers only, matching accounting engine) */}
          {type === 'transfer' && (
            <div className="rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-3.5 space-y-2.5">
              <label className="flex min-h-[36px] cursor-pointer items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-plum-900">Aplicar impuesto 4x1000</p>
                  <p className="tabular-nums text-[11px] text-lavender-600">
                    {apply4x1000
                      ? `Cargo automático: ${formatCOP(computedFee)}`
                      : 'Se calcula 0.4% sobre el valor'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={apply4x1000}
                  onChange={(e) => setApply4x1000(e.target.checked)}
                  className="h-5 w-5 accent-[#7C5CFA]"
                />
              </label>

              {apply4x1000 && (
                <label className="flex cursor-pointer items-center gap-2 border-t border-[#ECE5F9] pt-2.5 text-xs text-plum-800">
                  <input
                    type="checkbox"
                    checked={countFeeAsExpense}
                    onChange={(e) => setCountFeeAsExpense(e.target.checked)}
                    className="h-4 w-4 accent-[#7C5CFA]"
                  />
                  <span>Contabilizar el 4x1000 como gasto del mes</span>
                </label>
              )}
            </div>
          )}

          <Textarea
            label="Notas (opcional)"
            rows={2}
            placeholder="Detalles adicionales..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" fullWidth onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth>
              {editingMovement ? 'Guardar cambios' : 'Registrar movimiento'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

/* -------------------------------------------------------------------------- */
/*                               Movements Page                               */
/* -------------------------------------------------------------------------- */

export const MovementsPage: React.FC<MovementsPageProps> = ({ initialTab = 'todos' }) => {
  const {
    profile,
    accounts,
    categories,
    activePeriod,
    recurringIncomes,
    getMovements,
    deleteMovement,
    createCategory,
    updateCategory,
    deleteCategory,
    getRecurringForPeriod,
    createRecurringIncome,
    updateRecurringIncome,
    deleteRecurringIncome,
    confirmRecurringOccurrence,
    skipRecurringOccurrence,
    undoRecurringOccurrence,
    showToast,
  } = useMobileApp();

  const [tab, setTab] = useState<MovementsTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Search & filters
  const [search, setSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterAccount, setFilterAccount] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [includeLinked, setIncludeLinked] = useState(false);

  // Movement CRUD modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingMov, setEditingMov] = useState<Movement | null>(null);
  const [deletingMov, setDeletingMov] = useState<Movement | null>(null);

  // Categories CRUD modal
  const [catsOpen, setCatsOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#8B7CF6');
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catError, setCatError] = useState('');

  // Recurring income CRUD modal
  const [recOpen, setRecOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<RecurringIncome | null>(null);
  const [recName, setRecName] = useState('');
  const [recType, setRecType] = useState<string>(DEFAULT_INCOME_TYPES[0]);
  const [recAmount, setRecAmount] = useState('');
  const [recAccountId, setRecAccountId] = useState('');
  const [recFreq, setRecFreq] = useState<Frequency>('mensual');
  const [recCustomDays, setRecCustomDays] = useState('30');
  const [recNextDate, setRecNextDate] = useState(todayISODate());
  const [recNotes, setRecNotes] = useState('');
  const [recError, setRecError] = useState('');
  const [deletingRec, setDeletingRec] = useState<RecurringIncome | null>(null);

  const cycleRange = useMemo(
    () => getCycleRange(activePeriod.year, activePeriod.month, profile.cycle_start_day),
    [activePeriod.year, activePeriod.month, profile.cycle_start_day]
  );

  const movementsResult = useMemo(() => {
    if (tab === 'recurrentes') {
      return { movements: [], total: 0, summary: { total_income: 0, total_expense: 0, total_transfers: 0, total_debt_payments: 0, total_savings_deposits: 0, total_savings_withdrawals: 0, net_cashflow: 0 } };
    }
    return getMovements({
      type: tab === 'todos' ? '' : tab,
      account_id: filterAccount || undefined,
      category_id: filterCategory || undefined,
      from: filterFrom || cycleRange.start_date,
      to: filterTo || cycleRange.end_date,
      search: search.trim() || undefined,
      include_linked: includeLinked,
      limit: 200,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    getMovements,
    tab,
    filterAccount,
    filterCategory,
    filterFrom,
    filterTo,
    cycleRange.start_date,
    cycleRange.end_date,
    search,
    includeLinked,
  ]);

  const recurringOccurrences: RecurringIncomeOccurrence[] = useMemo(() => {
    return getRecurringForPeriod(activePeriod.year, activePeriod.month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getRecurringForPeriod, activePeriod.year, activePeriod.month]);

  const activeFilterCount =
    (filterFrom ? 1 : 0) +
    (filterTo ? 1 : 0) +
    (filterAccount ? 1 : 0) +
    (filterCategory ? 1 : 0) +
    (includeLinked ? 1 : 0);

  const handleOpenCreate = () => {
    setEditingMov(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (m: Movement) => {
    setEditingMov(m);
    setFormOpen(true);
  };

  const handleDeleteMovement = () => {
    if (!deletingMov) return;
    try {
      deleteMovement(deletingMov.id);
      showToast('Movimiento eliminado', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar.', 'error');
    } finally {
      setDeletingMov(null);
    }
  };

  // Category CRUD handlers
  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCatError('');
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setCatError('Escribe un nombre para la categoría.');
      return;
    }
    try {
      if (editingCat) {
        updateCategory(editingCat.id, { name: trimmed, color: newCatColor });
        showToast('Categoría actualizada', 'success');
      } else {
        createCategory({ name: trimmed, color: newCatColor, icon: 'tag' });
        showToast('Categoría creada', 'success');
      }
      setEditingCat(null);
      setNewCatName('');
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'No pudimos guardar la categoría.');
    }
  };

  const handleDeleteCategory = (cat: Category) => {
    setCatError('');
    try {
      deleteCategory(cat.id);
      showToast('Categoría eliminada', 'info');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'CATEGORY_IN_USE') {
        setCatError(`"${cat.name}" está usada en movimientos o presupuestos y no se puede eliminar.`);
      } else {
        setCatError(err instanceof Error ? err.message : 'No se pudo eliminar la categoría.');
      }
    }
  };

  // Recurring income CRUD handlers
  const openCreateRec = () => {
    setEditingRec(null);
    setRecName('');
    setRecType(DEFAULT_INCOME_TYPES[0]);
    setRecAmount('');
    setRecAccountId(accounts[0] ? String(accounts[0].id) : '');
    setRecFreq('mensual');
    setRecCustomDays('30');
    setRecNextDate(todayISODate());
    setRecNotes('');
    setRecError('');
    setRecOpen(true);
  };

  const openEditRec = (rec: RecurringIncome) => {
    setEditingRec(rec);
    setRecName(rec.name);
    setRecType(rec.income_type);
    setRecAmount(String(rec.expected_amount));
    setRecAccountId(String(rec.account_id));
    setRecFreq(rec.frequency);
    setRecCustomDays(String(rec.custom_interval_days ?? 30));
    setRecNextDate(rec.next_due_date);
    setRecNotes(rec.notes || '');
    setRecError('');
    setRecOpen(true);
  };

  const handleSaveRec = (e: React.FormEvent) => {
    e.preventDefault();
    setRecError('');
    if (!recName.trim()) {
      setRecError('Escribe un nombre para este ingreso.');
      return;
    }
    const amt = Number(recAmount || '0');
    if (!Number.isFinite(amt) || amt <= 0) {
      setRecError('Ingresa un monto esperado válido.');
      return;
    }
    if (!recAccountId) {
      setRecError('Selecciona la cuenta donde recibes este ingreso.');
      return;
    }

    const payload = {
      name: recName.trim(),
      income_type: recType,
      expected_amount: amt,
      account_id: Number(recAccountId),
      frequency: recFreq,
      custom_interval_days: recFreq === 'personalizada' ? Math.max(1, Number(recCustomDays || 1)) : null,
      next_due_date: recNextDate,
      is_active: true,
      notes: recNotes.trim(),
    };

    try {
      if (editingRec) {
        updateRecurringIncome(editingRec.id, payload);
        showToast('Ingreso recurrente actualizado', 'success');
      } else {
        createRecurringIncome(payload);
        showToast('Ingreso recurrente creado', 'success');
      }
      setRecOpen(false);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'No pudimos guardar el ingreso.');
    }
  };

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Movimientos"
        subtitle={`${cycleRange.label} · ${formatDateCO(cycleRange.start_date)} – ${formatDateCO(cycleRange.end_date)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Tags className="h-4 w-4 text-[#7C5CFA]" />}
              onClick={() => {
                setCatError('');
                setEditingCat(null);
                setNewCatName('');
                setCatsOpen(true);
              }}
            >
              Categorías
            </Button>
            {tab === 'recurrentes' ? (
              <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreateRec}>
                Nuevo recurrente
              </Button>
            ) : (
              <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={handleOpenCreate}>
                Registrar
              </Button>
            )}
          </div>
        }
      />

      <Tabs<MovementsTab>
        value={tab}
        onChange={setTab}
        items={[
          { id: 'todos', label: 'Todos' },
          { id: 'expense', label: 'Gastos' },
          { id: 'income', label: 'Ingresos' },
          { id: 'transfer', label: 'Transfer.' },
          {
            id: 'recurrentes',
            label: 'Recurrentes',
            badge: recurringOccurrences.filter((o) => o.status === 'pendiente').length,
          },
        ]}
      />

      {tab === 'recurrentes' ? (
        <div className="space-y-4">
          <AlertBanner variant="info" title="Confirmación manual">
            <p className="text-xs">
              Los ingresos recurrentes pendientes NO modifican tus saldos hasta que toques{' '}
              <strong>Confirmar recepción</strong>.
            </p>
          </AlertBanner>

          {/* Cycle occurrences */}
          <div className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-plum-900">
              Esperados en {cycleRange.label}
            </h2>
            {recurringOccurrences.length === 0 ? (
              <EmptyState
                icon={<Repeat className="h-6 w-6" />}
                title="Sin ingresos recurrentes en este ciclo"
                description="Programa tu salario, arriendos o ingresos fijos para confirmarlos con un solo toque."
                action={
                  <Button onClick={openCreateRec} icon={<Plus className="h-4 w-4" />}>
                    Crear ingreso recurrente
                  </Button>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {recurringOccurrences.map((occ) => (
                  <Card key={occ.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-plum-900">{occ.name}</p>
                        <p className="mt-0.5 text-xs text-lavender-600">
                          {occ.income_type} · {occ.account_name || 'Cuenta'} ·{' '}
                          {formatDateCO(occ.expected_date)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="tabular-nums text-sm font-extrabold text-emerald-700">
                          {formatCOP(occ.expected_amount)}
                        </p>
                        <Badge
                          variant={
                            occ.status === 'confirmado'
                              ? 'green'
                              : occ.status === 'omitido'
                                ? 'gray'
                                : 'amber'
                          }
                          className="mt-1"
                        >
                          {occ.status === 'confirmado'
                            ? 'Confirmado'
                            : occ.status === 'omitido'
                              ? 'Omitido'
                              : 'Pendiente'}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {occ.status === 'pendiente' ? (
                        <>
                          <Button
                            size="sm"
                            icon={<Check className="h-3.5 w-3.5" />}
                            onClick={() => {
                              try {
                                confirmRecurringOccurrence(occ.id);
                                showToast(`Ingreso "${occ.name}" confirmado`, 'success');
                              } catch (err) {
                                showToast(
                                  err instanceof Error ? err.message : 'No se pudo confirmar.',
                                  'error'
                                );
                              }
                            }}
                          >
                            Confirmar recepción
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<SkipForward className="h-3.5 w-3.5" />}
                            onClick={() => {
                              skipRecurringOccurrence(occ.id);
                              showToast('Ocurrencia omitida', 'info');
                            }}
                          >
                            Omitir
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<RotateCcw className="h-3.5 w-3.5" />}
                          onClick={() => {
                            try {
                              undoRecurringOccurrence(occ.id);
                              showToast('Confirmación revertida', 'info');
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : 'No se pudo revertir.',
                                'error'
                              );
                            }
                          }}
                        >
                          Deshacer
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Templates list */}
          {recurringIncomes.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h2 className="text-sm font-extrabold text-plum-900">
                Plantillas configuradas ({recurringIncomes.length})
              </h2>
              <div className="space-y-2">
                {recurringIncomes.map((rec) => (
                  <Card key={rec.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-plum-900">{rec.name}</p>
                      <p className="text-[11px] text-lavender-600">
                        {formatCOP(rec.expected_amount)} · {rec.frequency} · Próx:{' '}
                        {formatDateCO(rec.next_due_date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditRec(rec)}
                        aria-label={`Editar ${rec.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-plum-700 active:bg-lilac-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingRec(rec)}
                        aria-label={`Eliminar ${rec.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-rose-500 active:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Search + filter bar */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-lavender-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar movimiento..."
                style={{ backgroundColor: 'var(--bg-input)', opacity: 1 }}
                className="min-h-[44px] w-full rounded-2xl border border-[#ECE5F9] bg-white pl-10 pr-3 text-sm text-plum-900 placeholder:text-lavender-400 focus:border-[#7C5CFA] focus:outline-none focus:ring-2 focus:ring-lilac-200/70"
              />
            </div>
            <Button
              variant={activeFilterCount > 0 ? 'primary' : 'secondary'}
              size="md"
              onClick={() => setFilterOpen(true)}
              icon={<Filter className="h-4 w-4" />}
            >
              {activeFilterCount > 0 ? `Filtros (${activeFilterCount})` : 'Filtrar'}
            </Button>
          </div>

          {/* Summary strip for current view */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-[#ECE5F9] bg-white p-3 text-center">
              <p className="text-[10px] font-bold uppercase text-lavender-600">Ingresos</p>
              <p className="tabular-nums mt-0.5 break-words text-xs font-extrabold text-emerald-700 sm:text-sm">
                {formatCOP(movementsResult.summary.total_income)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECE5F9] bg-white p-3 text-center">
              <p className="text-[10px] font-bold uppercase text-lavender-600">Gastos</p>
              <p className="tabular-nums mt-0.5 break-words text-xs font-extrabold text-[#C83E72] sm:text-sm">
                {formatCOP(movementsResult.summary.total_expense)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECE5F9] bg-white p-3 text-center">
              <p className="text-[10px] font-bold uppercase text-lavender-600">Balance</p>
              <p
                className={cn(
                  'tabular-nums mt-0.5 break-words text-xs font-extrabold sm:text-sm',
                  movementsResult.summary.net_cashflow >= 0 ? 'text-emerald-700' : 'text-rose-600'
                )}
              >
                {formatCOP(movementsResult.summary.net_cashflow)}
              </p>
            </div>
          </div>

          {/* Card-based mobile movements list */}
          {movementsResult.movements.length === 0 ? (
            <EmptyState
              icon={<ArrowLeftRight className="h-6 w-6" />}
              title="No hay movimientos aquí"
              description="Registra un gasto, ingreso o transferencia, o cambia el mes o los filtros."
              action={
                <Button onClick={handleOpenCreate} icon={<Plus className="h-4 w-4" />}>
                  Registrar movimiento
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {movementsResult.movements.map((m) => {
                const meta = MOVEMENT_TYPE_META[m.type];
                const Icon =
                  m.type === 'expense'
                    ? ArrowUpRight
                    : m.type === 'income'
                      ? ArrowDownLeft
                      : m.type === 'debt_payment'
                        ? CreditCard
                        : m.type === 'savings_deposit' || m.type === 'savings_withdrawal'
                          ? PiggyBank
                          : ArrowLeftRight;

                return (
                  <Card key={m.id} className="space-y-2.5 p-3.5 sm:p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
                          style={{
                            backgroundColor: m.category_color ? `${m.category_color}24` : '#F3EDFF',
                            color: m.category_color || '#7C5CFA',
                          }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-extrabold text-plum-900">
                            {m.description || m.category_name || meta.label}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                            {m.is_system_linked && <Badge variant="gray">4x1000</Badge>}
                            <span className="tabular-nums text-[11px] text-lavender-600">
                              {formatDateCO(m.date)}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-[11px] text-lavender-600">
                            {m.account_name || 'Cuenta'}
                            {m.to_account_name ? ` → ${m.to_account_name}` : ''}
                            {m.category_name ? ` · ${m.category_name}` : ''}
                            {m.income_type ? ` · ${m.income_type}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={cn(
                            'tabular-nums text-sm font-extrabold',
                            m.type === 'income' || m.type === 'savings_withdrawal'
                              ? 'text-emerald-600'
                              : m.type === 'expense' || m.type === 'debt_payment'
                                ? 'text-[#C83E72]'
                                : 'text-[#6B46C1]'
                          )}
                        >
                          {meta.sign}
                          {formatCOP(m.amount)}
                        </p>
                        {m.fee_amount > 0 && (
                          <p className="tabular-nums mt-0.5 text-[10px] font-semibold text-amber-700">
                            4x1000: {formatCOP(m.fee_amount)}
                          </p>
                        )}
                      </div>
                    </div>

                    {!m.is_system_linked && (
                      <div className="flex items-center justify-end gap-1 border-t border-[#F4EFFB] pt-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => handleOpenEdit(m)}
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 active:bg-rose-50"
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => setDeletingMov(m)}
                        >
                          Eliminar
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Movement Form Modal */}
      <MovementFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingMovement={editingMov}
        defaultType={
          tab === 'income' ? 'income' : tab === 'transfer' ? 'transfer' : 'expense'
        }
      />

      {/* Collapsible Filters Modal */}
      <Modal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filtrar movimientos"
        size="sm"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              type="date"
              label="Desde"
              value={filterFrom}
              onChange={(e) => setFilterFrom(e.target.value)}
            />
            <Input
              type="date"
              label="Hasta"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
            />
          </div>
          <Select
            label="Cuenta"
            value={filterAccount}
            onChange={(e) => setFilterAccount(e.target.value)}
          >
            <option value="">Todas las cuentas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select
            label="Categoría"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] px-3.5">
            <span className="text-xs font-semibold text-plum-800">
              Mostrar cargos 4x1000 vinculados
            </span>
            <input
              type="checkbox"
              checked={includeLinked}
              onChange={(e) => setIncludeLinked(e.target.checked)}
              className="h-5 w-5 accent-[#7C5CFA]"
            />
          </label>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setFilterFrom('');
                setFilterTo('');
                setFilterAccount('');
                setFilterCategory('');
                setIncludeLinked(false);
              }}
            >
              Limpiar
            </Button>
            <Button onClick={() => setFilterOpen(false)}>Aplicar</Button>
          </div>
        </div>
      </Modal>

      {/* Inline Categories Manager CRUD Modal */}
      <Modal
        open={catsOpen}
        onClose={() => setCatsOpen(false)}
        title="Gestionar categorías"
        subtitle={`${categories.length} categorías activas`}
        size="lg"
      >
        <div className="space-y-4">
          {catError && (
            <AlertBanner variant="danger">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{catError}</span>
              </div>
            </AlertBanner>
          )}

          <form
            onSubmit={handleSaveCategory}
            className="space-y-3 rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-3.5"
          >
            <Input
              label={editingCat ? `Renombrar "${editingCat.name}"` : 'Nueva categoría'}
              placeholder="Ej: Café y snacks"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewCatColor(color)}
                  aria-label={`Color ${color}`}
                  className={cn(
                    'h-7 w-7 rounded-full border-2 transition',
                    newCatColor === color ? 'border-plum-900 scale-110' : 'border-white'
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            <div className="flex gap-2">
              {editingCat && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingCat(null);
                    setNewCatName('');
                  }}
                >
                  Cancelar
                </Button>
              )}
              <Button type="submit" size="sm" fullWidth>
                {editingCat ? 'Guardar categoría' : 'Agregar categoría'}
              </Button>
            </div>
          </form>

          <div className="space-y-2 max-h-[45dvh] overflow-y-auto pr-1">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#ECE5F9] bg-white px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.color || '#8B7CF6' }}
                  />
                  <span className="truncate text-sm font-semibold text-plum-900">
                    {cat.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCat(cat);
                      setNewCatName(cat.name);
                      setNewCatColor(cat.color || '#8B7CF6');
                      setCatError('');
                    }}
                    aria-label={`Editar ${cat.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-plum-700 active:bg-lilac-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat)}
                    aria-label={`Eliminar ${cat.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-500 active:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* Recurring Income CRUD Modal */}
      <Modal
        open={recOpen}
        onClose={() => setRecOpen(false)}
        title={editingRec ? 'Editar ingreso recurrente' : 'Nuevo ingreso recurrente'}
      >
        <form onSubmit={handleSaveRec} className="space-y-4">
          {recError && <AlertBanner variant="danger">{recError}</AlertBanner>}
          <Input
            label="Nombre"
            required
            placeholder="Ej: Salario quincenal"
            value={recName}
            onChange={(e) => setRecName(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Tipo de ingreso"
              value={recType}
              onChange={(e) => setRecType(e.target.value)}
            >
              {DEFAULT_INCOME_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
            <MoneyInput
              label="Monto esperado"
              required
              value={recAmount}
              onChange={setRecAmount}
            />
          </div>
          <Select
            label="Cuenta destino"
            value={recAccountId}
            onChange={(e) => setRecAccountId(e.target.value)}
            required
          >
            <option value="">Selecciona cuenta</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Frecuencia"
              value={recFreq}
              onChange={(e) => setRecFreq(e.target.value as Frequency)}
            >
              {FREQUENCY_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              label="Próxima fecha"
              value={recNextDate}
              onChange={(e) => setRecNextDate(e.target.value)}
              required
            />
          </div>
          {recFreq === 'personalizada' && (
            <Input
              type="number"
              min={1}
              label="Cada cuántos días"
              value={recCustomDays}
              onChange={(e) => setRecCustomDays(e.target.value)}
            />
          )}
          <Textarea
            label="Notas (opcional)"
            rows={2}
            value={recNotes}
            onChange={(e) => setRecNotes(e.target.value)}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" fullWidth onClick={() => setRecOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth>
              {editingRec ? 'Guardar cambios' : 'Crear recurrente'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm dialogs */}
      <ConfirmDialog
        open={deletingMov !== null}
        onClose={() => setDeletingMov(null)}
        onConfirm={handleDeleteMovement}
        title="Eliminar movimiento"
        message="Esta acción eliminará el movimiento y recalculará los saldos de tus cuentas."
        confirmText="Eliminar"
        cancelText="Cancelar"
      />
      <ConfirmDialog
        open={deletingRec !== null}
        onClose={() => setDeletingRec(null)}
        onConfirm={() => {
          if (deletingRec) {
            deleteRecurringIncome(deletingRec.id);
            showToast('Ingreso recurrente eliminado', 'info');
          }
          setDeletingRec(null);
        }}
        title="Eliminar plantilla"
        message={
          deletingRec
            ? `¿Eliminar "${deletingRec.name}"? Los ingresos ya confirmados en el historial se conservarán.`
            : ''
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
      />
    </div>
  );
};

export default MovementsPage;
