/**
 * Household insights — the household budget's running period as a short report:
 *
 *   key figures   spent (vs last period), left, daily average, projected
 *   income used   one bar: share of the household income used so far
 *   key insights  pace, safe daily amount, change vs last period, top category
 *   trend         income vs spending for the last few periods
 *   categories    where the household money went
 *   largest       the five biggest household expenses
 */
import {
    AppButton,
    EmptyState,
    ErrorRetry,
    HeaderIconButton,
    ProgressBar,
    ScreenHeader,
    Skeleton,
    StatFigure,
    ThemedText,
} from '@/components/common';
import { getProgressColor } from '@/features/budgets/utils';
import { CYCLE_NOUN, loadHouseholdInsights, type HouseholdInsights } from '@/features/household/services/household-insights';
import { CashflowBars } from '@/features/reports/components/cashflow-bars';
import { CategoryBars } from '@/features/reports/components/category-bars';
import { ChartCard } from '@/features/reports/components/chart-card';
import { InsightLines, TopExpensesList } from '@/features/reports/components/insights-sections';
import { pctChange } from '@/features/reports/utils';
import { useUser } from '@/features/user/context/user-context';
import { UserService } from '@/features/user/services/user-service';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { isDbReady } from '@/lib/db/db-client';
import { logger } from '@/lib/logger';
import { useRefreshSignal, type RefreshDomain } from '@/providers/modal-context';
import { type Href, router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const REFRESH_DOMAINS: readonly RefreshDomain[] = ['household', 'categories'];

/** Each section's entrance: a short staggered rise. */
const reveal = (i: number) => FadeInDown.delay(i * 50).duration(300).easing(Easing.out(Easing.cubic));

/** One key figure in a surface tile; two tiles per row. */
function FigureTile(props: React.ComponentProps<typeof StatFigure>) {
    return (
        <View
            className="rounded-2xl border border-divider dark:border-dark-divider bg-surface dark:bg-dark-surface px-4 py-3"
            style={{ flexBasis: '46%', flexGrow: 1 }}
        >
            <StatFigure {...props} />
        </View>
    );
}

/** Same shape as the loaded page so nothing jumps. */
function InsightsSkeleton() {
    return (
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading household insights" style={{ paddingHorizontal: 20, marginTop: 20 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {[0, 1, 2, 3].map(i => (
                    <Skeleton key={i} height={80} borderRadius={16} style={{ flexBasis: '46%', flexGrow: 1 }} />
                ))}
            </View>
            <Skeleton height={72} borderRadius={16} style={{ marginTop: 20 }} />
            <Skeleton height={140} borderRadius={16} style={{ marginTop: 20 }} />
            <Skeleton height={240} borderRadius={16} style={{ marginTop: 20 }} />
        </View>
    );
}

