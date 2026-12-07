import {
    EmptyState,
    HeaderIconButton,
    ProgressBar,
    Rule,
    ScreenHeader,
    SegmentedControl,
    ThemedText,
    type SegmentOption,
} from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { formatPeriodRange } from '@/features/household/hooks/use-household';
import { HouseholdExportSheet } from '@/features/household/components/household-export-sheet';
import { HouseholdHistorySkeleton } from '@/features/household/components/household-skeleton';
import { useUser } from '@/features/user/context/user-context';
import { isDbReady } from '@/lib/db/db-client';
import {
    deleteHouseholdHistoryEntry,
    listHouseholdHistory,
    type HouseholdHistoryEntry as HouseholdPeriodHistory,
} from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { UserService } from '@/features/user/services/user-service';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, ListRenderItem, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PERIOD_LABELS: Record<string, string> = {
    monthly: 'Monthly',
    weekly: 'Weekly',
    yearly: 'Yearly',
};

type HistoryFilter = 'all' | 'monthly' | 'weekly' | 'yearly';
const FILTERS: readonly SegmentOption<HistoryFilter>[] = [
    { key: 'all', label: 'All' },
    { key: 'monthly', label: 'Monthly' },
    { key: 'weekly', label: 'Weekly' },
    { key: 'yearly', label: 'Yearly' },
];

const formatRange = formatPeriodRange;

const keyExtractor = (entry: HouseholdPeriodHistory) => String(entry.id);

/** One figure column in a history row. */
function RowFigure({
    label,
    value,
    align,
    color,
}: {
    label: string;
    value: string;
    align: 'flex-start' | 'center' | 'flex-end';
    color?: string;
}) {
    return (
        <View className="flex-1" style={{ alignItems: align }}>
            <ThemedText type="kicker" className="mb-0.5" numberOfLines={1}>{label}</ThemedText>
            <ThemedText
                type="figure"
                className="text-[15px]"
                style={color ? { color } : undefined}
                numberOfLines={1}
                adjustsFontSizeToFit
            >
                {value}
            </ThemedText>
        </View>
    );
}

const HistoryRow = memo(function HistoryRow({
    entry,
    currencyCode,
    onDelete,
}: {
    entry: HouseholdPeriodHistory;
    currencyCode: string;
    onDelete: (entry: HouseholdPeriodHistory) => void;
}) {
    const colors = useThemeColors();
    const isOver = entry.remaining_amount < 0;
    const overColor = isOver ? colors.expense : undefined;
    const pctUsed = entry.income_amount > 0
        ? Math.min((entry.spent_amount / entry.income_amount) * 100, 100)
        : 0;
    const range = formatRange(entry.start_date, entry.end_date);

    return (
        <Pressable
            onPress={() => router.push({ pathname: '/household-period', params: { id: String(entry.id) } })}
            accessibilityRole="button"
            accessibilityLabel={`${range}: open this period's expenses`}
            className="py-4 border-b border-divider dark:border-dark-divider"
            style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
        >
            <View className="flex-row items-center mb-2">
                <ThemedText type="kicker" className="flex-1" numberOfLines={1}>
                    {PERIOD_LABELS[entry.period] ?? entry.period} · {range}
                </ThemedText>
                <Pressable
                    onPress={() => onDelete(entry)}
                    accessibilityRole="button"
                    accessibilityLabel="Delete this period from history"
                    className="w-11 h-11 -my-2 items-center justify-center rounded-full"
                    style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
                >
                    <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                </Pressable>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </View>

            <View className="flex-row items-center">
                <RowFigure
                    label="Income"
                    value={UserService.formatCurrency(entry.income_amount, currencyCode)}
                    align="flex-start"
                />
                <View className="w-px h-8 bg-divider dark:bg-dark-divider mx-3" />
                <RowFigure
                    label="Spent"
                    value={UserService.formatCurrency(entry.spent_amount, currencyCode)}
                    align="center"
                    color={overColor}
                />
                <View className="w-px h-8 bg-divider dark:bg-dark-divider mx-3" />
                <RowFigure
                    label={isOver ? 'Over' : 'Left'}
                    value={UserService.formatCurrency(Math.abs(entry.remaining_amount), currencyCode)}
                    align="flex-end"
                    color={overColor}
                />
            </View>

            {entry.income_amount > 0 && (
                <View className="mt-3">
                    <ProgressBar percent={pctUsed} height={4} color={overColor ?? colors.primary} />
                    <ThemedText type="caption" className="text-right mt-1.5" style={{ fontVariant: ['tabular-nums'] }}>
                        {Math.round(pctUsed)}% used · {entry.expense_count} {entry.expense_count === 1 ? 'expense' : 'expenses'}
                    </ThemedText>
                </View>
            )}
        </Pressable>
    );
});

