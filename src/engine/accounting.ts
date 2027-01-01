import {
  DEFAULT_EXPENSE_CATEGORIES_META,
  DEFAULT_INCOME_TYPES,
  type Account,
  type AccountInput,
  type AccountReconciliation,
  type AccountType,
  type BackupPayload,
  type BudgetAlert,
  type BudgetAlertLevel,
  type BudgetCategoryItem,
  type BudgetSaveInput,
  type BudgetSummary,
  type Category,
  type CategoryInput,
  type CycleRange,
  type DashboardData,
  type Debt,
  type DebtInput,
  type DebtListResult,
  type DebtPaymentInput,
  type DebtStatus,
  type DebtSummary,
  type DebtType,
  type FixedDisplayStatus,
  type FixedPayment,
  type FixedPaymentAlerts,
  type FixedPaymentInput,
  type FixedPaymentOccurrence,
  type Frequency,
  type LedgerState,
  type MonthClosureSnapshot,
  type MonthClosureView,
  type Movement,
  type MovementFilterParams,
  type MovementInput,
  type MovementListResult,
  type MovementType,
  type OccurrenceConfirmInput,
  type PaymentMethod,
  type ProfileSettings,
  type RecurringIncome,
  type RecurringIncomeInput,
  type RecurringIncomeOccurrence,
  type ReportsData,
  type ThemeMode,
  type SavingsGoal,
  type SavingsGoalInput,
  type SavingsGoalStatus,
  type SavingsListResult,
  type SavingsSummary,
  type SavingsTransferInput,
  type StoredAccount,
  type StoredAccountReconciliation,
  type StoredBudget,
  type StoredCategory,
  type StoredDebt,
  type StoredFixedPayment,
  type StoredFixedPaymentOccurrence,
  type StoredMonthClosure,
  type StoredMovement,
  type StoredRecurringIncome,
  type StoredRecurringIncomeOccurrence,
  type StoredSavingsGoal,
} from '../types/finance';
import {
  advanceOccurrenceDate,
  diffDays,
  getCurrentCycle,
  getCycleRange,
  getMonthNameES,
  isValidISODate,
  shiftYearMonth,
  todayISODate,
} from '../utils/format';

export const LEDGER_SCHEMA_VERSION = 1;
export const BACKUP_VERSION = 1;
export const APP_IDENTIFIER = 'Lila Finanzas Móvil';

/* -------------------------------------------------------------------------- */
/*                                   Errors                                   */
/* -------------------------------------------------------------------------- */

export class LedgerError extends Error {
  code: string;
  status: number;
  details: unknown;
  extra: Record<string, unknown> | null;

  constructor(
    status: number,
    code: string,
    message: string,
    options?: { details?: unknown; extra?: Record<string, unknown> | null }
  ) {
    super(message);
    this.name = 'LedgerError';
    this.status = status;
    this.code = code;
    this.details = options?.details ?? null;
    this.extra = options?.extra ?? null;
  }
}

/* -------------------------------------------------------------------------- */
/*                              Enums & Constants                             */
/* -------------------------------------------------------------------------- */

const ACCOUNT_TYPES = new Set<AccountType>([
  'banco',
  'billetera_digital',
  'efectivo',
  'ahorro',
  'otro',
]);

const MOVEMENT_TYPES = new Set<MovementType>([
  'expense',
  'income',
  'transfer',
  'debt_payment',
  'savings_deposit',
  'savings_withdrawal',
]);

const PAYMENT_METHODS = new Set<PaymentMethod>([
  'transferencia',
  'debito',
  'credito',
  'efectivo',
  'nequi',
  'pse',
  'otro',
]);

const FREQUENCIES = new Set<Frequency>([
  'semanal',
  'quincenal',
  'mensual',
  'anual',
  'personalizada',
]);

const DEBT_TYPES = new Set<DebtType>([
  'tarjeta_credito',
  'prestamo',
  'persona',
  'credito_educativo',
  'hipoteca',
  'otro',
]);

const DEBT_STATUSES = new Set<DebtStatus>(['activa', 'pagada']);
const SAVINGS_STATUSES = new Set<SavingsGoalStatus>(['activa', 'completada', 'pausada']);
const RECURRING_OCC_STATUSES = new Set(['pendiente', 'confirmado', 'omitido']);
const FIXED_OCC_STATUSES = new Set(['pendiente', 'pagado', 'omitido']);

/* -------------------------------------------------------------------------- */
/*                              Money & Date Utils                            */
/* -------------------------------------------------------------------------- */

export function toCents(amount: number): number {
  const num = Number(amount);
  if (!Number.isFinite(num)) {
    throw new LedgerError(400, 'VALIDATION_ERROR', `Monto inválido: ${amount}`);
  }
  const scaled = num * 100;
  return Math.round(scaled + (scaled >= 0 ? Number.EPSILON : -Number.EPSILON));
}

export function fromCents(cents: number): number {
  const num = Number(cents);
  if (!Number.isFinite(num)) return 0;
  return Number((num / 100).toFixed(2));
}

export function calc4x1000Cents(amountCents: number): number {
  const num = Number(amountCents);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round((num / 100) * 0.004) * 100;
}

function nowISO(): string {
  return new Date().toISOString();
}

function normalizeString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeClientRequestId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 128) : null;
}

function assertNonEmpty(value: unknown, label: string): string {
  const s = normalizeString(value);
  if (!s) {
    throw new LedgerError(400, 'VALIDATION_ERROR', `${label} es obligatorio.`);
  }
  return s;
}

function assertPositiveCents(value: unknown, label = 'El monto'): number {
  if (value === null || value === undefined || value === '') {
    throw new LedgerError(400, 'VALIDATION_ERROR', `${label} es obligatorio y debe ser mayor a 0.`);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new LedgerError(400, 'VALIDATION_ERROR', `${label} debe ser un número mayor a 0.`);
  }
  const cents = toCents(num);
  if (cents <= 0) {
    throw new LedgerError(400, 'VALIDATION_ERROR', `${label} debe ser mayor a 0.`);
  }
  return cents;
}

function assertNonNegativeCents(value: unknown, label = 'El monto'): number {
  if (value === null || value === undefined || value === '') return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new LedgerError(400, 'VALIDATION_ERROR', `${label} no puede ser negativo.`);
  }
  return toCents(num);
}

function assertSignedCents(value: unknown, label = 'El saldo'): number {
  if (value === null || value === undefined || value === '') return 0;
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new LedgerError(400, 'VALIDATION_ERROR', `${label} debe ser un número válido.`);
  }
  return toCents(num);
}

function assertValidDate(value: unknown, label = 'La fecha'): string {
  if (!isValidISODate(value)) {
    throw new LedgerError(400, 'INVALID_DATE', `${label} debe tener formato válido YYYY-MM-DD.`);
  }
  return value;
}

function assertEnum<T extends string>(value: unknown, allowed: Set<T>, label: string): T {
  if (typeof value !== 'string' || !allowed.has(value as T)) {
    throw new LedgerError(400, 'VALIDATION_ERROR', `${label} no es válido.`);
  }
  return value as T;
}

function assertPositiveInt(value: unknown, label: string): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new LedgerError(400, 'VALIDATION_ERROR', `${label} debe ser un entero mayor o igual a 1.`);
  }
  return num;
}

function assertCycleStartDay(value: unknown): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 28) {
    throw new LedgerError(
      400,
      'VALIDATION_ERROR',
      'El día de inicio del ciclo debe estar entre 1 y 28.'
    );
  }
  return num;
}

function assertValidYearMonth(year: unknown, month: unknown): { year: number; month: number } {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) {
    throw new LedgerError(400, 'VALIDATION_ERROR', 'El año no es válido.');
  }
  if (!Number.isInteger(m) || m < 1 || m > 12) {
    throw new LedgerError(400, 'VALIDATION_ERROR', 'El mes debe estar entre 1 y 12.');
  }
  return { year: y, month: m };
}

function cloneState(state: LedgerState): LedgerState {
  if (typeof structuredClone === 'function') {
    return structuredClone(state);
  }
  return JSON.parse(JSON.stringify(state)) as LedgerState;
}

function resolveCycle(state: LedgerState, yearParam?: number, monthParam?: number): CycleRange {
  const cycleStartDay = state.profile.cycle_start_day || 1;
  if (yearParam !== undefined && monthParam !== undefined) {
    const { year, month } = assertValidYearMonth(yearParam, monthParam);
    return getCycleRange(year, month, cycleStartDay);
  }
  const current = getCurrentCycle(todayISODate(), cycleStartDay);
  return getCycleRange(current.year, current.month, cycleStartDay);
}

/* -------------------------------------------------------------------------- */
/*                    Initial Empty State (ZERO demo data!)                   */
/* -------------------------------------------------------------------------- */

export function createInitialState(createdAt?: string): LedgerState {
  const ts = createdAt ?? nowISO();
  const categories: StoredCategory[] = DEFAULT_EXPENSE_CATEGORIES_META.map((meta, idx) => ({
    id: idx + 1,
    name: meta.name,
    icon: meta.icon,
    color: meta.color,
    is_default: true,
    is_archived: false,
  }));

  return {
    schema_version: LEDGER_SCHEMA_VERSION,
    profile: {
      name: '',
      currency: 'COP',
      cycle_start_day: 1,
      theme_mode: 'system',
      pin_hash: null,
      pin_salt: null,
      pin_length: 0,
      onboarding_completed: false,
      created_at: ts,
    },
    counters: {
      account: 0,
      category: categories.length,
      debt: 0,
      savings_goal: 0,
      movement: 0,
      budget: 0,
      recurring_income: 0,
      recurring_income_occurrence: 0,
      fixed_payment: 0,
      fixed_payment_occurrence: 0,
      month_closure: 0,
      account_reconciliation: 0,
    },
    accounts: [],
    categories,
    debts: [],
    savings_goals: [],
    movements: [],
    budgets: [],
    recurring_incomes: [],
    recurring_income_occurrences: [],
    fixed_payments: [],
    fixed_payment_occurrences: [],
    month_closures: [],
    account_reconciliations: [],
  };
}

export function resetStateToEmpty(): LedgerState {
  return createInitialState();
}

/* -------------------------------------------------------------------------- */
/*                    Profile & Optional PIN/Password Lock                    */
/* -------------------------------------------------------------------------- */

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPin(pin: string, saltHex?: string): Promise<{ hash: string; salt: string }> {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new LedgerError(
      500,
      'CRYPTO_UNAVAILABLE',
      'El cifrado seguro (Web Crypto API) no está disponible en este dispositivo.'
    );
  }
  let salt = saltHex;
  if (!salt) {
    const saltBytes = new Uint8Array(16);
    cryptoObj.getRandomValues(saltBytes);
    salt = bytesToHex(saltBytes);
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(`lila-finanzas:v1:${salt}:${pin}`);
  const digest = await cryptoObj.subtle.digest('SHA-256', data);
  return { hash: bytesToHex(new Uint8Array(digest)), salt };
}

