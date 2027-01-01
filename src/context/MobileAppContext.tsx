import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import type {
  Account,
  AccountInput,
  BudgetSaveInput,
  BudgetSummary,
  Category,
  CategoryInput,
  DashboardData,
  Debt,
  DebtInput,
  DebtListResult,
  DebtPaymentInput,
  FixedPayment,
  FixedPaymentAlerts,
  FixedPaymentInput,
  FixedPaymentOccurrence,
  LedgerState,
  MobileRoute,
  MonthClosureSnapshot,
  MonthClosureView,
  Movement,
  MovementFilterParams,
  MovementInput,
  MovementListResult,
  OccurrenceConfirmInput,
  ProfileSettings,
  RecurringIncome,
  RecurringIncomeInput,
  RecurringIncomeOccurrence,
  ReportsData,
  SavingsGoal,
  SavingsGoalInput,
  SavingsListResult,
  SavingsTransferInput,
  ThemeMode,
} from '../types/finance';
import {
  LedgerError,
  closeMonth as engineCloseMonth,
  completeOnboarding as engineCompleteOnboarding,
  confirmFixedOccurrence as engineConfirmFixedOccurrence,
  confirmRecurringOccurrence as engineConfirmRecurringOccurrence,
  copyBudgetsFromPreviousMonth as engineCopyBudgetsPrev,
  createAccount as engineCreateAccount,
  createCategory as engineCreateCategory,
  createDebt as engineCreateDebt,
  createFixedPayment as engineCreateFixedPayment,
  createMovement as engineCreateMovement,
  createRecurringIncome as engineCreateRecurringIncome,
  createSavingsGoal as engineCreateSavingsGoal,
  deleteAccount as engineDeleteAccount,
  deleteCategory as engineDeleteCategory,
  deleteDebt as engineDeleteDebt,
  deleteFixedPayment as engineDeleteFixedPayment,
  deleteMovement as engineDeleteMovement,
  deleteRecurringIncome as engineDeleteRecurringIncome,
  deleteSavingsGoal as engineDeleteSavingsGoal,
  depositToSavingsGoal as engineDepositSavings,
  getBudgetSummary,
  getDashboardData,
  getMonthClosureView,
  getProfile,
  getReportsData,
  listAccounts,
  listCategories,
  listDebts,
  listFixedOccurrences,
  listFixedPayments,
  listMonthClosures,
  listMovements,
  listRecurringIncomes,
  listRecurringOccurrences,
  listSavingsGoals,
  recordDebtPayment as engineRecordDebtPayment,
  removePinLock as engineRemovePinLock,
  saveAccountReconciliation as engineSaveReconciliation,
  saveBudgets as engineSaveBudgets,
  setPinLock as engineSetPinLock,
  skipFixedOccurrence as engineSkipFixedOccurrence,
  skipRecurringOccurrence as engineSkipRecurringOccurrence,
  undoFixedOccurrence as engineUndoFixedOccurrence,
  undoRecurringOccurrence as engineUndoRecurringOccurrence,
  updateAccount as engineUpdateAccount,
  updateCategory as engineUpdateCategory,
  updateDebt as engineUpdateDebt,
  updateFixedPayment as engineUpdateFixedPayment,
  updateMovement as engineUpdateMovement,
  updateProfile as engineUpdateProfile,
  updateRecurringIncome as engineUpdateRecurringIncome,
  updateSavingsGoal as engineUpdateSavingsGoal,
  validateAndRestoreBackup,
  verifyPin as engineVerifyPin,
  withdrawFromSavingsGoal as engineWithdrawSavings,
} from '../engine/accounting';
import {
  clearAllPersistedData,
  flushPendingSave,
  loadPersistedState,
  saveStateDebounced,
  saveStateImmediate,
} from '../storage/persistence';
import { getCurrentCycle, todayISODate } from '../utils/format';
import {
  exportExcelReportFile,
  exportJsonBackupFile,
  exportPdfReportFile,
} from '../utils/mobileExports';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

