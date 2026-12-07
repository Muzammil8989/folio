import React, { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { fonts } from '@/theme/typography';

/** Height of the tab bar above the bottom safe-area inset. The FAB positions itself from this. */
export const TAB_BAR_HEIGHT = 58;

const INDICATOR_W = 24;

type IconName = 'overview' | 'activity' | 'budget' | 'savings' | 'insights';

const ICON_PATHS: Record<IconName, string[]> = {
  overview: [
    'M3 12L12 3l9 9',
    'M5 10v10a1 1 0 0 0 1 1h3v-7h6v7h3a1 1 0 0 0 1-1V10',
  ],
  activity: [
    'M8 6h13',
    'M8 12h13',
    'M8 18h13',
    'M3 6h.01',
    'M3 12h.01',
    'M3 18h.01',
  ],
  budget: [
    'M21.21 15.89A10 10 0 1 1 8 2.83',
    'M22 12A10 10 0 0 0 12 2v10z',
  ],
  savings: [
    'M20 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z',
    'M16 14h2',
    'M4 7V5a2 2 0 0 1 2-2h11',
  ],
  insights: [
    'M3 3v18h18',
    'M7 16V10',
    'M12 16V7',
    'M17 16v-4',
  ],
};

const ROUTE_TO_CONFIG: Record<string, { icon: IconName; label: string }> = {
  index: { icon: 'overview', label: 'Overview' },
  transactions: { icon: 'activity', label: 'Activity' },
  budget: { icon: 'budget', label: 'Budgets' },
  savings: { icon: 'savings', label: 'Savings' },
  reports: { icon: 'insights', label: 'Insights' },
};

function TabIcon({ name, color }: { name: IconName; color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {ICON_PATHS[name].map((d, i) => (
        <Path
          key={i}
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

export const CustomTabBar = memo(function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  // One indicator that slides to the focused tab (220ms) instead of jumping.
  const [barWidth, setBarWidth] = useState(0);
  const visibleRoutes = state.routes.filter(r => ROUTE_TO_CONFIG[r.name]);
  const focusedVisible = visibleRoutes.findIndex(r => r.key === state.routes[state.index]?.key);
  const tabW = visibleRoutes.length ? barWidth / visibleRoutes.length : 0;
  const indicatorX = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (focusedVisible < 0 || !tabW) return;
    const target = focusedVisible * tabW + (tabW - INDICATOR_W) / 2;
    if (!placed.current) { indicatorX.value = target; placed.current = true; return; }
    indicatorX.value = withTiming(target, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [focusedVisible, tabW, indicatorX]);
  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: indicatorX.value }] }));

  const containerStyle = [
    styles.container,
    {
      backgroundColor: theme.background,
      borderTopColor: theme.divider,
      paddingBottom: bottomInset,
    },
  ];

  return (
    <View style={containerStyle} onLayout={e => setBarWidth(e.nativeEvent.layout.width)}>
      {state.routes.map((route, index) => {
        const config = ROUTE_TO_CONFIG[route.name];
        if (!config) return null;

        const isFocused = state.index === index;
        const color = isFocused ? theme.textPrimary : theme.textMuted;
        const { options } = descriptors[route.key];

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            try {
              Haptics.selectionAsync().catch(() => {});
            } catch {}
            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({ type: 'tabLongPress', target: route.key });
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? config.label}
            testID={options.tabBarButtonTestID}
            onPress={onPress}
            onLongPress={onLongPress}
            android_ripple={{ color: theme.btnGhostBgPressed, borderless: true }}
            style={styles.tab}
          >
            <View style={styles.iconWrapper}>
              <TabIcon name={config.icon} color={color} />
            </View>
            <Text
              style={[
                styles.label,
                {
                  color,
                  fontFamily: isFocused ? fonts.sansBold : fonts.sansMedium,
                },
              ]}
              numberOfLines={1}
              ellipsizeMode="clip"
              maxFontSizeMultiplier={1.2}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {config.label}
            </Text>
          </Pressable>
        );
      })}
      {tabW > 0 && focusedVisible >= 0 && (
        <Animated.View pointerEvents="none" style={[styles.indicator, { backgroundColor: theme.primary }, indicatorStyle]} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    width: '100%',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    flexBasis: 0,
    alignItems: 'center',
    justifyContent: 'center',
    // minHeight (not height) so large system font sizes can grow the bar instead of clipping.
    minHeight: TAB_BAR_HEIGHT,
    paddingHorizontal: 2,
    position: 'relative',
  },
  iconWrapper: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    marginTop: 4,
    letterSpacing: 0.1,
    textAlign: 'center',
    width: '100%',
  },
  indicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: INDICATOR_W,
    height: 2,
  },
});
