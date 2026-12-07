import { diffCalendarDays, parseLocalDate } from '@/lib/utils/date';
import { ProgressBar, StatusBadge, ThemedText, type BadgeTone } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { LoanWithDetails } from '@/lib/db/queries';
import { UserService } from '@/features/user/services/user-service';
import { Ionicons } from '@expo/vector-icons';
import React, { memo } from 'react';
import { View } from 'react-native';

// Vertical slop of 8; horizontal kept to 4 so adjacent controls don't overlap.
const CHIP_HIT_SLOP = { top: 8, bottom: 8, left: 4, right: 4 };

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

interface DueInfo {
  /** Shown as a badge when the date needs attention (overdue / due within a week). */
  badge?: { label: string; tone: BadgeTone };
  /** Plain date line otherwise (and alongside "Overdue"). */
  caption?: string;
}

function getDueInfo(dueDate: string | null, isSettled: boolean): DueInfo | null {
  if (!dueDate) return null;
  const date = formatDate(dueDate);
  if (isSettled) return { caption: `Due ${date}` };
  const diff = diffCalendarDays(new Date(), parseLocalDate(dueDate));
  if (diff < 0) return { badge: { label: 'Overdue', tone: 'negative' }, caption: `Due ${date}` };
  if (diff === 0) return { badge: { label: 'Due today', tone: 'warning' } };
  if (diff === 1) return { badge: { label: 'Due tomorrow', tone: 'warning' } };
  if (diff <= 7) return { badge: { label: `Due in ${diff} days`, tone: 'warning' } };
  return { caption: `Due ${date}` };
}

interface LoanItemProps {
  loan: LoanWithDetails;
  currencyCode: string;
  onEdit: (loan: LoanWithDetails) => void;
  onDelete: (loan: LoanWithDetails) => void;
  onRecordPayment: (loan: LoanWithDetails) => void;
  onTransfer: (loan: LoanWithDetails) => void;
}

/**
 * One loan as a ruled row: direction, person and account, what's left of the
 * total, repayment progress, due status, then the row's actions.
 * Memoized; callbacks receive the loan so the list can pass stable handlers.
 */
export const LoanItem = memo(function LoanItem({ loan, currencyCode, onEdit, onDelete, onRecordPayment, onTransfer }: LoanItemProps) {
  const colors = useThemeColors();

  const isGiven = loan.type === 'given';
  const isSettled = loan.is_settled === 1;
  const progressPct = loan.amount > 0 ? Math.min(100, (loan.settled_amount / loan.amount) * 100) : 0;
  const due = getDueInfo(loan.due_date, isSettled);

  const total = UserService.formatCurrency(loan.amount, currencyCode);
  const remaining = UserService.formatCurrency(loan.remaining_amount, currencyCode);
  const paid = UserService.formatCurrency(loan.settled_amount, currencyCode);
  const typeLabel = isGiven ? 'Given' : 'Taken';
  const isTransferred = isSettled && loan.transaction_id !== null;

  const captionParts = [
    due?.caption,
    !isSettled && loan.settled_amount > 0 ? `Paid ${paid}` : null,
    isTransferred ? 'Transferred to account' : null,
  ].filter(Boolean);

  const summaryLabel = isSettled
    ? `${loan.person_name}. ${typeLabel}, settled, ${total} in total.`
    : `${loan.person_name}. ${typeLabel}, ${loan.accountName}, ${formatDate(loan.date)}. ${remaining} left of ${total}.`;

  return (
    <View className="py-4 border-b border-divider dark:border-dark-divider">
      {/* ── Who, and what's left ─────────────────────────────────── */}
      <View className="flex-row items-center" accessible accessibilityLabel={summaryLabel}>
        <View className="w-9 h-9 rounded-full items-center justify-center mr-3 border border-divider dark:border-dark-divider">
          <Ionicons
            name={isGiven ? 'arrow-up-outline' : 'arrow-down-outline'}
            size={18}
            color={colors.textSecondary}
          />
        </View>

        <View className="flex-1 mr-3">
          <ThemedText type="defaultSemiBold" className="text-[15px] leading-5" numberOfLines={1}>
            {loan.person_name}
          </ThemedText>
          <ThemedText type="caption" numberOfLines={1}>
            {typeLabel} · {loan.accountName} · {formatDate(loan.date)}
          </ThemedText>
        </View>

        <View className="items-end">
          <ThemedText type="figure" className="text-[15px]" numberOfLines={1}>
            {isSettled ? total : remaining}
          </ThemedText>
          <ThemedText type="caption" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1}>
            {isSettled ? 'Total' : `left of ${total}`}
          </ThemedText>
        </View>
      </View>

      {/* ── Repayment progress (active only) ─────────────────────── */}
      {!isSettled && (
        <View className="mt-3 ml-12">
          <ProgressBar
            percent={progressPct}
            accessibilityLabel={`${Math.round(progressPct)} percent repaid`}
          />
        </View>
      )}

      {/* ── Status line ──────────────────────────────────────────── */}
      {(isSettled || !!due || captionParts.length > 0) && (
        <View className="flex-row flex-wrap items-center mt-2 ml-12" style={{ columnGap: 8, rowGap: 4 }}>
          {isSettled && <StatusBadge label="Settled" tone="positive" icon="checkmark" />}
          {!!due?.badge && <StatusBadge label={due.badge.label} tone={due.badge.tone} />}
          {captionParts.length > 0 && (
            <ThemedText type="caption" style={{ fontVariant: ['tabular-nums'] }}>
              {captionParts.join(' · ')}
            </ThemedText>
          )}
        </View>
      )}

      {/* ── Actions ──────────────────────────────────────────────── */}
      {!isSettled ? (
        <View className="flex-row items-center justify-between mt-2 ml-12">
          <Pressable
            onPress={() => onRecordPayment(loan)}
            hitSlop={CHIP_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={isGiven ? 'Mark repaid' : 'Record payment'}
            className="flex-row items-center min-h-[36px] px-3 rounded-full border border-borderStrong dark:border-dark-borderStrong"
            style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
          >
            <Ionicons name="checkmark-circle-outline" size={15} color={colors.primary} />
            <ThemedText type="label" className="ml-1.5" style={{ color: colors.primary }}>
              {isGiven ? 'Mark repaid' : 'Record payment'}
            </ThemedText>
          </Pressable>

          <View className="flex-row items-center -mr-2.5">
            <Pressable
              onPress={() => onEdit(loan)}
              accessibilityRole="button"
              accessibilityLabel="Edit loan"
              className="w-11 h-11 rounded-full items-center justify-center"
              style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
            >
              <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => onDelete(loan)}
              accessibilityRole="button"
              accessibilityLabel="Delete loan"
              className="w-11 h-11 rounded-full items-center justify-center"
              style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
            >
              <Ionicons name="trash-outline" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>
      ) : !isTransferred ? (
        <View className="flex-row mt-3 ml-12">
          <Pressable
            onPress={() => onTransfer(loan)}
            hitSlop={CHIP_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Transfer to account"
            className="flex-row items-center min-h-[36px] px-3 rounded-full border border-borderStrong dark:border-dark-borderStrong"
            style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
          >
            <Ionicons name="arrow-forward-circle-outline" size={15} color={colors.primary} />
            <ThemedText type="label" className="ml-1.5" style={{ color: colors.primary }}>
              Transfer to account
            </ThemedText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});
