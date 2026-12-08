jest.unmock('@/lib/db/db-client');
import { BudgetSettings } from '@/features/budgets/services/budget-settings';
import { loadBudgetsWithSpend } from '@/features/budgets/services/budget-spend';
import * as q from '@/lib/db/queries';
import { getPeriodDateRange } from '@/lib/utils/date';
import { installInMemorySecureStore } from '@/tests/helpers/secure-store';
import { createTestDb, TestDb } from '@/tests/helpers/test-db';

let db: TestDb;
let accountId: number;
let food: { id: number };
let shopping: { id: number };
let salary: { id: number };

beforeEach(async () => {
  installInMemorySecureStore();
  await BudgetSettings.reset();
  db = await createTestDb();
  accountId = (await q.getAccounts())[0].id;
  const expense = await q.getCategories('expense');
  food = expense.find(c => c.name === 'Food & Dining')!;
  shopping = expense.find(c => c.name === 'Shopping')!;
  salary = (await q.getCategories('income'))[0];
});
afterEach(() => db.close());

async function seed() {
  const { startDate } = getPeriodDateRange('monthly');
  await q.createTransaction({ amount: 40, type: 'expense', date: startDate, account_id: accountId, category_id: food.id } as any);
  await q.createHouseholdExpense({ amount: 25, category_id: food.id, date: startDate, notes: null });
  await q.createHouseholdExpense({ amount: 10, category_id: shopping.id, date: startDate, notes: null });
  await q.createHouseholdExpense({ amount: 500, category_id: food.id, date: '2001-01-01', notes: null }); // outside the period
  // Moving money out of the household budget is not spending.
  await q.createHouseholdTransfer({ amount: 60, accountId, accountName: 'Cash', incomeCategoryId: salary.id, date: startDate });
  await q.createBudget({ category_id: food.id, amount: 100, period: 'monthly' } as any);
  await q.createBudget({ category_id: null, amount: 200, period: 'monthly' } as any);
}

const spentFor = (budgets: Awaited<ReturnType<typeof loadBudgetsWithSpend>>, categoryId: number | null) =>
  budgets.find(b => b.category_id === categoryId)!.spent;

describe('household expenses in budgets', () => {
  it('are left out by default', async () => {
    await seed();
    const budgets = await loadBudgetsWithSpend();
    expect(spentFor(budgets, food.id)).toBe(40);
    expect(spentFor(budgets, null)).toBe(40);
  });

  it('count toward budgets when the switch is on, without transfers', async () => {
    await seed();
    await BudgetSettings.setIncludeHousehold(true);
    const budgets = await loadBudgetsWithSpend();
    expect(spentFor(budgets, food.id)).toBe(65);
    expect(spentFor(budgets, null)).toBe(75);
  });

  it('stop counting when switched off again', async () => {
    await seed();
    await BudgetSettings.setIncludeHousehold(true);
    await BudgetSettings.setIncludeHousehold(false);
    expect(spentFor(await loadBudgetsWithSpend(), food.id)).toBe(40);
  });

  it('keeps the setting across restarts', async () => {
    await BudgetSettings.setIncludeHousehold(true);
    expect(await BudgetSettings.getIncludeHousehold()).toBe(true);
  });
});
