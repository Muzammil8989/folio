import { buildHouseholdInsights } from '@/features/household/services/household-insights';
import type { HouseholdMonthReport } from '@/features/household/services/household-report';
import type { HouseholdExpenseWithCategory } from '@/lib/db/queries';

const fmt = (n: number) => `$${n.toFixed(2)}`;

let nextId = 1;
const expense = (amount: number, date: string, category: { id: number; name: string } | null, notes: string | null = null): HouseholdExpenseWithCategory => ({
    id: nextId++,
    amount,
    date,
    notes,
    created_at: date,
    category_id: category?.id ?? null,
    linked_transaction_id: null,
    categoryName: category?.name ?? null,
    categoryIcon: null,
    categoryColor: null,
});

const groceries = { id: 1, name: 'Groceries' };
const utilities = { id: 2, name: 'Utilities' };

const pastMonth = (start: string, end: string, income: number, spent: number): HouseholdMonthReport => ({
    label: `${start} – ${end}`,
    period: 'monthly',
    start,
    end,
    isCurrent: false,
    income,
    spent,
    remaining: income - spent,
    percentUsed: 0,
    expenses: [],
    byCategory: [],
    detailsKept: false,
});

describe('buildHouseholdInsights', () => {
    const base = {
        cycle: 'monthly' as const,
        start: '2026-12-01',
        end: '2026-12-31',
        income: 1000,
        format: fmt,
        today: new Date(2026, 11, 10), // 10 Dec: day 10 of 31
    };

    it('works out spending, pace and what is left, leaving transfers out of spending', () => {
        const r = buildHouseholdInsights({
            ...base,
            expenses: [
                expense(200, '2026-12-02', groceries),
                expense(100, '2026-12-05', utilities),
                expense(50, '2026-12-08', null, 'transfer-out:Cash'),
            ],
            past: [],
        });
        expect(r.spending).toBe(300);
        expect(r.movedOut).toBe(50);
        expect(r.remaining).toBe(650);
        expect(r.percentUsed).toBe(35);
        expect(r.daysTotal).toBe(31);
        expect(r.daysElapsed).toBe(10);
        expect(r.daysLeft).toBe(21);
        expect(r.dailyAverage).toBe(30);
        expect(r.projected).toBe(930);
        expect(r.safeDaily).toBeCloseTo(650 / 21, 2);
        expect(r.categories.map(c => [c.categoryName, c.total])).toEqual([['Groceries', 200], ['Utilities', 100]]);
        expect(r.top).toHaveLength(2);
        expect(r.expenseCount).toBe(2);
        // 930 projected against 950 available (income minus what was moved out).
        expect(r.lines.find(l => l.key === 'pace')).toMatchObject({ tone: 'good' });
    });

    it('warns when the pace runs past the income', () => {
        const r = buildHouseholdInsights({ ...base, expenses: [expense(600, '2026-12-03', groceries)], past: [] });
        expect(r.projected).toBeGreaterThan(1000);
        expect(r.lines.find(l => l.key === 'pace')).toMatchObject({ tone: 'bad' });
    });

    it('compares with the last period and averages earlier ones, with a trend ending now', () => {
        const r = buildHouseholdInsights({
            ...base,
            expenses: [expense(400, '2026-12-03', groceries)],
            past: [
                pastMonth('2026-11-01', '2026-11-30', 1000, 200),
                pastMonth('2026-10-01', '2026-10-31', 900, 600),
            ],
        });
        expect(r.previousSpending).toBe(200);
        expect(r.averageSpending).toBe(400);
        expect(r.trend.map(t => [t.month, t.expense])).toEqual([['Oct', 600], ['Nov', 200], ['Dec', 400]]);
        expect(r.lines.find(l => l.key === 'previous')).toMatchObject({ tone: 'bad' });
        expect(r.lines.find(l => l.key === 'average')).toBeTruthy();
    });

    it('says how far over the income it is once the money is gone', () => {
        const r = buildHouseholdInsights({ ...base, expenses: [expense(1200, '2026-12-03', groceries)], past: [] });
        expect(r.remaining).toBe(-200);
        expect(r.safeDaily).toBeNull();
        expect(r.lines.find(l => l.key === 'over')?.text).toContain('$200.00 over');
    });
});
