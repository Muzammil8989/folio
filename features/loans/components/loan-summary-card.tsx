import { Skeleton, StatFigure, ThemedText } from '@/components/common';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { LoanSummary } from '@/features/loans/hooks/use-loans';
import { UserService } from '@/features/user/services/user-service';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';

interface LoanSummaryCardProps {
  summary: LoanSummary;
  currencyCode: string;
}

/**
 * What's still out on loan both ways, and the net position. Open layout
 * (no card): two figures split by a hairline, then a ruled net line.
 */
export function LoanSummaryCard({ summary, currencyCode }: LoanSummaryCardProps) {
  const colors = useThemeColors();

  const net = summary.totalGiven - summary.totalTaken;
  const netAmount = UserService.formatCurrency(Math.abs(net), currencyCode);
  const netLabel = net > 0 ? 'You are owed' : net < 0 ? 'You owe' : 'All settled up';

  return (
    <View className="px-5 pt-3">
      <View className="flex-row">
        <View className="flex-1">
          <StatFigure label="Given out" value={UserService.formatCurrency(summary.totalGiven, currencyCode)} />
          <ThemedText type="caption" className="mt-0.5">Pending recovery</ThemedText>
        </View>
        <View className="w-px bg-divider dark:bg-dark-divider mx-4" />
        <View className="flex-1">
          <StatFigure label="Taken" value={UserService.formatCurrency(summary.totalTaken, currencyCode)} />
          <ThemedText type="caption" className="mt-0.5">Pending repayment</ThemedText>
        </View>
      </View>

      <View
        className="flex-row items-center justify-between mt-4 py-3 border-t border-b border-divider dark:border-dark-divider"
        accessible
        accessibilityLabel={net === 0 ? netLabel : `${netLabel} ${netAmount}`}
      >
        <View className="flex-row items-center">
          <Ionicons
            name={net > 0 ? 'arrow-up-outline' : net < 0 ? 'arrow-down-outline' : 'checkmark'}
            size={15}
            color={colors.textSecondary}
            style={{ marginRight: 6 }}
          />
          <ThemedText type="label" style={{ color: colors.textSecondary }}>{netLabel}</ThemedText>
        </View>
        {net !== 0 && (
          <ThemedText type="figure" className="text-[15px]" numberOfLines={1}>{netAmount}</ThemedText>
        )}
      </View>
    </View>
  );
}

/** Mirrors LoanSummaryCard while the first load runs. */
export function LoanSummarySkeleton() {
  return (
    <View className="px-5 pt-3">
      <View style={{ flexDirection: 'row', gap: 32 }}>
        {[0, 1].map(i => (
          <View key={i} style={{ flex: 1 }}>
            <Skeleton width="50%" height={10} borderRadius={4} style={{ marginBottom: 8 }} />
            <Skeleton width="80%" height={24} borderRadius={6} style={{ marginBottom: 6 }} />
            <Skeleton width="60%" height={10} borderRadius={4} />
          </View>
        ))}
      </View>
      <Skeleton height={16} borderRadius={4} style={{ marginTop: 28 }} />
    </View>
  );
}
