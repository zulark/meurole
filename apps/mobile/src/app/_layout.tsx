import { colors } from '@meurole/brand';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { PaymentsProvider } from '@/lib/payments-provider';
import { fontAssets, fonts } from '@/theme/typography';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }),
  );
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  if (!fontsLoaded && !fontError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PaymentsProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </PaymentsProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { session, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) SplashScreen.hideAsync();
  }, [isLoading]);

  if (isLoading) return null;
  const isSignedIn = session !== null;

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.camarim },
        headerTintColor: colors.grafite,
        headerTitleStyle: { fontFamily: fonts.textSemiBold },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.camarim },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="evento/[eventId]" options={{ title: '' }} />
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="pedido/[orderId]" options={{ title: 'Pedido' }} />
        <Stack.Screen name="ingresso/[ticketId]" options={{ title: 'Credencial' }} />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="entrar" options={{ presentation: 'modal', headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
