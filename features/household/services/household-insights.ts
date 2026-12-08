/**
 * Household insights: the running period's figures, its pace, where the money
 * went, and how it compares with earlier periods. `buildHouseholdInsights` is
 * pure; `loadHouseholdInsights` reads the database.
 */
import { computePeriodRange, formatPeriodRange } from '@/features/household/hooks/use-household';
import type { InsightLine } from '@/features/reports/utils';
import {
    getHouseholdConfig,
    getHouseholdExpenses,
    type CategoryExpense,
    type HouseholdExpenseWithCategory,
    type MonthlyTotals,
    type TopExpense,
} from '@/lib/db/queries';
import { diffCalendarDays, parseLocalDate } from '@/lib/utils/date';
import { loadAllMonths, type HouseholdCycle, type HouseholdMonthReport } from './household-report';

const TRANSFER_PREFIX = 'transfer-out:';
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Periods shown in the trend chart. */
const TREND_PERIODS = 6;
const UNCATEGORISED_ID = 0;

export const CYCLE_NOUN: Record<HouseholdCycle, string> = { monthly: 'month', weekly: 'week', yearly: 'year' };

export interface HouseholdInsights {
    cycle: HouseholdCycle;
    /** "Dec 1 – Dec 31, 2026" */
    label: string;
    income: number;
    /** Real spending: everything except money moved out to accounts. */
    spending: number;
    /** Money moved from the household budget into accounts. */
    movedOut: number;
    remaining: number;
    /** Share of income used (spending + moved out), 0 with no income. */
    percentUsed: number;
    daysTotal: number;
    daysElapsed: number;
    daysLeft: number;
    /** Spending per day so far. */
    dailyAverage: number;
    /** Spending by the end of the period at the current pace. */
    projected: number;
    /** What can be spent per day for the rest of the period; null when none is left. */
    safeDaily: number | null;
    /** The previous period's spending, or null when there is none. */
    previousSpending: number | null;
    /** Average spending of the earlier periods, or null when there are none. */
    averageSpending: number | null;
    expenseCount: number;
    categories: CategoryExpense[];
    top: TopExpense[];
    /** Oldest first, at most TREND_PERIODS, ending with the running period. */
    trend: MonthlyTotals[];
    lines: InsightLine[];
}

const isTransfer = (e: Pick<HouseholdExpenseWithCategory, 'notes'>) => !!e.notes?.startsWith(TRANSFER_PREFIX);
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Short chart label for a period: "Nov" (month), "3 Nov" (week), "2026" (year). */
function trendLabel(m: Pick<HouseholdMonthReport, 'period' | 'start'>): { month: string; year: number } {
    const d = parseLocalDate(m.start);
    const month = m.period === 'yearly'
        ? String(d.getFullYear())
        : m.period === 'weekly'
            ? `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`
            : SHORT_MONTHS[d.getMonth()];
    return { month, year: d.getFullYear() };
}

/** Spending of a period from its report: transfers out are not spending. */
function reportSpending(m: HouseholdMonthReport): number {
    if (!m.detailsKept) return m.spent;
    return round2(m.expenses.filter(e => e.category !== 'Transfer to account').reduce((s, e) => s + e.amount, 0));
}

