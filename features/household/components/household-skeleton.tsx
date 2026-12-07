import { Skeleton } from '@/components/common';
import React from 'react';
import { View } from 'react-native';

/** Mirrors ExpenseItem's ruled row. */
function ExpenseRowSkeleton() {
    return (
        <View style={{ paddingVertical: 16, flexDirection: 'row', alignItems: 'center' }}>
            <Skeleton width={36} height={36} borderRadius={18} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Skeleton width="50%" height={14} borderRadius={4} style={{ marginBottom: 6 }} />
                <Skeleton width="30%" height={10} borderRadius={4} />
            </View>
            <View style={{ alignItems: 'flex-end' }}>
                <Skeleton width={64} height={14} borderRadius={4} style={{ marginBottom: 6 }} />
                <Skeleton width={52} height={10} borderRadius={4} />
            </View>
        </View>
    );
}

/** Mirrors SummaryBar: three figures and the usage bar. */
function SummarySkeleton() {
    return (
        <View style={{ marginBottom: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {[0, 1, 2].map(i => (
                    <View key={i} style={{ alignItems: i === 0 ? 'flex-start' : i === 1 ? 'center' : 'flex-end', flex: 1 }}>
                        <Skeleton width={40} height={10} borderRadius={4} style={{ marginBottom: 8 }} />
                        <Skeleton width={76} height={20} borderRadius={4} />
                    </View>
                ))}
            </View>
            <Skeleton height={6} borderRadius={3} style={{ marginTop: 16 }} />
        </View>
    );
}

/**
 * Loading state for a household period (current or past): income, summary,
 * section heading, then a few expense rows. Sits inside the screen's px-5.
 */
export function HouseholdPeriodSkeleton() {
    return (
        <View className="px-5" accessibilityLabel="Loading household budget" accessible>
            <View style={{ marginBottom: 24 }}>
                <Skeleton width={180} height={10} borderRadius={4} style={{ marginBottom: 10 }} />
                <Skeleton width={160} height={34} borderRadius={6} style={{ marginBottom: 8 }} />
                <Skeleton width={120} height={10} borderRadius={4} />
            </View>
            <SummarySkeleton />
            <Skeleton width={150} height={20} borderRadius={4} style={{ marginTop: 12, marginBottom: 4 }} />
            {[0, 1, 2, 3].map(i => <ExpenseRowSkeleton key={i} />)}
        </View>
    );
}

/** Mirrors a History row: period line, three figures, usage bar. */
function HistoryRowSkeleton() {
    return (
        <View style={{ paddingVertical: 16 }}>
            <Skeleton width="55%" height={10} borderRadius={4} style={{ marginBottom: 14 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
                <Skeleton width={70} height={16} borderRadius={4} />
                <Skeleton width={70} height={16} borderRadius={4} />
                <Skeleton width={70} height={16} borderRadius={4} />
            </View>
            <Skeleton height={4} borderRadius={2} />
        </View>
    );
}

export function HouseholdHistorySkeleton() {
    return (
        <View className="px-5" accessibilityLabel="Loading household history" accessible>
            {[0, 1, 2].map(i => <HistoryRowSkeleton key={i} />)}
        </View>
    );
}
