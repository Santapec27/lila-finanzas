export type AccountType = 'banco' | 'billetera_digital' | 'efectivo' | 'ahorro' | 'otro';

export type MovementType =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'debt_payment'
  | 'savings_deposit'
  | 'savings_withdrawal';

export type PaymentMethod =
  | 'transferencia'
  | 'debito'
  | 'credito'
  | 'efectivo'
  | 'nequi'
  | 'pse'
  | 'otro';

export type Frequency = 'semanal' | 'quincenal' | 'mensual' | 'anual' | 'personalizada';

export type DebtType =
  | 'tarjeta_credito'
  | 'prestamo'
  | 'persona'
  | 'credito_educativo'
  | 'hipoteca'
  | 'otro';

export type DebtStatus = 'activa' | 'pagada';

export type SavingsGoalStatus = 'activa' | 'completada' | 'pausada';

export type OccurrenceStatus = 'pendiente' | 'confirmado' | 'pagado' | 'omitido';

export type FixedDisplayStatus = 'pendiente' | 'pagado' | 'omitido' | 'vencido';

export type BudgetAlertLevel = 'ok' | 'alerta_70' | 'alerta_90' | 'excedido_100';

export type ThemeMode = 'system' | 'light' | 'dark';

export type MobileRoute =
  | 'inicio'
  | 'movimientos'
  | 'cuentas'
  | 'presupuestos'
  | 'deudas'
  | 'ahorros'
  | 'pagos_fijos'
  | 'ingresos_recurrentes'
  | 'cierre'
  | 'informes'
  | 'configuracion';

export interface DefaultCategoryMeta {
  name: string;
  icon: string;
  color: string;
}

export const DEFAULT_EXPENSE_CATEGORIES_META: readonly DefaultCategoryMeta[] = [
  { name: 'Transporte', icon: 'car', color: '#8B7CF6' },
  { name: 'Alimentación', icon: 'utensils', color: '#F48FB1' },
  { name: 'Salud', icon: 'heart-pulse', color: '#70C1B3' },
  { name: 'Educación', icon: 'graduation-cap', color: '#7B9CFF' },
  { name: 'Ocio y entretenimiento', icon: 'sparkles', color: '#C084FC' },
  { name: 'Cuidado personal', icon: 'droplets', color: '#F9A8D4' },
  { name: 'Belleza', icon: 'flower-2', color: '#EC7FA9' },
  { name: 'Ropa y accesorios', icon: 'shopping-bag', color: '#B388FF' },
  { name: 'Diezmo y ofrendas', icon: 'hand-heart', color: '#A78BFA' },
  { name: 'Hogar', icon: 'home', color: '#9D81E8' },
  { name: 'Servicios', icon: 'zap', color: '#7FA6EE' },
  { name: 'Suscripciones', icon: 'repeat', color: '#D88AE8' },
  { name: 'Materiales y gastos profesionales', icon: 'briefcase', color: '#9575CD' },
  { name: 'Regalos', icon: 'gift', color: '#F694B8' },
  { name: 'Viajes', icon: 'plane', color: '#6BB5E8' },
  { name: 'Mascotas', icon: 'paw-print', color: '#F0A8C8' },
  { name: 'Imprevistos', icon: 'alert-circle', color: '#F29B7E' },
  { name: 'Otros', icon: 'tag', color: '#B8A8D8' },
] as const;

export const DEFAULT_EXPENSE_CATEGORIES = DEFAULT_EXPENSE_CATEGORIES_META.map(
  (c) => c.name
) as readonly string[];

export const DEFAULT_INCOME_TYPES = [
  'Salario',
  'Ingresos adicionales',
  'Emprendimientos',
  'Ventas',
  'Regalos',
  'Devoluciones',
  'Otros',
] as const;

export interface CycleRange {
  year: number;
  month: number;
  cycle_start_day: number;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  label: string;
}

