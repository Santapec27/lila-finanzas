import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');
const ENGINE_ENTRY = path.join(PROJECT_ROOT, 'src', 'engine', 'accounting.ts');
const FORMAT_ENTRY = path.join(PROJECT_ROOT, 'src', 'utils', 'format.ts');

let tmpDir;
let engine;
let format;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lila-mobile-test-'));
  const engineOut = path.join(tmpDir, 'accounting.mjs');
  const formatOut = path.join(tmpDir, 'format.mjs');

  await build({
    entryPoints: [ENGINE_ENTRY],
    outfile: engineOut,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
  });
  await build({
    entryPoints: [FORMAT_ENTRY],
    outfile: formatOut,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
  });

  engine = await import(pathToFileURL(engineOut).href);
  format = await import(pathToFileURL(formatOut).href);
});

after(() => {
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function setupBasicUser() {
  let state = engine.createInitialState('2025-01-01T00:00:00.000Z');
  const bankRes = engine.createAccount(state, {
    name: 'Banco Principal',
    type: 'banco',
    initial_balance: 1_000_000,
    opened_at: '2025-01-01',
  });
  state = bankRes.state;
  const walletRes = engine.createAccount(state, {
    name: 'Billetera Móvil',
    type: 'billetera_digital',
    initial_balance: 200_000,
    opened_at: '2025-01-01',
  });
  state = walletRes.state;
  return { state, bankId: bankRes.account.id, walletId: walletRes.account.id };
}

test('1. Initial state is 100% empty with only 18 editable expense categories and zero demo data', () => {
  const s = engine.createInitialState();
  assert.equal(s.profile.onboarding_completed, false);
  assert.equal(s.profile.name, '');
  assert.equal(s.profile.pin_hash, null);
  assert.equal(s.profile.cycle_start_day, 1);
  assert.equal(s.accounts.length, 0);
  assert.equal(s.movements.length, 0);
  assert.equal(s.debts.length, 0);
  assert.equal(s.savings_goals.length, 0);
  assert.equal(s.budgets.length, 0);
  assert.equal(s.recurring_incomes.length, 0);
  assert.equal(s.recurring_income_occurrences.length, 0);
  assert.equal(s.fixed_payments.length, 0);
  assert.equal(s.fixed_payment_occurrences.length, 0);
  assert.equal(s.month_closures.length, 0);
  assert.equal(s.account_reconciliations.length, 0);
  assert.equal(s.categories.length, 18);
  assert.ok(s.categories.every((c) => c.is_default && !c.is_archived));

  const dash = engine.getDashboardData(s, 2025, 1, '2025-01-15');
  assert.equal(dash.kpis.total_liquidity, 0);
  assert.equal(dash.kpis.net_worth, 0);
  assert.equal(dash.kpis.month_income, 0);
  assert.equal(dash.kpis.month_expense, 0);

  // Verify zero demo strings anywhere under src/
  const forbidden = ['demo@lilafinanzas.co', 'Camila Gómez', 'Demo1234!'];
  const scanDir = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scanDir(full);
      else if (/\.(ts|tsx|js|jsx|css|json|html)$/.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8');
        for (const token of forbidden) {
          assert.equal(
            content.includes(token),
            false,
            `Forbidden demo string "${token}" found in ${full}`
          );
        }
      }
    }
  };
  scanDir(path.join(PROJECT_ROOT, 'src'));
});

test('2. Onboarding, profile update, and salted SHA-256 PIN lock lifecycle', async () => {
  let state = engine.createInitialState();
  await assert.rejects(
    () => engine.completeOnboarding(state, { name: '  ', cycle_start_day: 1 }),
    (err) => err.code === 'VALIDATION_ERROR'
  );
  await assert.rejects(
    () => engine.completeOnboarding(state, { name: 'Ana', cycle_start_day: 29 }),
    (err) => err.code === 'VALIDATION_ERROR'
  );
  await assert.rejects(
    () => engine.completeOnboarding(state, { name: 'Ana', cycle_start_day: 15, pin: '12' }),
    (err) => err.code === 'VALIDATION_ERROR'
  );

  state = await engine.completeOnboarding(state, {
    name: 'Laura Pérez',
    cycle_start_day: 15,
    pin: '4829',
  });
  const profile = engine.getProfile(state);
  assert.equal(profile.onboarding_completed, true);
  assert.equal(profile.name, 'Laura Pérez');
  assert.equal(profile.cycle_start_day, 15);
  assert.equal(profile.has_pin_lock, true);
  assert.equal(profile.pin_length, 4);
  assert.notEqual(state.profile.pin_hash, '4829');
  assert.ok(state.profile.pin_salt && state.profile.pin_salt.length >= 16);

  assert.equal(await engine.verifyPin(state, '4829'), true);
  assert.equal(await engine.verifyPin(state, '0000'), false);

  await assert.rejects(
    () => engine.setPinLock(state, '9999', '1111'),
    (err) => err.code === 'INVALID_PIN'
  );
  state = await engine.setPinLock(state, '999911', '4829');
  assert.equal(await engine.verifyPin(state, '999911'), true);
  assert.equal(await engine.verifyPin(state, '4829'), false);

  await assert.rejects(
    () => engine.removePinLock(state, 'wrong'),
    (err) => err.code === 'INVALID_PIN'
  );
  state = await engine.removePinLock(state, '999911');
  assert.equal(engine.getProfile(state).has_pin_lock, false);

  state = engine.updateProfile(state, { name: 'Laura P.', cycle_start_day: 28 });
  assert.equal(engine.getProfile(state).name, 'Laura P.');
  assert.equal(engine.getProfile(state).cycle_start_day, 28);
});

