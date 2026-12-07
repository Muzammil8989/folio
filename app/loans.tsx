import {
  EmptyState,
  Fab,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  ThemedText,
  type SegmentOption,
} from '@/components/common';
import { AddLoanModal } from '@/features/loans/components/add-loan-modal';
import { RecordPaymentModal } from '@/features/loans/components/record-payment-modal';
import { LoanItem } from '@/features/loans/components/loan-item';
import { LoanSummaryCard, LoanSummarySkeleton } from '@/features/loans/components/loan-summary-card';
import { DeleteConfirmSheet } from '@/features/loans/components/delete-confirm-sheet';
import { useLoans } from '@/features/loans/hooks/use-loans';
import { useUser } from '@/features/user/context/user-context';
import { useModalActions } from '@/providers/modal-context';
import { deleteLoan, transferLoanToAccount, LoanWithDetails } from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { NotificationService } from '@/features/notifications/services/notification-service';
import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type FilterTab = 'all' | 'given' | 'taken';

const FILTER_OPTIONS: readonly SegmentOption<FilterTab>[] = [
  { key: 'all', label: 'All', accessibilityLabel: 'All loans' },
  { key: 'given', label: 'Given', accessibilityLabel: 'Loans you gave' },
  { key: 'taken', label: 'Taken', accessibilityLabel: 'Loans you took' },
];

const LIST_HEADINGS: Record<FilterTab, string> = { all: 'All loans', given: 'Given out', taken: 'Taken' };

