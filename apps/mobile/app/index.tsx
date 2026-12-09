import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { authClient } from '@/src/lib/auth';
import { colores } from '@/src/lib/tema';

export default function Index() {
  const { data: sesion, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator color={colores.primario} size="large" />
      </View>
    );
  }

  return <Redirect href={sesion ? '/(tabs)' : '/login'} />;
}

const styles = StyleSheet.create({
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.fondo,
  },
});