test('3. Accounts CRUD and ACCOUNT_IN_USE guards', () => {
  let { state, bankId, walletId } = setupBasicUser();
  const unused = engine.createAccount(state, {
    name: 'Temporal',
    type: 'efectivo',
    initial_balance: 50_000,
  });
  state = unused.state;
  state = engine.deleteAccount(state, unused.account.id);
  assert.equal(state.accounts.length, 2);

  // Used in movement
  const mov = engine.createMovement(state, {
    type: 'expense',
    amount: 50_000,
    date: '2025-01-10',
    description: 'Café',
    account_id: bankId,
    category_id: 2,
  });
  state = mov.state;
  assert.throws(() => engine.deleteAccount(state, bankId), (err) => err.code === 'ACCOUNT_IN_USE');

  // Used in savings goal
  const g = engine.createSavingsGoal(state, {
    name: 'Fondo emergencia',
    account_id: walletId,
    target_amount: 500_000,
  });
  state = g.state;
  assert.throws(() => engine.deleteAccount(state, walletId), (err) => err.code === 'ACCOUNT_IN_USE');

  const accounts = engine.listAccounts(state);
  assert.equal(accounts.find((a) => a.id === bankId).available_balance, 950_000);
});

test('4. Categories CRUD, edit default, duplicate rejection, and CATEGORY_IN_USE guards', () => {
  let { state, bankId } = setupBasicUser();

  const updated = engine.updateCategory(state, 1, { name: 'Movilidad Urbana', color: '#6B46C1' });
  state = updated.state;
  assert.equal(updated.category.name, 'Movilidad Urbana');

  assert.throws(
    () => engine.createCategory(state, { name: 'movilidad urbana' }),
    (err) => err.code === 'DUPLICATE_NAME'
  );

  const custom = engine.createCategory(state, { name: 'Hobbies', icon: 'palette', color: '#F6A6C1' });
  state = custom.state;
  assert.equal(state.categories.length, 19);

  // Used in budget
  const b = engine.saveBudgets(state, {
    year: 2025,
    month: 1,
    items: [{ category_id: custom.category.id, amount: 100_000 }],
  });
  state = b.state;
  assert.throws(
    () => engine.deleteCategory(state, custom.category.id),
    (err) => err.code === 'CATEGORY_IN_USE'
  );

  // Used in fixed payment
  const cat2 = engine.createCategory(state, { name: 'Internet Hogar' });
  state = cat2.state;
  const fp = engine.createFixedPayment(state, {
    name: 'Fibra Óptica',
    account_id: bankId,
    category_id: cat2.category.id,
    amount: 90_000,
    frequency: 'mensual',
    next_due_date: '2025-01-20',
  });
  state = fp.state;
  assert.throws(
    () => engine.deleteCategory(state, cat2.category.id),
    (err) => err.code === 'CATEGORY_IN_USE'
  );

  const deletable = engine.createCategory(state, { name: 'TemporalCat' });
  state = engine.deleteCategory(deletable.state, deletable.category.id);
  assert.equal(state.categories.some((c) => c.id === deletable.category.id), false);
});