/** Mirrors LoanItem's ruled-row layout. */
function LoanRowSkeleton() {
  return (
    <View style={{ paddingVertical: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Skeleton width={36} height={36} borderRadius={18} />
        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Skeleton width="50%" height={14} borderRadius={4} style={{ marginBottom: 6 }} />
          <Skeleton width="65%" height={10} borderRadius={4} />
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Skeleton width={72} height={14} borderRadius={4} style={{ marginBottom: 6 }} />
          <Skeleton width={56} height={10} borderRadius={4} />
        </View>
      </View>
      <View style={{ marginTop: 12, marginLeft: 48 }}>
        <Skeleton height={6} borderRadius={3} />
      </View>
    </View>
  );
}

function LoanListSkeleton() {
  return (
    <View className="px-5 mt-4">
      {[0, 1, 2].map(i => <LoanRowSkeleton key={i} />)}
    </View>
  );
}

export default function LoansScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useUser();
  const { triggerRefresh } = useModalActions();
  const currencyCode = profile.currency;

  const [filter, setFilter] = useState<FilterTab>('all');
  const { loans, summary, categoryIds, loading } = useLoans(filter);

  // The hook refetches after a filter change; filter here too so the rows
  // never disagree with the selected segment in between.
  const visibleLoans = useMemo(
    () => (filter === 'all' ? loans : loans.filter(l => l.type === filter)),
    [loans, filter],
  );

  // Skeletons only until the first load lands; later refreshes keep the list.
  const [hasLoaded, setHasLoaded] = useState(false);
  if (!loading && !hasLoaded) setHasLoaded(true);
  const showListSkeleton = !hasLoaded || (loading && visibleLoans.length === 0);

  const [addVisible, setAddVisible] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanWithDetails | null>(null);
  const [paymentLoan, setPaymentLoan] = useState<LoanWithDetails | null>(null);
  const [deletingLoan, setDeletingLoan] = useState<LoanWithDetails | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Any loan change can move, add or clear due-date reminders: re-plan them.
  const afterLoanChange = useCallback(() => {
    triggerRefresh();
    NotificationService.syncLoanReminders().catch(() => {});
  }, [triggerRefresh]);

  const handleOpenAdd = () => {
    setEditingLoan(null);
    setAddVisible(true);
  };

  // Stable callbacks so memoized LoanItem rows don't re-render on unrelated state changes.
  const handleOpenEdit = useCallback((loan: LoanWithDetails) => {
    setEditingLoan(loan);
    setAddVisible(true);
  }, []);

  const handleTransfer = useCallback(async (loan: LoanWithDetails) => {
    if (!categoryIds) return;
    try {
      await transferLoanToAccount(loan.id, categoryIds);
      toast.success('Transferred to account');
      afterLoanChange();
    } catch (e) {
      logger.error('LoansScreen: transfer failed', e);
      toast.error(e instanceof Error && e.message === 'Loan is not fully repaid yet' ? e.message : 'Transfer failed');
    }
  }, [categoryIds, afterLoanChange]);

  const handleConfirmDelete = async () => {
    if (!deletingLoan) return;
    setIsDeleting(true);
    try {
      await deleteLoan(deletingLoan.id);
      toast.success('Loan deleted');
      setDeletingLoan(null);
      afterLoanChange();
    } catch (e) {
      logger.error('LoansScreen: delete failed', e);
      toast.error('Failed to delete loan');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <View className="flex-1 bg-background dark:bg-dark-background">

      {/* Header stays put; only the content below it scrolls */}
      <View style={{ paddingTop: insets.top }}>
        <ScreenHeader
          title="Loans & borrowings"
          subtitle="Track money given and taken"
        />
      </View>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
      >
        {hasLoaded ? (
          <LoanSummaryCard summary={summary} currencyCode={currencyCode} />
        ) : (
          <LoanSummarySkeleton />
        )}

        <SegmentedControl
          options={FILTER_OPTIONS}
          value={filter}
          onChange={setFilter}
          className="mx-5 mt-5"
        />

        {showListSkeleton ? (
          <LoanListSkeleton />
        ) : visibleLoans.length === 0 ? (
          <EmptyState
            icon="cash-outline"
            title={filter === 'all' ? 'No loans yet' : filter === 'given' ? 'No loans given' : 'No loans taken'}
            subtitle={
              filter === 'all'
                ? 'Tap + to record money you gave or took as a loan.'
                : filter === 'given'
                ? 'No money you lent out. Tap + to add one.'
                : 'No money you borrowed. Tap + to add one.'
            }
            actionLabel="Add loan"
            onAction={handleOpenAdd}
          />
        ) : (
          <Animated.View
            entering={FadeInDown.duration(350).easing(Easing.out(Easing.cubic))}
            style={{ paddingHorizontal: 20, marginTop: 20 }}
          >
            <View className="flex-row items-center justify-between">
              <ThemedText type="kicker">{LIST_HEADINGS[filter]}</ThemedText>
              <ThemedText type="caption">
                {visibleLoans.length} {visibleLoans.length === 1 ? 'loan' : 'loans'}
              </ThemedText>
            </View>

            {visibleLoans.map((loan) => (
              <LoanItem
                key={loan.id}
                loan={loan}
                currencyCode={currencyCode}
                onEdit={handleOpenEdit}
                onDelete={setDeletingLoan}
                onRecordPayment={setPaymentLoan}
                onTransfer={handleTransfer}
              />
            ))}
          </Animated.View>
        )}
      </ScrollView>

      {/* FAB */}
      <Fab
        onPress={handleOpenAdd}
        accessibilityLabel="Add loan"
        style={{ position: 'absolute', bottom: insets.bottom + 24, right: 20 }}
      />

      {/* Modals — mounted only while open. BottomSheet runs its exit animation
          before calling onClose, so unmounting afterwards doesn't cut it short. */}
      {categoryIds && addVisible && (
        <AddLoanModal
          visible={addVisible}
          onClose={() => { setAddVisible(false); setEditingLoan(null); }}
          onSuccess={() => { setAddVisible(false); setEditingLoan(null); afterLoanChange(); }}
          editingLoan={editingLoan}
          currencyCode={currencyCode}
          categoryIds={categoryIds}
        />
      )}

      {categoryIds && paymentLoan !== null && (
        <RecordPaymentModal
          visible
          onClose={() => setPaymentLoan(null)}
          onSuccess={() => { setPaymentLoan(null); afterLoanChange(); }}
          loan={paymentLoan}
          currencyCode={currencyCode}
          categoryIds={categoryIds}
        />
      )}

      <DeleteConfirmSheet
        visible={deletingLoan !== null}
        loanPersonName={deletingLoan?.person_name ?? ''}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingLoan(null)}
        loading={isDeleting}
      />
    </View>
  );
}
