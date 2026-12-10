import { colors, formatLegalVersion, spacing, type LegalDocument } from '@meurole/brand';
import { StyleSheet, View } from 'react-native';
import { AppText } from './app-text';
import { Screen } from './screen';

export function LegalDocumentScreen({ document }: { document: LegalDocument }) {
  return (
    <Screen edges={['bottom']}>
      <View style={styles.header}>
        <AppText variant="mono" color={colors.nevoa}>
          VERSÃO DE {formatLegalVersion(document.version)}
        </AppText>
        <AppText variant="title">{document.title}</AppText>
        <AppText color={colors.grafiteSuave}>{document.summary}</AppText>
      </View>
      {document.sections.map((section) => (
        <View key={section.heading} style={styles.section}>
          <AppText variant="heading">{section.heading}</AppText>
          {section.paragraphs.map((paragraph) => (
            <AppText key={paragraph} color={colors.grafiteSuave}>
              {paragraph}
            </AppText>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.two },
  section: { gap: spacing.two },
});