function normalizeThemeMode(raw: unknown): ThemeMode {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

function assertThemeMode(raw: unknown): ThemeMode {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  throw new LedgerError(
    400,
    'VALIDATION_ERROR',
    'El tema debe ser system, light o dark.'
  );
}

export function getProfile(state: LedgerState): ProfileSettings {
  return {
    name: state.profile.name,
    currency: state.profile.currency || 'COP',
    cycle_start_day: state.profile.cycle_start_day || 1,
    theme_mode: normalizeThemeMode(state.profile.theme_mode),
    has_pin_lock: Boolean(state.profile.pin_hash && state.profile.pin_salt),
    pin_length: state.profile.pin_length || 0,
    onboarding_completed: Boolean(state.profile.onboarding_completed),
    created_at: state.profile.created_at,
  };
}

export async function completeOnboarding(
  state: LedgerState,
  input: { name: string; cycle_start_day?: number; pin?: string | null; theme_mode?: ThemeMode }
): Promise<LedgerState> {
  const next = cloneState(state);
  next.profile.name = assertNonEmpty(input.name, 'Tu nombre');
  next.profile.cycle_start_day =
    input.cycle_start_day !== undefined ? assertCycleStartDay(input.cycle_start_day) : 1;
  if (input.theme_mode !== undefined) {
    next.profile.theme_mode = assertThemeMode(input.theme_mode);
  } else {
    next.profile.theme_mode = normalizeThemeMode(next.profile.theme_mode);
  }
  next.profile.onboarding_completed = true;

  const pin = typeof input.pin === 'string' ? input.pin.trim() : '';
  if (pin) {
    if (pin.length < 4) {
      throw new LedgerError(
        400,
        'VALIDATION_ERROR',
        'El PIN o contraseña debe tener al menos 4 caracteres.'
      );
    }
    const { hash, salt } = await hashPin(pin);
    next.profile.pin_hash = hash;
    next.profile.pin_salt = salt;
    next.profile.pin_length = pin.length;
  } else {
    next.profile.pin_hash = null;
    next.profile.pin_salt = null;
    next.profile.pin_length = 0;
  }
  return next;
}

export function updateProfile(
  state: LedgerState,
  input: { name?: string; cycle_start_day?: number; theme_mode?: ThemeMode }
): LedgerState {
  const next = cloneState(state);
  if (input.name !== undefined) {
    next.profile.name = assertNonEmpty(input.name, 'Tu nombre');
  }
  if (input.cycle_start_day !== undefined) {
    next.profile.cycle_start_day = assertCycleStartDay(input.cycle_start_day);
  }
  if (input.theme_mode !== undefined) {
    next.profile.theme_mode = assertThemeMode(input.theme_mode);
  }
  return next;
}

export async function verifyPin(state: LedgerState, pin: string): Promise<boolean> {
  if (!state.profile.pin_hash || !state.profile.pin_salt) return true;
  if (typeof pin !== 'string' || !pin) return false;
  const { hash } = await hashPin(pin.trim(), state.profile.pin_salt);
  return timingSafeEqualHex(hash, state.profile.pin_hash);
}

export async function setPinLock(
  state: LedgerState,
  newPin: string,
  currentPin?: string
): Promise<LedgerState> {
  if (state.profile.pin_hash && state.profile.pin_salt) {
    const ok = await verifyPin(state, currentPin ?? '');
    if (!ok) {
      throw new LedgerError(403, 'INVALID_PIN', 'El PIN o contraseña actual no es correcto.');
    }
  }
  const trimmed = typeof newPin === 'string' ? newPin.trim() : '';
  if (trimmed.length < 4) {
    throw new LedgerError(
      400,
      'VALIDATION_ERROR',
      'El nuevo PIN o contraseña debe tener al menos 4 caracteres.'
    );
  }
  const { hash, salt } = await hashPin(trimmed);
  const next = cloneState(state);
  next.profile.pin_hash = hash;
  next.profile.pin_salt = salt;
  next.profile.pin_length = trimmed.length;
  return next;
}

export async function removePinLock(state: LedgerState, currentPin: string): Promise<LedgerState> {
  if (!state.profile.pin_hash || !state.profile.pin_salt) {
    return cloneState(state);
  }
  const ok = await verifyPin(state, currentPin);
  if (!ok) {
    throw new LedgerError(403, 'INVALID_PIN', 'El PIN o contraseña actual no es correcto.');
  }
  const next = cloneState(state);
  next.profile.pin_hash = null;
  next.profile.pin_salt = null;
  next.profile.pin_length = 0;
  return next;
}

/* -------------------------------------------------------------------------- */
/*                               Internal Lookups                             */
/* -------------------------------------------------------------------------- */

function getAccountOrThrow(state: LedgerState, accountId: unknown, label = 'La cuenta'): StoredAccount {
  const id = assertPositiveInt(accountId, label);
  const acc = state.accounts.find((a) => a.id === id);
  if (!acc) {
    throw new LedgerError(404, 'NOT_FOUND', `${label} no fue encontrada.`);
  }
  return acc;
}

function getCategoryOrThrow(state: LedgerState, categoryId: unknown): StoredCategory {
  const id = assertPositiveInt(categoryId, 'La categoría');
  const cat = state.categories.find((c) => c.id === id);
  if (!cat) {
    throw new LedgerError(404, 'NOT_FOUND', 'La categoría no fue encontrada.');
  }
  return cat;
}

function getDebtOrThrow(state: LedgerState, debtId: unknown): StoredDebt {
  const id = assertPositiveInt(debtId, 'La deuda');
  const debt = state.debts.find((d) => d.id === id);
  if (!debt) {
    throw new LedgerError(404, 'NOT_FOUND', 'La deuda no fue encontrada.');
  }
  return debt;
}

function getGoalOrThrow(state: LedgerState, goalId: unknown): StoredSavingsGoal {
  const id = assertPositiveInt(goalId, 'La meta de ahorro');
  const goal = state.savings_goals.find((g) => g.id === id);
  if (!goal) {
    throw new LedgerError(404, 'NOT_FOUND', 'La meta de ahorro no fue encontrada.');
  }
  return goal;
}

function resolveFeeCategoryId(state: LedgerState, explicitFeeCategoryId?: unknown): number | null {
  if (
    explicitFeeCategoryId !== undefined &&
    explicitFeeCategoryId !== null &&
    explicitFeeCategoryId !== ''
  ) {
    return getCategoryOrThrow(state, explicitFeeCategoryId).id;
  }
  const activeOtros = state.categories.find(
    (c) => !c.is_archived && c.name.trim().toLowerCase() === 'otros'
  );
  if (activeOtros) return activeOtros.id;
  const anyOtros = state.categories.find((c) => c.name.trim().toLowerCase() === 'otros');
  if (anyOtros) return anyOtros.id;
  return state.categories.find((c) => !c.is_archived)?.id ?? state.categories[0]?.id ?? null;
}

/* -------------------------------------------------------------------------- */
/*                                  Accounts                                  */
/* -------------------------------------------------------------------------- */

function computeAccountBalancesCents(
  state: LedgerState,
  accountId: number,
  dateFilter?: { maxDate?: string; beforeDate?: string }
): {
  available_cents: number;
  savings_held_cents: number;
  total_bank_cents: number;
} {
  const acc = state.accounts.find((a) => a.id === accountId);
  if (!acc) return { available_cents: 0, savings_held_cents: 0, total_bank_cents: 0 };

  let totalBankCents = acc.initial_balance_cents;
  let savingsHeldCents = 0;

  for (const g of state.savings_goals) {
    if (g.account_id === accountId) {
      savingsHeldCents += g.initial_saved_cents;
    }
  }

  for (const m of state.movements) {
    if (dateFilter?.beforeDate && m.date >= dateFilter.beforeDate) continue;
    if (dateFilter?.maxDate && m.date > dateFilter.maxDate) continue;

    switch (m.type) {
      case 'income':
        if (m.account_id === accountId) totalBankCents += m.amount_cents;
        break;
      case 'expense':
        if (m.account_id === accountId) totalBankCents -= m.amount_cents;
        break;
      case 'transfer':
        if (m.account_id === accountId) totalBankCents -= m.amount_cents;
        if (m.to_account_id === accountId) totalBankCents += m.amount_cents;
        break;
      case 'debt_payment':
        if (m.account_id === accountId) totalBankCents -= m.amount_cents;
        break;
      case 'savings_deposit':
        if (m.account_id === accountId) savingsHeldCents += m.amount_cents;
        break;
      case 'savings_withdrawal':
        if (m.account_id === accountId) savingsHeldCents -= m.amount_cents;
        break;
    }
  }

  const availableCents = totalBankCents - savingsHeldCents;
  return {
    available_cents: availableCents,
    savings_held_cents: savingsHeldCents,
    total_bank_cents: totalBankCents,
  };
}

function hydrateAccount(state: LedgerState, acc: StoredAccount): Account {
  const bal = computeAccountBalancesCents(state, acc.id);
  return {
    id: acc.id,
    name: acc.name,
    type: acc.type,
    initial_balance: fromCents(acc.initial_balance_cents),
    opened_at: acc.opened_at,
    description: acc.description,
    color: acc.color,
    icon: acc.icon,
    is_archived: acc.is_archived,
    available_balance: fromCents(bal.available_cents),
    savings_held: fromCents(bal.savings_held_cents),
    total_bank_balance: fromCents(bal.total_bank_cents),
    created_at: acc.created_at,
  };
}

export function listAccounts(
  state: LedgerState,
  options?: { includeArchived?: boolean }
): Account[] {
  const includeArchived = options?.includeArchived ?? false;
  return state.accounts
    .filter((a) => includeArchived || !a.is_archived)
    .map((a) => hydrateAccount(state, a));
}

export function createAccount(
  state: LedgerState,
  input: AccountInput
): { state: LedgerState; account: Account } {
  const name = assertNonEmpty(input.name, 'El nombre de la cuenta');
  const type = assertEnum(input.type, ACCOUNT_TYPES, 'El tipo de cuenta');
  const initialCents = assertSignedCents(input.initial_balance ?? 0, 'El saldo inicial');
  const openedAt = input.opened_at ? assertValidDate(input.opened_at, 'La fecha de apertura') : todayISODate();

  const next = cloneState(state);
  const id = ++next.counters.account;
  const row: StoredAccount = {
    id,
    name,
    type,
    initial_balance_cents: initialCents,
    opened_at: openedAt,
    description: normalizeString(input.description),
    color: normalizeString(input.color) || '#7C5CFA',
    icon: normalizeString(input.icon) || 'wallet',
    is_archived: false,
    created_at: nowISO(),
  };
  next.accounts.push(row);
  return { state: next, account: hydrateAccount(next, row) };
}

export function updateAccount(
  state: LedgerState,
  accountId: number,
  input: Partial<AccountInput> & { is_archived?: boolean }
): { state: LedgerState; account: Account } {
  const next = cloneState(state);
  const acc = getAccountOrThrow(next, accountId);

  if (input.name !== undefined) acc.name = assertNonEmpty(input.name, 'El nombre de la cuenta');
  if (input.type !== undefined) acc.type = assertEnum(input.type, ACCOUNT_TYPES, 'El tipo de cuenta');
  if (input.initial_balance !== undefined) {
    acc.initial_balance_cents = assertSignedCents(input.initial_balance, 'El saldo inicial');
  }
  if (input.opened_at !== undefined) {
    acc.opened_at = assertValidDate(input.opened_at, 'La fecha de apertura');
  }
  if (input.description !== undefined) acc.description = normalizeString(input.description);
  if (input.color !== undefined) acc.color = normalizeString(input.color) || acc.color;
  if (input.icon !== undefined) acc.icon = normalizeString(input.icon) || acc.icon;
  if (input.is_archived !== undefined) acc.is_archived = Boolean(input.is_archived);

  return { state: next, account: hydrateAccount(next, acc) };
}

export function deleteAccount(state: LedgerState, accountId: number): LedgerState {
  const acc = getAccountOrThrow(state, accountId);
  const usedInMov = state.movements.some(
    (m) => m.account_id === acc.id || m.to_account_id === acc.id
  );
  const usedInGoals = state.savings_goals.some((g) => g.account_id === acc.id);
  const usedInRec = state.recurring_incomes.some((r) => r.account_id === acc.id);
  const usedInFixed = state.fixed_payments.some((f) => f.account_id === acc.id);

  if (usedInMov || usedInGoals || usedInRec || usedInFixed) {
    throw new LedgerError(
      409,
      'ACCOUNT_IN_USE',
      'No puedes eliminar esta cuenta porque tiene movimientos, metas o pagos asociados. Puedes archivarla.'
    );
  }

  const next = cloneState(state);
  next.accounts = next.accounts.filter((a) => a.id !== acc.id);
  next.account_reconciliations = next.account_reconciliations.filter((r) => r.account_id !== acc.id);
  return next;
}

/* -------------------------------------------------------------------------- */
/*                                 Categories                                 */
/* -------------------------------------------------------------------------- */

function hydrateCategory(cat: StoredCategory): Category {
  return {
    id: cat.id,
    name: cat.name,
    icon: cat.icon,
    color: cat.color,
    is_default: cat.is_default,
    is_archived: cat.is_archived,
  };
}

export function listCategories(
  state: LedgerState,
  options?: { includeArchived?: boolean }
): Category[] {
  const includeArchived = options?.includeArchived ?? false;
  return state.categories
    .filter((c) => includeArchived || !c.is_archived)
    .map(hydrateCategory);
}

export function createCategory(
  state: LedgerState,
  input: CategoryInput
): { state: LedgerState; category: Category } {
  const name = assertNonEmpty(input.name, 'El nombre de la categoría');
  const exists = state.categories.some(
    (c) => c.name.trim().toLowerCase() === name.toLowerCase()
  );
  if (exists) {
    throw new LedgerError(409, 'DUPLICATE_NAME', `Ya existe una categoría llamada "${name}".`);
  }
  const next = cloneState(state);
  const row: StoredCategory = {
    id: ++next.counters.category,
    name,
    icon: normalizeString(input.icon) || 'tag',
    color: normalizeString(input.color) || '#BA98FF',
    is_default: false,
    is_archived: false,
  };
  next.categories.push(row);
  return { state: next, category: hydrateCategory(row) };
}

export function updateCategory(
  state: LedgerState,
  categoryId: number,
  input: Partial<CategoryInput> & { is_archived?: boolean }
): { state: LedgerState; category: Category } {
  const next = cloneState(state);
  const cat = getCategoryOrThrow(next, categoryId);

  if (input.name !== undefined) {
    const name = assertNonEmpty(input.name, 'El nombre de la categoría');
    const dup = next.categories.some(
      (c) => c.id !== cat.id && c.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (dup) {
      throw new LedgerError(409, 'DUPLICATE_NAME', `Ya existe una categoría llamada "${name}".`);
    }
    cat.name = name;
  }
  if (input.icon !== undefined) cat.icon = normalizeString(input.icon) || cat.icon;
  if (input.color !== undefined) cat.color = normalizeString(input.color) || cat.color;
  if (input.is_archived !== undefined) cat.is_archived = Boolean(input.is_archived);

  return { state: next, category: hydrateCategory(cat) };
}

export function deleteCategory(state: LedgerState, categoryId: number): LedgerState {
  const cat = getCategoryOrThrow(state, categoryId);
  const usedInMov = state.movements.some((m) => m.category_id === cat.id);
  const usedInBudgets = state.budgets.some((b) => b.category_id === cat.id);
  const usedInFixed = state.fixed_payments.some((f) => f.category_id === cat.id);

  if (usedInMov || usedInBudgets || usedInFixed) {
    throw new LedgerError(
      409,
      'CATEGORY_IN_USE',
      'No puedes eliminar esta categoría porque está en uso en movimientos, presupuestos o pagos fijos.'
    );
  }

  const next = cloneState(state);
  next.categories = next.categories.filter((c) => c.id !== cat.id);
  return next;
}

/* -------------------------------------------------------------------------- */
/*                               Debt Helpers                                 */
/* -------------------------------------------------------------------------- */

function computeDebtMetricsCents(
  state: LedgerState,
  debt: StoredDebt,
  excludeMovementId?: number
): {
  paid_principal_cents: number;
  paid_interest_cents: number;
  remaining_cents: number;
  installments_paid: number;
  progress_percent: number;
} {
  let movPrincipal = 0;
  let movInterest = 0;
  let movInstallments = 0;

  for (const m of state.movements) {
    if (m.type !== 'debt_payment') continue;
    if (m.debt_id !== debt.id) continue;
    if (excludeMovementId !== undefined && m.id === excludeMovementId) continue;
    movPrincipal += m.principal_cents;
    movInterest += m.interest_cents;
    movInstallments += m.installments_covered;
  }

  const paidPrincipal = debt.initial_paid_cents + movPrincipal;
  const remaining = Math.max(0, debt.original_amount_cents - paidPrincipal);
  const progress =
    debt.original_amount_cents > 0
      ? Math.min(100, Number(((paidPrincipal / debt.original_amount_cents) * 100).toFixed(1)))
      : 0;

  return {
    paid_principal_cents: paidPrincipal,
    paid_interest_cents: movInterest,
    remaining_cents: remaining,
    installments_paid: debt.initial_installments_paid + movInstallments,
    progress_percent: progress,
  };
}

function syncDebtStatus(state: LedgerState, debtId: number | null): void {
  if (!debtId) return;
  const debt = state.debts.find((d) => d.id === debtId);
  if (!debt) return;
  const metrics = computeDebtMetricsCents(state, debt);
  debt.status = metrics.remaining_cents <= 0 ? 'pagada' : 'activa';
}

function hydrateDebt(state: LedgerState, debt: StoredDebt): Debt {
  const m = computeDebtMetricsCents(state, debt);
  return {
    id: debt.id,
    name: debt.name,
    creditor: debt.creditor,
    type: debt.type,
    original_amount: fromCents(debt.original_amount_cents),
    initial_paid: fromCents(debt.initial_paid_cents),
    paid_principal: fromCents(m.paid_principal_cents),
    paid_interest: fromCents(m.paid_interest_cents),
    remaining_amount: fromCents(m.remaining_cents),
    progress_percent: m.progress_percent,
    monthly_installment: fromCents(debt.monthly_installment_cents),
    interest_rate_monthly: debt.interest_rate_monthly,
    total_installments: debt.total_installments,
    initial_installments_paid: debt.initial_installments_paid,
    installments_paid: m.installments_paid,
    due_day: debt.due_day,
    start_date: debt.start_date,
    target_end_date: debt.target_end_date,
    status: m.remaining_cents <= 0 ? 'pagada' : 'activa',
    notes: debt.notes,
    created_at: debt.created_at,
  };
}

/* -------------------------------------------------------------------------- */
/*                               Savings Helpers                              */
/* -------------------------------------------------------------------------- */

function computeGoalSavedCents(
  state: LedgerState,
  goal: StoredSavingsGoal,
  excludeMovementId?: number
): number {
  let saved = goal.initial_saved_cents;
  for (const m of state.movements) {
    if (m.savings_goal_id !== goal.id) continue;
    if (excludeMovementId !== undefined && m.id === excludeMovementId) continue;
    if (m.type === 'savings_deposit') saved += m.amount_cents;
    else if (m.type === 'savings_withdrawal') saved -= m.amount_cents;
  }
  return saved;
}

function syncGoalStatus(state: LedgerState, goalId: number | null): void {
  if (!goalId) return;
  const goal = state.savings_goals.find((g) => g.id === goalId);
  if (!goal) return;
  const saved = computeGoalSavedCents(state, goal);
  if (goal.status === 'pausada') return;
  goal.status = saved >= goal.target_amount_cents ? 'completada' : 'activa';
}

function hydrateSavingsGoal(state: LedgerState, goal: StoredSavingsGoal): SavingsGoal {
  const acc = state.accounts.find((a) => a.id === goal.account_id);
  const currentCents = Math.max(0, computeGoalSavedCents(state, goal));
  const remainingCents = Math.max(0, goal.target_amount_cents - currentCents);
  const progress =
    goal.target_amount_cents > 0
      ? Math.min(100, Number(((currentCents / goal.target_amount_cents) * 100).toFixed(1)))
      : 0;
  const status: SavingsGoalStatus =
    goal.status === 'pausada'
      ? 'pausada'
      : currentCents >= goal.target_amount_cents
        ? 'completada'
        : 'activa';

  return {
    id: goal.id,
    name: goal.name,
    account_id: goal.account_id,
    account_name: acc?.name,
    account_color: acc?.color,
    target_amount: fromCents(goal.target_amount_cents),
    initial_saved: fromCents(goal.initial_saved_cents),
    current_saved: fromCents(currentCents),
    remaining_amount: fromCents(remainingCents),
    progress_percent: progress,
    monthly_target: fromCents(goal.monthly_target_cents),
    target_date: goal.target_date,
    icon: goal.icon,
    color: goal.color,
    status,
    notes: goal.notes,
    created_at: goal.created_at,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 Movements                                  */
/* -------------------------------------------------------------------------- */

function hydrateMovement(state: LedgerState, mov: StoredMovement): Movement {
  const acc = state.accounts.find((a) => a.id === mov.account_id);
  const toAcc = mov.to_account_id ? state.accounts.find((a) => a.id === mov.to_account_id) : null;
  const cat = mov.category_id ? state.categories.find((c) => c.id === mov.category_id) : null;
  const debt = mov.debt_id ? state.debts.find((d) => d.id === mov.debt_id) : null;
  const goal = mov.savings_goal_id
    ? state.savings_goals.find((g) => g.id === mov.savings_goal_id)
    : null;
  const linkedFee =
    mov.type === 'transfer'
      ? state.movements.find((c) => c.parent_movement_id === mov.id && c.is_system_linked)
      : undefined;

  return {
    id: mov.id,
    type: mov.type,
    amount: fromCents(mov.amount_cents),
    date: mov.date,
    description: mov.description,
    account_id: mov.account_id,
    account_name: acc?.name,
    account_color: acc?.color,
    to_account_id: mov.to_account_id,
    to_account_name: toAcc?.name ?? null,
    category_id: mov.category_id,
    category_name: cat?.name ?? null,
    category_color: cat?.color ?? null,
    category_icon: cat?.icon ?? null,
    income_type: mov.income_type,
    payment_method: mov.payment_method,
    debt_id: mov.debt_id,
    debt_name: debt?.name ?? null,
    principal_amount: fromCents(mov.principal_cents),
    interest_amount: fromCents(mov.interest_cents),
    installments_covered: mov.installments_covered,
    savings_goal_id: mov.savings_goal_id,
    savings_goal_name: goal?.name ?? null,
    fee_amount: fromCents(mov.fee_cents),
    count_fee_as_expense: mov.type === 'transfer' ? Boolean(linkedFee) : undefined,
    parent_movement_id: mov.parent_movement_id,
    is_system_linked: mov.is_system_linked,
    notes: mov.notes,
    client_request_id: mov.client_request_id,
    created_at: mov.created_at,
    updated_at: mov.updated_at,
  };
}

function findDuplicateMovement(
  state: LedgerState,
  candidate: {
    type: MovementType;
    amount_cents: number;
    date: string;
    account_id: number;
    description: string;
  },
  excludeId?: number
): StoredMovement | undefined {
  const normDesc = candidate.description.trim().toLowerCase();
  return state.movements.find(
    (m) =>
      !m.is_system_linked &&
      (excludeId === undefined || m.id !== excludeId) &&
      m.type === candidate.type &&
      m.amount_cents === candidate.amount_cents &&
      m.date === candidate.date &&
      m.account_id === candidate.account_id &&
      m.description.trim().toLowerCase() === normDesc
  );
}

function parseDebtSplitCents(
  amountCents: number,
  principalInput?: number,
  interestInput?: number
): { principal_cents: number; interest_cents: number } {
  const hasPrincipal = principalInput !== undefined && principalInput !== null;
  const hasInterest = interestInput !== undefined && interestInput !== null;

  if (!hasPrincipal && !hasInterest) {
    return { principal_cents: amountCents, interest_cents: 0 };
  }
  if (hasPrincipal && !hasInterest) {
    const principalCents = assertNonNegativeCents(principalInput, 'El abono a capital');
    if (principalCents > amountCents) {
      throw new LedgerError(
        400,
        'VALIDATION_ERROR',
        'El abono a capital no puede superar el valor total del pago.'
      );
    }
    return { principal_cents: principalCents, interest_cents: amountCents - principalCents };
  }
  if (!hasPrincipal && hasInterest) {
    const interestCents = assertNonNegativeCents(interestInput, 'Los intereses');
    if (interestCents > amountCents) {
      throw new LedgerError(
        400,
        'VALIDATION_ERROR',
        'Los intereses no pueden superar el valor total del pago.'
      );
    }
    return { principal_cents: amountCents - interestCents, interest_cents: interestCents };
  }
  const principalCents = assertNonNegativeCents(principalInput, 'El abono a capital');
  const interestCents = assertNonNegativeCents(interestInput, 'Los intereses');
  if (principalCents + interestCents !== amountCents) {
    throw new LedgerError(
      400,
      'VALIDATION_ERROR',
      'La suma de capital e intereses debe coincidir con el monto total del pago.'
    );
  }
  return { principal_cents: principalCents, interest_cents: interestCents };
}

function computeTransferFeeCents(
  amountCents: number,
  apply4x1000?: boolean,
  explicitFee?: number
): number {
  if (explicitFee !== undefined && explicitFee !== null && explicitFee > 0) {
    return assertNonNegativeCents(explicitFee, 'El impuesto 4x1000');
  }
  if (apply4x1000) {
    return calc4x1000Cents(amountCents);
  }
  return 0;
}

export function createMovement(
  state: LedgerState,
  input: MovementInput
): { state: LedgerState; movement: Movement; deduplicated?: boolean } {
  const clientRequestId = normalizeClientRequestId(input.client_request_id);
  if (clientRequestId) {
    const existing = state.movements.find((m) => m.client_request_id === clientRequestId);
    if (existing) {
      return { state, movement: hydrateMovement(state, existing), deduplicated: true };
    }
  }

  const type = assertEnum(input.type, MOVEMENT_TYPES, 'El tipo de movimiento');
  const amountCents = assertPositiveCents(input.amount, 'El monto');
  const date = assertValidDate(input.date, 'La fecha');
  const description = assertNonEmpty(input.description, 'La descripción');
  const account = getAccountOrThrow(state, input.account_id, 'La cuenta');
  const notes = normalizeString(input.notes);
  const paymentMethod = input.payment_method
    ? assertEnum(input.payment_method, PAYMENT_METHODS, 'El método de pago')
    : null;

  if (!input.allow_duplicate) {
    const dup = findDuplicateMovement(state, {
      type,
      amount_cents: amountCents,
      date,
      account_id: account.id,
      description,
    });
    if (dup) {
      throw new LedgerError(
        409,
        'POSSIBLE_DUPLICATE',
        'Ya existe un movimiento idéntico (tipo, monto, fecha, cuenta y descripción). Confirma si deseas guardarlo de todos modos.',
        { extra: { duplicate_of: hydrateMovement(state, dup) } }
      );
    }
  }

  let toAccountId: number | null = null;
  let categoryId: number | null = null;
  let incomeType: string | null = null;
  let debtId: number | null = null;
  let principalCents = 0;
  let interestCents = 0;
  let installmentsCovered = 0;
  let savingsGoalId: number | null = null;
  let feeCents = 0;

  if (type === 'expense') {
    if (input.category_id !== undefined && input.category_id !== null) {
      categoryId = getCategoryOrThrow(state, input.category_id).id;
    }
  } else if (type === 'income') {
    incomeType = normalizeString(input.income_type) || DEFAULT_INCOME_TYPES[0];
  } else if (type === 'transfer') {
    const toAcc = getAccountOrThrow(state, input.to_account_id, 'La cuenta destino');
    if (toAcc.id === account.id) {
      throw new LedgerError(
        400,
        'SELF_TRANSFER',
        'La cuenta de origen y la cuenta destino no pueden ser la misma.'
      );
    }
    toAccountId = toAcc.id;
    feeCents = computeTransferFeeCents(amountCents, input.apply_4x1000, input.fee_amount);
  } else if (type === 'debt_payment') {
    const debt = getDebtOrThrow(state, input.debt_id);
    debtId = debt.id;
    const split = parseDebtSplitCents(amountCents, input.principal_amount, input.interest_amount);
    principalCents = split.principal_cents;
    interestCents = split.interest_cents;
    installmentsCovered =
      input.installments_covered !== undefined && input.installments_covered >= 0
        ? Math.trunc(Number(input.installments_covered))
        : 0;
    const debtMetrics = computeDebtMetricsCents(state, debt);
    if (principalCents > debtMetrics.remaining_cents) {
      throw new LedgerError(
        400,
        'OVERPAYMENT',
        `El abono a capital (${fromCents(principalCents)}) supera el saldo pendiente de la deuda (${fromCents(debtMetrics.remaining_cents)}).`
      );
    }
  } else if (type === 'savings_deposit') {
    const goal = getGoalOrThrow(state, input.savings_goal_id);
    savingsGoalId = goal.id;
  } else if (type === 'savings_withdrawal') {
    const goal = getGoalOrThrow(state, input.savings_goal_id);
    savingsGoalId = goal.id;
    const currentSaved = computeGoalSavedCents(state, goal);
    if (amountCents > currentSaved) {
      throw new LedgerError(
        400,
        'INSUFFICIENT_SAVINGS',
        `No puedes retirar más del saldo actual de la meta (${fromCents(currentSaved)}).`
      );
    }
  }

  const next = cloneState(state);
  const ts = nowISO();
  const id = ++next.counters.movement;

  const row: StoredMovement = {
    id,
    type,
    amount_cents: amountCents,
    date,
    description,
    account_id: account.id,
    to_account_id: toAccountId,
    category_id: categoryId,
    income_type: incomeType,
    payment_method: paymentMethod,
    debt_id: debtId,
    principal_cents: principalCents,
    interest_cents: interestCents,
    installments_covered: installmentsCovered,
    savings_goal_id: savingsGoalId,
    fee_cents: feeCents,
    parent_movement_id: null,
    is_system_linked: false,
    notes,
    client_request_id: clientRequestId,
    created_at: ts,
    updated_at: ts,
  };
  next.movements.push(row);

  // Atomic linked 4x1000 expense for transfers
  if (type === 'transfer' && feeCents > 0 && input.count_fee_as_expense !== false) {
    const feeCatId = resolveFeeCategoryId(next, input.fee_category_id);
    const feeRow: StoredMovement = {
      id: ++next.counters.movement,
      type: 'expense',
      amount_cents: feeCents,
      date,
      description: `Impuesto 4x1000 — ${description}`,
      account_id: account.id,
      to_account_id: null,
      category_id: feeCatId,
      income_type: null,
      payment_method: 'transferencia',
      debt_id: null,
      principal_cents: 0,
      interest_cents: 0,
      installments_covered: 0,
      savings_goal_id: null,
      fee_cents: 0,
      parent_movement_id: row.id,
      is_system_linked: true,
      notes: 'Generado automáticamente por transferencia con 4x1000.',
      client_request_id: null,
      created_at: ts,
      updated_at: ts,
    };
    next.movements.push(feeRow);
  }

  if (debtId) syncDebtStatus(next, debtId);
  if (savingsGoalId) syncGoalStatus(next, savingsGoalId);

  return { state: next, movement: hydrateMovement(next, row) };
}

export function updateMovement(
  state: LedgerState,
  movementId: number,
  input: Partial<MovementInput>
): { state: LedgerState; movement: Movement } {
  const next = cloneState(state);
  const existing = next.movements.find((m) => m.id === movementId);
  if (!existing) {
    throw new LedgerError(404, 'NOT_FOUND', 'El movimiento no fue encontrado.');
  }
  if (existing.is_system_linked) {
    throw new LedgerError(
      400,
      'SYSTEM_LINKED',
      'Este cargo 4x1000 está vinculado a una transferencia. Edita o elimina la transferencia principal.'
    );
  }
  if (input.type !== undefined && input.type !== existing.type) {
    throw new LedgerError(
      400,
      'TYPE_LOCKED',
      'No se puede cambiar el tipo de un movimiento existente. Elimínalo y crea uno nuevo.'
    );
  }

  const oldDebtId = existing.debt_id;
  const oldGoalId = existing.savings_goal_id;

  const amountCents =
    input.amount !== undefined ? assertPositiveCents(input.amount, 'El monto') : existing.amount_cents;
  const date = input.date !== undefined ? assertValidDate(input.date, 'La fecha') : existing.date;
  const description =
    input.description !== undefined
      ? assertNonEmpty(input.description, 'La descripción')
      : existing.description;
  const account =
    input.account_id !== undefined
      ? getAccountOrThrow(next, input.account_id, 'La cuenta')
      : getAccountOrThrow(next, existing.account_id, 'La cuenta');
  const notes = input.notes !== undefined ? normalizeString(input.notes) : existing.notes;
  const paymentMethod =
    input.payment_method !== undefined
      ? input.payment_method
        ? assertEnum(input.payment_method, PAYMENT_METHODS, 'El método de pago')
        : null
      : existing.payment_method;

  let toAccountId = existing.to_account_id;
  let categoryId = existing.category_id;
  let incomeType = existing.income_type;
  let debtId = existing.debt_id;
  let principalCents = existing.principal_cents;
  let interestCents = existing.interest_cents;
  let installmentsCovered = existing.installments_covered;
  let savingsGoalId = existing.savings_goal_id;
  let feeCents = existing.fee_cents;

  if (existing.type === 'expense') {
    if (input.category_id !== undefined) {
      categoryId = input.category_id ? getCategoryOrThrow(next, input.category_id).id : null;
    }
  } else if (existing.type === 'income') {
    if (input.income_type !== undefined) {
      incomeType = normalizeString(input.income_type) || DEFAULT_INCOME_TYPES[0];
    }
  } else if (existing.type === 'transfer') {
    if (input.to_account_id !== undefined) {
      const toAcc = getAccountOrThrow(next, input.to_account_id, 'La cuenta destino');
      toAccountId = toAcc.id;
    }
    if (toAccountId === account.id) {
      throw new LedgerError(
        400,
        'SELF_TRANSFER',
        'La cuenta de origen y la cuenta destino no pueden ser la misma.'
      );
    }
    if (input.apply_4x1000 !== undefined || input.fee_amount !== undefined) {
      feeCents = computeTransferFeeCents(amountCents, input.apply_4x1000, input.fee_amount);
    }
  } else if (existing.type === 'debt_payment') {
    if (input.debt_id !== undefined) {
      debtId = getDebtOrThrow(next, input.debt_id).id;
    }
    const targetDebt = getDebtOrThrow(next, debtId);
    const hasSplitChange =
      input.principal_amount !== undefined ||
      input.interest_amount !== undefined ||
      input.amount !== undefined;
    if (hasSplitChange) {
      const split = parseDebtSplitCents(amountCents, input.principal_amount, input.interest_amount);
      principalCents = split.principal_cents;
      interestCents = split.interest_cents;
    }
    if (input.installments_covered !== undefined) {
      installmentsCovered = Math.max(0, Math.trunc(Number(input.installments_covered) || 0));
    }
    const debtMetrics = computeDebtMetricsCents(next, targetDebt, existing.id);
    if (principalCents > debtMetrics.remaining_cents) {
      throw new LedgerError(
        400,
        'OVERPAYMENT',
        `El abono a capital (${fromCents(principalCents)}) supera el saldo pendiente de la deuda (${fromCents(debtMetrics.remaining_cents)}).`
      );
    }
  } else if (existing.type === 'savings_deposit') {
    const newGoalId = input.savings_goal_id !== undefined ? getGoalOrThrow(next, input.savings_goal_id).id : existing.savings_goal_id;
    if (oldGoalId && oldGoalId !== newGoalId) {
      const oldGoal = getGoalOrThrow(next, oldGoalId);
      const oldRemaining = computeGoalSavedCents(next, oldGoal, existing.id);
      if (oldRemaining < 0) {
        throw new LedgerError(
          400,
          'INSUFFICIENT_SAVINGS',
          'No puedes mover este aporte porque la meta original quedaría en saldo negativo.'
        );
      }
    } else if (oldGoalId) {
      const goal = getGoalOrThrow(next, oldGoalId);
      const withoutThis = computeGoalSavedCents(next, goal, existing.id);
      if (withoutThis + amountCents < 0) {
        throw new LedgerError(
          400,
          'INSUFFICIENT_SAVINGS',
          'El nuevo monto dejaría la meta de ahorro en saldo negativo.'
        );
      }
    }
    savingsGoalId = newGoalId;
  } else if (existing.type === 'savings_withdrawal') {
    const newGoalId = input.savings_goal_id !== undefined ? getGoalOrThrow(next, input.savings_goal_id).id : existing.savings_goal_id;
    const goal = getGoalOrThrow(next, newGoalId);
    const availableWithoutThis = computeGoalSavedCents(next, goal, existing.id);
    if (amountCents > availableWithoutThis) {
      throw new LedgerError(
        400,
        'INSUFFICIENT_SAVINGS',
        `No puedes retirar más del saldo actual de la meta (${fromCents(availableWithoutThis)}).`
      );
    }
    savingsGoalId = newGoalId;
  }

  const ts = nowISO();
  existing.amount_cents = amountCents;
  existing.date = date;
  existing.description = description;
  existing.account_id = account.id;
  existing.to_account_id = toAccountId;
  existing.category_id = categoryId;
  existing.income_type = incomeType;
  existing.payment_method = paymentMethod;
  existing.debt_id = debtId;
  existing.principal_cents = principalCents;
  existing.interest_cents = interestCents;
  existing.installments_covered = installmentsCovered;
  existing.savings_goal_id = savingsGoalId;
  existing.fee_cents = feeCents;
  existing.notes = notes;
  existing.updated_at = ts;

  // Atomic sync of linked 4x1000 fee movement for transfers
  if (existing.type === 'transfer') {
    const existingFeeIdx = next.movements.findIndex(
      (m) => m.parent_movement_id === existing.id && m.is_system_linked
    );
    const shouldHaveFee = feeCents > 0 && input.count_fee_as_expense !== false;
    if (shouldHaveFee) {
      const feeCatId =
        input.fee_category_id !== undefined
          ? resolveFeeCategoryId(next, input.fee_category_id)
          : existingFeeIdx >= 0
            ? next.movements[existingFeeIdx].category_id
            : resolveFeeCategoryId(next);
      if (existingFeeIdx >= 0) {
        const feeMov = next.movements[existingFeeIdx];
        feeMov.amount_cents = feeCents;
        feeMov.date = date;
        feeMov.account_id = account.id;
        feeMov.category_id = feeCatId;
        feeMov.description = `Impuesto 4x1000 — ${description}`;
        feeMov.updated_at = ts;
      } else {
        next.movements.push({
          id: ++next.counters.movement,
          type: 'expense',
          amount_cents: feeCents,
          date,
          description: `Impuesto 4x1000 — ${description}`,
          account_id: account.id,
          to_account_id: null,
          category_id: feeCatId,
          income_type: null,
          payment_method: 'transferencia',
          debt_id: null,
          principal_cents: 0,
          interest_cents: 0,
          installments_covered: 0,
          savings_goal_id: null,
          fee_cents: 0,
          parent_movement_id: existing.id,
          is_system_linked: true,
          notes: 'Generado automáticamente por transferencia con 4x1000.',
          client_request_id: null,
          created_at: ts,
          updated_at: ts,
        });
      }
    } else if (existingFeeIdx >= 0) {
      next.movements.splice(existingFeeIdx, 1);
    }
  }

  // Resync old and new debts / goals
  if (oldDebtId) syncDebtStatus(next, oldDebtId);
  if (debtId && debtId !== oldDebtId) syncDebtStatus(next, debtId);
  if (oldGoalId) syncGoalStatus(next, oldGoalId);
  if (savingsGoalId && savingsGoalId !== oldGoalId) syncGoalStatus(next, savingsGoalId);

  return { state: next, movement: hydrateMovement(next, existing) };
}

export function deleteMovement(state: LedgerState, movementId: number): LedgerState {
  const target = state.movements.find((m) => m.id === movementId);
  if (!target) {
    throw new LedgerError(404, 'NOT_FOUND', 'El movimiento no fue encontrado.');
  }
  if (target.is_system_linked) {
    throw new LedgerError(
      400,
      'SYSTEM_LINKED',
      'Este cargo 4x1000 está vinculado a una transferencia. Elimina la transferencia principal.'
    );
  }
  if (target.type === 'savings_deposit' && target.savings_goal_id) {
    const goal = state.savings_goals.find((g) => g.id === target.savings_goal_id);
    if (goal && computeGoalSavedCents(state, goal, target.id) < 0) {
      throw new LedgerError(
        400,
        'INSUFFICIENT_SAVINGS',
        'No puedes eliminar este aporte porque la meta quedaría en saldo negativo.'
      );
    }
  }

  const next = cloneState(state);

  // Revert any linked recurring income or fixed payment occurrences FIRST
  for (const occ of next.recurring_income_occurrences) {
    if (occ.movement_id === movementId) {
      occ.status = 'pendiente';
      occ.movement_id = null;
      occ.confirmed_at = null;
    }
  }
  for (const occ of next.fixed_payment_occurrences) {
    if (occ.movement_id === movementId) {
      occ.status = 'pendiente';
      occ.movement_id = null;
      occ.paid_at = null;
    }
  }

  // Delete target AND any system-linked child movements (e.g. 4x1000 fee)
  next.movements = next.movements.filter(
    (m) => m.id !== movementId && m.parent_movement_id !== movementId
  );

  if (target.debt_id) syncDebtStatus(next, target.debt_id);
  if (target.savings_goal_id) syncGoalStatus(next, target.savings_goal_id);

  return next;
}

export function listMovements(
  state: LedgerState,
  params: MovementFilterParams = {}
): MovementListResult {
  let from = params.from;
  let to = params.to;
  if (!from && !to && params.year !== undefined && params.month !== undefined) {
    const range = resolveCycle(state, params.year, params.month);
    from = range.start_date;
    to = range.end_date;
  }

  const search = normalizeString(params.search).toLowerCase();
  const includeLinked = params.include_linked ?? true;

  const filtered = state.movements.filter((m) => {
    if (!includeLinked && m.is_system_linked) return false;
    if (params.type && m.type !== params.type) return false;
    if (params.account_id !== undefined && params.account_id !== '') {
      const aid = Number(params.account_id);
      if (m.account_id !== aid && m.to_account_id !== aid) return false;
    }
    if (params.category_id !== undefined && params.category_id !== '') {
      if (m.category_id !== Number(params.category_id)) return false;
    }
    if (params.income_type && (m.income_type || '') !== params.income_type) return false;
    if (params.payment_method && m.payment_method !== params.payment_method) return false;
    if (params.debt_id !== undefined && params.debt_id !== '') {
      if (m.debt_id !== Number(params.debt_id)) return false;
    }
    if (params.savings_goal_id !== undefined && params.savings_goal_id !== '') {
      if (m.savings_goal_id !== Number(params.savings_goal_id)) return false;
    }
    if (from && m.date < from) return false;
    if (to && m.date > to) return false;
    if (search) {
      const hay = `${m.description} ${m.notes} ${m.income_type || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  // Sort newest date first, then highest id first
  filtered.sort((a, b) => (a.date === b.date ? b.id - a.id : b.date.localeCompare(a.date)));

  let totalIncomeCents = 0;
  let totalExpenseCents = 0;
  let totalTransfersCents = 0;
  let totalDebtPaymentsCents = 0;
  let totalSavingsDepositsCents = 0;
  let totalSavingsWithdrawalsCents = 0;

  for (const m of filtered) {
    switch (m.type) {
      case 'income':
        totalIncomeCents += m.amount_cents;
        break;
      case 'expense':
        totalExpenseCents += m.amount_cents;
        break;
      case 'transfer':
        totalTransfersCents += m.amount_cents;
        break;
      case 'debt_payment':
        totalDebtPaymentsCents += m.amount_cents;
        break;
      case 'savings_deposit':
        totalSavingsDepositsCents += m.amount_cents;
        break;
      case 'savings_withdrawal':
        totalSavingsWithdrawalsCents += m.amount_cents;
        break;
    }
  }

  const offset = Math.max(0, Math.trunc(params.offset ?? 0));
  const limit = params.limit !== undefined ? Math.max(1, Math.trunc(params.limit)) : filtered.length;
  const page = filtered.slice(offset, offset + limit).map((m) => hydrateMovement(state, m));

  return {
    movements: page,
    total: filtered.length,
    summary: {
      total_income: fromCents(totalIncomeCents),
      total_expense: fromCents(totalExpenseCents),
      total_transfers: fromCents(totalTransfersCents),
      total_debt_payments: fromCents(totalDebtPaymentsCents),
      total_savings_deposits: fromCents(totalSavingsDepositsCents),
      total_savings_withdrawals: fromCents(totalSavingsWithdrawalsCents),
      net_cashflow: fromCents(totalIncomeCents - totalExpenseCents),
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                                   Debts                                    */
/* -------------------------------------------------------------------------- */

export function listDebts(state: LedgerState): DebtListResult {
  const debts = state.debts.map((d) => hydrateDebt(state, d));
  let totalOriginal = 0;
  let totalPaidPrincipal = 0;
  let totalPaidInterest = 0;
  let totalRemaining = 0;
  let totalMonthly = 0;
  let activeCount = 0;
  let paidCount = 0;

  for (const d of debts) {
    totalOriginal += toCents(d.original_amount);
    totalPaidPrincipal += toCents(d.paid_principal);
    totalPaidInterest += toCents(d.paid_interest);
    totalRemaining += toCents(d.remaining_amount);
    if (d.status === 'activa') {
      totalMonthly += toCents(d.monthly_installment);
      activeCount++;
    } else {
      paidCount++;
    }
  }

  const summary: DebtSummary = {
    total_original: fromCents(totalOriginal),
    total_paid_principal: fromCents(totalPaidPrincipal),
    total_paid_interest: fromCents(totalPaidInterest),
    total_remaining: fromCents(totalRemaining),
    total_monthly_installments: fromCents(totalMonthly),
    active_count: activeCount,
    paid_count: paidCount,
  };

  return { debts, summary };
}

export function createDebt(
  state: LedgerState,
  input: DebtInput
): { state: LedgerState; debt: Debt } {
  const name = assertNonEmpty(input.name, 'El nombre de la deuda');
  const type = assertEnum(input.type, DEBT_TYPES, 'El tipo de deuda');
  const originalCents = assertPositiveCents(input.original_amount, 'El monto original');
  const initialPaidCents = assertNonNegativeCents(input.initial_paid ?? 0, 'El monto pagado inicial');
  if (initialPaidCents > originalCents) {
    throw new LedgerError(
      400,
      'VALIDATION_ERROR',
      'El monto pagado inicial no puede superar el monto original de la deuda.'
    );
  }
  const monthlyCents = assertNonNegativeCents(input.monthly_installment ?? 0, 'La cuota mensual');
  const interestRate = Number(input.interest_rate_monthly ?? 0);
  if (!Number.isFinite(interestRate) || interestRate < 0) {
    throw new LedgerError(400, 'VALIDATION_ERROR', 'La tasa de interés no puede ser negativa.');
  }
  const totalInstallments =
    input.total_installments !== undefined && input.total_installments !== null
      ? assertPositiveInt(input.total_installments, 'El total de cuotas')
      : null;
  const initialInstallmentsPaid = Math.max(0, Math.trunc(Number(input.initial_installments_paid ?? 0)));
  const dueDay =
    input.due_day !== undefined && input.due_day !== null
      ? Math.max(1, Math.min(31, Math.trunc(Number(input.due_day))))
      : null;
  const startDate = assertValidDate(input.start_date, 'La fecha de inicio');
  const targetEndDate = input.target_end_date
    ? assertValidDate(input.target_end_date, 'La fecha objetivo')
    : null;

  const next = cloneState(state);
  const row: StoredDebt = {
    id: ++next.counters.debt,
    name,
    creditor: normalizeString(input.creditor),
    type,
    original_amount_cents: originalCents,
    initial_paid_cents: initialPaidCents,
    monthly_installment_cents: monthlyCents,
    interest_rate_monthly: interestRate,
    total_installments: totalInstallments,
    initial_installments_paid: initialInstallmentsPaid,
    due_day: dueDay,
    start_date: startDate,
    target_end_date: targetEndDate,
    status: initialPaidCents >= originalCents ? 'pagada' : 'activa',
    notes: normalizeString(input.notes),
    created_at: nowISO(),
  };
  next.debts.push(row);
  return { state: next, debt: hydrateDebt(next, row) };
}

export function updateDebt(
  state: LedgerState,
  debtId: number,
  input: Partial<DebtInput>
): { state: LedgerState; debt: Debt } {
  const next = cloneState(state);
  const debt = getDebtOrThrow(next, debtId);

  if (input.name !== undefined) debt.name = assertNonEmpty(input.name, 'El nombre de la deuda');
  if (input.creditor !== undefined) debt.creditor = normalizeString(input.creditor);
  if (input.type !== undefined) debt.type = assertEnum(input.type, DEBT_TYPES, 'El tipo de deuda');
  if (input.original_amount !== undefined) {
    debt.original_amount_cents = assertPositiveCents(input.original_amount, 'El monto original');
  }
  if (input.initial_paid !== undefined) {
    debt.initial_paid_cents = assertNonNegativeCents(input.initial_paid, 'El monto pagado inicial');
  }
  if (input.monthly_installment !== undefined) {
    debt.monthly_installment_cents = assertNonNegativeCents(
      input.monthly_installment,
      'La cuota mensual'
    );
  }
  if (input.interest_rate_monthly !== undefined) {
    const rate = Number(input.interest_rate_monthly);
    if (!Number.isFinite(rate) || rate < 0) {
      throw new LedgerError(400, 'VALIDATION_ERROR', 'La tasa de interés no puede ser negativa.');
    }
    debt.interest_rate_monthly = rate;
  }
  if (input.total_installments !== undefined) {
    debt.total_installments =
      input.total_installments === null
        ? null
        : assertPositiveInt(input.total_installments, 'El total de cuotas');
  }
  if (input.initial_installments_paid !== undefined) {
    debt.initial_installments_paid = Math.max(
      0,
      Math.trunc(Number(input.initial_installments_paid) || 0)
    );
  }
  if (input.due_day !== undefined) {
    debt.due_day =
      input.due_day === null ? null : Math.max(1, Math.min(31, Math.trunc(Number(input.due_day))));
  }
  if (input.start_date !== undefined) {
    debt.start_date = assertValidDate(input.start_date, 'La fecha de inicio');
  }
  if (input.target_end_date !== undefined) {
    debt.target_end_date = input.target_end_date
      ? assertValidDate(input.target_end_date, 'La fecha objetivo')
      : null;
  }
  if (input.notes !== undefined) debt.notes = normalizeString(input.notes);

  syncDebtStatus(next, debt.id);
  return { state: next, debt: hydrateDebt(next, debt) };
}

export function deleteDebt(state: LedgerState, debtId: number): LedgerState {
  const debt = getDebtOrThrow(state, debtId);
  const inUse = state.movements.some((m) => m.debt_id === debt.id);
  if (inUse) {
    throw new LedgerError(
      409,
      'DEBT_IN_USE',
      'No puedes eliminar esta deuda porque tiene pagos registrados.'
    );
  }
  const next = cloneState(state);
  next.debts = next.debts.filter((d) => d.id !== debt.id);
  return next;
}

export function recordDebtPayment(
  state: LedgerState,
  debtId: number,
  input: DebtPaymentInput
): { state: LedgerState; movement: Movement; debt: Debt } {
  const debt = getDebtOrThrow(state, debtId);
  const res = createMovement(state, {
    type: 'debt_payment',
    amount: input.amount,
    date: input.date,
    account_id: input.account_id,
    debt_id: debt.id,
    principal_amount: input.principal_amount,
    interest_amount: input.interest_amount,
    installments_covered: input.installments_covered,
    description: normalizeString(input.description) || `Abono deuda: ${debt.name}`,
    notes: input.notes,
    client_request_id: input.client_request_id,
    allow_duplicate: input.allow_duplicate,
  });
  const updatedDebt = hydrateDebt(res.state, getDebtOrThrow(res.state, debt.id));
  return { state: res.state, movement: res.movement, debt: updatedDebt };
}

/* -------------------------------------------------------------------------- */
/*                               Savings Goals                                */
/* -------------------------------------------------------------------------- */

export function listSavingsGoals(state: LedgerState): SavingsListResult {
  const goals = state.savings_goals.map((g) => hydrateSavingsGoal(state, g));
  let totalTarget = 0;
  let totalSaved = 0;
  let totalRemaining = 0;
  let activeCount = 0;
  let completedCount = 0;

  for (const g of goals) {
    totalTarget += toCents(g.target_amount);
    totalSaved += toCents(g.current_saved);
    totalRemaining += toCents(g.remaining_amount);
    if (g.status === 'completada') completedCount++;
    else if (g.status === 'activa') activeCount++;
  }

  const overallPercent =
    totalTarget > 0 ? Math.min(100, Number(((totalSaved / totalTarget) * 100).toFixed(1))) : 0;

  const summary: SavingsSummary = {
    total_target: fromCents(totalTarget),
    total_saved: fromCents(totalSaved),
    total_remaining: fromCents(totalRemaining),
    overall_percent: overallPercent,
    active_count: activeCount,
    completed_count: completedCount,
  };
  return { goals, summary };
}

export function createSavingsGoal(
  state: LedgerState,
  input: SavingsGoalInput
): { state: LedgerState; goal: SavingsGoal } {
  const name = assertNonEmpty(input.name, 'El nombre de la meta');
  const account = getAccountOrThrow(state, input.account_id, 'La cuenta');
  const targetCents = assertPositiveCents(input.target_amount, 'El monto objetivo');
  const initialSavedCents = assertNonNegativeCents(input.initial_saved ?? 0, 'El ahorro inicial');
  const monthlyTargetCents = assertNonNegativeCents(input.monthly_target ?? 0, 'La meta mensual');
  const targetDate = input.target_date
    ? assertValidDate(input.target_date, 'La fecha objetivo')
    : null;

  const next = cloneState(state);
  const row: StoredSavingsGoal = {
    id: ++next.counters.savings_goal,
    name,
    account_id: account.id,
    target_amount_cents: targetCents,
    initial_saved_cents: initialSavedCents,
    monthly_target_cents: monthlyTargetCents,
    target_date: targetDate,
    icon: normalizeString(input.icon) || 'piggy-bank',
    color: normalizeString(input.color) || '#E97DA4',
    status: initialSavedCents >= targetCents ? 'completada' : 'activa',
    notes: normalizeString(input.notes),
    created_at: nowISO(),
  };
  next.savings_goals.push(row);
  return { state: next, goal: hydrateSavingsGoal(next, row) };
}

export function updateSavingsGoal(
  state: LedgerState,
  goalId: number,
  input: Partial<SavingsGoalInput>
): { state: LedgerState; goal: SavingsGoal } {
  const next = cloneState(state);
  const goal = getGoalOrThrow(next, goalId);

  if (input.name !== undefined) goal.name = assertNonEmpty(input.name, 'El nombre de la meta');
  if (input.account_id !== undefined) goal.account_id = getAccountOrThrow(next, input.account_id).id;
  if (input.target_amount !== undefined) {
    goal.target_amount_cents = assertPositiveCents(input.target_amount, 'El monto objetivo');
  }
  if (input.initial_saved !== undefined) {
    goal.initial_saved_cents = assertNonNegativeCents(input.initial_saved, 'El ahorro inicial');
  }
  if (input.monthly_target !== undefined) {
    goal.monthly_target_cents = assertNonNegativeCents(input.monthly_target, 'La meta mensual');
  }
  if (input.target_date !== undefined) {
    goal.target_date = input.target_date
      ? assertValidDate(input.target_date, 'La fecha objetivo')
      : null;
  }
  if (input.icon !== undefined) goal.icon = normalizeString(input.icon) || goal.icon;
  if (input.color !== undefined) goal.color = normalizeString(input.color) || goal.color;
  if (input.status !== undefined) {
    goal.status = assertEnum(input.status, SAVINGS_STATUSES, 'El estado de la meta');
  }
  if (input.notes !== undefined) goal.notes = normalizeString(input.notes);

  syncGoalStatus(next, goal.id);
  return { state: next, goal: hydrateSavingsGoal(next, goal) };
}

export function deleteSavingsGoal(state: LedgerState, goalId: number): LedgerState {
  const goal = getGoalOrThrow(state, goalId);
  const inUse = state.movements.some((m) => m.savings_goal_id === goal.id);
  if (inUse) {
    throw new LedgerError(
      409,
      'GOAL_IN_USE',
      'No puedes eliminar esta meta porque tiene aportes o retiros registrados.'
    );
  }
  const next = cloneState(state);
  next.savings_goals = next.savings_goals.filter((g) => g.id !== goal.id);
  return next;
}

export function depositToSavingsGoal(
  state: LedgerState,
  goalId: number,
  input: SavingsTransferInput
): { state: LedgerState; movement: Movement; goal: SavingsGoal } {
  const goal = getGoalOrThrow(state, goalId);
  const res = createMovement(state, {
    type: 'savings_deposit',
    amount: input.amount,
    date: input.date,
    account_id: input.account_id || goal.account_id,
    savings_goal_id: goal.id,
    description: normalizeString(input.description) || `Aporte a meta: ${goal.name}`,
    notes: input.notes,
    client_request_id: input.client_request_id,
    allow_duplicate: input.allow_duplicate,
  });
  return {
    state: res.state,
    movement: res.movement,
    goal: hydrateSavingsGoal(res.state, getGoalOrThrow(res.state, goal.id)),
  };
}

export function withdrawFromSavingsGoal(
  state: LedgerState,
  goalId: number,
  input: SavingsTransferInput
): { state: LedgerState; movement: Movement; goal: SavingsGoal } {
  const goal = getGoalOrThrow(state, goalId);
  const res = createMovement(state, {
    type: 'savings_withdrawal',
    amount: input.amount,
    date: input.date,
    account_id: input.account_id || goal.account_id,
    savings_goal_id: goal.id,
    description: normalizeString(input.description) || `Retiro de meta: ${goal.name}`,
    notes: input.notes,
    client_request_id: input.client_request_id,
    allow_duplicate: input.allow_duplicate,
  });
  return {
    state: res.state,
    movement: res.movement,
    goal: hydrateSavingsGoal(res.state, getGoalOrThrow(res.state, goal.id)),
  };
}

/* -------------------------------------------------------------------------- */
/*                                  Budgets                                   */
/* -------------------------------------------------------------------------- */

function getBudgetAlertLevel(percent: number, limitCents: number): BudgetAlertLevel {
  if (limitCents <= 0) return 'ok';
  if (percent >= 100) return 'excedido_100';
  if (percent >= 90) return 'alerta_90';
  if (percent >= 70) return 'alerta_70';
  return 'ok';
}

function buildBudgetAlertMessage(name: string, level: BudgetAlertLevel, percent: number): string {
  const rounded = Math.round(percent);
  if (level === 'excedido_100') return `${name}: superaste el presupuesto (${rounded}%).`;
  if (level === 'alerta_90') return `${name}: estás por alcanzar el límite (${rounded}%).`;
  return `${name}: llevas el ${rounded}% del presupuesto.`;
}

export function getBudgetSummary(
  state: LedgerState,
  yearParam?: number,
  monthParam?: number
): BudgetSummary {
  const range = resolveCycle(state, yearParam, monthParam);
  const monthBudgets = state.budgets.filter(
    (b) => b.year === range.year && b.month === range.month
  );
  const globalRow = monthBudgets.find((b) => b.category_id === null) ?? null;
  const globalLimitCents = globalRow?.amount_cents ?? 0;

  const spentByCategory = new Map<number, number>();
  let totalSpentCents = 0;
  for (const m of state.movements) {
    if (m.type !== 'expense') continue;
    if (m.date < range.start_date || m.date > range.end_date) continue;
    totalSpentCents += m.amount_cents;
    if (m.category_id !== null) {
      spentByCategory.set(m.category_id, (spentByCategory.get(m.category_id) ?? 0) + m.amount_cents);
    }
  }

  const globalPercent =
    globalLimitCents > 0 ? Number(((totalSpentCents / globalLimitCents) * 100).toFixed(1)) : 0;
  const globalAlertLevel = getBudgetAlertLevel(globalPercent, globalLimitCents);

  const alerts: BudgetAlert[] = [];
  if (globalLimitCents > 0 && globalAlertLevel !== 'ok') {
    alerts.push({
      scope: 'global',
      category_id: null,
      name: 'Presupuesto global',
      limit: fromCents(globalLimitCents),
      spent: fromCents(totalSpentCents),
      percent: globalPercent,
      alert_level: globalAlertLevel,
      message: buildBudgetAlertMessage('Presupuesto global', globalAlertLevel, globalPercent),
    });
  }

  const categories: BudgetCategoryItem[] = state.categories
    .filter((c) => !c.is_archived || monthBudgets.some((b) => b.category_id === c.id))
    .map((c) => {
      const bRow = monthBudgets.find((b) => b.category_id === c.id) ?? null;
      const limitCents = bRow?.amount_cents ?? 0;
      const spentCents = spentByCategory.get(c.id) ?? 0;
      const percent = limitCents > 0 ? Number(((spentCents / limitCents) * 100).toFixed(1)) : 0;
      const alertLevel = getBudgetAlertLevel(percent, limitCents);
      if (limitCents > 0 && alertLevel !== 'ok') {
        alerts.push({
          scope: 'category',
          category_id: c.id,
          name: c.name,
          limit: fromCents(limitCents),
          spent: fromCents(spentCents),
          percent,
          alert_level: alertLevel,
          message: buildBudgetAlertMessage(c.name, alertLevel, percent),
        });
      }
      return {
        budget_id: bRow?.id ?? null,
        category_id: c.id,
        category_name: c.name,
        category_color: c.color,
        category_icon: c.icon,
        limit: fromCents(limitCents),
        spent: fromCents(spentCents),
        remaining: fromCents(limitCents - spentCents),
        percent,
        alert_level: alertLevel,
      };
    });

  return {
    year: range.year,
    month: range.month,
    start_date: range.start_date,
    end_date: range.end_date,
    global_budget_id: globalRow?.id ?? null,
    global_limit: fromCents(globalLimitCents),
    total_spent: fromCents(totalSpentCents),
    global_remaining: fromCents(globalLimitCents - totalSpentCents),
    global_percent: globalPercent,
    global_alert_level: globalAlertLevel,
    categories,
    alerts,
  };
}

export function saveBudgets(
  state: LedgerState,
  input: BudgetSaveInput
): { state: LedgerState; summary: BudgetSummary } {
  const { year, month } = assertValidYearMonth(input.year, input.month);
  const next = cloneState(state);
  const ts = nowISO();

  const upsert = (categoryId: number | null, amountCents: number) => {
    const existing = next.budgets.find(
      (b) => b.year === year && b.month === month && b.category_id === categoryId
    );
    if (existing) {
      existing.amount_cents = amountCents;
      existing.updated_at = ts;
    } else {
      next.budgets.push({
        id: ++next.counters.budget,
        year,
        month,
        category_id: categoryId,
        amount_cents: amountCents,
        updated_at: ts,
      });
    }
  };

  if (input.global_limit !== undefined && input.global_limit !== null) {
    upsert(null, assertNonNegativeCents(input.global_limit, 'El presupuesto global'));
  }

  if (Array.isArray(input.items)) {
    for (const item of input.items) {
      const cat = getCategoryOrThrow(next, item.category_id);
      const amountCents = assertNonNegativeCents(item.amount, `Presupuesto de ${cat.name}`);
      upsert(cat.id, amountCents);
    }
  }

  return { state: next, summary: getBudgetSummary(next, year, month) };
}

export function copyBudgetsFromPreviousMonth(
  state: LedgerState,
  year: number,
  month: number
): { state: LedgerState; summary: BudgetSummary; copiedCount: number } {
  const target = assertValidYearMonth(year, month);
  const prev = shiftYearMonth(target.year, target.month, -1);
  const prevRows = state.budgets.filter((b) => b.year === prev.year && b.month === prev.month);
  const next = cloneState(state);
  const ts = nowISO();
  let copiedCount = 0;

  for (const row of prevRows) {
    const existing = next.budgets.find(
      (b) => b.year === target.year && b.month === target.month && b.category_id === row.category_id
    );
    if (existing) {
      existing.amount_cents = row.amount_cents;
      existing.updated_at = ts;
    } else {
      next.budgets.push({
        id: ++next.counters.budget,
        year: target.year,
        month: target.month,
        category_id: row.category_id,
        amount_cents: row.amount_cents,
        updated_at: ts,
      });
    }
    copiedCount++;
  }

  return { state: next, summary: getBudgetSummary(next, target.year, target.month), copiedCount };
}

/* -------------------------------------------------------------------------- */
/*                             Recurring Incomes                              */
/* -------------------------------------------------------------------------- */

function hydrateRecurringIncome(state: LedgerState, row: StoredRecurringIncome): RecurringIncome {
  const acc = state.accounts.find((a) => a.id === row.account_id);
  return {
    id: row.id,
    name: row.name,
    income_type: row.income_type,
    expected_amount: fromCents(row.expected_amount_cents),
    account_id: row.account_id,
    account_name: acc?.name,
    frequency: row.frequency,
    custom_interval_days: row.custom_interval_days,
    day_of_month: row.day_of_month,
    next_due_date: row.next_due_date,
    is_active: row.is_active,
    notes: row.notes,
    created_at: row.created_at,
  };
}

function hydrateRecurringOccurrence(
  state: LedgerState,
  occ: StoredRecurringIncomeOccurrence
): RecurringIncomeOccurrence {
  const rule = state.recurring_incomes.find((r) => r.id === occ.recurring_income_id);
  const acc = rule ? state.accounts.find((a) => a.id === rule.account_id) : undefined;
  return {
    id: occ.id,
    recurring_income_id: occ.recurring_income_id,
    name: rule?.name ?? 'Ingreso recurrente',
    income_type: rule?.income_type ?? DEFAULT_INCOME_TYPES[0],
    account_id: rule?.account_id ?? 0,
    account_name: acc?.name,
    expected_date: occ.expected_date,
    expected_amount: fromCents(occ.expected_amount_cents),
    status: occ.status,
    movement_id: occ.movement_id,
    confirmed_at: occ.confirmed_at,
    frequency: rule?.frequency,
  };
}

function ensureNextRecurringOccurrence(state: LedgerState, rule: StoredRecurringIncome): void {
  if (!rule.is_active) return;
  const exists = state.recurring_income_occurrences.some(
    (o) => o.recurring_income_id === rule.id && o.expected_date === rule.next_due_date
  );
  if (!exists) {
    state.recurring_income_occurrences.push({
      id: ++state.counters.recurring_income_occurrence,
      recurring_income_id: rule.id,
      expected_date: rule.next_due_date,
      expected_amount_cents: rule.expected_amount_cents,
      status: 'pendiente',
      movement_id: null,
      confirmed_at: null,
    });
  }
}

export function listRecurringIncomes(state: LedgerState): RecurringIncome[] {
  return state.recurring_incomes.map((r) => hydrateRecurringIncome(state, r));
}

export function listRecurringOccurrences(
  state: LedgerState,
  yearParam?: number,
  monthParam?: number
): RecurringIncomeOccurrence[] {
  const range = resolveCycle(state, yearParam, monthParam);
  const list = state.recurring_income_occurrences.filter(
    (o) => o.expected_date >= range.start_date && o.expected_date <= range.end_date
  );
  list.sort((a, b) => a.expected_date.localeCompare(b.expected_date));
  return list.map((o) => hydrateRecurringOccurrence(state, o));
}

export function createRecurringIncome(
  state: LedgerState,
  input: RecurringIncomeInput
): { state: LedgerState; recurringIncome: RecurringIncome } {
  const name = assertNonEmpty(input.name, 'El nombre del ingreso recurrente');
  const incomeType = normalizeString(input.income_type) || DEFAULT_INCOME_TYPES[0];
  const expectedCents = assertPositiveCents(input.expected_amount, 'El monto esperado');
  const account = getAccountOrThrow(state, input.account_id, 'La cuenta');
  const frequency = assertEnum(input.frequency, FREQUENCIES, 'La frecuencia');
  const customIntervalDays =
    frequency === 'personalizada'
      ? assertPositiveInt(input.custom_interval_days, 'El intervalo personalizado en días')
      : null;
  const nextDueDate = assertValidDate(input.next_due_date, 'La próxima fecha esperada');
  const dayOfMonth =
    input.day_of_month !== undefined && input.day_of_month !== null
      ? Math.max(1, Math.min(31, Math.trunc(Number(input.day_of_month))))
      : Number(nextDueDate.slice(8, 10));

  const next = cloneState(state);
  const row: StoredRecurringIncome = {
    id: ++next.counters.recurring_income,
    name,
    income_type: incomeType,
    expected_amount_cents: expectedCents,
    account_id: account.id,
    frequency,
    custom_interval_days: customIntervalDays,
    day_of_month: dayOfMonth,
    next_due_date: nextDueDate,
    is_active: input.is_active ?? true,
    notes: normalizeString(input.notes),
    created_at: nowISO(),
  };
  next.recurring_incomes.push(row);
  ensureNextRecurringOccurrence(next, row);
  return { state: next, recurringIncome: hydrateRecurringIncome(next, row) };
}

export function updateRecurringIncome(
  state: LedgerState,
  id: number,
  input: Partial<RecurringIncomeInput>
): { state: LedgerState; recurringIncome: RecurringIncome } {
  const next = cloneState(state);
  const rule = next.recurring_incomes.find((r) => r.id === id);
  if (!rule) {
    throw new LedgerError(404, 'NOT_FOUND', 'El ingreso recurrente no fue encontrado.');
  }

  if (input.name !== undefined) rule.name = assertNonEmpty(input.name, 'El nombre');
  if (input.income_type !== undefined) rule.income_type = normalizeString(input.income_type) || rule.income_type;
  if (input.expected_amount !== undefined) {
    rule.expected_amount_cents = assertPositiveCents(input.expected_amount, 'El monto esperado');
  }
  if (input.account_id !== undefined) rule.account_id = getAccountOrThrow(next, input.account_id).id;
  if (input.frequency !== undefined) {
    rule.frequency = assertEnum(input.frequency, FREQUENCIES, 'La frecuencia');
  }
  if (rule.frequency === 'personalizada') {
    rule.custom_interval_days = assertPositiveInt(
      input.custom_interval_days ?? rule.custom_interval_days,
      'El intervalo personalizado en días'
    );
  } else {
    rule.custom_interval_days = null;
  }
  if (input.day_of_month !== undefined) {
    rule.day_of_month =
      input.day_of_month === null
        ? null
        : Math.max(1, Math.min(31, Math.trunc(Number(input.day_of_month))));
  }
  if (input.next_due_date !== undefined) {
    rule.next_due_date = assertValidDate(input.next_due_date, 'La próxima fecha');
  }
  if (input.is_active !== undefined) rule.is_active = Boolean(input.is_active);
  if (input.notes !== undefined) rule.notes = normalizeString(input.notes);

  return { state: next, recurringIncome: hydrateRecurringIncome(next, rule) };
}

export function deleteRecurringIncome(state: LedgerState, id: number): LedgerState {
  const rule = state.recurring_incomes.find((r) => r.id === id);
  if (!rule) {
    throw new LedgerError(404, 'NOT_FOUND', 'El ingreso recurrente no fue encontrado.');
  }
  const next = cloneState(state);
  next.recurring_incomes = next.recurring_incomes.filter((r) => r.id !== id);
  next.recurring_income_occurrences = next.recurring_income_occurrences.filter(
    (o) => o.recurring_income_id !== id
  );
  return next;
}

export function confirmRecurringOccurrence(
  state: LedgerState,
  occurrenceId: number,
  input: OccurrenceConfirmInput = {}
): { state: LedgerState; occurrence: RecurringIncomeOccurrence; movement: Movement } {
  const occRef = state.recurring_income_occurrences.find((o) => o.id === occurrenceId);
  if (!occRef) {
    throw new LedgerError(404, 'NOT_FOUND', 'La ocurrencia no fue encontrada.');
  }
  if (occRef.status === 'confirmado') {
    throw new LedgerError(409, 'ALREADY_CONFIRMED', 'Este ingreso ya fue confirmado.');
  }
  const ruleRef = state.recurring_incomes.find((r) => r.id === occRef.recurring_income_id);
  if (!ruleRef) {
    throw new LedgerError(404, 'NOT_FOUND', 'La regla de ingreso recurrente no fue encontrada.');
  }

  const amount = input.amount !== undefined ? input.amount : fromCents(occRef.expected_amount_cents);
  const date = input.date ?? occRef.expected_date;
  const accountId = input.account_id ?? ruleRef.account_id;

  const created = createMovement(state, {
    type: 'income',
    amount,
    date,
    account_id: accountId,
    income_type: ruleRef.income_type,
    description: ruleRef.name,
    notes: input.notes ?? ruleRef.notes,
    client_request_id: `rec-occ-${occRef.id}`,
    allow_duplicate: true,
  });

  const next = created.state;
  const occ = next.recurring_income_occurrences.find((o) => o.id === occurrenceId)!;
  const rule = next.recurring_incomes.find((r) => r.id === occRef.recurring_income_id)!;
  occ.status = 'confirmado';
  occ.movement_id = created.movement.id;
  occ.confirmed_at = nowISO();

  const nextDate = advanceOccurrenceDate(occ.expected_date, rule.frequency, {
    customIntervalDays: rule.custom_interval_days,
    anchorDay: rule.day_of_month,
    anchorMonth: Number(rule.next_due_date.slice(5, 7)),
  });
  if (nextDate > rule.next_due_date || occ.expected_date === rule.next_due_date) {
    rule.next_due_date = nextDate;
  }
  ensureNextRecurringOccurrence(next, rule);

  return {
    state: next,
    occurrence: hydrateRecurringOccurrence(next, occ),
    movement: created.movement,
  };
}

export function skipRecurringOccurrence(
  state: LedgerState,
  occurrenceId: number
): { state: LedgerState; occurrence: RecurringIncomeOccurrence } {
  const next = cloneState(state);
  const occ = next.recurring_income_occurrences.find((o) => o.id === occurrenceId);
  if (!occ) {
    throw new LedgerError(404, 'NOT_FOUND', 'La ocurrencia no fue encontrada.');
  }
  if (occ.status === 'confirmado') {
    throw new LedgerError(409, 'ALREADY_CONFIRMED', 'Primero deshaz la confirmación.');
  }
  occ.status = 'omitido';
  const rule = next.recurring_incomes.find((r) => r.id === occ.recurring_income_id);
  if (rule) {
    const nextDate = advanceOccurrenceDate(occ.expected_date, rule.frequency, {
      customIntervalDays: rule.custom_interval_days,
      anchorDay: rule.day_of_month,
    });
    if (occ.expected_date === rule.next_due_date) {
      rule.next_due_date = nextDate;
    }
    ensureNextRecurringOccurrence(next, rule);
  }
  return { state: next, occurrence: hydrateRecurringOccurrence(next, occ) };
}

export function undoRecurringOccurrence(
  state: LedgerState,
  occurrenceId: number
): { state: LedgerState; occurrence: RecurringIncomeOccurrence } {
  const next = cloneState(state);
  const occ = next.recurring_income_occurrences.find((o) => o.id === occurrenceId);
  if (!occ) {
    throw new LedgerError(404, 'NOT_FOUND', 'La ocurrencia no fue encontrada.');
  }
  const movIdToDelete = occ.movement_id;

  // CRITICAL: Revert occurrence status & clear movement_id BEFORE deleting movement
  occ.status = 'pendiente';
  occ.movement_id = null;
  occ.confirmed_at = null;

  if (movIdToDelete !== null) {
    next.movements = next.movements.filter(
      (m) => m.id !== movIdToDelete && m.parent_movement_id !== movIdToDelete
    );
  }

  return { state: next, occurrence: hydrateRecurringOccurrence(next, occ) };
}

/* -------------------------------------------------------------------------- */
/*                               Fixed Payments                               */
/* -------------------------------------------------------------------------- */

function hydrateFixedPayment(state: LedgerState, row: StoredFixedPayment): FixedPayment {
  const cat = row.category_id ? state.categories.find((c) => c.id === row.category_id) : null;
  const acc = state.accounts.find((a) => a.id === row.account_id);
  return {
    id: row.id,
    name: row.name,
    category_id: row.category_id,
    category_name: cat?.name ?? null,
    category_color: cat?.color ?? null,
    account_id: row.account_id,
    account_name: acc?.name,
    amount: fromCents(row.amount_cents),
    frequency: row.frequency,
    custom_interval_days: row.custom_interval_days,
    due_day: row.due_day,
    next_due_date: row.next_due_date,
    reminder_days: row.reminder_days,
    is_active: row.is_active,
    notes: row.notes,
    created_at: row.created_at,
  };
}

function hydrateFixedOccurrence(
  state: LedgerState,
  occ: StoredFixedPaymentOccurrence,
  todayIso: string
): FixedPaymentOccurrence {
  const rule = state.fixed_payments.find((f) => f.id === occ.fixed_payment_id);
  const cat = rule?.category_id ? state.categories.find((c) => c.id === rule.category_id) : null;
  const acc = rule ? state.accounts.find((a) => a.id === rule.account_id) : null;
  const daysUntil = diffDays(todayIso, occ.due_date);
  let displayStatus: FixedDisplayStatus = occ.status;
  if (occ.status === 'pendiente' && occ.due_date < todayIso) {
    displayStatus = 'vencido';
  }
  const reminderDays = rule?.reminder_days ?? 3;
  const isDueSoon = occ.status === 'pendiente' && daysUntil >= 0 && daysUntil <= reminderDays;

  return {
    id: occ.id,
    fixed_payment_id: occ.fixed_payment_id,
    name: rule?.name ?? 'Pago fijo',
    category_id: rule?.category_id ?? null,
    category_name: cat?.name ?? null,
    category_color: cat?.color ?? null,
    account_id: rule?.account_id ?? 0,
    account_name: acc?.name,
    due_date: occ.due_date,
    expected_amount: fromCents(occ.expected_amount_cents),
    status: occ.status,
    display_status: displayStatus,
    is_due_soon: isDueSoon,
    days_until_due: daysUntil,
    movement_id: occ.movement_id,
    paid_at: occ.paid_at,
    frequency: rule?.frequency,
  };
}

function ensureNextFixedOccurrence(state: LedgerState, rule: StoredFixedPayment): void {
  if (!rule.is_active) return;
  const exists = state.fixed_payment_occurrences.some(
    (o) => o.fixed_payment_id === rule.id && o.due_date === rule.next_due_date
  );
  if (!exists) {
    state.fixed_payment_occurrences.push({
      id: ++state.counters.fixed_payment_occurrence,
      fixed_payment_id: rule.id,
      due_date: rule.next_due_date,
      expected_amount_cents: rule.amount_cents,
      status: 'pendiente',
      movement_id: null,
      paid_at: null,
    });
  }
}

export function listFixedPayments(state: LedgerState): FixedPayment[] {
  return state.fixed_payments.map((f) => hydrateFixedPayment(state, f));
}

export function listFixedOccurrences(
  state: LedgerState,
  yearParam?: number,
  monthParam?: number,
  todayOverride?: string
): { occurrences: FixedPaymentOccurrence[]; alerts: FixedPaymentAlerts } {
  const todayIso = todayOverride ?? todayISODate();
  const range = resolveCycle(state, yearParam, monthParam);
  const allHydrated = state.fixed_payment_occurrences.map((o) =>
    hydrateFixedOccurrence(state, o, todayIso)
  );
  const cycleOccurrences = allHydrated
    .filter((o) => o.due_date >= range.start_date && o.due_date <= range.end_date)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  let overdueCount = 0;
  let overdueTotalCents = 0;
  let dueSoonCount = 0;
  let dueSoonTotalCents = 0;
  let pendingMonthTotalCents = 0;

  for (const o of allHydrated) {
    if (o.display_status === 'vencido') {
      overdueCount++;
      overdueTotalCents += toCents(o.expected_amount);
    } else if (o.is_due_soon) {
      dueSoonCount++;
      dueSoonTotalCents += toCents(o.expected_amount);
    }
  }
  for (const o of cycleOccurrences) {
    if (o.status === 'pendiente') {
      pendingMonthTotalCents += toCents(o.expected_amount);
    }
  }

  return {
    occurrences: cycleOccurrences,
    alerts: {
      overdue_count: overdueCount,
      overdue_total: fromCents(overdueTotalCents),
      due_soon_count: dueSoonCount,
      due_soon_total: fromCents(dueSoonTotalCents),
      pending_month_total: fromCents(pendingMonthTotalCents),
    },
  };
}

export function createFixedPayment(
  state: LedgerState,
  input: FixedPaymentInput
): { state: LedgerState; fixedPayment: FixedPayment } {
  const name = assertNonEmpty(input.name, 'El nombre del pago fijo');
  const amountCents = assertPositiveCents(input.amount, 'El monto del pago fijo');
  const account = getAccountOrThrow(state, input.account_id, 'La cuenta');
  const categoryId = input.category_id ? getCategoryOrThrow(state, input.category_id).id : null;
  const frequency = assertEnum(input.frequency, FREQUENCIES, 'La frecuencia');
  const customIntervalDays =
    frequency === 'personalizada'
      ? assertPositiveInt(input.custom_interval_days, 'El intervalo personalizado en días')
      : null;
  const nextDueDate = assertValidDate(input.next_due_date, 'La próxima fecha de vencimiento');
  const dueDay =
    input.due_day !== undefined && input.due_day !== null
      ? Math.max(1, Math.min(31, Math.trunc(Number(input.due_day))))
      : Number(nextDueDate.slice(8, 10));
  const reminderDays = Math.max(0, Math.min(30, Math.trunc(Number(input.reminder_days ?? 3))));

  const next = cloneState(state);
  const row: StoredFixedPayment = {
    id: ++next.counters.fixed_payment,
    name,
    category_id: categoryId,
    account_id: account.id,
    amount_cents: amountCents,
    frequency,
    custom_interval_days: customIntervalDays,
    due_day: dueDay,
    next_due_date: nextDueDate,
    reminder_days: reminderDays,
    is_active: input.is_active ?? true,
    notes: normalizeString(input.notes),
    created_at: nowISO(),
  };
  next.fixed_payments.push(row);
  ensureNextFixedOccurrence(next, row);
  return { state: next, fixedPayment: hydrateFixedPayment(next, row) };
}

export function updateFixedPayment(
  state: LedgerState,
  id: number,
  input: Partial<FixedPaymentInput>
): { state: LedgerState; fixedPayment: FixedPayment } {
  const next = cloneState(state);
  const rule = next.fixed_payments.find((f) => f.id === id);
  if (!rule) {
    throw new LedgerError(404, 'NOT_FOUND', 'El pago fijo no fue encontrado.');
  }

  if (input.name !== undefined) rule.name = assertNonEmpty(input.name, 'El nombre');
  if (input.amount !== undefined) rule.amount_cents = assertPositiveCents(input.amount, 'El monto');
  if (input.account_id !== undefined) rule.account_id = getAccountOrThrow(next, input.account_id).id;
  if (input.category_id !== undefined) {
    rule.category_id = input.category_id ? getCategoryOrThrow(next, input.category_id).id : null;
  }
  if (input.frequency !== undefined) {
    rule.frequency = assertEnum(input.frequency, FREQUENCIES, 'La frecuencia');
  }
  if (rule.frequency === 'personalizada') {
    rule.custom_interval_days = assertPositiveInt(
      input.custom_interval_days ?? rule.custom_interval_days,
      'El intervalo personalizado en días'
    );
  } else {
    rule.custom_interval_days = null;
  }
  if (input.due_day !== undefined) {
    rule.due_day =
      input.due_day === null
        ? null
        : Math.max(1, Math.min(31, Math.trunc(Number(input.due_day))));
  }
  if (input.next_due_date !== undefined) {
    rule.next_due_date = assertValidDate(input.next_due_date, 'La próxima fecha');
  }
  if (input.reminder_days !== undefined) {
    rule.reminder_days = Math.max(0, Math.min(30, Math.trunc(Number(input.reminder_days))));
  }
  if (input.is_active !== undefined) rule.is_active = Boolean(input.is_active);
  if (input.notes !== undefined) rule.notes = normalizeString(input.notes);

  return { state: next, fixedPayment: hydrateFixedPayment(next, rule) };
}

export function deleteFixedPayment(state: LedgerState, id: number): LedgerState {
  const rule = state.fixed_payments.find((f) => f.id === id);
  if (!rule) {
    throw new LedgerError(404, 'NOT_FOUND', 'El pago fijo no fue encontrado.');
  }
  const next = cloneState(state);
  next.fixed_payments = next.fixed_payments.filter((f) => f.id !== id);
  next.fixed_payment_occurrences = next.fixed_payment_occurrences.filter(
    (o) => o.fixed_payment_id !== id
  );
  return next;
}

export function confirmFixedOccurrence(
  state: LedgerState,
  occurrenceId: number,
  input: OccurrenceConfirmInput = {},
  todayOverride?: string
): { state: LedgerState; occurrence: FixedPaymentOccurrence; movement: Movement } {
  const occRef = state.fixed_payment_occurrences.find((o) => o.id === occurrenceId);
  if (!occRef) {
    throw new LedgerError(404, 'NOT_FOUND', 'La ocurrencia de pago fijo no fue encontrada.');
  }
  if (occRef.status === 'pagado') {
    throw new LedgerError(409, 'ALREADY_PAID', 'Este pago fijo ya fue marcado como pagado.');
  }
  const ruleRef = state.fixed_payments.find((f) => f.id === occRef.fixed_payment_id);
  if (!ruleRef) {
    throw new LedgerError(404, 'NOT_FOUND', 'La regla de pago fijo no fue encontrada.');
  }

  const amount = input.amount !== undefined ? input.amount : fromCents(occRef.expected_amount_cents);
  const date = input.date ?? occRef.due_date;
  const accountId = input.account_id ?? ruleRef.account_id;

  const created = createMovement(state, {
    type: 'expense',
    amount,
    date,
    account_id: accountId,
    category_id: ruleRef.category_id,
    description: ruleRef.name,
    notes: input.notes ?? ruleRef.notes,
    client_request_id: `fix-occ-${occRef.id}`,
    allow_duplicate: true,
  });

  const next = created.state;
  const occ = next.fixed_payment_occurrences.find((o) => o.id === occurrenceId)!;
  const rule = next.fixed_payments.find((f) => f.id === occRef.fixed_payment_id)!;
  occ.status = 'pagado';
  occ.movement_id = created.movement.id;
  occ.paid_at = nowISO();

  const nextDate = advanceOccurrenceDate(occ.due_date, rule.frequency, {
    customIntervalDays: rule.custom_interval_days,
    anchorDay: rule.due_day,
    anchorMonth: Number(rule.next_due_date.slice(5, 7)),
  });
  if (nextDate > rule.next_due_date || occ.due_date === rule.next_due_date) {
    rule.next_due_date = nextDate;
  }
  ensureNextFixedOccurrence(next, rule);

  return {
    state: next,
    occurrence: hydrateFixedOccurrence(next, occ, todayOverride ?? todayISODate()),
    movement: created.movement,
  };
}

export function skipFixedOccurrence(
  state: LedgerState,
  occurrenceId: number,
  todayOverride?: string
): { state: LedgerState; occurrence: FixedPaymentOccurrence } {
  const next = cloneState(state);
  const occ = next.fixed_payment_occurrences.find((o) => o.id === occurrenceId);
  if (!occ) {
    throw new LedgerError(404, 'NOT_FOUND', 'La ocurrencia de pago fijo no fue encontrada.');
  }
  if (occ.status === 'pagado') {
    throw new LedgerError(409, 'ALREADY_PAID', 'Primero deshaz el pago registrado.');
  }
  occ.status = 'omitido';
  const rule = next.fixed_payments.find((f) => f.id === occ.fixed_payment_id);
  if (rule) {
    const nextDate = advanceOccurrenceDate(occ.due_date, rule.frequency, {
      customIntervalDays: rule.custom_interval_days,
      anchorDay: rule.due_day,
    });
    if (occ.due_date === rule.next_due_date) {
      rule.next_due_date = nextDate;
    }
    ensureNextFixedOccurrence(next, rule);
  }
  return {
    state: next,
    occurrence: hydrateFixedOccurrence(next, occ, todayOverride ?? todayISODate()),
  };
}

export function undoFixedOccurrence(
  state: LedgerState,
  occurrenceId: number,
  todayOverride?: string
): { state: LedgerState; occurrence: FixedPaymentOccurrence } {
  const next = cloneState(state);
  const occ = next.fixed_payment_occurrences.find((o) => o.id === occurrenceId);
  if (!occ) {
    throw new LedgerError(404, 'NOT_FOUND', 'La ocurrencia de pago fijo no fue encontrada.');
  }
  const movIdToDelete = occ.movement_id;

  // CRITICAL: Revert occurrence status & clear movement_id BEFORE deleting movement
  occ.status = 'pendiente';
  occ.movement_id = null;
  occ.paid_at = null;

  if (movIdToDelete !== null) {
    next.movements = next.movements.filter(
      (m) => m.id !== movIdToDelete && m.parent_movement_id !== movIdToDelete
    );
  }

  return {
    state: next,
    occurrence: hydrateFixedOccurrence(next, occ, todayOverride ?? todayISODate()),
  };
}

/* -------------------------------------------------------------------------- */
/*                                 Dashboard                                  */
/* -------------------------------------------------------------------------- */

function getDebtTotalRemainingAsOfCents(state: LedgerState, maxDate: string): number {
  let total = 0;
  for (const debt of state.debts) {
    if (debt.start_date > maxDate) continue;
    let paidPrincipal = debt.initial_paid_cents;
    for (const m of state.movements) {
      if (m.type === 'debt_payment' && m.debt_id === debt.id && m.date <= maxDate) {
        paidPrincipal += m.principal_cents;
      }
    }
    total += Math.max(0, debt.original_amount_cents - paidPrincipal);
  }
  return total;
}

function getLiquidityAsOfCents(state: LedgerState, maxDate?: string): {
  available: number;
  savings: number;
  total: number;
} {
  let available = 0;
  let savings = 0;
  let total = 0;
  for (const acc of state.accounts) {
    if (acc.is_archived) continue;
    const bal = computeAccountBalancesCents(state, acc.id, maxDate ? { maxDate } : undefined);
    available += bal.available_cents;
    savings += bal.savings_held_cents;
    total += bal.total_bank_cents;
  }
  return { available, savings, total };
}

export function getDashboardData(
  state: LedgerState,
  yearParam?: number,
  monthParam?: number,
  todayOverride?: string
): DashboardData {
  const todayIso = todayOverride ?? todayISODate();
  const period = resolveCycle(state, yearParam, monthParam);
  const liq = getLiquidityAsOfCents(state);
  const debtsRes = listDebts(state);
  const totalDebtCents = toCents(debtsRes.summary.total_remaining);

  let monthIncomeCents = 0;
  let monthExpenseCents = 0;
  let monthDebtPaymentsCents = 0;
  let monthSavingsDepositsCents = 0;
  let monthSavingsWithdrawalsCents = 0;
  const catTotals = new Map<number | null, number>();

  for (const m of state.movements) {
    if (m.date < period.start_date || m.date > period.end_date) continue;
    if (m.type === 'income') monthIncomeCents += m.amount_cents;
    else if (m.type === 'expense') {
      monthExpenseCents += m.amount_cents;
      catTotals.set(m.category_id, (catTotals.get(m.category_id) ?? 0) + m.amount_cents);
    } else if (m.type === 'debt_payment') monthDebtPaymentsCents += m.amount_cents;
    else if (m.type === 'savings_deposit') monthSavingsDepositsCents += m.amount_cents;
    else if (m.type === 'savings_withdrawal') monthSavingsWithdrawalsCents += m.amount_cents;
  }

  const monthBalanceCents = monthIncomeCents - monthExpenseCents;
  const savingsRate =
    monthIncomeCents > 0
      ? Number(((monthBalanceCents / monthIncomeCents) * 100).toFixed(1))
      : 0;

  // 6-month series
  const incomeVsExpense6m = [];
  const netWorthEvolution6m = [];
  for (let delta = -5; delta <= 0; delta++) {
    const ym = shiftYearMonth(period.year, period.month, delta);
    const r = getCycleRange(ym.year, ym.month, state.profile.cycle_start_day || 1);
    let inc = 0;
    let exp = 0;
    for (const m of state.movements) {
      if (m.date < r.start_date || m.date > r.end_date) continue;
      if (m.type === 'income') inc += m.amount_cents;
      else if (m.type === 'expense') exp += m.amount_cents;
    }
    const label = `${getMonthNameES(ym.month, true)} ${String(ym.year).slice(-2)}`;
    incomeVsExpense6m.push({
      label,
      year: ym.year,
      month: ym.month,
      income: fromCents(inc),
      expense: fromCents(exp),
      balance: fromCents(inc - exp),
    });

    const histLiq = getLiquidityAsOfCents(state, r.end_date);
    const histDebt = getDebtTotalRemainingAsOfCents(state, r.end_date);
    netWorthEvolution6m.push({
      label,
      liquidity: fromCents(histLiq.total),
      debt: fromCents(histDebt),
      net_worth: fromCents(histLiq.total - histDebt),
    });
  }

  const expenseByCategory = Array.from(catTotals.entries())
    .map(([catId, amountCents]) => {
      const cat = catId !== null ? state.categories.find((c) => c.id === catId) : null;
      return {
        category_id: catId,
        name: cat?.name ?? 'Sin categoría',
        color: cat?.color ?? '#B8A8D8',
        amount: fromCents(amountCents),
        percent:
          monthExpenseCents > 0
            ? Number(((amountCents / monthExpenseCents) * 100).toFixed(1))
            : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const budgetSummary = getBudgetSummary(state, period.year, period.month);
  const budgetVsActual = budgetSummary.categories
    .filter((c) => c.limit > 0 || c.spent > 0)
    .map((c) => ({
      category_id: c.category_id,
      name: c.category_name,
      budget: c.limit,
      actual: c.spent,
      percent: c.percent,
      alert_level: c.alert_level,
    }));

  const balancesByAccount = listAccounts(state).map((a) => ({
    account_id: a.id,
    name: a.name,
    color: a.color,
    available: a.available_balance,
    savings_held: a.savings_held,
    total: a.total_bank_balance,
  }));

  const upcomingFixed = state.fixed_payment_occurrences
    .filter((o) => o.status === 'pendiente')
    .map((o) => hydrateFixedOccurrence(state, o, todayIso))
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 6);

  const pendingRecurring = state.recurring_income_occurrences
    .filter((o) => o.status === 'pendiente')
    .map((o) => hydrateRecurringOccurrence(state, o))
    .sort((a, b) => a.expected_date.localeCompare(b.expected_date))
    .slice(0, 6);

  const recentMovements = listMovements(state, { limit: 8, offset: 0 }).movements;

  return {
    period,
    kpis: {
      total_liquidity: fromCents(liq.total),
      total_available: fromCents(liq.available),
      total_savings: fromCents(liq.savings),
      month_income: fromCents(monthIncomeCents),
      month_expense: fromCents(monthExpenseCents),
      month_balance: fromCents(monthBalanceCents),
      total_debt: fromCents(totalDebtCents),
      net_worth: fromCents(liq.total - totalDebtCents),
      month_debt_payments: fromCents(monthDebtPaymentsCents),
      month_savings_deposits: fromCents(monthSavingsDepositsCents),
      month_savings_withdrawals: fromCents(monthSavingsWithdrawalsCents),
      savings_rate: savingsRate,
    },
    charts: {
      income_vs_expense_6m: incomeVsExpense6m,
      expense_by_category: expenseByCategory,
      net_worth_evolution_6m: netWorthEvolution6m,
      budget_vs_actual: budgetVsActual,
      balances_by_account: balancesByAccount,
    },
    upcoming_fixed: upcomingFixed,
    pending_recurring: pendingRecurring,
    budget_alerts: budgetSummary.alerts,
    recent_movements: recentMovements,
  };
}

/* -------------------------------------------------------------------------- */
/*                    Month-End Close & Bank Reconciliation                   */
/* -------------------------------------------------------------------------- */

function computeCycleTotalsCents(state: LedgerState, range: CycleRange) {
  let openingAvailable = 0;
  let openingSavings = 0;
  let openingTotal = 0;
  let endingAvailable = 0;
  let endingSavings = 0;
  let endingTotal = 0;

  for (const acc of state.accounts) {
    const op = computeAccountBalancesCents(state, acc.id, { beforeDate: range.start_date });
    openingAvailable += op.available_cents;
    openingSavings += op.savings_held_cents;
    openingTotal += op.total_bank_cents;

    const ed = computeAccountBalancesCents(state, acc.id, { maxDate: range.end_date });
    endingAvailable += ed.available_cents;
    endingSavings += ed.savings_held_cents;
    endingTotal += ed.total_bank_cents;
  }

  let totalIncome = 0;
  let totalExpense = 0;
  let totalTransfers = 0;
  let totalDebtPayments = 0;
  let totalSavingsDeposits = 0;
  let totalSavingsWithdrawals = 0;

  for (const m of state.movements) {
    if (m.date < range.start_date || m.date > range.end_date) continue;
    switch (m.type) {
      case 'income':
        totalIncome += m.amount_cents;
        break;
      case 'expense':
        totalExpense += m.amount_cents;
        break;
      case 'transfer':
        totalTransfers += m.amount_cents;
        break;
      case 'debt_payment':
        totalDebtPayments += m.amount_cents;
        break;
      case 'savings_deposit':
        totalSavingsDeposits += m.amount_cents;
        break;
      case 'savings_withdrawal':
        totalSavingsWithdrawals += m.amount_cents;
        break;
    }
  }

  return {
    opening_available_cents: openingAvailable,
    opening_savings_cents: openingSavings,
    opening_total_cents: openingTotal,
    total_income_cents: totalIncome,
    total_expense_cents: totalExpense,
    total_transfers_cents: totalTransfers,
    total_debt_payments_cents: totalDebtPayments,
    total_savings_deposits_cents: totalSavingsDeposits,
    total_savings_withdrawals_cents: totalSavingsWithdrawals,
    ending_available_cents: endingAvailable,
    ending_savings_cents: endingSavings,
    ending_total_cents: endingTotal,
  };
}

function hydrateClosureSnapshot(s: StoredMonthClosure): MonthClosureSnapshot {
  return {
    id: s.id,
    year: s.year,
    month: s.month,
    start_date: s.start_date,
    end_date: s.end_date,
    opening_balance: fromCents(s.opening_balance_cents),
    total_income: fromCents(s.total_income_cents),
    total_expense: fromCents(s.total_expense_cents),
    total_debt_payments: fromCents(s.total_debt_payments_cents),
    total_savings_deposits: fromCents(s.total_savings_deposits_cents),
    total_savings_withdrawals: fromCents(s.total_savings_withdrawals_cents),
    ending_available: fromCents(s.ending_available_cents),
    ending_savings: fromCents(s.ending_savings_cents),
    ending_total: fromCents(s.ending_total_cents),
    notes: s.notes,
    closed_at: s.closed_at,
  };
}

export function getMonthClosureView(
  state: LedgerState,
  yearParam?: number,
  monthParam?: number
): MonthClosureView {
  const period = resolveCycle(state, yearParam, monthParam);
  const totals = computeCycleTotalsCents(state, period);
  const budget = getBudgetSummary(state, period.year, period.month);
  const snapRow = state.month_closures.find(
    (c) => c.year === period.year && c.month === period.month
  );

  const reconciliations: AccountReconciliation[] = state.accounts
    .filter((a) => !a.is_archived)
    .map((acc) => {
      const calc = computeAccountBalancesCents(state, acc.id, { maxDate: period.end_date });
      const rec = state.account_reconciliations.find(
        (r) => r.year === period.year && r.month === period.month && r.account_id === acc.id
      );
      const bankRealCents = rec?.bank_real_balance_cents ?? null;
      const discrepancyCents =
        bankRealCents !== null ? bankRealCents - calc.total_bank_cents : null;
      return {
        id: rec?.id ?? null,
        account_id: acc.id,
        account_name: acc.name,
        account_type: acc.type,
        account_color: acc.color,
        calculated_available: fromCents(calc.available_cents),
        calculated_savings_held: fromCents(calc.savings_held_cents),
        calculated_total_balance: fromCents(calc.total_bank_cents),
        bank_real_balance: bankRealCents !== null ? fromCents(bankRealCents) : null,
        discrepancy: discrepancyCents !== null ? fromCents(discrepancyCents) : null,
        notes: rec?.notes ?? '',
        reconciled_at: rec?.reconciled_at ?? null,
      };
    });

  return {
    period,
    is_closed: Boolean(snapRow),
    snapshot: snapRow ? hydrateClosureSnapshot(snapRow) : null,
    live: {
      opening_available: fromCents(totals.opening_available_cents),
      opening_savings: fromCents(totals.opening_savings_cents),
      opening_total: fromCents(totals.opening_total_cents),
      total_income: fromCents(totals.total_income_cents),
      total_expense: fromCents(totals.total_expense_cents),
      total_transfers: fromCents(totals.total_transfers_cents),
      total_debt_payments: fromCents(totals.total_debt_payments_cents),
      total_savings_deposits: fromCents(totals.total_savings_deposits_cents),
      total_savings_withdrawals: fromCents(totals.total_savings_withdrawals_cents),
      ending_available: fromCents(totals.ending_available_cents),
      ending_savings: fromCents(totals.ending_savings_cents),
      ending_total: fromCents(totals.ending_total_cents),
      budget_limit: budget.global_limit,
      budget_spent: budget.total_spent,
      budget_variance: fromCents(toCents(budget.global_limit) - toCents(budget.total_spent)),
    },
    reconciliations,
  };
}

export function closeMonth(
  state: LedgerState,
  year: number,
  month: number,
  notes = ''
): { state: LedgerState; view: MonthClosureView } {
  const period = resolveCycle(state, year, month);
  const totals = computeCycleTotalsCents(state, period);
  const next = cloneState(state);
  const ts = nowISO();

  const existing = next.month_closures.find(
    (c) => c.year === period.year && c.month === period.month
  );
  const payload: StoredMonthClosure = {
    id: existing ? existing.id : ++next.counters.month_closure,
    year: period.year,
    month: period.month,
    start_date: period.start_date,
    end_date: period.end_date,
    opening_balance_cents: totals.opening_total_cents,
    total_income_cents: totals.total_income_cents,
    total_expense_cents: totals.total_expense_cents,
    total_debt_payments_cents: totals.total_debt_payments_cents,
    total_savings_deposits_cents: totals.total_savings_deposits_cents,
    total_savings_withdrawals_cents: totals.total_savings_withdrawals_cents,
    ending_available_cents: totals.ending_available_cents,
    ending_savings_cents: totals.ending_savings_cents,
    ending_total_cents: totals.ending_total_cents,
    notes: normalizeString(notes),
    closed_at: ts,
  };

  if (existing) {
    Object.assign(existing, payload);
  } else {
    next.month_closures.push(payload);
  }
  return { state: next, view: getMonthClosureView(next, period.year, period.month) };
}

export function saveAccountReconciliation(
  state: LedgerState,
  input: {
    year: number;
    month: number;
    account_id: number;
    bank_real_balance: number | null;
    notes?: string;
  }
): { state: LedgerState; view: MonthClosureView } {
  const period = resolveCycle(state, input.year, input.month);
  const acc = getAccountOrThrow(state, input.account_id);
  const calc = computeAccountBalancesCents(state, acc.id, { maxDate: period.end_date });
  const bankRealCents =
    input.bank_real_balance !== null && input.bank_real_balance !== undefined
      ? assertSignedCents(input.bank_real_balance, 'El saldo real del banco')
      : null;
  const discrepancyCents =
    bankRealCents !== null ? bankRealCents - calc.total_bank_cents : null;

  const next = cloneState(state);
  const ts = nowISO();
  const existing = next.account_reconciliations.find(
    (r) => r.year === period.year && r.month === period.month && r.account_id === acc.id
  );
  if (existing) {
    existing.calculated_available_cents = calc.available_cents;
    existing.calculated_savings_held_cents = calc.savings_held_cents;
    existing.calculated_total_cents = calc.total_bank_cents;
    existing.bank_real_balance_cents = bankRealCents;
    existing.discrepancy_cents = discrepancyCents;
    existing.notes = normalizeString(input.notes ?? existing.notes);
    existing.reconciled_at = ts;
  } else {
    next.account_reconciliations.push({
      id: ++next.counters.account_reconciliation,
      year: period.year,
      month: period.month,
      account_id: acc.id,
      calculated_available_cents: calc.available_cents,
      calculated_savings_held_cents: calc.savings_held_cents,
      calculated_total_cents: calc.total_bank_cents,
      bank_real_balance_cents: bankRealCents,
      discrepancy_cents: discrepancyCents,
      notes: normalizeString(input.notes),
      reconciled_at: ts,
    });
  }

  return { state: next, view: getMonthClosureView(next, period.year, period.month) };
}

export function listMonthClosures(state: LedgerState): MonthClosureSnapshot[] {
  return [...state.month_closures]
    .sort((a, b) => (b.year !== a.year ? b.year - a.year : b.month - a.month))
    .map(hydrateClosureSnapshot);
}

/* -------------------------------------------------------------------------- */
/*                                  Reports                                   */
/* -------------------------------------------------------------------------- */

function summarizePeriodMovements(state: LedgerState, range: CycleRange) {
  let income = 0;
  let expense = 0;
  let debtPayments = 0;
  let savingsDeposits = 0;
  let savingsWithdrawals = 0;
  let transfers = 0;
  let fees4x1000 = 0;
  const catMap = new Map<number | null, { amount: number; count: number }>();
  const incMap = new Map<string, { amount: number; count: number }>();
  const methodMap = new Map<string, { amount: number; count: number }>();

  for (const m of state.movements) {
    if (m.date < range.start_date || m.date > range.end_date) continue;
    if (m.type === 'income') {
      income += m.amount_cents;
      const t = m.income_type || 'Otros';
      const prev = incMap.get(t) ?? { amount: 0, count: 0 };
      incMap.set(t, { amount: prev.amount + m.amount_cents, count: prev.count + 1 });
    } else if (m.type === 'expense') {
      expense += m.amount_cents;
      if (m.is_system_linked) fees4x1000 += m.amount_cents;
      const prevC = catMap.get(m.category_id) ?? { amount: 0, count: 0 };
      catMap.set(m.category_id, { amount: prevC.amount + m.amount_cents, count: prevC.count + 1 });
      const meth = m.payment_method || 'Sin especificar';
      const prevM = methodMap.get(meth) ?? { amount: 0, count: 0 };
      methodMap.set(meth, { amount: prevM.amount + m.amount_cents, count: prevM.count + 1 });
    } else if (m.type === 'debt_payment') {
      debtPayments += m.amount_cents;
    } else if (m.type === 'savings_deposit') {
      savingsDeposits += m.amount_cents;
    } else if (m.type === 'savings_withdrawal') {
      savingsWithdrawals += m.amount_cents;
    } else if (m.type === 'transfer') {
      transfers += m.amount_cents;
    }
  }

  return {
    income,
    expense,
    balance: income - expense,
    debtPayments,
    savingsDeposits,
    savingsWithdrawals,
    savingsNet: savingsDeposits - savingsWithdrawals,
    transfers,
    fees4x1000,
    catMap,
    incMap,
    methodMap,
  };
}

export function getReportsData(
  state: LedgerState,
  options: { year?: number; month?: number; compareYear?: number; compareMonth?: number } = {}
): ReportsData {
  const period = resolveCycle(state, options.year, options.month);
  const curr = summarizePeriodMovements(state, period);
  const savingsRate =
    curr.income > 0 ? Number(((curr.balance / curr.income) * 100).toFixed(1)) : 0;

  const expensesByCategory = Array.from(curr.catMap.entries())
    .map(([catId, v]) => {
      const cat = catId !== null ? state.categories.find((c) => c.id === catId) : null;
      return {
        category_id: catId,
        name: cat?.name ?? 'Sin categoría',
        color: cat?.color ?? '#B8A8D8',
        amount: fromCents(v.amount),
        count: v.count,
        percent: curr.expense > 0 ? Number(((v.amount / curr.expense) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const incomesByType = Array.from(curr.incMap.entries())
    .map(([incomeType, v]) => ({
      income_type: incomeType,
      amount: fromCents(v.amount),
      count: v.count,
      percent: curr.income > 0 ? Number(((v.amount / curr.income) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const cashflowHistory = [];
  for (let delta = -5; delta <= 0; delta++) {
    const ym = shiftYearMonth(period.year, period.month, delta);
    const r = getCycleRange(ym.year, ym.month, state.profile.cycle_start_day || 1);
    const s = summarizePeriodMovements(state, r);
    cashflowHistory.push({
      label: `${getMonthNameES(ym.month, true)} ${String(ym.year).slice(-2)}`,
      year: ym.year,
      month: ym.month,
      income: fromCents(s.income),
      expense: fromCents(s.expense),
      balance: fromCents(s.balance),
      debt_payments: fromCents(s.debtPayments),
      savings_net: fromCents(s.savingsNet),
    });
  }

  const budgetPerformance = getBudgetSummary(state, period.year, period.month);
  const debtsRes = listDebts(state);
  const savingsRes = listSavingsGoals(state);

  const byAccount = state.accounts
    .filter((a) => !a.is_archived)
    .map((acc) => {
      let inc = 0;
      let exp = 0;
      for (const m of state.movements) {
        if (m.date < period.start_date || m.date > period.end_date) continue;
        if (m.account_id !== acc.id) continue;
        if (m.type === 'income') inc += m.amount_cents;
        else if (m.type === 'expense') exp += m.amount_cents;
      }
      const bal = computeAccountBalancesCents(state, acc.id, { maxDate: period.end_date });
      return {
        account_id: acc.id,
        name: acc.name,
        color: acc.color,
        income: fromCents(inc),
        expense: fromCents(exp),
        available_balance: fromCents(bal.available_cents),
        savings_held: fromCents(bal.savings_held_cents),
        total_bank_balance: fromCents(bal.total_bank_cents),
      };
    });

  const byPaymentMethod = Array.from(curr.methodMap.entries())
    .map(([paymentMethod, v]) => ({
      payment_method: paymentMethod,
      amount: fromCents(v.amount),
      count: v.count,
      percent: curr.expense > 0 ? Number(((v.amount / curr.expense) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  let comparePeriod: CycleRange | null = null;
  let comparison: ReportsData['comparison'] = null;
  if (options.compareYear !== undefined && options.compareMonth !== undefined) {
    comparePeriod = resolveCycle(state, options.compareYear, options.compareMonth);
    const prev = summarizePeriodMovements(state, comparePeriod);
    const pct = (c: number, p: number) =>
      p > 0 ? Number((((c - p) / p) * 100).toFixed(1)) : null;

    const allCatIds = new Set<number | null>([...curr.catMap.keys(), ...prev.catMap.keys()]);
    const categoryDiffs = Array.from(allCatIds)
      .map((catId) => {
        const cat = catId !== null ? state.categories.find((c) => c.id === catId) : null;
        const cAmt = curr.catMap.get(catId)?.amount ?? 0;
        const pAmt = prev.catMap.get(catId)?.amount ?? 0;
        return {
          category_name: cat?.name ?? 'Sin categoría',
          current: fromCents(cAmt),
          previous: fromCents(pAmt),
          diff: fromCents(cAmt - pAmt),
        };
      })
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));

    comparison = {
      current: {
        income: fromCents(curr.income),
        expense: fromCents(curr.expense),
        balance: fromCents(curr.balance),
        debt_payments: fromCents(curr.debtPayments),
        savings_net: fromCents(curr.savingsNet),
      },
      previous: {
        income: fromCents(prev.income),
        expense: fromCents(prev.expense),
        balance: fromCents(prev.balance),
        debt_payments: fromCents(prev.debtPayments),
        savings_net: fromCents(prev.savingsNet),
      },
      diff: {
        income: fromCents(curr.income - prev.income),
        income_percent: pct(curr.income, prev.income),
        expense: fromCents(curr.expense - prev.expense),
        expense_percent: pct(curr.expense, prev.expense),
        balance: fromCents(curr.balance - prev.balance),
      },
      category_diffs: categoryDiffs,
    };
  }

  return {
    period,
    compare_period: comparePeriod,
    monthly_summary: {
      income: fromCents(curr.income),
      expense: fromCents(curr.expense),
      balance: fromCents(curr.balance),
      debt_payments: fromCents(curr.debtPayments),
      savings_deposits: fromCents(curr.savingsDeposits),
      savings_withdrawals: fromCents(curr.savingsWithdrawals),
      transfers: fromCents(curr.transfers),
      fees_4x1000: fromCents(curr.fees4x1000),
      savings_rate: savingsRate,
    },
    expenses_by_category: expensesByCategory,
    incomes_by_type: incomesByType,
    cashflow_history: cashflowHistory,
    budget_performance: budgetPerformance,
    debts_report: {
      summary: debtsRes.summary,
      items: debtsRes.debts,
    },
    savings_report: {
      summary: savingsRes.summary,
      items: savingsRes.goals,
    },
    by_account_and_method: {
      by_account: byAccount,
      by_payment_method: byPaymentMethod,
    },
    comparison,
  };
}

/* -------------------------------------------------------------------------- */
/*                     JSON Backup Export & Atomic Restore                    */
/* -------------------------------------------------------------------------- */

export function exportBackup(state: LedgerState): BackupPayload {
  return {
    version: BACKUP_VERSION,
    exported_at: nowISO(),
    app: APP_IDENTIFIER,
    user_settings: {
      name: state.profile.name,
      currency: state.profile.currency || 'COP',
      cycle_start_day: state.profile.cycle_start_day || 1,
      theme_mode: normalizeThemeMode(state.profile.theme_mode),
      onboarding_completed: state.profile.onboarding_completed,
    },
    data: {
      accounts: state.accounts.map((a) => ({
        ...a,
        initial_balance: fromCents(a.initial_balance_cents),
      })),
      categories: state.categories.map((c) => ({ ...c })),
      movements: state.movements.map((m) => ({
        ...m,
        amount: fromCents(m.amount_cents),
        principal_amount: fromCents(m.principal_cents),
        interest_amount: fromCents(m.interest_cents),
        fee_amount: fromCents(m.fee_cents),
      })),
      budgets: state.budgets.map((b) => ({
        ...b,
        amount: fromCents(b.amount_cents),
      })),
      debts: state.debts.map((d) => ({
        ...d,
        original_amount: fromCents(d.original_amount_cents),
        initial_paid: fromCents(d.initial_paid_cents),
        monthly_installment: fromCents(d.monthly_installment_cents),
      })),
      savings_goals: state.savings_goals.map((g) => ({
        ...g,
        target_amount: fromCents(g.target_amount_cents),
        initial_saved: fromCents(g.initial_saved_cents),
        monthly_target: fromCents(g.monthly_target_cents),
      })),
      recurring_incomes: state.recurring_incomes.map((r) => ({
        ...r,
        expected_amount: fromCents(r.expected_amount_cents),
      })),
      recurring_income_occurrences: state.recurring_income_occurrences.map((o) => ({
        ...o,
        expected_amount: fromCents(o.expected_amount_cents),
      })),
      fixed_payments: state.fixed_payments.map((f) => ({
        ...f,
        amount: fromCents(f.amount_cents),
      })),
      fixed_payment_occurrences: state.fixed_payment_occurrences.map((o) => ({
        ...o,
        expected_amount: fromCents(o.expected_amount_cents),
      })),
      month_closures: state.month_closures.map((c) => ({
        ...c,
        opening_balance: fromCents(c.opening_balance_cents),
        total_income: fromCents(c.total_income_cents),
        total_expense: fromCents(c.total_expense_cents),
        total_debt_payments: fromCents(c.total_debt_payments_cents),
        total_savings_deposits: fromCents(c.total_savings_deposits_cents),
        total_savings_withdrawals: fromCents(c.total_savings_withdrawals_cents),
        ending_available: fromCents(c.ending_available_cents),
        ending_savings: fromCents(c.ending_savings_cents),
        ending_total: fromCents(c.ending_total_cents),
      })),
      account_reconciliations: state.account_reconciliations.map((r) => ({
        ...r,
        calculated_available: fromCents(r.calculated_available_cents),
        calculated_savings_held: fromCents(r.calculated_savings_held_cents),
        calculated_total: fromCents(r.calculated_total_cents),
        bank_real_balance:
          r.bank_real_balance_cents !== null ? fromCents(r.bank_real_balance_cents) : null,
        discrepancy: r.discrepancy_cents !== null ? fromCents(r.discrepancy_cents) : null,
      })),
    },
  };
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new LedgerError(400, 'INVALID_BACKUP', `${label} no es un objeto válido.`);
  }
  return value as Record<string, unknown>;
}

function readOptionalArray(data: Record<string, unknown>, key: string): unknown[] {
  const val = data[key];
  if (val === undefined) return [];
  if (!Array.isArray(val)) {
    throw new LedgerError(400, 'INVALID_BACKUP', `El campo "${key}" debe ser una lista.`);
  }
  return val;
}

function readCentsField(
  obj: Record<string, unknown>,
  centsKey: string,
  amountKey: string,
  label: string,
  mode: 'positive' | 'nonNegative' | 'signed'
): number {
  let num: number;
  if (centsKey in obj && obj[centsKey] !== undefined && obj[centsKey] !== null) {
    const raw = Number(obj[centsKey]);
    if (!Number.isInteger(raw)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `${label} debe ser un entero en centavos.`);
    }
    num = raw;
  } else if (amountKey in obj && obj[amountKey] !== undefined && obj[amountKey] !== null) {
    const raw = Number(obj[amountKey]);
    if (!Number.isFinite(raw)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `${label} debe ser un número válido.`);
    }
    num = toCents(raw);
  } else {
    num = 0;
  }

  if (mode === 'positive' && num <= 0) {
    throw new LedgerError(400, 'INVALID_BACKUP', `${label} debe ser mayor a 0.`);
  }
  if (mode === 'nonNegative' && num < 0) {
    throw new LedgerError(400, 'INVALID_BACKUP', `${label} no puede ser negativo.`);
  }
  return num;
}

/**
 * Validates and builds a brand-new LedgerState from a JSON backup payload.
 * Throws LedgerError on ANY schema, enum, date, negative-amount, duplicate-ID,
 * or orphan-FK violation WITHOUT mutating the caller's live state.
 */
export function validateAndRestoreBackup(
  payload: unknown,
  currentState?: LedgerState
): LedgerState {
  const root = asRecord(payload, 'El archivo de respaldo');
  const data = asRecord(root.data, 'data');

  if (!Array.isArray(data.accounts)) {
    throw new LedgerError(
      400,
      'INVALID_BACKUP',
      'El respaldo debe contener una lista válida de "accounts".'
    );
  }
  if (!Array.isArray(data.categories)) {
    throw new LedgerError(
      400,
      'INVALID_BACKUP',
      'El respaldo debe contener una lista válida de "categories".'
    );
  }

  const ts = nowISO();
  const userSettings =
    root.user_settings && typeof root.user_settings === 'object' && !Array.isArray(root.user_settings)
      ? (root.user_settings as Record<string, unknown>)
      : {};

  const cycleStartDay =
    userSettings.cycle_start_day !== undefined
      ? assertCycleStartDay(userSettings.cycle_start_day)
      : currentState?.profile.cycle_start_day ?? 1;

  const profileName =
    typeof userSettings.name === 'string' && userSettings.name.trim()
      ? userSettings.name.trim()
      : currentState?.profile.name ?? '';

  const accountIds = new Set<number>();
  const accounts: StoredAccount[] = data.accounts.map((raw, idx) => {
    const r = asRecord(raw, `accounts[${idx}]`);
    const id = assertPositiveInt(r.id, `accounts[${idx}].id`);
    if (accountIds.has(id)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `ID de cuenta duplicado: ${id}.`);
    }
    accountIds.add(id);
    return {
      id,
      name: assertNonEmpty(r.name, `accounts[${idx}].name`),
      type: assertEnum(r.type, ACCOUNT_TYPES, `accounts[${idx}].type`),
      initial_balance_cents: readCentsField(
        r,
        'initial_balance_cents',
        'initial_balance',
        `accounts[${idx}].initial_balance`,
        'signed'
      ),
      opened_at: assertValidDate(r.opened_at, `accounts[${idx}].opened_at`),
      description: normalizeString(r.description),
      color: normalizeString(r.color) || '#7C5CFA',
      icon: normalizeString(r.icon) || 'wallet',
      is_archived: Boolean(r.is_archived),
      created_at: typeof r.created_at === 'string' ? r.created_at : ts,
    };
  });

  const categoryIds = new Set<number>();
  const categories: StoredCategory[] = data.categories.map((raw, idx) => {
    const r = asRecord(raw, `categories[${idx}]`);
    const id = assertPositiveInt(r.id, `categories[${idx}].id`);
    if (categoryIds.has(id)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `ID de categoría duplicado: ${id}.`);
    }
    categoryIds.add(id);
    return {
      id,
      name: assertNonEmpty(r.name, `categories[${idx}].name`),
      icon: normalizeString(r.icon) || 'tag',
      color: normalizeString(r.color) || '#BA98FF',
      is_default: Boolean(r.is_default),
      is_archived: Boolean(r.is_archived),
    };
  });

  const debtIds = new Set<number>();
  const debts: StoredDebt[] = readOptionalArray(data, 'debts').map((raw, idx) => {
    const r = asRecord(raw, `debts[${idx}]`);
    const id = assertPositiveInt(r.id, `debts[${idx}].id`);
    if (debtIds.has(id)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `ID de deuda duplicado: ${id}.`);
    }
    debtIds.add(id);
    const interestRate = Number(r.interest_rate_monthly ?? 0);
    if (!Number.isFinite(interestRate) || interestRate < 0) {
      throw new LedgerError(400, 'INVALID_BACKUP', `debts[${idx}].interest_rate_monthly inválido.`);
    }
    const status = r.status ? assertEnum(r.status, DEBT_STATUSES, `debts[${idx}].status`) : 'activa';
    return {
      id,
      name: assertNonEmpty(r.name, `debts[${idx}].name`),
      creditor: normalizeString(r.creditor),
      type: assertEnum(r.type, DEBT_TYPES, `debts[${idx}].type`),
      original_amount_cents: readCentsField(
        r,
        'original_amount_cents',
        'original_amount',
        `debts[${idx}].original_amount`,
        'positive'
      ),
      initial_paid_cents: readCentsField(
        r,
        'initial_paid_cents',
        'initial_paid',
        `debts[${idx}].initial_paid`,
        'nonNegative'
      ),
      monthly_installment_cents: readCentsField(
        r,
        'monthly_installment_cents',
        'monthly_installment',
        `debts[${idx}].monthly_installment`,
        'nonNegative'
      ),
      interest_rate_monthly: interestRate,
      total_installments:
        r.total_installments !== null && r.total_installments !== undefined
          ? assertPositiveInt(r.total_installments, `debts[${idx}].total_installments`)
          : null,
      initial_installments_paid: Math.max(0, Math.trunc(Number(r.initial_installments_paid ?? 0))),
      due_day:
        r.due_day !== null && r.due_day !== undefined
          ? Math.max(1, Math.min(31, Math.trunc(Number(r.due_day))))
          : null,
      start_date: assertValidDate(r.start_date, `debts[${idx}].start_date`),
      target_end_date: r.target_end_date
        ? assertValidDate(r.target_end_date, `debts[${idx}].target_end_date`)
        : null,
      status,
      notes: normalizeString(r.notes),
      created_at: typeof r.created_at === 'string' ? r.created_at : ts,
    };
  });

  const goalIds = new Set<number>();
  const savingsGoals: StoredSavingsGoal[] = readOptionalArray(data, 'savings_goals').map((raw, idx) => {
    const r = asRecord(raw, `savings_goals[${idx}]`);
    const id = assertPositiveInt(r.id, `savings_goals[${idx}].id`);
    if (goalIds.has(id)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `ID de meta duplicado: ${id}.`);
    }
    goalIds.add(id);
    const accountId = assertPositiveInt(r.account_id, `savings_goals[${idx}].account_id`);
    if (!accountIds.has(accountId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `savings_goals[${idx}] referencia una cuenta inexistente (${accountId}).`
      );
    }
    const status = r.status
      ? assertEnum(r.status, SAVINGS_STATUSES, `savings_goals[${idx}].status`)
      : 'activa';
    return {
      id,
      name: assertNonEmpty(r.name, `savings_goals[${idx}].name`),
      account_id: accountId,
      target_amount_cents: readCentsField(
        r,
        'target_amount_cents',
        'target_amount',
        `savings_goals[${idx}].target_amount`,
        'positive'
      ),
      initial_saved_cents: readCentsField(
        r,
        'initial_saved_cents',
        'initial_saved',
        `savings_goals[${idx}].initial_saved`,
        'nonNegative'
      ),
      monthly_target_cents: readCentsField(
        r,
        'monthly_target_cents',
        'monthly_target',
        `savings_goals[${idx}].monthly_target`,
        'nonNegative'
      ),
      target_date: r.target_date
        ? assertValidDate(r.target_date, `savings_goals[${idx}].target_date`)
        : null,
      icon: normalizeString(r.icon) || 'piggy-bank',
      color: normalizeString(r.color) || '#E97DA4',
      status,
      notes: normalizeString(r.notes),
      created_at: typeof r.created_at === 'string' ? r.created_at : ts,
    };
  });

  const movementIds = new Set<number>();
  const movementsRaw = readOptionalArray(data, 'movements');
  const movements: StoredMovement[] = movementsRaw.map((raw, idx) => {
    const r = asRecord(raw, `movements[${idx}]`);
    const id = assertPositiveInt(r.id, `movements[${idx}].id`);
    if (movementIds.has(id)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `ID de movimiento duplicado: ${id}.`);
    }
    movementIds.add(id);

    const type = assertEnum(r.type, MOVEMENT_TYPES, `movements[${idx}].type`);
    const accountId = assertPositiveInt(r.account_id, `movements[${idx}].account_id`);
    if (!accountIds.has(accountId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `movements[${idx}] referencia una cuenta inexistente (${accountId}).`
      );
    }

    const toAccountId =
      r.to_account_id !== null && r.to_account_id !== undefined
        ? assertPositiveInt(r.to_account_id, `movements[${idx}].to_account_id`)
        : null;
    if (toAccountId !== null && !accountIds.has(toAccountId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `movements[${idx}] referencia una cuenta destino inexistente (${toAccountId}).`
      );
    }
    if (type === 'transfer' && toAccountId === accountId) {
      throw new LedgerError(400, 'INVALID_BACKUP', `movements[${idx}] es una transferencia a la misma cuenta.`);
    }

    const categoryId =
      r.category_id !== null && r.category_id !== undefined
        ? assertPositiveInt(r.category_id, `movements[${idx}].category_id`)
        : null;
    if (categoryId !== null && !categoryIds.has(categoryId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `movements[${idx}] referencia una categoría inexistente (${categoryId}).`
      );
    }

    const debtId =
      r.debt_id !== null && r.debt_id !== undefined
        ? assertPositiveInt(r.debt_id, `movements[${idx}].debt_id`)
        : null;
    if (debtId !== null && !debtIds.has(debtId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `movements[${idx}] referencia una deuda inexistente (${debtId}).`
      );
    }

    const goalId =
      r.savings_goal_id !== null && r.savings_goal_id !== undefined
        ? assertPositiveInt(r.savings_goal_id, `movements[${idx}].savings_goal_id`)
        : null;
    if (goalId !== null && !goalIds.has(goalId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `movements[${idx}] referencia una meta de ahorro inexistente (${goalId}).`
      );
    }

    const paymentMethod =
      r.payment_method !== null && r.payment_method !== undefined && r.payment_method !== ''
        ? assertEnum(r.payment_method, PAYMENT_METHODS, `movements[${idx}].payment_method`)
        : null;

    return {
      id,
      type,
      amount_cents: readCentsField(
        r,
        'amount_cents',
        'amount',
        `movements[${idx}].amount`,
        'positive'
      ),
      date: assertValidDate(r.date, `movements[${idx}].date`),
      description: assertNonEmpty(r.description, `movements[${idx}].description`),
      account_id: accountId,
      to_account_id: toAccountId,
      category_id: categoryId,
      income_type: typeof r.income_type === 'string' ? r.income_type : null,
      payment_method: paymentMethod,
      debt_id: debtId,
      principal_cents: readCentsField(
        r,
        'principal_cents',
        'principal_amount',
        `movements[${idx}].principal_amount`,
        'nonNegative'
      ),
      interest_cents: readCentsField(
        r,
        'interest_cents',
        'interest_amount',
        `movements[${idx}].interest_amount`,
        'nonNegative'
      ),
      installments_covered: Math.max(0, Math.trunc(Number(r.installments_covered ?? 0))),
      savings_goal_id: goalId,
      fee_cents: readCentsField(
        r,
        'fee_cents',
        'fee_amount',
        `movements[${idx}].fee_amount`,
        'nonNegative'
      ),
      parent_movement_id:
        r.parent_movement_id !== null && r.parent_movement_id !== undefined
          ? assertPositiveInt(r.parent_movement_id, `movements[${idx}].parent_movement_id`)
          : null,
      is_system_linked: Boolean(r.is_system_linked),
      notes: normalizeString(r.notes),
      client_request_id: normalizeClientRequestId(r.client_request_id),
      created_at: typeof r.created_at === 'string' ? r.created_at : ts,
      updated_at: typeof r.updated_at === 'string' ? r.updated_at : ts,
    };
  });

  // Verify parent_movement_id references
  for (const m of movements) {
    if (m.parent_movement_id !== null && !movementIds.has(m.parent_movement_id)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `El movimiento ${m.id} referencia un parent_movement_id inexistente (${m.parent_movement_id}).`
      );
    }
  }

  const budgets: StoredBudget[] = readOptionalArray(data, 'budgets').map((raw, idx) => {
    const r = asRecord(raw, `budgets[${idx}]`);
    const id = assertPositiveInt(r.id, `budgets[${idx}].id`);
    const { year, month } = assertValidYearMonth(r.year, r.month);
    const categoryId =
      r.category_id !== null && r.category_id !== undefined
        ? assertPositiveInt(r.category_id, `budgets[${idx}].category_id`)
        : null;
    if (categoryId !== null && !categoryIds.has(categoryId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `budgets[${idx}] referencia una categoría inexistente (${categoryId}).`
      );
    }
    return {
      id,
      year,
      month,
      category_id: categoryId,
      amount_cents: readCentsField(
        r,
        'amount_cents',
        'amount',
        `budgets[${idx}].amount`,
        'nonNegative'
      ),
      updated_at: typeof r.updated_at === 'string' ? r.updated_at : ts,
    };
  });

  const recIds = new Set<number>();
  const recurringIncomes: StoredRecurringIncome[] = readOptionalArray(data, 'recurring_incomes').map(
    (raw, idx) => {
      const r = asRecord(raw, `recurring_incomes[${idx}]`);
      const id = assertPositiveInt(r.id, `recurring_incomes[${idx}].id`);
      if (recIds.has(id)) {
        throw new LedgerError(400, 'INVALID_BACKUP', `ID recurrente duplicado: ${id}.`);
      }
      recIds.add(id);
      const accountId = assertPositiveInt(r.account_id, `recurring_incomes[${idx}].account_id`);
      if (!accountIds.has(accountId)) {
        throw new LedgerError(
          400,
          'ORPHAN_FK',
          `recurring_incomes[${idx}] referencia una cuenta inexistente (${accountId}).`
        );
      }
      const frequency = assertEnum(r.frequency, FREQUENCIES, `recurring_incomes[${idx}].frequency`);
      return {
        id,
        name: assertNonEmpty(r.name, `recurring_incomes[${idx}].name`),
        income_type: normalizeString(r.income_type) || DEFAULT_INCOME_TYPES[0],
        expected_amount_cents: readCentsField(
          r,
          'expected_amount_cents',
          'expected_amount',
          `recurring_incomes[${idx}].expected_amount`,
          'positive'
        ),
        account_id: accountId,
        frequency,
        custom_interval_days:
          r.custom_interval_days !== null && r.custom_interval_days !== undefined
            ? assertPositiveInt(r.custom_interval_days, `recurring_incomes[${idx}].custom_interval_days`)
            : null,
        day_of_month:
          r.day_of_month !== null && r.day_of_month !== undefined
            ? Math.max(1, Math.min(31, Math.trunc(Number(r.day_of_month))))
            : null,
        next_due_date: assertValidDate(r.next_due_date, `recurring_incomes[${idx}].next_due_date`),
        is_active: r.is_active !== false,
        notes: normalizeString(r.notes),
        created_at: typeof r.created_at === 'string' ? r.created_at : ts,
      };
    }
  );

  const recurringOccurrences: StoredRecurringIncomeOccurrence[] = readOptionalArray(
    data,
    'recurring_income_occurrences'
  ).map((raw, idx) => {
    const r = asRecord(raw, `recurring_income_occurrences[${idx}]`);
    const id = assertPositiveInt(r.id, `recurring_income_occurrences[${idx}].id`);
    const recId = assertPositiveInt(
      r.recurring_income_id,
      `recurring_income_occurrences[${idx}].recurring_income_id`
    );
    if (!recIds.has(recId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `recurring_income_occurrences[${idx}] referencia una regla inexistente (${recId}).`
      );
    }
    const movId =
      r.movement_id !== null && r.movement_id !== undefined
        ? assertPositiveInt(r.movement_id, `recurring_income_occurrences[${idx}].movement_id`)
        : null;
    if (movId !== null && !movementIds.has(movId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `recurring_income_occurrences[${idx}] referencia un movimiento inexistente (${movId}).`
      );
    }
    const status = String(r.status || 'pendiente');
    if (!RECURRING_OCC_STATUSES.has(status)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `Estado inválido en recurring_income_occurrences[${idx}].`);
    }
    return {
      id,
      recurring_income_id: recId,
      expected_date: assertValidDate(r.expected_date, `recurring_income_occurrences[${idx}].expected_date`),
      expected_amount_cents: readCentsField(
        r,
        'expected_amount_cents',
        'expected_amount',
        `recurring_income_occurrences[${idx}].expected_amount`,
        'positive'
      ),
      status: status as 'pendiente' | 'confirmado' | 'omitido',
      movement_id: movId,
      confirmed_at: typeof r.confirmed_at === 'string' ? r.confirmed_at : null,
    };
  });

  const fixedIds = new Set<number>();
  const fixedPayments: StoredFixedPayment[] = readOptionalArray(data, 'fixed_payments').map(
    (raw, idx) => {
      const r = asRecord(raw, `fixed_payments[${idx}]`);
      const id = assertPositiveInt(r.id, `fixed_payments[${idx}].id`);
      if (fixedIds.has(id)) {
        throw new LedgerError(400, 'INVALID_BACKUP', `ID de pago fijo duplicado: ${id}.`);
      }
      fixedIds.add(id);
      const accountId = assertPositiveInt(r.account_id, `fixed_payments[${idx}].account_id`);
      if (!accountIds.has(accountId)) {
        throw new LedgerError(
          400,
          'ORPHAN_FK',
          `fixed_payments[${idx}] referencia una cuenta inexistente (${accountId}).`
        );
      }
      const categoryId =
        r.category_id !== null && r.category_id !== undefined
          ? assertPositiveInt(r.category_id, `fixed_payments[${idx}].category_id`)
          : null;
      if (categoryId !== null && !categoryIds.has(categoryId)) {
        throw new LedgerError(
          400,
          'ORPHAN_FK',
          `fixed_payments[${idx}] referencia una categoría inexistente (${categoryId}).`
        );
      }
      const frequency = assertEnum(r.frequency, FREQUENCIES, `fixed_payments[${idx}].frequency`);
      return {
        id,
        name: assertNonEmpty(r.name, `fixed_payments[${idx}].name`),
        category_id: categoryId,
        account_id: accountId,
        amount_cents: readCentsField(
          r,
          'amount_cents',
          'amount',
          `fixed_payments[${idx}].amount`,
          'positive'
        ),
        frequency,
        custom_interval_days:
          r.custom_interval_days !== null && r.custom_interval_days !== undefined
            ? assertPositiveInt(r.custom_interval_days, `fixed_payments[${idx}].custom_interval_days`)
            : null,
        due_day:
          r.due_day !== null && r.due_day !== undefined
            ? Math.max(1, Math.min(31, Math.trunc(Number(r.due_day))))
            : null,
        next_due_date: assertValidDate(r.next_due_date, `fixed_payments[${idx}].next_due_date`),
        reminder_days: Math.max(0, Math.min(30, Math.trunc(Number(r.reminder_days ?? 3)))),
        is_active: r.is_active !== false,
        notes: normalizeString(r.notes),
        created_at: typeof r.created_at === 'string' ? r.created_at : ts,
      };
    }
  );

  const fixedOccurrences: StoredFixedPaymentOccurrence[] = readOptionalArray(
    data,
    'fixed_payment_occurrences'
  ).map((raw, idx) => {
    const r = asRecord(raw, `fixed_payment_occurrences[${idx}]`);
    const id = assertPositiveInt(r.id, `fixed_payment_occurrences[${idx}].id`);
    const fixedId = assertPositiveInt(
      r.fixed_payment_id,
      `fixed_payment_occurrences[${idx}].fixed_payment_id`
    );
    if (!fixedIds.has(fixedId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `fixed_payment_occurrences[${idx}] referencia un pago fijo inexistente (${fixedId}).`
      );
    }
    const movId =
      r.movement_id !== null && r.movement_id !== undefined
        ? assertPositiveInt(r.movement_id, `fixed_payment_occurrences[${idx}].movement_id`)
        : null;
    if (movId !== null && !movementIds.has(movId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `fixed_payment_occurrences[${idx}] referencia un movimiento inexistente (${movId}).`
      );
    }
    const status = String(r.status || 'pendiente');
    if (!FIXED_OCC_STATUSES.has(status)) {
      throw new LedgerError(400, 'INVALID_BACKUP', `Estado inválido en fixed_payment_occurrences[${idx}].`);
    }
    return {
      id,
      fixed_payment_id: fixedId,
      due_date: assertValidDate(r.due_date, `fixed_payment_occurrences[${idx}].due_date`),
      expected_amount_cents: readCentsField(
        r,
        'expected_amount_cents',
        'expected_amount',
        `fixed_payment_occurrences[${idx}].expected_amount`,
        'positive'
      ),
      status: status as 'pendiente' | 'pagado' | 'omitido',
      movement_id: movId,
      paid_at: typeof r.paid_at === 'string' ? r.paid_at : null,
    };
  });

  const monthClosures: StoredMonthClosure[] = readOptionalArray(data, 'month_closures').map(
    (raw, idx) => {
      const r = asRecord(raw, `month_closures[${idx}]`);
      const id = assertPositiveInt(r.id, `month_closures[${idx}].id`);
      const { year, month } = assertValidYearMonth(r.year, r.month);
      return {
        id,
        year,
        month,
        start_date: assertValidDate(r.start_date, `month_closures[${idx}].start_date`),
        end_date: assertValidDate(r.end_date, `month_closures[${idx}].end_date`),
        opening_balance_cents: readCentsField(
          r,
          'opening_balance_cents',
          'opening_balance',
          `month_closures[${idx}].opening_balance`,
          'signed'
        ),
        total_income_cents: readCentsField(
          r,
          'total_income_cents',
          'total_income',
          `month_closures[${idx}].total_income`,
          'nonNegative'
        ),
        total_expense_cents: readCentsField(
          r,
          'total_expense_cents',
          'total_expense',
          `month_closures[${idx}].total_expense`,
          'nonNegative'
        ),
        total_debt_payments_cents: readCentsField(
          r,
          'total_debt_payments_cents',
          'total_debt_payments',
          `month_closures[${idx}].total_debt_payments`,
          'nonNegative'
        ),
        total_savings_deposits_cents: readCentsField(
          r,
          'total_savings_deposits_cents',
          'total_savings_deposits',
          `month_closures[${idx}].total_savings_deposits`,
          'nonNegative'
        ),
        total_savings_withdrawals_cents: readCentsField(
          r,
          'total_savings_withdrawals_cents',
          'total_savings_withdrawals',
          `month_closures[${idx}].total_savings_withdrawals`,
          'nonNegative'
        ),
        ending_available_cents: readCentsField(
          r,
          'ending_available_cents',
          'ending_available',
          `month_closures[${idx}].ending_available`,
          'signed'
        ),
        ending_savings_cents: readCentsField(
          r,
          'ending_savings_cents',
          'ending_savings',
          `month_closures[${idx}].ending_savings`,
          'signed'
        ),
        ending_total_cents: readCentsField(
          r,
          'ending_total_cents',
          'ending_total',
          `month_closures[${idx}].ending_total`,
          'signed'
        ),
        notes: normalizeString(r.notes),
        closed_at: typeof r.closed_at === 'string' ? r.closed_at : ts,
      };
    }
  );

  const accountReconciliations: StoredAccountReconciliation[] = readOptionalArray(
    data,
    'account_reconciliations'
  ).map((raw, idx) => {
    const r = asRecord(raw, `account_reconciliations[${idx}]`);
    const id = assertPositiveInt(r.id, `account_reconciliations[${idx}].id`);
    const { year, month } = assertValidYearMonth(r.year, r.month);
    const accountId = assertPositiveInt(r.account_id, `account_reconciliations[${idx}].account_id`);
    if (!accountIds.has(accountId)) {
      throw new LedgerError(
        400,
        'ORPHAN_FK',
        `account_reconciliations[${idx}] referencia una cuenta inexistente (${accountId}).`
      );
    }
    const hasBankReal =
      (r.bank_real_balance_cents !== null && r.bank_real_balance_cents !== undefined) ||
      (r.bank_real_balance !== null && r.bank_real_balance !== undefined);
    const bankRealCents = hasBankReal
      ? readCentsField(
          r,
          'bank_real_balance_cents',
          'bank_real_balance',
          `account_reconciliations[${idx}].bank_real_balance`,
          'signed'
        )
      : null;
    const calcTotalCents = readCentsField(
      r,
      'calculated_total_cents',
      'calculated_total',
      `account_reconciliations[${idx}].calculated_total`,
      'signed'
    );
    return {
      id,
      year,
      month,
      account_id: accountId,
      calculated_available_cents: readCentsField(
        r,
        'calculated_available_cents',
        'calculated_available',
        `account_reconciliations[${idx}].calculated_available`,
        'signed'
      ),
      calculated_savings_held_cents: readCentsField(
        r,
        'calculated_savings_held_cents',
        'calculated_savings_held',
        `account_reconciliations[${idx}].calculated_savings_held`,
        'signed'
      ),
      calculated_total_cents: calcTotalCents,
      bank_real_balance_cents: bankRealCents,
      discrepancy_cents: bankRealCents !== null ? bankRealCents - calcTotalCents : null,
      notes: normalizeString(r.notes),
      reconciled_at: typeof r.reconciled_at === 'string' ? r.reconciled_at : ts,
    };
  });

  const maxId = (items: Array<{ id: number }>) =>
    items.reduce((acc, it) => (it.id > acc ? it.id : acc), 0);

  const restored: LedgerState = {
    schema_version: LEDGER_SCHEMA_VERSION,
    profile: {
      name: profileName,
      currency: typeof userSettings.currency === 'string' ? userSettings.currency : 'COP',
      cycle_start_day: cycleStartDay,
      theme_mode: normalizeThemeMode(
        userSettings.theme_mode ?? currentState?.profile.theme_mode
      ),
      pin_hash: currentState?.profile.pin_hash ?? null,
      pin_salt: currentState?.profile.pin_salt ?? null,
      pin_length: currentState?.profile.pin_length ?? 0,
      onboarding_completed: Boolean(
        userSettings.onboarding_completed ??
          (profileName.length > 0 || currentState?.profile.onboarding_completed)
      ),
      created_at: currentState?.profile.created_at ?? ts,
    },
    counters: {
      account: maxId(accounts),
      category: maxId(categories),
      debt: maxId(debts),
      savings_goal: maxId(savingsGoals),
      movement: maxId(movements),
      budget: maxId(budgets),
      recurring_income: maxId(recurringIncomes),
      recurring_income_occurrence: maxId(recurringOccurrences),
      fixed_payment: maxId(fixedPayments),
      fixed_payment_occurrence: maxId(fixedOccurrences),
      month_closure: maxId(monthClosures),
      account_reconciliation: maxId(accountReconciliations),
    },
    accounts,
    categories,
    debts,
    savings_goals: savingsGoals,
    movements,
    budgets,
    recurring_incomes: recurringIncomes,
    recurring_income_occurrences: recurringOccurrences,
    fixed_payments: fixedPayments,
    fixed_payment_occurrences: fixedOccurrences,
    month_closures: monthClosures,
    account_reconciliations: accountReconciliations,
  };

  // Re-sync debt & goal statuses on the validated candidate state
  for (const d of restored.debts) syncDebtStatus(restored, d.id);
  for (const g of restored.savings_goals) syncGoalStatus(restored, g.id);

  return restored;
}
