import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colores } from '@/src/lib/tema';
import { queryClient } from '@/src/lib/query';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colores.fondo },
            headerStyle: { backgroundColor: colores.superficie },
            headerTintColor: colores.texto,
            headerTitleStyle: { fontWeight: '700' },
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="login" options={{ animation: 'fade' }} />
          <Stack.Screen
            name="venta/nueva"
            options={{ headerShown: true, title: 'Nueva venta' }}
          />
          <Stack.Screen name="venta/[id]" options={{ headerShown: true, title: 'Venta' }} />
          <Stack.Screen
            name="cotizacion/nueva"
            options={{ headerShown: true, title: 'Nueva cotización' }}
          />
          <Stack.Screen
            name="cotizacion/[id]"
            options={{ headerShown: true, title: 'Cotización' }}
          />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