test('5. Movement validation, idempotency, duplicates, locked type, and centavo precision', () => {
  let { state, bankId } = setupBasicUser();

  assert.throws(
    () =>
      engine.createMovement(state, {
        type: 'expense',
        amount: 0,
        date: '2025-01-10',
        description: 'Cero',
        account_id: bankId,
      }),
    (err) => err.code === 'VALIDATION_ERROR'
  );
  assert.throws(
    () =>
      engine.createMovement(state, {
        type: 'expense',
        amount: -100,
        date: '2025-01-10',
        description: 'Negativo',
        account_id: bankId,
      }),
    (err) => err.code === 'VALIDATION_ERROR'
  );
  assert.throws(
    () =>
      engine.createMovement(state, {
        type: 'expense',
        amount: 1000,
        date: '2025-02-29',
        description: 'No bisiesto',
        account_id: bankId,
      }),
    (err) => err.code === 'INVALID_DATE'
  );
  assert.throws(
    () =>
      engine.createMovement(state, {
        type: 'transfer',
        amount: 10_000,
        date: '2025-01-10',
        description: 'Auto transferencia',
        account_id: bankId,
        to_account_id: bankId,
      }),
    (err) => err.code === 'SELF_TRANSFER'
  );

  // Floating-point precision (0.1 + 0.2 = 0.3 exact)
  let r = engine.createMovement(state, {
    type: 'income',
    amount: 0.1,
    date: '2025-01-05',
    description: 'Centavos A',
    account_id: bankId,
    client_request_id: '   ', // whitespace -> null
  });
  state = r.state;
  assert.equal(r.movement.client_request_id, null);

  r = engine.createMovement(state, {
    type: 'income',
    amount: 0.2,
    date: '2025-01-05',
    description: 'Centavos B',
    account_id: bankId,
    client_request_id: 'req-abc-123',
  });
  state = r.state;
  const firstId = r.movement.id;

  // Idempotent retry returns same movement
  const retry = engine.createMovement(state, {
    type: 'income',
    amount: 0.2,
    date: '2025-01-05',
    description: 'Centavos B',
    account_id: bankId,
    client_request_id: 'req-abc-123',
  });
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.movement.id, firstId);
  assert.equal(retry.state.movements.length, 2);

  // Duplicate warning & allow_duplicate override
  assert.throws(
    () =>
      engine.createMovement(state, {
        type: 'income',
        amount: 0.2,
        date: '2025-01-05',
        description: 'centavos b',
        account_id: bankId,
      }),
    (err) => err.code === 'POSSIBLE_DUPLICATE'
  );
  r = engine.createMovement(state, {
    type: 'income',
    amount: 0.2,
    date: '2025-01-05',
    description: 'centavos b',
    account_id: bankId,
    allow_duplicate: true,
  });
  state = r.state;
  assert.equal(state.movements.length, 3);

  // Exact sum: 1_000_000 + 0.1 + 0.2 + 0.2 = 1_000_000.5
  const bankAcc = engine.listAccounts(state).find((a) => a.id === bankId);
  assert.equal(bankAcc.available_balance, 1_000_000.5);

  // Type is locked on edit
  assert.throws(
    () => engine.updateMovement(state, firstId, { type: 'expense' }),
    (err) => err.code === 'TYPE_LOCKED'
  );
});

test('6. Transfer + atomic linked 4x1000 expense lifecycle', () => {
  let { state, bankId, walletId } = setupBasicUser();

  const tr = engine.createMovement(state, {
    type: 'transfer',
    amount: 500_000,
    date: '2025-01-10',
    description: 'Recarga billetera',
    account_id: bankId,
    to_account_id: walletId,
    apply_4x1000: true,
  });
  state = tr.state;
  assert.equal(tr.movement.fee_amount, 2_000);
  assert.equal(state.movements.length, 2);

  const feeMov = state.movements.find((m) => m.parent_movement_id === tr.movement.id);
  assert.ok(feeMov);
  assert.equal(feeMov.is_system_linked, true);
  assert.equal(feeMov.type, 'expense');
  assert.equal(feeMov.amount_cents, 200_000);

  let bankAcc = engine.listAccounts(state).find((a) => a.id === bankId);
  let walletAcc = engine.listAccounts(state).find((a) => a.id === walletId);
  assert.equal(bankAcc.available_balance, 498_000);
  assert.equal(walletAcc.available_balance, 700_000);

  // Cannot directly edit/delete linked fee
  assert.throws(
    () => engine.updateMovement(state, feeMov.id, { amount: 100 }),
    (err) => err.code === 'SYSTEM_LINKED'
  );
  assert.throws(
    () => engine.deleteMovement(state, feeMov.id),
    (err) => err.code === 'SYSTEM_LINKED'
  );

  // Edit transfer amount updates linked 4x1000 atomically
  const upd = engine.updateMovement(state, tr.movement.id, {
    amount: 250_000,
    apply_4x1000: true,
  });
  state = upd.state;
  assert.equal(upd.movement.fee_amount, 1_000);
  bankAcc = engine.listAccounts(state).find((a) => a.id === bankId);
  walletAcc = engine.listAccounts(state).find((a) => a.id === walletId);
  assert.equal(bankAcc.available_balance, 749_000);
  assert.equal(walletAcc.available_balance, 450_000);

  // Disabling 4x1000 removes linked expense
  const updNoFee = engine.updateMovement(state, tr.movement.id, {
    amount: 250_000,
    apply_4x1000: false,
    fee_amount: 0,
  });
  state = updNoFee.state;
  assert.equal(state.movements.length, 1);

  // Re-enable then delete transfer -> atomically removes both
  state = engine.updateMovement(state, tr.movement.id, {
    amount: 100_000,
    apply_4x1000: true,
  }).state;
  assert.equal(state.movements.length, 2);
  state = engine.deleteMovement(state, tr.movement.id);
  assert.equal(state.movements.length, 0);
  bankAcc = engine.listAccounts(state).find((a) => a.id === bankId);
  assert.equal(bankAcc.available_balance, 1_000_000);
});

