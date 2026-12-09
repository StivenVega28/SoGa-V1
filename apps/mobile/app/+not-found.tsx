import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { colores, espacio } from '@/src/lib/tema';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'No encontrado' }} />
      <View style={styles.contenedor}>
        <Text style={styles.titulo}>Esta pantalla no existe.</Text>
        <Link href="/" style={styles.enlace}>
          Volver al inicio
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: espacio.xl,
    backgroundColor: colores.fondo,
  },
  titulo: {
    fontSize: 18,
    fontWeight: '700',
    color: colores.texto,
  },
  enlace: {
    marginTop: espacio.md,
    fontSize: 14,
    fontWeight: '600',
    color: colores.primario,
  },
});
