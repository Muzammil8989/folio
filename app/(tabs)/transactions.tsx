import { parseLocalDate, toISODateString } from '@/lib/utils/date';
import { EmptyState, ErrorRetry, Skeleton, ThemedText } from '@/components/common';
import { useUser } from '@/features/user/context/user-context';
import { UserService } from '@/features/user/services/user-service';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useCategories } from '@/features/categories/hooks/use-categories';
import { Transaction, TransactionFilters, UseTransactionsOptions, useTransactions } from '@/features/transactions/hooks/use-transactions';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActivityHeader } from '@/features/transactions/components/activity-header';
import { DatePickerModal } from '@/features/transactions/components/date-picker-modal';
import { FilterModal } from '@/features/transactions/components/filter-modal';
import { TransactionActions } from '@/features/transactions/components/transaction-actions';
import { TransactionRow } from '@/features/transactions/components/transaction-row';
import { TimeFilter, getDateRange } from '@/features/transactions/utils';

/** One formatter for every day label (constructing one per row is slow on Hermes). */
const DAY_LABEL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });

/** Paged list (50 rows, more on scroll) with SQL totals for the header. */
const LIST_OPTIONS: UseTransactionsOptions = { withTotals: true };

function TransactionRowSkeleton() {
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 }}>
            <Skeleton width={36} height={36} borderRadius={18} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Skeleton width="50%" height={13} borderRadius={4} style={{ marginBottom: 6 }} />
                <Skeleton width="35%" height={10} borderRadius={4} />
            </View>
            <Skeleton width={64} height={13} borderRadius={4} />
        </View>
    );
}

function TransactionListSkeleton() {
    return (
        <View>
            {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <TransactionRowSkeleton key={i} />)}
        </View>
    );
}