test('7. Debts: 0% & interest-bearing, OVERPAYMENT guard, edit resync, non-duplication, DEBT_IN_USE', () => {
  let { state, bankId } = setupBasicUser();

  const d1 = engine.createDebt(state, {
    name: 'Préstamo Familiar',
    type: 'persona',
    original_amount: 500_000,
    interest_rate_monthly: 0,
    start_date: '2025-01-01',
  });
  state = d1.state;

  const d2 = engine.createDebt(state, {
    name: 'Tarjeta Crédito',
    type: 'tarjeta_credito',
    original_amount: 300_000,
    interest_rate_monthly: 2.1,
    start_date: '2025-01-01',
  });
  state = d2.state;

  // Interest-bearing payment
  const p2 = engine.recordDebtPayment(state, d2.debt.id, {
    amount: 120_000,
    principal_amount: 100_000,
    interest_amount: 20_000,
    date: '2025-01-12',
    account_id: bankId,
    installments_covered: 1,
  });
  state = p2.state;
  assert.equal(p2.debt.remaining_amount, 200_000);
  assert.equal(p2.debt.paid_interest, 20_000);
  assert.equal(p2.debt.installments_paid, 1);

  // Overpayment rejected
  assert.throws(
    () =>
      engine.recordDebtPayment(state, d2.debt.id, {
        amount: 250_000,
        principal_amount: 250_000,
        interest_amount: 0,
        date: '2025-01-15',
        account_id: bankId,
      }),
    (err) => err.code === 'OVERPAYMENT'
  );

  // Pay remaining exactly -> auto 'pagada'
  const p2Full = engine.recordDebtPayment(state, d2.debt.id, {
    amount: 200_000,
    date: '2025-01-20',
    account_id: bankId,
  });
  state = p2Full.state;
  assert.equal(p2Full.debt.status, 'pagada');
  assert.equal(p2Full.debt.remaining_amount, 0);

  // Editing payment excluding previous amount succeeds (keep 200_000)
  const editedSame = engine.updateMovement(state, p2Full.movement.id, {
    amount: 200_000,
    principal_amount: 200_000,
    interest_amount: 0,
  });
  state = editedSame.state;

  // Reassigning payment from d2 -> d1 resyncs BOTH debts (d2 becomes 'activa' again!)
  const reassigned = engine.updateMovement(state, p2Full.movement.id, {
    debt_id: d1.debt.id,
    amount: 200_000,
    principal_amount: 200_000,
    interest_amount: 0,
  });
  state = reassigned.state;
  const debtsAfter = engine.listDebts(state).debts;
  assert.equal(debtsAfter.find((d) => d.id === d2.debt.id).status, 'activa');
  assert.equal(debtsAfter.find((d) => d.id === d2.debt.id).remaining_amount, 200_000);
  assert.equal(debtsAfter.find((d) => d.id === d1.debt.id).remaining_amount, 300_000);

  // Debt payment is NOT counted in month_expense or budgets
  state = engine.saveBudgets(state, { year: 2025, month: 1, global_limit: 100_000 }).state;
  const dash = engine.getDashboardData(state, 2025, 1, '2025-01-25');
  assert.equal(dash.kpis.month_expense, 0);
  assert.equal(dash.kpis.month_debt_payments, 320_000);
  assert.equal(engine.getBudgetSummary(state, 2025, 1).total_spent, 0);

  // DEBT_IN_USE guard
  assert.throws(() => engine.deleteDebt(state, d1.debt.id), (err) => err.code === 'DEBT_IN_USE');
});

