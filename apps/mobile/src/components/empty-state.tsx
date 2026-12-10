import { colors, radii } from '@meurole/brand';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from './app-text';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.box}>
      <AppText variant="heading">{title}</AppText>
      <AppText color={colors.nevoa}>{description}</AppText>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 10,
    padding: 22,
    borderRadius: radii.large,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.linha,
    backgroundColor: colors.cracha,
  },
});
