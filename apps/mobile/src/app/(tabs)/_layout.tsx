import { colors } from '@meurole/brand';
import { NativeTabs } from 'expo-router/native-tabs';
import { fonts } from '@/theme/typography';

export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor={colors.holofoteEscuro}
      backgroundColor={colors.cracha}
      indicatorColor={colors.holofoteClaro}
      labelStyle={{ fontFamily: fonts.textSemiBold }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Explorar</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkle.magnifyingglass" md="search" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ingressos">
        <NativeTabs.Trigger.Label>Ingressos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="ticket" md="confirmation_number" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="conta">
        <NativeTabs.Trigger.Label>Conta</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