test('8. Savings goals: INSUFFICIENT_SAVINGS, edit exclusion, auto status, net-worth neutral, GOAL_IN_USE', () => {
  let { state, bankId } = setupBasicUser();

  const beforeNetWorth = engine.getDashboardData(state, 2025, 1).kpis.net_worth;
  const goalRes = engine.createSavingsGoal(state, {
    name: 'Viaje',
    account_id: bankId,
    target_amount: 300_000,
  });
  state = goalRes.state;
  const goalId = goalRes.goal.id;

  const dep = engine.depositToSavingsGoal(state, goalId, {
    amount: 300_000,
    date: '2025-01-05',
    account_id: bankId,
  });
  state = dep.state;
  assert.equal(dep.goal.status, 'completada');

  // Net-worth neutral & total_bank_balance unchanged!
  const bankAcc = engine.listAccounts(state).find((a) => a.id === bankId);
  assert.equal(bankAcc.available_balance, 700_000);
  assert.equal(bankAcc.savings_held, 300_000);
  assert.equal(bankAcc.total_bank_balance, 1_000_000);
  assert.equal(engine.getDashboardData(state, 2025, 1).kpis.net_worth, beforeNetWorth);

  // Withdraw more than saved -> INSUFFICIENT_SAVINGS
  assert.throws(
    () =>
      engine.withdrawFromSavingsGoal(state, goalId, {
        amount: 350_000,
        date: '2025-01-08',
        account_id: bankId,
      }),
    (err) => err.code === 'INSUFFICIENT_SAVINGS'
  );

  // Withdraw 100k -> auto reverts to 'activa'
  const w = engine.withdrawFromSavingsGoal(state, goalId, {
    amount: 100_000,
    date: '2025-01-08',
    account_id: bankId,
  });
  state = w.state;
  assert.equal(w.goal.current_saved, 200_000);
  assert.equal(w.goal.status, 'activa');

  // Editing withdrawal excluding previous amount allows up to 300k
  state = engine.updateMovement(state, w.movement.id, { amount: 250_000 }).state;
  assert.equal(engine.listSavingsGoals(state).goals[0].current_saved, 50_000);

  // Editing withdrawal to 301k -> INSUFFICIENT_SAVINGS
  assert.throws(
    () => engine.updateMovement(state, w.movement.id, { amount: 301_000 }),
    (err) => err.code === 'INSUFFICIENT_SAVINGS'
  );

  // Paused status preserved
  state = engine.updateSavingsGoal(state, goalId, { status: 'pausada' }).state;
  assert.equal(engine.listSavingsGoals(state).goals[0].status, 'pausada');

  // GOAL_IN_USE guard
  assert.throws(
    () => engine.deleteSavingsGoal(state, goalId),
    (err) => err.code === 'GOAL_IN_USE'
  );
});

test('9. Recurring monthly incomes: pending zero impact, anchored Jan 31 -> Feb 29 leap year, clean undo', () => {
  let { state, bankId } = setupBasicUser();

  const rec = engine.createRecurringIncome(state, {
    name: 'Salario',
    income_type: 'Salario',
    expected_amount: 2_500_000,
    account_id: bankId,
    frequency: 'mensual',
    day_of_month: 31,
    next_due_date: '2024-01-31',
  });
  state = rec.state;

  // Pending occurrence has ZERO balance impact!
  assert.equal(engine.listAccounts(state).find((a) => a.id === bankId).available_balance, 1_000_000);
  const janOccs = engine.listRecurringOccurrences(state, 2024, 1);
  assert.equal(janOccs.length, 1);
  assert.equal(janOccs[0].status, 'pendiente');

  // Confirm Jan 31 -> next anchored to Feb 29 (leap year 2024!)
  const confJan = engine.confirmRecurringOccurrence(state, janOccs[0].id);
  state = confJan.state;
  assert.equal(engine.listAccounts(state).find((a) => a.id === bankId).available_balance, 3_500_000);
  const febOccs = engine.listRecurringOccurrences(state, 2024, 2);
  assert.equal(febOccs.length, 1);
  assert.equal(febOccs[0].expected_date, '2024-02-29');

  // Confirm Feb 29 -> next anchored back to Mar 31!
  state = engine.confirmRecurringOccurrence(state, febOccs[0].id).state;
  const marOccs = engine.listRecurringOccurrences(state, 2024, 3);
  assert.equal(marOccs[0].expected_date, '2024-03-31');

  // Undo Feb occurrence cleanly reverts occurrence BEFORE deleting movement
  const febId = febOccs[0].id;
  const undone = engine.undoRecurringOccurrence(state, febId);
  state = undone.state;
  assert.equal(undone.occurrence.status, 'pendiente');
  assert.equal(undone.occurrence.movement_id, null);
  assert.equal(engine.listAccounts(state).find((a) => a.id === bankId).available_balance, 3_500_000);
  assert.equal(state.movements.length, 1);
});

