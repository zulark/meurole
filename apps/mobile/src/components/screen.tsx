import { colors, spacing } from '@meurole/brand';
import type { ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

interface ScreenProps {
  children: ReactNode;
  footer?: ReactNode;
  edges?: Edge[];
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({ children, footer, edges = ['top'], refreshing, onRefresh }: ScreenProps) {
  return (
    <SafeAreaView edges={edges} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing ?? false}
              onRefresh={onRefresh}
              tintColor={colors.holofote}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.camarim },
  // Na web as abas ficam no topo; no celular, embaixo.
  content: {
    padding: spacing.five,
    gap: spacing.five,
    paddingBottom: spacing.seven,
    paddingTop: Platform.OS === 'web' ? 80 : spacing.five,
  },
  footer: {
    paddingHorizontal: spacing.five,
    paddingTop: spacing.three,
    paddingBottom: spacing.five,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.linha,
    backgroundColor: colors.cracha,
    gap: spacing.two,
  },
});
