import { Ionicons } from '@expo/vector-icons';
import type { Cliente } from '@soga/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cargando, MensajeError, Vacio } from '@/src/components/ui';
import { listarClientes } from '@/src/lib/api';
import { useDebounce } from '@/src/lib/hooks';
import { colores, espacio, radio } from '@/src/lib/tema';

export default function ClientesScreen() {
  const [texto, setTexto] = useState('');
  const busqueda = useDebounce(texto.trim(), 350);

  const consulta = useInfiniteQuery({
    queryKey: ['clientes', busqueda],
    queryFn: ({ pageParam }) =>
      listarClientes({ buscar: busqueda || undefined, pagina: Number(pageParam), porPagina: 20 }),
    initialPageParam: 1,
    getNextPageParam: (ultima) =>
      ultima.meta.pagina < ultima.meta.paginas ? ultima.meta.pagina + 1 : undefined,
  });

  const clientes = consulta.data?.pages.flatMap((pagina) => pagina.data) ?? [];

  return (
    <SafeAreaView style={styles.pantalla} edges={['left', 'right', 'bottom']}>
      <View style={styles.buscador}>
        <Ionicons name="search" size={18} color={colores.textoSuave} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Nombre, NIT, ciudad o correo"
          placeholderTextColor={colores.textoSuave}
          style={styles.buscadorEntrada}
          autoCapitalize="none"
        />
      </View>

      {consulta.isLoading ? (
        <Cargando texto="Cargando clientes…" />
      ) : consulta.isError ? (
        <MensajeError
          mensaje="No se pudieron cargar los clientes."
          onReintentar={() => void consulta.refetch()}
        />
      ) : clientes.length === 0 ? (
        <Vacio mensaje={busqueda ? 'Sin resultados para esa búsqueda.' : 'Aún no hay clientes.'} />
      ) : (
        <FlatList
          data={clientes}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.lista}
          refreshing={consulta.isRefetching && !consulta.isFetchingNextPage}
          onRefresh={() => void consulta.refetch()}
          onEndReached={() => {
            if (consulta.hasNextPage && !consulta.isFetchingNextPage) {
              void consulta.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            consulta.isFetchingNextPage ? (
              <ActivityIndicator color={colores.primario} style={styles.pieLista} />
            ) : undefined
          }
          renderItem={({ item }) => <FilaCliente cliente={item} />}
        />
      )}
    </SafeAreaView>
  );
}

function FilaCliente({ cliente }: { cliente: Cliente }) {
  async function abrir(url: string) {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No disponible', 'Este dispositivo no puede abrir esa aplicación.');
    }
  }

  return (
    <View style={styles.fila}>
      <View style={styles.filaCabecera}>
        <View style={styles.filaTexto}>
          <Text style={styles.nombre} numberOfLines={1}>
            {cliente.nombre} {cliente.apellido ?? ''}
          </Text>
          <Text style={styles.detalle}>
            {cliente.nit} · {cliente.ciudad}
          </Text>
          {cliente.correo ? <Text style={styles.detalle}>{cliente.correo}</Text> : null}
        </View>
        <View style={styles.acciones}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Llamar a ${cliente.nombre}`}
            onPress={() => void abrir(`tel:${cliente.telefono}`)}
            style={({ pressed }) => [styles.accion, pressed && styles.accionPresionada]}
          >
            <Ionicons name="call-outline" size={18} color={colores.primario} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Escribir a ${cliente.nombre}`}
            onPress={() => void abrir(`mailto:${cliente.correo}`)}
            style={({ pressed }) => [styles.accion, pressed && styles.accionPresionada]}
          >
            <Ionicons name="mail-outline" size={18} color={colores.primario} />
          </Pressable>
        </View>
      </View>
      <Text style={styles.contador}>
        {cliente.ventas} ventas · {cliente.cotizaciones} cotizaciones
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.sm,
    margin: espacio.lg,
    marginBottom: espacio.sm,
    paddingHorizontal: espacio.md,
    backgroundColor: colores.superficie,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  buscadorEntrada: {
    flex: 1,
    minHeight: 44,
    fontSize: 14,
    color: colores.texto,
  },
  lista: {
    padding: espacio.lg,
    paddingTop: espacio.sm,
    paddingBottom: espacio.xxl,
    gap: espacio.sm,
  },
  fila: {
    backgroundColor: colores.superficie,
    borderRadius: radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    padding: espacio.md,
  },
  filaCabecera: {
    flexDirection: 'row',
    gap: espacio.md,
  },
  filaTexto: {
    flex: 1,
  },
  nombre: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
  },
  detalle: {
    marginTop: 2,
    fontSize: 12,
    color: colores.textoSuave,
  },
  acciones: {
    flexDirection: 'row',
    gap: espacio.sm,
  },
  accion: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accionPresionada: {
    opacity: 0.7,
  },
  contador: {
    marginTop: espacio.sm,
    fontSize: 11,
    color: colores.textoSuave,
  },
  pieLista: {
    paddingVertical: espacio.lg,
  },
});