export default function TransactionsScreen() {
    const { profile } = useUser();
    const insets = useSafeAreaInsets();
    const colors = useThemeColors();
    const { categories } = useCategories();

    // ── Filter state ──────────────────────────────────────────
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [activeTimeFilter, setActiveTimeFilter] = useState<TimeFilter | null>('Month');
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

    const handleTimeFilterChange = useCallback((f: TimeFilter) => {
        setActiveTimeFilter(f);
        setSelectedCategoryId(null);
    }, []);

    const handleCategoryChange = useCallback((id: number | null) => {
        setSelectedCategoryId(id);
        if (id !== null) setActiveTimeFilter(null);
    }, []);
    const [filterModalVisible, setFilterModalVisible] = useState(false);
    const [customStartDate, setCustomStartDate] = useState(new Date());
    const [customEndDate, setCustomEndDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState<'start' | 'end' | null>(null);
    const [viewDate, setViewDate] = useState(new Date());

    // ── Selection / action state ──────────────────────────────
    const [actionTransaction, setActionTransaction] = useState<Transaction | null>(null);

    // ── Search debounce ───────────────────────────────────────
    useEffect(() => {
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        searchTimerRef.current = setTimeout(() => setDebouncedSearch(searchQuery), 300);
        return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
    }, [searchQuery]);

    // ── Sync view date to picker mode ─────────────────────────
    useEffect(() => {
        if (showDatePicker === 'start') setViewDate(new Date(customStartDate));
        else if (showDatePicker === 'end') setViewDate(new Date(customEndDate));
    }, [showDatePicker, customStartDate, customEndDate]);

    // ── DB filters ────────────────────────────────────────────
    const dbFilters = useMemo<TransactionFilters>(() => {
        const filters: TransactionFilters = {};
        if (debouncedSearch.trim()) filters.searchQuery = debouncedSearch.trim();
        if (selectedCategoryId) filters.categoryId = selectedCategoryId;
        const dateRange = getDateRange(activeTimeFilter, customStartDate, customEndDate);
        if (dateRange) { filters.startDate = dateRange.startDate; filters.endDate = dateRange.endDate; }
        return filters;
    }, [debouncedSearch, selectedCategoryId, activeTimeFilter, customStartDate, customEndDate]);

    const { transactions, totals, loading, loadingMore, hasMore, loadMore, error, refresh } = useTransactions(dbFilters, LIST_OPTIONS);

    // (Initial fetch is deferred inside the useTransactions hook itself.)

    // ── Grouped sections ──────────────────────────────────────
    const sections = useMemo(() => {
        const grouped: { [key: string]: Transaction[] } = {};
        const titles = new Map<string, string>();
        const now = new Date();
        const today = toISODateString(now);
        // Calendar arithmetic, not "now - 24h" (wrong across DST changes).
        const yesterday = toISODateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
        transactions.forEach(t => {
            const day = t.date ?? today;
            let title = titles.get(day);
            if (title === undefined) {
                // Parse YYYY-MM-DD as a local date; new Date('2025-03-10') is UTC
                // midnight, i.e. the previous day for anyone west of UTC.
                const formatted = DAY_LABEL.format(parseLocalDate(day));
                title = day === today ? `Today, ${formatted}` : day === yesterday ? `Yesterday, ${formatted}` : formatted;
                titles.set(day, title);
            }
            if (!grouped[title]) grouped[title] = [];
            grouped[title].push(t);
        });
        return Object.keys(grouped).map(title => ({
            title,
            data: grouped[title],
            net: grouped[title].reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0),
        }));
    }, [transactions]);

    // ── Summary ───────────────────────────────────────────────
    // Totalled in SQL over every matching row, not just the loaded pages
    // (transfers are left out of income and spending).
    const summary = totals ?? { income: 0, expense: 0, count: 0 };

    const handleEndReached = useCallback(() => {
        if (hasMore && !loadingMore && !loading) loadMore();
    }, [hasMore, loadingMore, loading, loadMore]);

    const showSkeleton = loading && sections.length === 0;

    const [isRefreshing, setIsRefreshing] = useState(false);
    const handleRefresh = useCallback(async () => {
        setIsRefreshing(true);
        await refresh();
        setIsRefreshing(false);
    }, [refresh]);

    const renderItem = useCallback(({ item, index, section }: { item: Transaction; index: number; section: { data: Transaction[] } }) => (
        <TransactionRow
            item={item}
            index={index}
            currency={profile.currency}
            onPress={setActionTransaction}
            onLongPress={setActionTransaction}
            ruled={index < section.data.length - 1}
        />
    ), [profile.currency]);

    const renderSectionHeader = useCallback(({ section: { title, net } }: { section: { title: string; net: number } }) => (
        <View
            className="px-5 pt-6 pb-1.5 flex-row items-baseline justify-between border-b border-borderStrong dark:border-dark-borderStrong mx-5"
            style={{ paddingHorizontal: 0 }}
            accessibilityRole="header"
        >
            <ThemedText type="label">{title}</ThemedText>
            <ThemedText type="figure" className="text-xs" style={{ color: net < 0 ? colors.textSecondary : colors.income }}>
                {net < 0 ? '−' : '+'}{UserService.formatCurrency(Math.abs(net), profile.currency)}
            </ThemedText>
        </View>
    ), [colors, profile.currency]);

    return (
        // The status bar area stays solid; the list (header included) scrolls below it.
        <View className="flex-1 bg-background dark:bg-dark-background" style={{ paddingTop: insets.top }}>
            <SectionList
                sections={sections}
                keyExtractor={item => item.id.toString()}
                stickySectionHeadersEnabled={false}
                removeClippedSubviews
                maxToRenderPerBatch={15}
                updateCellsBatchingPeriod={50}
                initialNumToRender={10}
                windowSize={5}
                onEndReached={handleEndReached}
                onEndReachedThreshold={0.5}
                ListFooterComponent={
                    loadingMore ? (
                        <View style={{ paddingVertical: 20 }}>
                            <ActivityIndicator color={colors.primary} accessibilityLabel="Loading more transactions" />
                        </View>
                    ) : null
                }
                contentContainerStyle={{ paddingBottom: 150 }}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={handleRefresh}
                        tintColor={colors.primary}
                        colors={[colors.primary]}
                    />
                }
                ListHeaderComponent={
                    <ActivityHeader
                        insets={{ top: 0 }}
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        activeTimeFilter={activeTimeFilter}
                        onTimeFilterChange={handleTimeFilterChange}
                        selectedCategoryId={selectedCategoryId}
                        onCategoryChange={handleCategoryChange}
                        onFilterPress={() => setFilterModalVisible(true)}
                        categories={categories}
                        income={summary.income}
                        expense={summary.expense}
                        currency={profile.currency}
                        count={totals === null ? undefined : totals.count}
                    />
                }
                renderSectionHeader={renderSectionHeader}
                renderItem={renderItem}
                ListEmptyComponent={
                    showSkeleton ? (
                        <TransactionListSkeleton />
                    ) : error ? (
                        <ErrorRetry message="Failed to load transactions" onRetry={refresh} />
                    ) : (
                        <EmptyState
                            icon="search-outline"
                            title="Nothing here"
                            subtitle={debouncedSearch || selectedCategoryId ? 'No transactions match these filters. Try clearing the search or category.' : 'Nothing recorded for this period yet. Tap + to add one.'}
                        />
                    )
                }
            />

            <FilterModal
                // Hidden while the date picker is open: two native Modals stacked
                // at once don't present reliably on iOS.
                visible={filterModalVisible && !showDatePicker}
                onClose={() => setFilterModalVisible(false)}
                activeTimeFilter={activeTimeFilter}
                onTimeFilterChange={handleTimeFilterChange}
                customStartDate={customStartDate}
                customEndDate={customEndDate}
                onStartDatePress={() => setShowDatePicker('start')}
                onEndDatePress={() => setShowDatePicker('end')}
            />

            {showDatePicker && (
                <DatePickerModal
                    visible
                    mode={showDatePicker}
                    selectedDate={showDatePicker === 'start' ? customStartDate : customEndDate}
                    onDateChange={showDatePicker === 'start' ? setCustomStartDate : setCustomEndDate}
                    viewDate={viewDate}
                    onViewDateChange={setViewDate}
                    onClose={() => setShowDatePicker(null)}
                    minDate={showDatePicker === 'end' ? customStartDate : undefined}
                    maxDate={showDatePicker === 'start' ? customEndDate : undefined}
                />
            )}

            <TransactionActions transaction={actionTransaction} onDismiss={() => setActionTransaction(null)} />
        </View>
    );
}
