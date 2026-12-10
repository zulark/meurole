import { colors, formatCents, formatSessionDate, radii } from '@meurole/brand';
import type { PublicEventSummaryDto } from '@meurole/contracts';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './app-text';
import { BigDate } from './big-date';

export function EventCard({ event }: { event: PublicEventSummaryDto }) {
  return (
    <Link href={`/evento/${event.id}`} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${event.title}, ${event.venueName}`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.cover}>
          {event.coverImageUrl ? (
            <Image
              source={{ uri: event.coverImageUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          ) : (
            <View style={styles.spotlight} />
          )}
          {event.category ? (
            <View style={styles.categoryBadge}>
              <AppText variant="mono" style={styles.categoryText}>
                {event.category.toUpperCase()}
              </AppText>
            </View>
          ) : null}
          <AppText
            variant="title"
            color={colors.camarim}
            numberOfLines={2}
            style={styles.coverTitle}
          >
            {event.title}
          </AppText>
        </View>
        <View style={styles.footer}>
          <View style={styles.footerText}>
            <AppText variant="label" numberOfLines={1}>
              {event.venueName} · {event.city}
            </AppText>
            <AppText variant="caption" color={colors.nevoa}>
              {event.nextSessionStartsAt
                ? formatSessionDate(event.nextSessionStartsAt)
                : 'Data a definir'}
              {event.minPriceCents !== null
                ? ` · a partir de ${formatCents(event.minPriceCents)}`
                : ''}
            </AppText>
          </View>
          <BigDate isoDate={event.nextSessionStartsAt} size={24} />
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cracha,
    borderRadius: radii.large,
    borderWidth: 1,
    borderColor: colors.linha,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.85 },
  cover: { height: 168, backgroundColor: colors.cortina, justifyContent: 'flex-end', padding: 16 },
  spotlight: {
    position: 'absolute',
    top: 0,
    right: 36,
    width: 84,
    height: 168,
    backgroundColor: colors.holofote,
    opacity: 0.35,
    transform: [{ skewX: '-12deg' }],
  },
  categoryBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: colors.holofote,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  categoryText: { fontSize: 11 },
  coverTitle: { maxWidth: '85%' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  footerText: { flex: 1, gap: 2 },
});