export interface MobileAppContextValue {
  ready: boolean;
  state: LedgerState | null;
  profile: ProfileSettings;
  isLocked: boolean;
  route: MobileRoute;
  setRoute: (route: MobileRoute) => void;
  activePeriod: { year: number; month: number };
  setActivePeriod: (year: number, month: number) => void;

  // Derived snapshots
  accounts: Account[];
  allAccounts: Account[];
  categories: Category[];
  allCategories: Category[];
  debtsData: DebtListResult;
  savingsData: SavingsListResult;
  recurringIncomes: RecurringIncome[];
  fixedPayments: FixedPayment[];
  monthClosures: MonthClosureSnapshot[];

  // Dynamic selectors
  getDashboard: (year?: number, month?: number) => DashboardData;
  getMovements: (params?: MovementFilterParams) => MovementListResult;
  getBudgets: (year?: number, month?: number) => BudgetSummary;
  getRecurringForPeriod: (year?: number, month?: number) => RecurringIncomeOccurrence[];
  getFixedForPeriod: (
    year?: number,
    month?: number
  ) => { occurrences: FixedPaymentOccurrence[]; alerts: FixedPaymentAlerts };
  getClosureView: (year?: number, month?: number) => MonthClosureView;
  getReports: (opts?: {
    year?: number;
    month?: number;
    compareYear?: number;
    compareMonth?: number;
  }) => ReportsData;

  // Profile & security
  completeOnboarding: (input: {
    name: string;
    cycle_start_day?: number;
    pin?: string | null;
    theme_mode?: ThemeMode;
  }) => Promise<void>;
  updateProfile: (input: { name?: string; cycle_start_day?: number; theme_mode?: ThemeMode }) => void;
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  setThemeMode: (mode: ThemeMode) => void;
  unlockWithPin: (pin: string) => Promise<boolean>;
  lockApp: () => void;
  setPinLock: (newPin: string, currentPin?: string) => Promise<void>;
  removePinLock: (currentPin: string) => Promise<void>;

  // CRUD actions
  createAccount: (input: AccountInput) => Account;
  updateAccount: (id: number, input: Partial<AccountInput> & { is_archived?: boolean }) => Account;
  deleteAccount: (id: number) => void;

  createCategory: (input: CategoryInput) => Category;
  updateCategory: (id: number, input: Partial<CategoryInput> & { is_archived?: boolean }) => Category;
  deleteCategory: (id: number) => void;

  createMovement: (input: MovementInput) => Movement;
  updateMovement: (id: number, input: Partial<MovementInput>) => Movement;
  deleteMovement: (id: number) => void;

  createDebt: (input: DebtInput) => Debt;
  updateDebt: (id: number, input: Partial<DebtInput>) => Debt;
  deleteDebt: (id: number) => void;
  recordDebtPayment: (debtId: number, input: DebtPaymentInput) => { movement: Movement; debt: Debt };

  createSavingsGoal: (input: SavingsGoalInput) => SavingsGoal;
  updateSavingsGoal: (id: number, input: Partial<SavingsGoalInput>) => SavingsGoal;
  deleteSavingsGoal: (id: number) => void;
  depositSavingsGoal: (goalId: number, input: SavingsTransferInput) => { movement: Movement; goal: SavingsGoal };
  withdrawSavingsGoal: (goalId: number, input: SavingsTransferInput) => { movement: Movement; goal: SavingsGoal };

  saveBudgets: (input: BudgetSaveInput) => BudgetSummary;
  copyBudgetsFromPreviousMonth: (year: number, month: number) => { summary: BudgetSummary; copiedCount: number };