export function buildHouseholdInsights(opts: {
    cycle: HouseholdCycle;
    start: string;
    end: string;
    income: number;
    /** The running period's expenses. */
    expenses: HouseholdExpenseWithCategory[];
    /** Earlier periods, any order. */
    past: HouseholdMonthReport[];
    format: (n: number) => string;
    today?: Date;
}): HouseholdInsights {
    const { cycle, start, end, income, expenses, format } = opts;
    const noun = CYCLE_NOUN[cycle];
    const today = opts.today ?? new Date();

    const spendingRows = expenses.filter(e => !isTransfer(e));
    const spending = round2(spendingRows.reduce((s, e) => s + e.amount, 0));
    const movedOut = round2(expenses.filter(isTransfer).reduce((s, e) => s + e.amount, 0));
    const remaining = round2(income - spending - movedOut);

    const startDate = parseLocalDate(start);
    const endDate = parseLocalDate(end);
    const daysTotal = diffCalendarDays(startDate, endDate) + 1;
    const daysElapsed = Math.min(Math.max(diffCalendarDays(startDate, today) + 1, 1), daysTotal);
    const daysLeft = daysTotal - daysElapsed;
    const dailyAverage = round2(spending / daysElapsed);
    const projected = round2(dailyAverage * daysTotal);
    const safeDaily = remaining > 0 ? round2(remaining / Math.max(daysLeft, 1)) : null;

    // Where it went: by category, transfers left out.
    const byCategory = new Map<number, CategoryExpense>();
    for (const e of spendingRows) {
        const id = e.category_id ?? UNCATEGORISED_ID;
        const row = byCategory.get(id) ?? {
            categoryId: id,
            categoryName: e.categoryName ?? 'Uncategorised',
            categoryIcon: e.categoryIcon,
            categoryColor: e.categoryColor,
            total: 0,
        };
        row.total = round2(row.total + e.amount);
        byCategory.set(id, row);
    }
    const categories = [...byCategory.values()].sort((a, b) => b.total - a.total);

    const top: TopExpense[] = [...spendingRows]
        .sort((a, b) => b.amount - a.amount || (a.date < b.date ? 1 : -1))
        .slice(0, 5)
        .map(e => ({
            id: e.id,
            amount: e.amount,
            date: e.date,
            notes: e.notes,
            categoryId: e.category_id ?? UNCATEGORISED_ID,
            categoryName: e.categoryName ?? 'Uncategorised',
            categoryIcon: e.categoryIcon,
            categoryColor: e.categoryColor,
            accountName: null,
        }));

    const past = [...opts.past].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
    const sameCycle = past.filter(m => m.period === cycle);
    const previous = sameCycle[sameCycle.length - 1];
    const previousSpending = previous ? reportSpending(previous) : null;
    const averageSpending = sameCycle.length
        ? round2(sameCycle.reduce((s, m) => s + reportSpending(m), 0) / sameCycle.length)
        : null;

    const trend: MonthlyTotals[] = [
        ...past.slice(-(TREND_PERIODS - 1)).map(m => ({ ...trendLabel(m), income: m.income, expense: reportSpending(m) })),
        { ...trendLabel({ period: cycle, start }), income, expense: spending },
    ];

    // ── Plain-English lines ──────────────────────────────────────────────
    const lines: InsightLine[] = [];
    if (income > 0 && spending > 0 && daysLeft > 0) {
        const over = projected > income - movedOut;
        lines.push({
            key: 'pace',
            icon: 'speedometer-outline',
            tone: over ? 'bad' : 'good',
            text: over
                ? `At this pace you'll spend ${format(projected)} this ${noun}, ${format(projected - (income - movedOut))} more than your household income.`
                : `At this pace you'll spend ${format(projected)} this ${noun} and keep ${format(income - movedOut - projected)}.`,
        });
    }
    if (safeDaily !== null && daysLeft > 0) {
        lines.push({
            key: 'safe',
            icon: 'bar-chart-outline',
            tone: 'neutral',
            text: `You can spend about ${format(safeDaily)} a day for the ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left.`,
        });
    } else if (remaining < 0) {
        lines.push({
            key: 'over',
            icon: 'flame-outline',
            tone: 'bad',
            text: `You're ${format(-remaining)} over this ${noun}'s household income.`,
        });
    }
    if (previousSpending !== null && previousSpending > 0 && spending > 0) {
        const change = Math.round(((spending - previousSpending) / previousSpending) * 100);
        if (change !== 0) {
            lines.push({
                key: 'previous',
                icon: 'swap-vertical-outline',
                tone: change > 0 ? 'bad' : 'good',
                text: daysLeft > 0
                    ? `So far ${format(spending)} spent, ${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than all of last ${noun} (${format(previousSpending)}).`
                    : `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than last ${noun} (${format(previousSpending)}).`,
            });
        }
    }
    if (categories.length > 1 && spending > 0) {
        const lead = categories[0];
        lines.push({
            key: 'category',
            icon: 'pie-chart-outline',
            tone: 'neutral',
            text: `${lead.categoryName} is your biggest household cost: ${format(lead.total)}, ${Math.round((lead.total / spending) * 100)}% of spending.`,
        });
    }
    if (averageSpending !== null && sameCycle.length >= 2) {
        lines.push({
            key: 'average',
            icon: 'bar-chart-outline',
            tone: 'neutral',
            text: `Over the last ${sameCycle.length} ${noun}s you spent ${format(averageSpending)} a ${noun} on average.`,
        });
    }

    return {
        cycle,
        label: formatPeriodRange(start, end),
        income,
        spending,
        movedOut,
        remaining,
        percentUsed: income > 0 ? Math.round(((spending + movedOut) / income) * 100) : 0,
        daysTotal,
        daysElapsed,
        daysLeft,
        dailyAverage,
        projected,
        safeDaily,
        previousSpending,
        averageSpending,
        expenseCount: spendingRows.length,
        categories,
        top,
        trend,
        lines,
    };
}

/** Insights for the running period, or null before the household budget is set up. */
export async function loadHouseholdInsights(format: (n: number) => string): Promise<HouseholdInsights | null> {
    const config = await getHouseholdConfig();
    if (!config) return null;
    const range = computePeriodRange(config);
    const [expenses, all] = await Promise.all([getHouseholdExpenses(range.start, range.end), loadAllMonths('all')]);
    return buildHouseholdInsights({
        cycle: config.period,
        start: range.start,
        end: range.end,
        income: config.income_amount,
        expenses,
        past: all.filter(m => !m.isCurrent),
        format,
    });
}