export default function HouseholdHistoryScreen() {
    const insets = useSafeAreaInsets();
    const { profile } = useUser();
    const currencyCode = profile.currency;

    const [entries, setEntries] = useState<HouseholdPeriodHistory[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<HistoryFilter>('all');
    const [exportVisible, setExportVisible] = useState(false);

    const filtered = useMemo(
        () => (filter === 'all' ? entries : entries.filter(e => e.period === filter)),
        [entries, filter],
    );

    const load = useCallback(async () => {
        if (!isDbReady()) return;
        setLoading(true);
        try {
            const rows = await listHouseholdHistory();
            setEntries(rows);
        } catch (e) {
            logger.error('HouseholdHistoryScreen: load failed', e);
            toast.error('Failed to load history');
        } finally {
            setLoading(false);
        }
    }, []);

    // Also on return from a month's detail screen, where its income can change.
    useFocusEffect(useCallback(() => { load(); }, [load]));

    const handleDelete = useCallback((entry: HouseholdPeriodHistory) => {
        const expenses = entry.entries_kept && entry.expense_count > 0
            ? ` Its ${entry.expense_count} ${entry.expense_count === 1 ? 'expense' : 'expenses'} will be deleted too.`
            : '';
        Alert.alert(
            'Delete from history?',
            `${formatRange(entry.start_date, entry.end_date)} will be removed.${expenses}`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteHouseholdHistoryEntry(entry.id);
                            toast.success('History entry removed');
                            load();
                        } catch (e) {
                            logger.error('HouseholdHistoryScreen: delete failed', e);
                            toast.error('Failed to delete entry');
                        }
                    },
                },
            ],
        );
    }, [load]);

    const renderRow = useCallback<ListRenderItem<HouseholdPeriodHistory>>(({ item }) => (
        <View className="px-5">
            <HistoryRow entry={item} currencyCode={currencyCode} onDelete={handleDelete} />
        </View>
    ), [currencyCode, handleDelete]);

    const hasEntries = !loading && entries.length > 0;

    return (
        <View className="flex-1 bg-background dark:bg-dark-background">

            {/* Header stays put; only the content below it scrolls */}
            <View style={{ paddingTop: insets.top }}>
                <ScreenHeader
                    title="Household history"
                    subtitle="Every past month, with its own income and expenses"
                    right={
                        <HeaderIconButton
                            icon="share-outline"
                            accessibilityLabel="Export all periods as PDF or Excel"
                            onPress={() => setExportVisible(true)}
                        />
                    }
                />
            </View>
            {/* Single scroller: the filter is the list header, periods are virtualized rows */}
            <FlatList
                className="flex-1"
                data={hasEntries ? filtered : []}
                keyExtractor={keyExtractor}
                renderItem={renderRow}
                contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={
                    hasEntries ? (
                        <Animated.View
                            style={{ paddingHorizontal: 20 }}
                            entering={FadeInDown.duration(350).easing(Easing.out(Easing.cubic))}
                        >
                            <SegmentedControl options={FILTERS} value={filter} onChange={setFilter} />

                            <Rule className="mt-6 mb-4" />
                            <View className="flex-row items-end justify-between">
                                <ThemedText type="headline" className="text-xl leading-7" accessibilityRole="header">
                                    Archived periods
                                </ThemedText>
                                <ThemedText type="caption" className="mb-1">
                                    {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
                                </ThemedText>
                            </View>
                        </Animated.View>
                    ) : null
                }
                ListEmptyComponent={
                    loading ? (
                        <HouseholdHistorySkeleton />
                    ) : (
                        <View className="px-5">
                            {entries.length === 0 ? (
                                <EmptyState
                                    icon="time-outline"
                                    title="No history yet"
                                    subtitle={`Each month is saved here when it ends,\nwith its own income and expenses.`}
                                />
                            ) : (
                                <EmptyState
                                    icon="funnel-outline"
                                    title={`No ${PERIOD_LABELS[filter]?.toLowerCase() ?? ''} periods yet`}
                                    compact
                                />
                            )}
                        </View>
                    )
                }
            />

            <HouseholdExportSheet
                visible={exportVisible}
                scope={{ kind: 'all', filter }}
                onClose={() => setExportVisible(false)}
            />
        </View>
    );
}
