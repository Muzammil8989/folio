import {
    AppButton,
    AppModal,
    EmptyState,
    Fab,
    HeaderIconButton,
    Rule,
    ScreenHeader,
    ThemedText,
} from '@/components/common';
import { IncomeCard } from '@/features/household/components/income-card';
import { SummaryBar } from '@/features/household/components/summary-bar';
import { ExpenseItem } from '@/features/household/components/expense-item';
import { HouseholdPeriodSkeleton } from '@/features/household/components/household-skeleton';
import { IncomeSetupModal } from '@/features/household/components/income-setup-modal';
import { AddExpenseModal } from '@/features/household/components/add-expense-modal';
import { TransferModal } from '@/features/household/components/transfer-modal';
import { HouseholdExportSheet } from '@/features/household/components/household-export-sheet';
import { useHousehold } from '@/features/household/hooks/use-household';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useUser } from '@/features/user/context/user-context';
import { UserService } from '@/features/user/services/user-service';
import { confirmHouseholdIncome, deleteHouseholdExpenseWithLink, HouseholdExpenseWithCategory } from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { NotificationService } from '@/features/notifications/services/notification-service';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { FlatList, ListRenderItem, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeInUp, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_CONTENT_WIDTH } from '@/hooks/use-content-width';

const keyExtractor = (item: HouseholdExpenseWithCategory) => String(item.id);

function DeleteConfirmSheet({
    expense,
    onCancel,
    onConfirm,
    isDeleting,
}: {
    expense: HouseholdExpenseWithCategory;
    onCancel: () => void;
    onConfirm: () => void;
    isDeleting: boolean;
}) {
    const colors = useThemeColors();
    const insets = useSafeAreaInsets();

    return (
        <AppModal visible animationType="fade" transparent onRequestClose={onCancel}>
            <View className="flex-1 justify-end bg-black/50">
                <Animated.View
                    entering={FadeInUp.duration(300).easing(Easing.out(Easing.cubic))}
                    exiting={FadeOutDown.duration(200).easing(Easing.in(Easing.cubic))}
                    style={{
                        width: '100%',
                        maxWidth: MAX_CONTENT_WIDTH,
                        alignSelf: 'center',
                        backgroundColor: colors.surface,
                        borderTopLeftRadius: 24,
                        borderTopRightRadius: 24,
                        paddingHorizontal: 24,
                        paddingTop: 16,
                        paddingBottom: insets.bottom + 32,
                        overflow: 'hidden',
                        borderTopWidth: 1,
                        borderColor: colors.divider,
                    }}
                >
                    <View className="w-9 h-1 bg-borderStrong dark:bg-dark-borderStrong rounded-full mx-auto mb-5" />

                    <View
                        className="w-16 h-16 rounded-full items-center justify-center mx-auto mb-5 border border-divider dark:border-dark-divider"
                    >
                        <Ionicons name="trash-outline" size={28} color={colors.expense} />
                    </View>

                    <ThemedText type="headline" className="text-center mb-2" accessibilityRole="header">
                        Delete expense?
                    </ThemedText>
                    <ThemedText className="text-[15px] text-center text-textSecondary dark:text-dark-textSecondary leading-6 mb-7 px-2">
                        “{expense.categoryName ?? 'Expense'}” will be permanently removed.
                    </ThemedText>

                    <View className="flex-row gap-3">
                        <AppButton label="Cancel" onPress={onCancel} variant="secondary" flex />
                        <AppButton label="Delete" onPress={onConfirm} variant="destructive" loading={isDeleting} disabled={isDeleting} flex />
                    </View>
                </Animated.View>
            </View>
        </AppModal>
    );
}

const PERIOD_NOUN = { monthly: 'month', weekly: 'week', yearly: 'year' } as const;

/** Shown when a new month has started: its income is last month's, carried over. */
function NewPeriodIncomeBanner({
    period,
    amount,
    busy,
    onKeep,
    onChange,
}: {
    period: keyof typeof PERIOD_NOUN;
    amount: string;
    busy: boolean;
    onKeep: () => void;
    onChange: () => void;
}) {
    const colors = useThemeColors();
    const noun = PERIOD_NOUN[period];
    return (
        <View
            className="p-4 rounded-xl mb-6"
            style={{ backgroundColor: colors.infoBg }}
            accessibilityRole="alert"
        >
            <View className="flex-row items-center mb-1">
                <Ionicons name="calendar-outline" size={16} color={colors.infoText} style={{ marginRight: 8 }} />
                <ThemedText type="label" style={{ color: colors.infoText }}>
                    {`New ${noun} started`}
                </ThemedText>
            </View>
            <ThemedText className="text-[13px] leading-5 mb-3" style={{ color: colors.infoText }}>
                {`Last ${noun} was saved to history. Set this ${noun}'s household income: it is ${amount} for now, the same as last ${noun}.`}
            </ThemedText>
            <View className="flex-row gap-2">
                <AppButton label={`Keep ${amount}`} onPress={onKeep} size="sm" loading={busy} disabled={busy} flex />
                <AppButton label="Change amount" onPress={onChange} size="sm" variant="secondary" disabled={busy} flex />
            </View>
        </View>
    );
}