export default function HouseholdInsightsScreen() {
    const insets = useSafeAreaInsets();
    const colors = useThemeColors();
    const { profile } = useUser();
    const currency = profile.currency;
    const fmt = useCallback((n: number) => UserService.formatCurrency(n, currency), [currency]);
    const refreshSignal = useRefreshSignal(REFRESH_DOMAINS);

    const [data, setData] = useState<HouseholdInsights | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState(false);
    const [pulling, setPulling] = useState(false);
    const mounted = useRef(true);
    useEffect(() => () => { mounted.current = false; }, []);

    const load = useCallback(async () => {
        if (!isDbReady()) return;
        try {
            const next = await loadHouseholdInsights(fmt);
            if (!mounted.current) return;
            setData(next);
            setError(false);
        } catch (e) {
            logger.error('HouseholdInsights: load failed', e);
            if (mounted.current) setError(true);
        } finally {
            if (mounted.current) setLoaded(true);
        }
    }, [fmt]);

    useEffect(() => {
        load();
    }, [load, refreshSignal]);

    const onPull = useCallback(async () => {
        setPulling(true);
        try {
            await load();
        } finally {
            setPulling(false);
        }
    }, [load]);

    const noun = data ? CYCLE_NOUN[data.cycle] : 'month';
    const spentDelta = data && data.previousSpending ? pctChange(data.spending, data.previousSpending) : null;
    const usedColor = data ? getProgressColor(data.percentUsed, colors) : colors.success;
    const cashflowLegend = useMemo(
        () => [
            { label: 'Income', color: colors.chartIncome },
            { label: 'Spending', color: colors.chartExpense },
        ],
        [colors.chartIncome, colors.chartExpense],
    );
    const openHousehold = useCallback(() => router.push('/household' as Href), []);

    return (
        <View className="flex-1 bg-background dark:bg-dark-background">
            <View className="pb-2" style={{ paddingTop: insets.top }}>
                <ScreenHeader
                    kicker={data?.label ?? 'Household budget'}
                    title="Household insights"
                    right={data ? (
                        <HeaderIconButton icon="home-outline" accessibilityLabel="Open household budget" onPress={openHousehold} />
                    ) : undefined}
                />
            </View>

            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={colors.primary} colors={[colors.primary]} />
                }
            >
                {!loaded ? (
                    <InsightsSkeleton />
                ) : error && !data ? (
                    <ErrorRetry message="Couldn't load your household insights." onRetry={load} />
                ) : !data ? (
                    <View className="px-5">
                        <EmptyState
                            icon="home-outline"
                            title="No household budget yet"
                            subtitle="Set a household income and log a few home expenses. This page will turn them into a report."
                            actionLabel="Set up household budget"
                            onAction={openHousehold}
                        />
                    </View>
                ) : (
                    <>
                        {/* ── Key figures ──────────────────────────────── */}
                        <Animated.View entering={reveal(0)}>
                            <View className="px-5 mt-5 flex-row flex-wrap" style={{ gap: 10 }}>
                                <FigureTile
                                    label={`Spent this ${noun}`}
                                    value={fmt(data.spending)}
                                    valueColor={colors.expense}
                                    delta={spentDelta}
                                    invertDelta
                                    deltaCaption={`vs last ${noun}`}
                                />
                                <FigureTile
                                    label={data.remaining < 0 ? 'Over income' : 'Left to spend'}
                                    value={fmt(Math.abs(data.remaining))}
                                    valueColor={data.remaining < 0 ? colors.expense : colors.income}
                                />
                                <FigureTile label="Daily average" value={fmt(data.dailyAverage)} />
                                <FigureTile
                                    label={data.daysLeft > 0 ? `Projected this ${noun}` : `Total this ${noun}`}
                                    value={fmt(data.daysLeft > 0 ? data.projected : data.spending)}
                                    valueColor={data.projected > data.income - data.movedOut ? colors.expense : undefined}
                                />
                            </View>
                        </Animated.View>

                        {/* ── Income used ──────────────────────────────── */}
                        <Animated.View entering={reveal(1)}>
                            <View className="mx-5 mt-5 rounded-2xl border border-divider dark:border-dark-divider bg-surface dark:bg-dark-surface px-4 py-4">
                                <View className="flex-row items-baseline justify-between mb-2">
                                    <ThemedText type="kicker">Income used</ThemedText>
                                    <ThemedText type="figure" className="text-[13px]" style={{ color: usedColor }}>
                                        {data.percentUsed}%
                                    </ThemedText>
                                </View>
                                <ProgressBar percent={data.percentUsed} height={6} color={usedColor} accessibilityLabel="Household income used" />
                                <View className="flex-row justify-between mt-2">
                                    <ThemedText type="caption">
                                        {`${fmt(data.spending + data.movedOut)} of ${fmt(data.income)}`}
                                    </ThemedText>
                                    <ThemedText type="caption">
                                        {data.daysLeft > 0
                                            ? `${data.daysLeft} ${data.daysLeft === 1 ? 'day' : 'days'} left`
                                            : `Last day of this ${noun}`}
                                    </ThemedText>
                                </View>
                                {data.movedOut > 0 && (
                                    <ThemedText type="caption" className="mt-1">
                                        {`Includes ${fmt(data.movedOut)} moved to your accounts.`}
                                    </ThemedText>
                                )}
                            </View>
                        </Animated.View>

                        {/* ── Key insights ─────────────────────────────── */}
                        {data.lines.length > 0 && (
                            <Animated.View entering={reveal(2)}>
                                <InsightLines lines={data.lines} />
                            </Animated.View>
                        )}

                        {/* ── Trend ────────────────────────────────────── */}
                        {data.trend.length > 1 && (
                            <Animated.View entering={reveal(3)}>
                                <ChartCard kicker={`Last ${data.trend.length} ${noun}s`} title="Income vs spending" legend={cashflowLegend}>
                                    <CashflowBars data={data.trend} currency={currency} />
                                </ChartCard>
                            </Animated.View>
                        )}

                        {/* ── Categories ───────────────────────────────── */}
                        <Animated.View entering={reveal(4)}>
                            <ChartCard kicker="Where it went" title="By category">
                                {data.categories.length === 0 ? (
                                    <ThemedText type="caption" className="py-6 text-center">
                                        {`No household spending this ${noun} yet.`}
                                    </ThemedText>
                                ) : (
                                    <CategoryBars categoryData={data.categories} currency={currency} />
                                )}
                            </ChartCard>
                        </Animated.View>

                        {/* ── Largest expenses ─────────────────────────── */}
                        {data.top.length > 0 && (
                            <Animated.View entering={reveal(5)}>
                                <ChartCard kicker={`${data.expenseCount} ${data.expenseCount === 1 ? 'expense' : 'expenses'} this ${noun}`} title="Largest expenses">
                                    <TopExpensesList items={data.top} format={fmt} />
                                </ChartCard>
                            </Animated.View>
                        )}

                        <View className="px-5 mt-6">
                            <AppButton label="Open household budget" variant="secondary" onPress={openHousehold} />
                        </View>
                    </>
                )}
            </ScrollView>
        </View>
    );
}