test('10. Fixed payments: 5 frequencies, vencido status, zero impact until confirmed, clean undo', () => {
  let { state, bankId } = setupBasicUser();

  assert.throws(
    () =>
      engine.createFixedPayment(state, {
        name: 'Custom inválido',
        account_id: bankId,
        amount: 50_000,
        frequency: 'personalizada',
        next_due_date: '2025-01-10',
      }),
    (err) => err.code === 'VALIDATION_ERROR'
  );

  const fpCustom = engine.createFixedPayment(state, {
    name: 'Mantenimiento',
    account_id: bankId,
    category_id: 10,
    amount: 100_000,
    frequency: 'personalizada',
    custom_interval_days: 10,
    next_due_date: '2025-01-05',
    reminder_days: 3,
  });
  state = fpCustom.state;

  // Before confirming: zero balance impact, display_status === 'vencido' on 2025-01-10
  assert.equal(engine.listAccounts(state).find((a) => a.id === bankId).available_balance, 1_000_000);
  let res = engine.listFixedOccurrences(state, 2025, 1, '2025-01-10');
  assert.equal(res.occurrences[0].display_status, 'vencido');
  assert.equal(res.alerts.overdue_count, 1);

  // Confirm -> creates expense & advances 10 days to 2025-01-15
  const conf = engine.confirmFixedOccurrence(state, res.occurrences[0].id, {}, '2025-01-10');
  state = conf.state;
  assert.equal(engine.listAccounts(state).find((a) => a.id === bankId).available_balance, 900_000);
  res = engine.listFixedOccurrences(state, 2025, 1, '2025-01-10');
  assert.equal(res.occurrences.length, 2);
  assert.equal(res.occurrences[1].due_date, '2025-01-15');

  // Verify remaining 4 frequencies advance correctly
  assert.equal(format.advanceOccurrenceDate('2025-01-01', 'semanal'), '2025-01-08');
  assert.equal(format.advanceOccurrenceDate('2025-01-01', 'quincenal'), '2025-01-16');
  assert.equal(format.advanceOccurrenceDate('2025-01-31', 'mensual', { anchorDay: 31 }), '2025-02-28');
  assert.equal(format.advanceOccurrenceDate('2024-02-29', 'anual', { anchorMonth: 2, anchorDay: 29 }), '2025-02-28');

  // Clean undo reverts status & removes movement
  const undone = engine.undoFixedOccurrence(state, res.occurrences[0].id, '2025-01-10');
  state = undone.state;
  assert.equal(undone.occurrence.status, 'pendiente');
  assert.equal(undone.occurrence.movement_id, null);
  assert.equal(engine.listAccounts(state).find((a) => a.id === bankId).available_balance, 1_000_000);
});

test('11. Budgets alert thresholds (<70, 70-89, 90-99, >=100, limit=0) and copy previous month', () => {
  let { state, bankId } = setupBasicUser();

  state = engine.saveBudgets(state, {
    year: 2025,
    month: 1,
    global_limit: 1_000_000,
    items: [
      { category_id: 1, amount: 100_000 }, // will be 60% -> ok
      { category_id: 2, amount: 100_000 }, // will be 75% -> alerta_70
      { category_id: 3, amount: 100_000 }, // will be 95% -> alerta_90
      { category_id: 4, amount: 100_000 }, // will be 120% -> excedido_100
      { category_id: 5, amount: 0 },       // limit=0 -> percent=0, ok
    ],
  }).state;

  const addExp = (catId, amount) => {
    state = engine.createMovement(state, {
      type: 'expense',
      amount,
      date: '2025-01-10',
      description: `Gasto cat ${catId}`,
      account_id: bankId,
      category_id: catId,
    }).state;
  };
  addExp(1, 60_000);
  addExp(2, 75_000);
  addExp(3, 95_000);
  addExp(4, 120_000);
  addExp(5, 50_000);

  const summary = engine.getBudgetSummary(state, 2025, 1);
  const byId = (id) => summary.categories.find((c) => c.category_id === id);
  assert.equal(byId(1).alert_level, 'ok');
  assert.equal(byId(2).alert_level, 'alerta_70');
  assert.equal(byId(3).alert_level, 'alerta_90');
  assert.equal(byId(4).alert_level, 'excedido_100');
  assert.equal(byId(5).percent, 0);
  assert.equal(byId(5).alert_level, 'ok');

  // Copy to Feb 2025
  const copied = engine.copyBudgetsFromPreviousMonth(state, 2025, 2);
  state = copied.state;
  assert.equal(copied.summary.global_limit, 1_000_000);
  assert.equal(copied.summary.categories.find((c) => c.category_id === 2).limit, 100_000);
});

