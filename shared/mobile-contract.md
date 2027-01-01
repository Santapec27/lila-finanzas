# Lila Finanzas Móvil — Shared Contract (`mobile-core` → `mobile-ui-a` & `mobile-ui-b`)

## 1. Zero Demo Data Guarantee
- Initial state (`createInitialState()`) has `onboarding_completed: false`, empty `profile.name`, NO PIN, NO accounts, NO movements, NO debts, NO savings goals, NO budgets, NO fixed payments, NO recurring incomes, NO closures.
- ONLY the **18 editable expense categories** (`DEFAULT_EXPENSE_CATEGORIES_META`) are pre-loaded.
- First launch renders Onboarding until `completeOnboarding({ name, cycle_start_day, pin? })` is called.

## 2. Routes (`MobileRoute` in `src/types/finance.ts`)
`'inicio' | 'movimientos' | 'cuentas' | 'presupuestos' | 'deudas' | 'ahorros' | 'pagos_fijos' | 'ingresos_recurrentes' | 'cierre' | 'informes' | 'configuracion'`

## 3. Context Hook (`useMobileApp()` from `src/context/MobileAppContext.tsx`)
All mutators throw `LedgerError` (with `.code`, `.message`, `.extra`) on validation/business rule errors (e.g., `POSSIBLE_DUPLICATE`, `OVERPAYMENT`, `INSUFFICIENT_SAVINGS`, `ACCOUNT_IN_USE`, `CATEGORY_IN_USE`, `DEBT_IN_USE`, `GOAL_IN_USE`, `SELF_TRANSFER`, `INVALID_DATE`, `INVALID_BACKUP`, `ORPHAN_FK`, `INVALID_PIN`).

- **State & Nav**: `ready`, `state`, `profile`, `isLocked`, `route`, `setRoute(r)`, `activePeriod` (`{ year, month }`), `setActivePeriod(y, m)`, `quickCreateOpen`, `openQuickCreate()`, `closeQuickCreate()`
- **Derived arrays**: `accounts`, `allAccounts`, `categories`, `allCategories`, `debtsData`, `savingsData`, `recurringIncomes`, `fixedPayments`, `monthClosures`
- **Selectors**:
  - `getDashboard(year?, month?)` → `DashboardData` (8 KPIs + 5 chart series + upcoming/pending/alerts/recent)
  - `getMovements(params?)` → `MovementListResult`
  - `getBudgets(year?, month?)` → `BudgetSummary`
  - `getRecurringForPeriod(year?, month?)` → `RecurringIncomeOccurrence[]`
  - `getFixedForPeriod(year?, month?)` → `{ occurrences, alerts }`
  - `getClosureView(year?, month?)` → `MonthClosureView`
  - `getReports({ year?, month?, compareYear?, compareMonth? })` → `ReportsData`
- **Security & Profile**: `completeOnboarding`, `updateProfile`, `unlockWithPin`, `lockApp`, `setPinLock`, `removePinLock`
- **CRUD**:
  - `createAccount`, `updateAccount`, `deleteAccount`
  - `createCategory`, `updateCategory`, `deleteCategory`
  - `createMovement`, `updateMovement`, `deleteMovement`
  - `createDebt`, `updateDebt`, `deleteDebt`, `recordDebtPayment`
  - `createSavingsGoal`, `updateSavingsGoal`, `deleteSavingsGoal`, `depositSavingsGoal`, `withdrawSavingsGoal`
  - `saveBudgets`, `copyBudgetsFromPreviousMonth`
  - `createRecurringIncome`, `updateRecurringIncome`, `deleteRecurringIncome`, `confirmRecurringOccurrence`, `skipRecurringOccurrence`, `undoRecurringOccurrence`
  - `createFixedPayment`, `updateFixedPayment`, `deleteFixedPayment`, `confirmFixedOccurrence`, `skipFixedOccurrence`, `undoFixedOccurrence`
  - `closeMonth`, `saveReconciliation`
- **Exports & Backup**: `exportBackupJson()`, `restoreBackupJson(rawPayload)`, `exportExcel(year?, month?)`, `exportPdf(year?, month?)`, `resetAllData()`
- **UX**: `toasts`, `showToast(msg, type?)`, `dismissToast(id)`, `hapticLight()`

## 4. UI Kit (`src/components/ui.tsx`)
`Card`, `StatCard`, `Button` (`min-h-[44px]`), `Input`, `Select`, `Textarea`, `MoneyInput` (`inputMode="decimal"`), `Badge`, `ProgressBar`, `Modal` (100% solid opaque `#FFFFFF` bottom-sheet animating ONLY `transform: translateY`), `ConfirmDialog`, `EmptyState`, `AlertBanner`, `Tabs`, `MonthSelector`, `SectionHeader`, `Spinner`.

## 5. Formatting Utils (`src/utils/format.ts`)
`cn`, `formatCOP`, `formatCompactCOP`, `parseISODate`, `isValidISODate`, `toISODate`, `todayISODate`, `formatDateCO`, `getMonthNameES`, `getDaysInMonth`, `addDays`, `diffDays`, `addMonthsAnchored`, `addYearsAnchored`, `shiftYearMonth`, `advanceOccurrenceDate`, `getCycleRange`, `getCurrentCycle`, `calc4x1000`.

## 6. CSS Helpers (`src/styles/index.css`)
`.safe-top`, `.safe-bottom`, `.pb-nav`, `.tabular-nums`, `.card-surface`, `.gradient-lilac`, `.gradient-lilac-soft`, `.no-scrollbar`, `.modal-sheet-opaque`, `.animate-sheet-up`, `.animate-toast`.