  createRecurringIncome: (input: RecurringIncomeInput) => RecurringIncome;
  updateRecurringIncome: (id: number, input: Partial<RecurringIncomeInput>) => RecurringIncome;
  deleteRecurringIncome: (id: number) => void;
  confirmRecurringOccurrence: (occurrenceId: number, input?: OccurrenceConfirmInput) => Movement;
  skipRecurringOccurrence: (occurrenceId: number) => void;
  undoRecurringOccurrence: (occurrenceId: number) => void;

  createFixedPayment: (input: FixedPaymentInput) => FixedPayment;
  updateFixedPayment: (id: number, input: Partial<FixedPaymentInput>) => FixedPayment;
  deleteFixedPayment: (id: number) => void;
  confirmFixedOccurrence: (occurrenceId: number, input?: OccurrenceConfirmInput) => Movement;
  skipFixedOccurrence: (occurrenceId: number) => void;
  undoFixedOccurrence: (occurrenceId: number) => void;

  closeMonth: (year: number, month: number, notes?: string) => MonthClosureView;
  saveReconciliation: (input: {
    year: number;
    month: number;
    account_id: number;
    bank_real_balance: number | null;
    notes?: string;
  }) => MonthClosureView;

  // Exports, backup & reset
  exportBackupJson: () => Promise<{ shared: boolean; filename: string }>;
  restoreBackupJson: (rawPayload: unknown) => Promise<void>;
  exportExcel: (year?: number, month?: number) => Promise<{ shared: boolean; filename: string }>;
  exportPdf: (year?: number, month?: number) => Promise<{ shared: boolean; filename: string }>;
  resetAllData: () => Promise<void>;

  // UX feedback
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastType) => void;
  dismissToast: (id: number) => void;
  hapticLight: () => void;
  quickCreateOpen: boolean;
  openQuickCreate: () => void;
  closeQuickCreate: () => void;
}

const THEME_STORAGE_KEY = 'lila_theme_mode';

function readInitialThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // ignore storage access issues
  }
  return 'system';
}

function detectSystemDark(): boolean {
  try {
    const native = (window as unknown as {
      LilaNativeTheme?: { isSystemDark?: () => boolean };
    }).LilaNativeTheme;
    if (native && typeof native.isSystemDark === 'function') {
      return Boolean(native.isSystemDark());
    }
    return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  } catch {
    return false;
  }
}

const DEFAULT_EMPTY_PROFILE: ProfileSettings = {
  name: '',
  currency: 'COP',
  cycle_start_day: 1,
  theme_mode: 'system',
  has_pin_lock: false,
  pin_length: 0,
  onboarding_completed: false,
  created_at: '',
};

const MobileAppContext = createContext<MobileAppContextValue | null>(null);