test('12. Cycle start day != 1, Dec->Jan rollover, and Month-End reconciliation identity', () => {
  let { state, bankId, walletId } = setupBasicUser();
  state = engine.updateProfile(state, { cycle_start_day: 15 });

  const febRange = format.getCycleRange(2025, 2, 15);
  assert.equal(febRange.start_date, '2025-02-15');
  assert.equal(febRange.end_date, '2025-03-14');

  const decRange = format.getCycleRange(2025, 12, 15);
  assert.equal(decRange.start_date, '2025-12-15');
  assert.equal(decRange.end_date, '2026-01-14');

  // Add mixed movements inside 2025-02-15 .. 2025-03-14
  state = engine.createMovement(state, {
    type: 'income',
    amount: 3_000_000,
    date: '2025-02-16',
    description: 'Quincena',
    account_id: bankId,
  }).state;
  state = engine.createMovement(state, {
    type: 'expense',
    amount: 450_000,
    date: '2025-02-20',
    description: 'Mercado',
    account_id: bankId,
    category_id: 2,
  }).state;
  state = engine.createMovement(state, {
    type: 'transfer',
    amount: 500_000,
    date: '2025-02-25',
    description: 'A billetera',
    account_id: bankId,
    to_account_id: walletId,
    apply_4x1000: true,
  }).state;
  const debt = engine.createDebt(state, {
    name: 'Crédito',
    type: 'prestamo',
    original_amount: 1_000_000,
    start_date: '2025-01-01',
  });
  state = debt.state;
  state = engine.recordDebtPayment(state, debt.debt.id, {
    amount: 250_000,
    date: '2025-03-01',
    account_id: bankId,
  }).state;
  const goal = engine.createSavingsGoal(state, {
    name: 'Ahorro',
    account_id: walletId,
    target_amount: 500_000,
  });
  state = goal.state;
  state = engine.depositToSavingsGoal(state, goal.goal.id, {
    amount: 300_000,
    date: '2025-03-05',
    account_id: walletId,
  }).state;
  state = engine.withdrawFromSavingsGoal(state, goal.goal.id, {
    amount: 50_000,
    date: '2025-03-10',
    account_id: walletId,
  }).state;

  const view = engine.getMonthClosureView(state, 2025, 2);
  const { opening_total, total_income, total_expense, total_debt_payments, ending_total } = view.live;
  // EXACT identity: opening_total + income - expense - debt_payments === ending_total
  assert.equal(opening_total + total_income - total_expense - total_debt_payments, ending_total);

  // Close month keeps history intact
  const closed = engine.closeMonth(state, 2025, 2, 'Cierre exacto');
  state = closed.state;
  assert.equal(closed.view.is_closed, true);
  assert.equal(state.movements.length, 7); // 6 user + 1 linked 4x1000

  // Bank reconciliation live discrepancy
  const rec = engine.saveAccountReconciliation(state, {
    year: 2025,
    month: 2,
    account_id: bankId,
    bank_real_balance: closed.view.reconciliations.find((r) => r.account_id === bankId).calculated_total_balance - 5_000,
    notes: 'Comisión pendiente',
  });
  state = rec.state;
  const bankRec = rec.view.reconciliations.find((r) => r.account_id === bankId);
  assert.equal(bankRec.discrepancy, -5_000);
});

test('13. Reports (all 8 sections + Month A vs B comparison) and Dashboard 5 chart series', () => {
  let { state, bankId } = setupBasicUser();
  state = engine.createMovement(state, {
    type: 'income',
    amount: 1_000_000,
    date: '2025-01-10',
    description: 'Salario Ene',
    account_id: bankId,
    income_type: 'Salario',
  }).state;
  state = engine.createMovement(state, {
    type: 'expense',
    amount: 400_000,
    date: '2025-01-12',
    description: 'Renta Ene',
    account_id: bankId,
    category_id: 10,
    payment_method: 'transferencia',
  }).state;
  state = engine.createMovement(state, {
    type: 'income',
    amount: 1_200_000,
    date: '2025-02-10',
    description: 'Salario Feb',
    account_id: bankId,
    income_type: 'Salario',
  }).state;
  state = engine.createMovement(state, {
    type: 'expense',
    amount: 300_000,
    date: '2025-02-12',
    description: 'Renta Feb',
    account_id: bankId,
    category_id: 10,
    payment_method: 'transferencia',
  }).state;

  const rep = engine.getReportsData(state, {
    year: 2025,
    month: 2,
    compareYear: 2025,
    compareMonth: 1,
  });
  assert.equal(rep.monthly_summary.income, 1_200_000);
  assert.equal(rep.monthly_summary.expense, 300_000);
  assert.equal(rep.comparison.diff.income, 200_000);
  assert.equal(rep.comparison.diff.income_percent, 20);
  assert.equal(rep.comparison.diff.expense, -100_000);
  assert.equal(rep.cashflow_history.length, 6);
  assert.equal(rep.by_account_and_method.by_payment_method[0].payment_method, 'transferencia');

  const dash = engine.getDashboardData(state, 2025, 2, '2025-02-20');
  assert.equal(dash.charts.income_vs_expense_6m.length, 6);
  assert.equal(dash.charts.net_worth_evolution_6m.length, 6);
  assert.ok(dash.charts.expense_by_category.length > 0);
  assert.equal(dash.charts.balances_by_account.length, 2);
});