export default function HouseholdScreen() {
    const colors = useThemeColors();
    const insets = useSafeAreaInsets();
    const { profile } = useUser();
    const currencyCode = profile.currency;

    const { config, expenses, summary, periodRange, loading, refresh, incomeConfirmed } = useHousehold();
    const [isConfirmingIncome, setIsConfirmingIncome] = useState(false);

    // A new month started with last month's income carried over: keep it as-is.
    const keepCarriedIncome = async () => {
        setIsConfirmingIncome(true);
        try {
            await confirmHouseholdIncome();
            await refresh();
        } catch (e) {
            logger.error('HouseholdScreen: confirm income failed', e);
            toast.error('Failed to save income');
        } finally {
            setIsConfirmingIncome(false);
        }
    };

    const [incomeModalVisible, setIncomeModalVisible] = useState(false);
    const [addExpenseVisible, setAddExpenseVisible] = useState(false);
    const [editingExpense, setEditingExpense] = useState<HouseholdExpenseWithCategory | null>(null);
    const [deletingExpense, setDeletingExpense] = useState<HouseholdExpenseWithCategory | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [transferVisible, setTransferVisible] = useState(false);
    const [exportVisible, setExportVisible] = useState(false);

    const openAddExpense = () => {
        if (config && summary.remaining <= 0) {
            toast.error('No remaining budget — transfer or adjust your income first.');
            return;
        }
        setEditingExpense(null);
        setAddExpenseVisible(true);
    };

    const openEditExpense = useCallback((item: HouseholdExpenseWithCategory) => {
        setEditingExpense(item);
        setAddExpenseVisible(true);
    }, []);

    const renderExpense = useCallback<ListRenderItem<HouseholdExpenseWithCategory>>(({ item }) => (
        <View className="px-5">
            <ExpenseItem
                item={item}
                currencyCode={currencyCode}
                onEdit={openEditExpense}
                onDelete={setDeletingExpense}
            />
        </View>
    ), [currencyCode, openEditExpense]);

    const confirmDelete = async () => {
        if (!deletingExpense) return;
        setIsDeleting(true);
        try {
            await deleteHouseholdExpenseWithLink(deletingExpense);
            toast.success('Expense deleted');
            setDeletingExpense(null);
            refresh();
        } catch (e) {
            logger.error('HouseholdScreen: delete failed', e);
            toast.error('Failed to delete expense');
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <View className="flex-1 bg-background dark:bg-dark-background">

            {/* Header stays put; only the content below it scrolls */}
            <View style={{ paddingTop: insets.top }}>
                <ScreenHeader
                    title="Household budget"
                    subtitle="Track home expenses separately"
                    right={
                        <View className="flex-row items-center gap-2">
                            {config && (
                                <HeaderIconButton
                                    icon="share-outline"
                                    accessibilityLabel="Export this period as PDF or Excel"
                                    onPress={() => setExportVisible(true)}
                                />
                            )}
                            <HeaderIconButton
                                icon="time-outline"
                                accessibilityLabel="Household history"
                                onPress={() => router.push('/household-history')}
                            />
                            {!config && !loading && (
                                <HeaderIconButton
                                    icon="add"
                                    accessibilityLabel="Set up household budget"
                                    onPress={() => setIncomeModalVisible(true)}
                                />
                            )}
                        </View>
                    }
                />
            </View>
            {/* Single scroller: summary is the list header, expenses are virtualized rows */}
            <FlatList
                className="flex-1"
                data={loading || !config ? [] : expenses}
                keyExtractor={keyExtractor}
                renderItem={renderExpense}
                contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={
                    loading || !config ? null : (
                        <Animated.View
                            style={{ paddingHorizontal: 20 }}
                            entering={FadeInDown.duration(350).easing(Easing.out(Easing.cubic))}
                        >
                            {/* New month: confirm or change its income (each month has its own) */}
                            {!incomeConfirmed && (
                                <NewPeriodIncomeBanner
                                    period={config.period}
                                    amount={UserService.formatCurrency(config.income_amount, currencyCode)}
                                    busy={isConfirmingIncome}
                                    onKeep={keepCarriedIncome}
                                    onChange={() => setIncomeModalVisible(true)}
                                />
                            )}

                            <IncomeCard
                                config={config}
                                periodRange={periodRange}
                                currencyCode={currencyCode}
                                onEdit={() => setIncomeModalVisible(true)}
                            />

                            <SummaryBar summary={summary} currencyCode={currencyCode} />

                            {summary.remaining > 0 && (
                                <View className="mb-2">
                                    <AppButton
                                        label="Transfer remaining to account"
                                        icon="swap-horizontal"
                                        variant="secondary"
                                        size="sm"
                                        onPress={() => setTransferVisible(true)}
                                    />
                                </View>
                            )}

                            {summary.remaining < 0 && (
                                <View
                                    className="flex-row items-center py-3 px-4 rounded-xl mb-2"
                                    style={{ backgroundColor: colors.errorBg }}
                                    accessibilityRole="alert"
                                >
                                    <Ionicons name="alert-circle-outline" size={16} color={colors.errorText} style={{ marginRight: 8 }} />
                                    <ThemedText type="label" className="flex-1" style={{ color: colors.errorText }}>
                                        Over budget by {UserService.formatCurrency(Math.abs(summary.remaining), currencyCode)}
                                    </ThemedText>
                                </View>
                            )}

                            <Rule className="mt-5 mb-4" />
                            <View className="flex-row items-end justify-between">
                                <ThemedText type="headline" className="text-xl leading-7" accessibilityRole="header">
                                    Expenses this period
                                </ThemedText>
                                <ThemedText type="caption" className="mb-1">
                                    {expenses.length} {expenses.length === 1 ? 'item' : 'items'}
                                </ThemedText>
                            </View>
                        </Animated.View>
                    )
                }
                ListEmptyComponent={
                    loading ? (
                        <HouseholdPeriodSkeleton />
                    ) : (
                        <View className="px-5">
                            {!config ? (
                                <EmptyState
                                    icon="home-outline"
                                    title="Set up household budget"
                                    subtitle={`Track your home expenses separately.\nSet this month's income and log household expenses against it. Every month keeps its own income and expenses in history.`}
                                    actionLabel="Get started"
                                    onAction={() => setIncomeModalVisible(true)}
                                />
                            ) : (
                                <EmptyState
                                    icon="receipt-outline"
                                    title="No expenses yet"
                                    subtitle="Tap + to log your first home expense."
                                    compact
                                />
                            )}
                        </View>
                    )
                }
            />

            {/* FAB — shown once budget is set up */}
            {config && (
                <Fab
                    onPress={openAddExpense}
                    accessibilityLabel="Add household expense"
                    style={{ position: 'absolute', bottom: insets.bottom + 24, right: 20 }}
                />
            )}

            {/* Modals */}
            <IncomeSetupModal
                visible={incomeModalVisible}
                onClose={() => setIncomeModalVisible(false)}
                onSuccess={() => {
                    setIncomeModalVisible(false);
                    refresh();
                    NotificationService.scheduleHouseholdPeriodReminder().catch(() => {});
                }}
                existingConfig={config}
                currencyCode={currencyCode}
            />

            <AddExpenseModal
                visible={addExpenseVisible}
                onClose={() => { setAddExpenseVisible(false); setEditingExpense(null); }}
                onSuccess={() => { setAddExpenseVisible(false); setEditingExpense(null); refresh(); }}
                editingExpense={editingExpense}
                currencyCode={currencyCode}
                periodStart={periodRange.start}
            />

            <TransferModal
                visible={transferVisible}
                onClose={() => setTransferVisible(false)}
                onSuccess={() => { setTransferVisible(false); refresh(); }}
                remaining={summary.remaining}
                currencyCode={currencyCode}
            />

            <HouseholdExportSheet
                visible={exportVisible}
                scope={{ kind: 'current' }}
                onClose={() => setExportVisible(false)}
            />

            {deletingExpense && (
                <DeleteConfirmSheet
                    expense={deletingExpense}
                    onCancel={() => setDeletingExpense(null)}
                    onConfirm={confirmDelete}
                    isDeleting={isDeleting}
                />
            )}
        </View>
    );
}