export const MobileAppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<LedgerState | null>(null);
  const stateRef = useRef<LedgerState | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [route, setRoute] = useState<MobileRoute>('inicio');
  const [activePeriod, setActivePeriodState] = useState(() => getCurrentCycle(todayISODate(), 1));
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(0);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readInitialThemeMode);
  const [systemDark, setSystemDark] = useState<boolean>(detectSystemDark);

  const resolvedTheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  // Listen to both browser matchMedia and native Android configuration changes
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMqChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    const onNativeTheme = (e: Event) => {
      const detail = (e as CustomEvent<{ isDark?: boolean }>).detail;
      if (detail && typeof detail.isDark === 'boolean') {
        setSystemDark(detail.isDark);
      } else {
        setSystemDark(detectSystemDark());
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setSystemDark(detectSystemDark());
      }
    };

    if (mq) {
      mq.addEventListener?.('change', onMqChange);
    }
    window.addEventListener('lila-native-system-theme', onNativeTheme);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (mq) {
        mq.removeEventListener?.('change', onMqChange);
      }
      window.removeEventListener('lila-native-system-theme', onNativeTheme);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Apply resolved theme to DOM, meta theme-color, and native Android bars
  useEffect(() => {
    const isDark = resolvedTheme === 'dark';
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = resolvedTheme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#130E1E' : '#FAF8FF');
    }

    if (Capacitor.isNativePlatform()) {
      StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
      StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => undefined);
      StatusBar.setBackgroundColor({ color: isDark ? '#130E1E' : '#FAF8FF' }).catch(
        () => undefined
      );
      try {
        const native = (window as unknown as {
          LilaNativeTheme?: { setTheme?: (mode: string, isDark: boolean) => void; setDark?: (isDark: boolean) => void };
        }).LilaNativeTheme;
        if (native?.setTheme) {
          native.setTheme(themeMode, isDark);
        } else {
          native?.setDark?.(isDark);
        }
      } catch {
        // ignore if bridge isn't registered yet
      }
    }
  }, [resolvedTheme, themeMode]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const hapticLight = useCallback(() => {
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    loadPersistedState()
      .then((loaded) => {
        if (!mounted) return;
        stateRef.current = loaded;
        setState(loaded);
        const persistedTheme = loaded.profile.theme_mode;
        if (persistedTheme === 'light' || persistedTheme === 'dark' || persistedTheme === 'system') {
          setThemeModeState(persistedTheme);
          try {
            localStorage.setItem(THEME_STORAGE_KEY, persistedTheme);
          } catch {
            // ignore
          }
        }
        setActivePeriodState(getCurrentCycle(todayISODate(), loaded.profile.cycle_start_day || 1));
        if (loaded.profile.onboarding_completed && loaded.profile.pin_hash && loaded.profile.pin_salt) {
          setIsLocked(true);
        }
        setReady(true);
      })
      .catch(() => {
        if (!mounted) return;
        setReady(true);
      });

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSave();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleVisibility);

    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleVisibility);
      void flushPendingSave();
    };
  }, []);

  const requireState = useCallback((): LedgerState => {
    if (!stateRef.current) {
      throw new LedgerError(500, 'NOT_READY', 'La base de datos local aún está cargando.');
    }
    return stateRef.current;
  }, []);

  const commit = useCallback((next: LedgerState, immediate = false) => {
    stateRef.current = next;
    setState(next);
    if (immediate) {
      void saveStateImmediate(next);
    } else {
      saveStateDebounced(next);
    }
  }, []);

  const setActivePeriod = useCallback((year: number, month: number) => {
    setActivePeriodState({ year, month });
  }, []);

  const profile = useMemo(
    () => (state ? getProfile(state) : DEFAULT_EMPTY_PROFILE),
    [state]
  );

  const accounts = useMemo(() => (state ? listAccounts(state) : []), [state]);
  const allAccounts = useMemo(
    () => (state ? listAccounts(state, { includeArchived: true }) : []),
    [state]
  );
  const categories = useMemo(() => (state ? listCategories(state) : []), [state]);
  const allCategories = useMemo(
    () => (state ? listCategories(state, { includeArchived: true }) : []),
    [state]
  );
  const debtsData = useMemo(
    () =>
      state
        ? listDebts(state)
        : {
            debts: [],
            summary: {
              total_original: 0,
              total_paid_principal: 0,
              total_paid_interest: 0,
              total_remaining: 0,
              total_monthly_installments: 0,
              active_count: 0,
              paid_count: 0,
            },
          },
    [state]
  );
  const savingsData = useMemo(
    () =>
      state
        ? listSavingsGoals(state)
        : {
            goals: [],
            summary: {
              total_target: 0,
              total_saved: 0,
              total_remaining: 0,
              overall_percent: 0,
              active_count: 0,
              completed_count: 0,
            },
          },
    [state]
  );
  const recurringIncomes = useMemo(
    () => (state ? listRecurringIncomes(state) : []),
    [state]
  );
  const fixedPayments = useMemo(
    () => (state ? listFixedPayments(state) : []),
    [state]
  );
  const monthClosures = useMemo(
    () => (state ? listMonthClosures(state) : []),
    [state]
  );

  const value = useMemo<MobileAppContextValue>(() => {
    const getDashboard = (year?: number, month?: number) =>
      getDashboardData(requireState(), year ?? activePeriod.year, month ?? activePeriod.month);

    const getMovements = (params?: MovementFilterParams) =>
      listMovements(requireState(), params);

    const getBudgets = (year?: number, month?: number) =>
      getBudgetSummary(requireState(), year ?? activePeriod.year, month ?? activePeriod.month);

    const getRecurringForPeriod = (year?: number, month?: number) =>
      listRecurringOccurrences(
        requireState(),
        year ?? activePeriod.year,
        month ?? activePeriod.month
      );

    const getFixedForPeriod = (year?: number, month?: number) =>
      listFixedOccurrences(
        requireState(),
        year ?? activePeriod.year,
        month ?? activePeriod.month
      );

    const getClosureView = (year?: number, month?: number) =>
      getMonthClosureView(requireState(), year ?? activePeriod.year, month ?? activePeriod.month);

    const getReports = (opts?: {
      year?: number;
      month?: number;
      compareYear?: number;
      compareMonth?: number;
    }) =>
      getReportsData(requireState(), {
        year: opts?.year ?? activePeriod.year,
        month: opts?.month ?? activePeriod.month,
        compareYear: opts?.compareYear,
        compareMonth: opts?.compareMonth,
      });

    return {
      ready,
      state,
      profile,
      isLocked,
      route,
      setRoute: (nextRoute: MobileRoute) => {
        setRoute(nextRoute);
        hapticLight();
      },
      activePeriod,
      setActivePeriod,
      accounts,
      allAccounts,
      categories,
      allCategories,
      debtsData,
      savingsData,
      recurringIncomes,
      fixedPayments,
      monthClosures,

      getDashboard,
      getMovements,
      getBudgets,
      getRecurringForPeriod,
      getFixedForPeriod,
      getClosureView,
      getReports,

      completeOnboarding: async (input) => {
        const next = await engineCompleteOnboarding(requireState(), input);
        commit(next, true);
        setActivePeriodState(getCurrentCycle(todayISODate(), next.profile.cycle_start_day || 1));
        setIsLocked(false);
        showToast('¡Bienvenida a Lila Finanzas!', 'success');
      },
      updateProfile: (input) => {
        const next = engineUpdateProfile(requireState(), input);
        commit(next, true);
        if (input.cycle_start_day !== undefined) {
          setActivePeriodState(getCurrentCycle(todayISODate(), next.profile.cycle_start_day));
        }
        if (input.theme_mode !== undefined) {
          setThemeModeState(input.theme_mode);
          try {
            localStorage.setItem(THEME_STORAGE_KEY, input.theme_mode);
          } catch {
            // ignore
          }
        }
        showToast('Perfil actualizado', 'success');
      },
      themeMode,
      resolvedTheme,
      setThemeMode: (mode) => {
        setThemeModeState(mode);
        try {
          localStorage.setItem(THEME_STORAGE_KEY, mode);
        } catch {
          // ignore
        }
        if (stateRef.current) {
          const next = engineUpdateProfile(stateRef.current, { theme_mode: mode });
          commit(next, true);
        }
        hapticLight();
      },
      unlockWithPin: async (pin) => {
        const ok = await engineVerifyPin(requireState(), pin);
        if (ok) {
          setIsLocked(false);
          hapticLight();
        }
        return ok;
      },
      lockApp: () => {
        if (profile.has_pin_lock) {
          setIsLocked(true);
        }
      },
      setPinLock: async (newPin, currentPin) => {
        const next = await engineSetPinLock(requireState(), newPin, currentPin);
        commit(next, true);
        showToast('Bloqueo por PIN actualizado', 'success');
      },
      removePinLock: async (currentPin) => {
        const next = await engineRemovePinLock(requireState(), currentPin);
        commit(next, true);
        setIsLocked(false);
        showToast('Bloqueo por PIN desactivado', 'info');
      },

      createAccount: (input) => {
        const res = engineCreateAccount(requireState(), input);
        commit(res.state);
        hapticLight();
        return res.account;
      },
      updateAccount: (id, input) => {
        const res = engineUpdateAccount(requireState(), id, input);
        commit(res.state);
        return res.account;
      },
      deleteAccount: (id) => {
        const next = engineDeleteAccount(requireState(), id);
        commit(next);
      },

      createCategory: (input) => {
        const res = engineCreateCategory(requireState(), input);
        commit(res.state);
        return res.category;
      },
      updateCategory: (id, input) => {
        const res = engineUpdateCategory(requireState(), id, input);
        commit(res.state);
        return res.category;
      },
      deleteCategory: (id) => {
        const next = engineDeleteCategory(requireState(), id);
        commit(next);
      },

      createMovement: (input) => {
        const res = engineCreateMovement(requireState(), input);
        commit(res.state);
        hapticLight();
        return res.movement;
      },
      updateMovement: (id, input) => {
        const res = engineUpdateMovement(requireState(), id, input);
        commit(res.state);
        return res.movement;
      },
      deleteMovement: (id) => {
        const next = engineDeleteMovement(requireState(), id);
        commit(next);
      },

      createDebt: (input) => {
        const res = engineCreateDebt(requireState(), input);
        commit(res.state);
        return res.debt;
      },
      updateDebt: (id, input) => {
        const res = engineUpdateDebt(requireState(), id, input);
        commit(res.state);
        return res.debt;
      },
      deleteDebt: (id) => {
        const next = engineDeleteDebt(requireState(), id);
        commit(next);
      },
      recordDebtPayment: (debtId, input) => {
        const res = engineRecordDebtPayment(requireState(), debtId, input);
        commit(res.state);
        hapticLight();
        return { movement: res.movement, debt: res.debt };
      },

      createSavingsGoal: (input) => {
        const res = engineCreateSavingsGoal(requireState(), input);
        commit(res.state);
        return res.goal;
      },
      updateSavingsGoal: (id, input) => {
        const res = engineUpdateSavingsGoal(requireState(), id, input);
        commit(res.state);
        return res.goal;
      },
      deleteSavingsGoal: (id) => {
        const next = engineDeleteSavingsGoal(requireState(), id);
        commit(next);
      },
      depositSavingsGoal: (goalId, input) => {
        const res = engineDepositSavings(requireState(), goalId, input);
        commit(res.state);
        hapticLight();
        return { movement: res.movement, goal: res.goal };
      },
      withdrawSavingsGoal: (goalId, input) => {
        const res = engineWithdrawSavings(requireState(), goalId, input);
        commit(res.state);
        hapticLight();
        return { movement: res.movement, goal: res.goal };
      },

      saveBudgets: (input) => {
        const res = engineSaveBudgets(requireState(), input);
        commit(res.state);
        return res.summary;
      },
      copyBudgetsFromPreviousMonth: (year, month) => {
        const res = engineCopyBudgetsPrev(requireState(), year, month);
        commit(res.state);
        return { summary: res.summary, copiedCount: res.copiedCount };
      },

      createRecurringIncome: (input) => {
        const res = engineCreateRecurringIncome(requireState(), input);
        commit(res.state);
        return res.recurringIncome;
      },
      updateRecurringIncome: (id, input) => {
        const res = engineUpdateRecurringIncome(requireState(), id, input);
        commit(res.state);
        return res.recurringIncome;
      },
      deleteRecurringIncome: (id) => {
        const next = engineDeleteRecurringIncome(requireState(), id);
        commit(next);
      },
      confirmRecurringOccurrence: (occurrenceId, input) => {
        const res = engineConfirmRecurringOccurrence(requireState(), occurrenceId, input);
        commit(res.state);
        hapticLight();
        return res.movement;
      },
      skipRecurringOccurrence: (occurrenceId) => {
        const res = engineSkipRecurringOccurrence(requireState(), occurrenceId);
        commit(res.state);
      },
      undoRecurringOccurrence: (occurrenceId) => {
        const res = engineUndoRecurringOccurrence(requireState(), occurrenceId);
        commit(res.state);
      },

      createFixedPayment: (input) => {
        const res = engineCreateFixedPayment(requireState(), input);
        commit(res.state);
        return res.fixedPayment;
      },
      updateFixedPayment: (id, input) => {
        const res = engineUpdateFixedPayment(requireState(), id, input);
        commit(res.state);
        return res.fixedPayment;
      },
      deleteFixedPayment: (id) => {
        const next = engineDeleteFixedPayment(requireState(), id);
        commit(next);
      },
      confirmFixedOccurrence: (occurrenceId, input) => {
        const res = engineConfirmFixedOccurrence(requireState(), occurrenceId, input);
        commit(res.state);
        hapticLight();
        return res.movement;
      },
      skipFixedOccurrence: (occurrenceId) => {
        const res = engineSkipFixedOccurrence(requireState(), occurrenceId);
        commit(res.state);
      },
      undoFixedOccurrence: (occurrenceId) => {
        const res = engineUndoFixedOccurrence(requireState(), occurrenceId);
        commit(res.state);
      },

      closeMonth: (year, month, notes) => {
        const res = engineCloseMonth(requireState(), year, month, notes);
        commit(res.state, true);
        return res.view;
      },
      saveReconciliation: (input) => {
        const res = engineSaveReconciliation(requireState(), input);
        commit(res.state, true);
        return res.view;
      },

      exportBackupJson: async () => {
        const res = await exportJsonBackupFile(requireState());
        return { shared: res.shared, filename: res.filename };
      },
      restoreBackupJson: async (rawPayload) => {
        const restored = validateAndRestoreBackup(rawPayload, requireState());
        commit(restored, true);
        setActivePeriodState(getCurrentCycle(todayISODate(), restored.profile.cycle_start_day || 1));
        showToast('Respaldo restaurado correctamente', 'success');
      },
      exportExcel: async (year, month) =>
        exportExcelReportFile(
          requireState(),
          year ?? activePeriod.year,
          month ?? activePeriod.month
        ),
      exportPdf: async (year, month) =>
        exportPdfReportFile(
          requireState(),
          year ?? activePeriod.year,
          month ?? activePeriod.month
        ),
      resetAllData: async () => {
        const fresh = await clearAllPersistedData();
        stateRef.current = fresh;
        setState(fresh);
        setIsLocked(false);
        setRoute('inicio');
        setActivePeriodState(getCurrentCycle(todayISODate(), 1));
        showToast('Todos los datos locales fueron eliminados', 'info');
      },

      toasts,
      showToast,
      dismissToast,
      hapticLight,
      quickCreateOpen,
      openQuickCreate: () => setQuickCreateOpen(true),
      closeQuickCreate: () => setQuickCreateOpen(false),
    };
  }, [
    ready,
    state,
    profile,
    isLocked,
    route,
    activePeriod,
    setActivePeriod,
    accounts,
    allAccounts,
    categories,
    allCategories,
    debtsData,
    savingsData,
    recurringIncomes,
    fixedPayments,
    monthClosures,
    requireState,
    commit,
    toasts,
    showToast,
    dismissToast,
    hapticLight,
    quickCreateOpen,
    themeMode,
    resolvedTheme,
  ]);

  return <MobileAppContext.Provider value={value}>{children}</MobileAppContext.Provider>;
};

export function useMobileApp(): MobileAppContextValue {
  const ctx = useContext(MobileAppContext);
  if (!ctx) {
    throw new Error('useMobileApp debe usarse dentro de <MobileAppProvider>.');
  }
  return ctx;
}