test('14. Backup export & strict atomic restore rejects corrupt payloads without mutating state', () => {
  let { state, bankId } = setupBasicUser();
  state = engine.createMovement(state, {
    type: 'expense',
    amount: 100_000,
    date: '2025-01-10',
    description: 'Mercado',
    account_id: bankId,
    category_id: 2,
  }).state;

  const backup = engine.exportBackup(state);
  const snapshotBefore = JSON.stringify(state);

  // Valid roundtrip restores faithfully
  const restored = engine.validateAndRestoreBackup(backup, state);
  assert.equal(restored.accounts.length, 2);
  assert.equal(restored.movements.length, 1);
  assert.equal(
    engine.listAccounts(restored).find((a) => a.id === bankId).available_balance,
    900_000
  );

  // Reject empty object
  assert.throws(() => engine.validateAndRestoreBackup({}, state), (err) => err.code === 'INVALID_BACKUP');

  // Reject missing accounts or categories
  assert.throws(
    () => engine.validateAndRestoreBackup({ data: { categories: [] } }, state),
    (err) => err.code === 'INVALID_BACKUP'
  );
  assert.throws(
    () => engine.validateAndRestoreBackup({ data: { accounts: [] } }, state),
    (err) => err.code === 'INVALID_BACKUP'
  );

  // Reject orphan FK in movement
  const orphanPayload = structuredClone(backup);
  orphanPayload.data.movements[0].account_id = 9999;
  assert.throws(
    () => engine.validateAndRestoreBackup(orphanPayload, state),
    (err) => err.code === 'ORPHAN_FK'
  );

  // Reject negative movement amount
  const negPayload = structuredClone(backup);
  delete negPayload.data.movements[0].amount_cents;
  negPayload.data.movements[0].amount = -500;
  assert.throws(
    () => engine.validateAndRestoreBackup(negPayload, state),
    (err) => err.code === 'INVALID_BACKUP'
  );

  // Reject invalid enum
  const enumPayload = structuredClone(backup);
  enumPayload.data.movements[0].type = 'hacked_type';
  assert.throws(
    () => engine.validateAndRestoreBackup(enumPayload, state),
    (err) => err.code === 'VALIDATION_ERROR'
  );

  // Live state was NEVER mutated by rejected restores
  assert.equal(JSON.stringify(state), snapshotBefore);

  // Reset returns completely empty state
  const empty = engine.resetStateToEmpty();
  assert.equal(empty.accounts.length, 0);
  assert.equal(empty.movements.length, 0);
  assert.equal(empty.categories.length, 18);
  assert.equal(empty.profile.onboarding_completed, false);
});

test('15. Theme mode defaults to system, updates cleanly, validates, and survives backup restore', () => {
  let state = engine.createInitialState();
  assert.equal(engine.getProfile(state).theme_mode, 'system');

  state = engine.updateProfile(state, { theme_mode: 'dark' });
  assert.equal(engine.getProfile(state).theme_mode, 'dark');

  state = engine.updateProfile(state, { theme_mode: 'light' });
  assert.equal(engine.getProfile(state).theme_mode, 'light');

  assert.throws(
    () => engine.updateProfile(state, { theme_mode: 'neon_invalid' }),
    (err) => err.code === 'VALIDATION_ERROR'
  );

  // Backup roundtrip preserves theme_mode
  state = engine.updateProfile(state, { name: 'Sofía', theme_mode: 'dark' });
  const backup = engine.exportBackup(state);
  assert.equal(backup.user_settings.theme_mode, 'dark');
  const restored = engine.validateAndRestoreBackup(backup, engine.createInitialState());
  assert.equal(engine.getProfile(restored).theme_mode, 'dark');

  // Legacy backups without theme_mode safely fall back to 'system'
  const legacyBackup = structuredClone(backup);
  delete legacyBackup.user_settings.theme_mode;
  const restoredLegacy = engine.validateAndRestoreBackup(legacyBackup, engine.createInitialState());
  assert.equal(engine.getProfile(restoredLegacy).theme_mode, 'system');
});
