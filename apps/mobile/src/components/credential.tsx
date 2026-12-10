import {
  colors,
  formatSessionDate,
  motion,
  radii,
  ticketStatusLabels,
  statusLabelOf,
} from '@meurole/brand';
import type { TicketDto } from '@meurole/contracts';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { AppText } from './app-text';
import { BigDate } from './big-date';
import { StatusPill } from './status-pill';

interface CredentialProps {
  ticket: TicketDto;
  code: string | null;
  secondsUntilRefresh: number | null;
}

// O ingresso como crachá de backstage: desce no cordão, balança uma vez e mostra o QR que muda sozinho.
export function Credential({ ticket, code, secondsUntilRefresh }: CredentialProps) {
  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(reduceMotion ? 0 : -5);
  const drop = useSharedValue(reduceMotion ? 0 : -40);

  useEffect(() => {
    if (reduceMotion) return;
    drop.value = withSpring(0, motion.lanyardSwing);
    rotation.value = withSequence(
      withTiming(3, { duration: 260 }),
      withSpring(0, motion.lanyardSwing),
    );
  }, [drop, reduceMotion, rotation]);

  const swingStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drop.value }, { rotate: `${rotation.value}deg` }],
  }));

  const isValid = ticket.status === 'valid';

  return (
    <Animated.View style={[styles.wrapper, swingStyle]}>
      <View style={styles.lanyard} />
      <View style={styles.card}>
        <View style={styles.hole} />
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="heading">{ticket.event.title}</AppText>
            <AppText variant="caption" color={colors.nevoa}>
              {ticket.event.venueName} · {formatSessionDate(ticket.session.startsAt)}
            </AppText>
          </View>
          <BigDate isoDate={ticket.session.startsAt} size={22} />
        </View>

        <View style={styles.codeArea}>
          {isValid && code ? (
            <View style={styles.qrFrame} accessible accessibilityLabel="QR code do ingresso">
              <QRCode
                value={code}
                size={196}
                color={colors.grafite}
                backgroundColor={colors.cracha}
              />
            </View>
          ) : (
            <View style={[styles.qrFrame, styles.qrPlaceholder]}>
              {isValid ? (
                <AppText variant="caption" color={colors.nevoa}>
                  Gerando código…
                </AppText>
              ) : (
                <StatusPill status={statusLabelOf(ticketStatusLabels, ticket.status)} />
              )}
            </View>
          )}
          {isValid && secondsUntilRefresh !== null ? (
            <View style={styles.refreshRow}>
              <View style={styles.liveDot} />
              <AppText variant="mono" color={colors.cortina}>
                código muda em {secondsUntilRefresh} s
              </AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.band}>
          <AppText variant="mono" numberOfLines={1} style={styles.bandText}>
            ACESSO · {ticket.ticketTypeName.toUpperCase()}
            {ticket.priceVariant === 'half' ? ' · MEIA' : ''}
          </AppText>
          <AppText variant="label" numberOfLines={1}>
            {ticket.holderName ?? ''}
          </AppText>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', transformOrigin: 'top center' },
  lanyard: { width: 26, height: 56, backgroundColor: colors.holofote },
  card: {
    width: '100%',
    marginTop: -6,
    backgroundColor: colors.cracha,
    borderRadius: radii.large,
    overflow: 'hidden',
    shadowColor: colors.grafite,
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  hole: {
    alignSelf: 'center',
    marginTop: 14,
    width: 48,
    height: 12,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.grafite,
    backgroundColor: colors.areia,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  headerText: { flex: 1, gap: 4 },
  codeArea: { alignItems: 'center', gap: 10, paddingVertical: 18 },
  qrFrame: { padding: 12, borderRadius: radii.medium, borderWidth: 1, borderColor: colors.linha },
  qrPlaceholder: { width: 222, height: 222, alignItems: 'center', justifyContent: 'center' },
  refreshRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.cortina },
  band: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.holofote,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  bandText: { flexShrink: 1 },
});
