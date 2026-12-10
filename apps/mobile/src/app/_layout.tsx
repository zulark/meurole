import { colors } from '@meurole/brand';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { api, unwrap } from '@/lib/api';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { PaymentsProvider } from '@/lib/payments-provider';
import { useSignUpInProgress } from '@/lib/sign-up-progress';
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
  const isSignedIn = session !== null;
  const signUpInProgress = useSignUpInProgress();
  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => unwrap(api.GET('/v1/me')),
    enabled: isSignedIn && !signUpInProgress,
  });
  // Conta sem aceite da versão vigente dos termos só vê a tela de aceite (e os textos legais).
  const acceptanceRequired = isSignedIn && me.data?.legal.acceptanceRequired === true;

  useEffect(() => {
    if (!isLoading) SplashScreen.hideAsync();
  }, [isLoading]);

  if (isLoading) return null;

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
      <Stack.Protected guard={!acceptanceRequired}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="evento/[eventId]" options={{ title: '' }} />
        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="pedido/[orderId]" options={{ title: 'Pedido' }} />
          <Stack.Screen name="ingresso/[ticketId]" options={{ title: 'Credencial' }} />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="entrar" options={{ presentation: 'modal', headerShown: false }} />
        </Stack.Protected>
      </Stack.Protected>
      <Stack.Protected guard={acceptanceRequired}>
        <Stack.Screen name="aceite" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Screen name="termos" options={{ title: 'Termos de Uso' }} />
      <Stack.Screen name="privacidade" options={{ title: 'Privacidade' }} />
    </Stack>
  );
}