export interface ProfileSettings {
  name: string;
  currency: string;
  cycle_start_day: number;
  theme_mode: ThemeMode;
  has_pin_lock: boolean;
  pin_length: number;
  onboarding_completed: boolean;
  created_at: string;
}

export interface Account {
  id: number;
  name: string;
  type: AccountType;
  initial_balance: number;
  opened_at: string;
  description: string;
  color: string;
  icon: string;
  is_archived: boolean;
  available_balance: number;
  savings_held: number;
  total_bank_balance: number;
  created_at: string;
}

export interface AccountInput {
  name: string;
  type: AccountType;
  initial_balance?: number;
  opened_at?: string;
  description?: string;
  color?: string;
  icon?: string;
}

export interface Category {
  id: number;
  name: string;
  icon: string;
  color: string;
  is_default: boolean;
  is_archived: boolean;
}

export interface CategoryInput {
  name: string;
  icon?: string;
  color?: string;
}

export interface Movement {
  id: number;
  type: MovementType;
  amount: number;
  date: string;
  description: string;
  account_id: number;
  account_name?: string;
  account_color?: string;
  to_account_id: number | null;
  to_account_name?: string | null;
  category_id: number | null;
  category_name?: string | null;
  category_color?: string | null;
  category_icon?: string | null;
  income_type: string | null;
  payment_method: PaymentMethod | null;
  debt_id: number | null;
  debt_name?: string | null;
  principal_amount: number;
  interest_amount: number;
  installments_covered: number;
  savings_goal_id: number | null;
  savings_goal_name?: string | null;
  fee_amount: number;
  count_fee_as_expense?: boolean;
  parent_movement_id: number | null;
  is_system_linked: boolean;
  notes: string;
  client_request_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface MovementInput {
  type: MovementType;
  amount: number;
  date: string;
  description: string;
  account_id: number;
  to_account_id?: number | null;
  category_id?: number | null;
  income_type?: string | null;
  payment_method?: PaymentMethod | null;
  debt_id?: number | null;
  principal_amount?: number;
  interest_amount?: number;
  installments_covered?: number;
  savings_goal_id?: number | null;
  apply_4x1000?: boolean;
  fee_amount?: number;
  count_fee_as_expense?: boolean;
  fee_category_id?: number | null;
  notes?: string;
  client_request_id?: string | null;
  allow_duplicate?: boolean;
}

export interface MovementListSummary {
  total_income: number;
  total_expense: number;
  total_transfers: number;
  total_debt_payments: number;
  total_savings_deposits: number;
  total_savings_withdrawals: number;
  net_cashflow: number;
}

export interface MovementFilterParams {
  type?: MovementType | '';
  account_id?: number | string;
  category_id?: number | string;
  income_type?: string;
  payment_method?: PaymentMethod | '';
  debt_id?: number | string;
  savings_goal_id?: number | string;
  from?: string;
  to?: string;
  year?: number;
  month?: number;
  search?: string;
  include_linked?: boolean;
  limit?: number;
  offset?: number;
}

export interface MovementListResult {
  movements: Movement[];
  total: number;
  summary: MovementListSummary;
}

export interface Debt {
  id: number;
  name: string;
  creditor: string;
  type: DebtType;
  original_amount: number;
  initial_paid: number;
  paid_principal: number;
  paid_interest: number;
  remaining_amount: number;
  progress_percent: number;
  monthly_installment: number;
  interest_rate_monthly: number;
  total_installments: number | null;
  initial_installments_paid: number;
  installments_paid: number;
  due_day: number | null;
  start_date: string;
  target_end_date: string | null;
  status: DebtStatus;
  notes: string;
  created_at: string;
}

export interface DebtInput {
  name: string;
  creditor?: string;
  type: DebtType;
  original_amount: number;
  initial_paid?: number;
  monthly_installment?: number;
  interest_rate_monthly?: number;
  total_installments?: number | null;
  initial_installments_paid?: number;
  due_day?: number | null;
  start_date: string;
  target_end_date?: string | null;
  notes?: string;
}

export interface DebtSummary {
  total_original: number;
  total_paid_principal: number;
  total_paid_interest: number;
  total_remaining: number;
  total_monthly_installments: number;
  active_count: number;
  paid_count: number;
}

export interface DebtListResult {
  debts: Debt[];
  summary: DebtSummary;
}

export interface DebtPaymentInput {
  amount: number;
  date: string;
  account_id: number;
  principal_amount?: number;
  interest_amount?: number;
  installments_covered?: number;
  description?: string;
  notes?: string;
  client_request_id?: string | null;
  allow_duplicate?: boolean;
}

export interface SavingsGoal {
  id: number;
  name: string;
  account_id: number;
  account_name?: string;
  account_color?: string;
  target_amount: number;
  initial_saved: number;
  current_saved: number;
  remaining_amount: number;
  progress_percent: number;
  monthly_target: number;
  target_date: string | null;
  icon: string;
  color: string;
  status: SavingsGoalStatus;
  notes: string;
  created_at: string;
}

export interface SavingsGoalInput {
  name: string;
  account_id: number;
  target_amount: number;
  initial_saved?: number;
  monthly_target?: number;
  target_date?: string | null;
  icon?: string;
  color?: string;
  status?: SavingsGoalStatus;
  notes?: string;
}

export interface SavingsSummary {
  total_target: number;
  total_saved: number;
  total_remaining: number;
  overall_percent: number;
  active_count: number;
  completed_count: number;
}

export interface SavingsListResult {
  goals: SavingsGoal[];
  summary: SavingsSummary;
}

export interface SavingsTransferInput {
  amount: number;
  date: string;
  account_id: number;
  description?: string;
  notes?: string;
  client_request_id?: string | null;
  allow_duplicate?: boolean;
}

export interface BudgetCategoryItem {
  budget_id: number | null;
  category_id: number;
  category_name: string;
  category_color: string;
  category_icon: string;
  limit: number;
  spent: number;
  remaining: number;
  percent: number;
  alert_level: BudgetAlertLevel;
}

export interface BudgetAlert {
  scope: 'global' | 'category';
  category_id: number | null;
  name: string;
  limit: number;
  spent: number;
  percent: number;
  alert_level: BudgetAlertLevel;
  message: string;
}

export interface BudgetSummary {
  year: number;
  month: number;
  start_date: string;
  end_date: string;
  global_budget_id: number | null;
  global_limit: number;
  total_spent: number;
  global_remaining: number;
  global_percent: number;
  global_alert_level: BudgetAlertLevel;
  categories: BudgetCategoryItem[];
  alerts: BudgetAlert[];
}

export interface BudgetSaveInput {
  year: number;
  month: number;
  global_limit?: number | null;
  items?: Array<{ category_id: number; amount: number }>;
}

export interface RecurringIncome {
  id: number;
  name: string;
  income_type: string;
  expected_amount: number;
  account_id: number;
  account_name?: string;
  frequency: Frequency;
  custom_interval_days: number | null;
  day_of_month: number | null;
  next_due_date: string;
  is_active: boolean;
  notes: string;
  created_at: string;
}

export interface RecurringIncomeInput {
  name: string;
  income_type: string;
  expected_amount: number;
  account_id: number;
  frequency: Frequency;
  custom_interval_days?: number | null;
  day_of_month?: number | null;
  next_due_date: string;
  is_active?: boolean;
  notes?: string;
}

export interface RecurringIncomeOccurrence {
  id: number;
  recurring_income_id: number;
  name: string;
  income_type: string;
  account_id: number;
  account_name?: string;
  expected_date: string;
  expected_amount: number;
  status: 'pendiente' | 'confirmado' | 'omitido';
  movement_id: number | null;
  confirmed_at: string | null;
  frequency?: Frequency;
}

export interface FixedPayment {
  id: number;
  name: string;
  category_id: number | null;
  category_name?: string | null;
  category_color?: string | null;
  account_id: number;
  account_name?: string;
  amount: number;
  frequency: Frequency;
  custom_interval_days: number | null;
  due_day: number | null;
  next_due_date: string;
  reminder_days: number;
  is_active: boolean;
  notes: string;
  created_at: string;
}

export interface FixedPaymentInput {
  name: string;
  category_id?: number | null;
  account_id: number;
  amount: number;
  frequency: Frequency;
  custom_interval_days?: number | null;
  due_day?: number | null;
  next_due_date: string;
  reminder_days?: number;
  is_active?: boolean;
  notes?: string;
}

export interface FixedPaymentOccurrence {
  id: number;
  fixed_payment_id: number;
  name: string;
  category_id: number | null;
  category_name?: string | null;
  category_color?: string | null;
  account_id: number;
  account_name?: string;
  due_date: string;
  expected_amount: number;
  status: 'pendiente' | 'pagado' | 'omitido';
  display_status: FixedDisplayStatus;
  is_due_soon: boolean;
  days_until_due: number;
  movement_id: number | null;
  paid_at: string | null;
  frequency?: Frequency;
}

export interface FixedPaymentAlerts {
  overdue_count: number;
  overdue_total: number;
  due_soon_count: number;
  due_soon_total: number;
  pending_month_total: number;
}

export interface OccurrenceConfirmInput {
  amount?: number;
  date?: string;
  account_id?: number;
  notes?: string;
}

export interface DashboardKPIs {
  total_liquidity: number;
  total_available: number;
  total_savings: number;
  month_income: number;
  month_expense: number;
  month_balance: number;
  total_debt: number;
  net_worth: number;
  month_debt_payments: number;
  month_savings_deposits: number;
  month_savings_withdrawals: number;
  savings_rate: number;
}

export interface DashboardData {
  period: CycleRange;
  kpis: DashboardKPIs;
  charts: {
    income_vs_expense_6m: Array<{
      label: string;
      year: number;
      month: number;
      income: number;
      expense: number;
      balance: number;
    }>;
    expense_by_category: Array<{
      category_id: number | null;
      name: string;
      color: string;
      amount: number;
      percent: number;
    }>;
    net_worth_evolution_6m: Array<{
      label: string;
      liquidity: number;
      debt: number;
      net_worth: number;
    }>;
    budget_vs_actual: Array<{
      category_id: number;
      name: string;
      budget: number;
      actual: number;
      percent: number;
      alert_level: BudgetAlertLevel;
    }>;
    balances_by_account: Array<{
      account_id: number;
      name: string;
      color: string;
      available: number;
      savings_held: number;
      total: number;
    }>;
  };
  upcoming_fixed: FixedPaymentOccurrence[];
  pending_recurring: RecurringIncomeOccurrence[];
  budget_alerts: BudgetAlert[];
  recent_movements: Movement[];
}

export interface AccountReconciliation {
  id: number | null;
  account_id: number;
  account_name: string;
  account_type: AccountType;
  account_color: string;
  calculated_available: number;
  calculated_savings_held: number;
  calculated_total_balance: number;
  bank_real_balance: number | null;
  discrepancy: number | null;
  notes: string;
  reconciled_at: string | null;
}

export interface MonthClosureSnapshot {
  id: number;
  year: number;
  month: number;
  start_date: string;
  end_date: string;
  opening_balance: number;
  total_income: number;
  total_expense: number;
  total_debt_payments: number;
  total_savings_deposits: number;
  total_savings_withdrawals: number;
  ending_available: number;
  ending_savings: number;
  ending_total: number;
  notes: string;
  closed_at: string;
}

export interface MonthClosureView {
  period: CycleRange;
  is_closed: boolean;
  snapshot: MonthClosureSnapshot | null;
  live: {
    opening_available: number;
    opening_savings: number;
    opening_total: number;
    total_income: number;
    total_expense: number;
    total_transfers: number;
    total_debt_payments: number;
    total_savings_deposits: number;
    total_savings_withdrawals: number;
    ending_available: number;
    ending_savings: number;
    ending_total: number;
    budget_limit: number;
    budget_spent: number;
    budget_variance: number;
  };
  reconciliations: AccountReconciliation[];
}

export interface ReportsData {
  period: CycleRange;
  compare_period: CycleRange | null;
  monthly_summary: {
    income: number;
    expense: number;
    balance: number;
    debt_payments: number;
    savings_deposits: number;
    savings_withdrawals: number;
    transfers: number;
    fees_4x1000: number;
    savings_rate: number;
  };
  expenses_by_category: Array<{
    category_id: number | null;
    name: string;
    color: string;
    amount: number;
    count: number;
    percent: number;
  }>;
  incomes_by_type: Array<{
    income_type: string;
    amount: number;
    count: number;
    percent: number;
  }>;
  cashflow_history: Array<{
    label: string;
    year: number;
    month: number;
    income: number;
    expense: number;
    balance: number;
    debt_payments: number;
    savings_net: number;
  }>;
  budget_performance: BudgetSummary;
  debts_report: {
    summary: DebtSummary;
    items: Debt[];
  };
  savings_report: {
    summary: SavingsSummary;
    items: SavingsGoal[];
  };
  by_account_and_method: {
    by_account: Array<{
      account_id: number;
      name: string;
      color: string;
      income: number;
      expense: number;
      available_balance: number;
      savings_held: number;
      total_bank_balance: number;
    }>;
    by_payment_method: Array<{
      payment_method: string;
      amount: number;
      count: number;
      percent: number;
    }>;
  };
  comparison: {
    current: { income: number; expense: number; balance: number; debt_payments: number; savings_net: number };
    previous: { income: number; expense: number; balance: number; debt_payments: number; savings_net: number };
    diff: {
      income: number;
      income_percent: number | null;
      expense: number;
      expense_percent: number | null;
      balance: number;
    };
    category_diffs: Array<{
      category_name: string;
      current: number;
      previous: number;
      diff: number;
    }>;
  } | null;
}

export interface BackupPayload {
  version: number;
  exported_at: string;
  app: string;
  user_settings: {
    name: string;
    currency: string;
    cycle_start_day: number;
    theme_mode?: ThemeMode;
    onboarding_completed?: boolean;
  };
  data: {
    accounts: unknown[];
    categories: unknown[];
    movements: unknown[];
    budgets: unknown[];
    debts: unknown[];
    savings_goals: unknown[];
    recurring_incomes: unknown[];
    recurring_income_occurrences: unknown[];
    fixed_payments: unknown[];
    fixed_payment_occurrences: unknown[];
    month_closures: unknown[];
    account_reconciliations: unknown[];
  };
}

/* -------------------------------------------------------------------------- */
/*                       Internal Persisted State Types                       */
/* -------------------------------------------------------------------------- */

export interface StoredProfile {
  name: string;
  currency: string;
  cycle_start_day: number;
  theme_mode?: ThemeMode;
  pin_hash: string | null;
  pin_salt: string | null;
  pin_length: number;
  onboarding_completed: boolean;
  created_at: string;
}

export interface StoredAccount {
  id: number;
  name: string;
  type: AccountType;
  initial_balance_cents: number;
  opened_at: string;
  description: string;
  color: string;
  icon: string;
  is_archived: boolean;
  created_at: string;
}

export interface StoredCategory {
  id: number;
  name: string;
  icon: string;
  color: string;
  is_default: boolean;
  is_archived: boolean;
}

export interface StoredDebt {
  id: number;
  name: string;
  creditor: string;
  type: DebtType;
  original_amount_cents: number;
  initial_paid_cents: number;
  monthly_installment_cents: number;
  interest_rate_monthly: number;
  total_installments: number | null;
  initial_installments_paid: number;
  due_day: number | null;
  start_date: string;
  target_end_date: string | null;
  status: DebtStatus;
  notes: string;
  created_at: string;
}

export interface StoredSavingsGoal {
  id: number;
  name: string;
  account_id: number;
  target_amount_cents: number;
  initial_saved_cents: number;
  monthly_target_cents: number;
  target_date: string | null;
  icon: string;
  color: string;
  status: SavingsGoalStatus;
  notes: string;
  created_at: string;
}

export interface StoredMovement {
  id: number;
  type: MovementType;
  amount_cents: number;
  date: string;
  description: string;
  account_id: number;
  to_account_id: number | null;
  category_id: number | null;
  income_type: string | null;
  payment_method: PaymentMethod | null;
  debt_id: number | null;
  principal_cents: number;
  interest_cents: number;
  installments_covered: number;
  savings_goal_id: number | null;
  fee_cents: number;
  parent_movement_id: number | null;
  is_system_linked: boolean;
  notes: string;
  client_request_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoredBudget {
  id: number;
  year: number;
  month: number;
  category_id: number | null; // null = global budget
  amount_cents: number;
  updated_at: string;
}

export interface StoredRecurringIncome {
  id: number;
  name: string;
  income_type: string;
  expected_amount_cents: number;
  account_id: number;
  frequency: Frequency;
  custom_interval_days: number | null;
  day_of_month: number | null;
  next_due_date: string;
  is_active: boolean;
  notes: string;
  created_at: string;
}

export interface StoredRecurringIncomeOccurrence {
  id: number;
  recurring_income_id: number;
  expected_date: string;
  expected_amount_cents: number;
  status: 'pendiente' | 'confirmado' | 'omitido';
  movement_id: number | null;
  confirmed_at: string | null;
}

export interface StoredFixedPayment {
  id: number;
  name: string;
  category_id: number | null;
  account_id: number;
  amount_cents: number;
  frequency: Frequency;
  custom_interval_days: number | null;
  due_day: number | null;
  next_due_date: string;
  reminder_days: number;
  is_active: boolean;
  notes: string;
  created_at: string;
}

export interface StoredFixedPaymentOccurrence {
  id: number;
  fixed_payment_id: number;
  due_date: string;
  expected_amount_cents: number;
  status: 'pendiente' | 'pagado' | 'omitido';
  movement_id: number | null;
  paid_at: string | null;
}

export interface StoredMonthClosure {
  id: number;
  year: number;
  month: number;
  start_date: string;
  end_date: string;
  opening_balance_cents: number;
  total_income_cents: number;
  total_expense_cents: number;
  total_debt_payments_cents: number;
  total_savings_deposits_cents: number;
  total_savings_withdrawals_cents: number;
  ending_available_cents: number;
  ending_savings_cents: number;
  ending_total_cents: number;
  notes: string;
  closed_at: string;
}

export interface StoredAccountReconciliation {
  id: number;
  year: number;
  month: number;
  account_id: number;
  calculated_available_cents: number;
  calculated_savings_held_cents: number;
  calculated_total_cents: number;
  bank_real_balance_cents: number | null;
  discrepancy_cents: number | null;
  notes: string;
  reconciled_at: string;
}

export interface LedgerCounters {
  account: number;
  category: number;
  debt: number;
  savings_goal: number;
  movement: number;
  budget: number;
  recurring_income: number;
  recurring_income_occurrence: number;
  fixed_payment: number;
  fixed_payment_occurrence: number;
  month_closure: number;
  account_reconciliation: number;
}

export interface LedgerState {
  schema_version: number;
  profile: StoredProfile;
  counters: LedgerCounters;
  accounts: StoredAccount[];
  categories: StoredCategory[];
  debts: StoredDebt[];
  savings_goals: StoredSavingsGoal[];
  movements: StoredMovement[];
  budgets: StoredBudget[];
  recurring_incomes: StoredRecurringIncome[];
  recurring_income_occurrences: StoredRecurringIncomeOccurrence[];
  fixed_payments: StoredFixedPayment[];
  fixed_payment_occurrences: StoredFixedPaymentOccurrence[];
  month_closures: StoredMonthClosure[];
  account_reconciliations: StoredAccountReconciliation[];
}
