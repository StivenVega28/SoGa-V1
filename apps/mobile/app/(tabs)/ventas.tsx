import { Ionicons } from '@expo/vector-icons';
import { formatearCOP, formatearFecha, type Venta } from '@soga/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cargando, Insignia, MensajeError, Vacio } from '@/src/components/ui';
import { listarVentas } from '@/src/lib/api';
import { useDebounce } from '@/src/lib/hooks';
import { colores, espacio, radio } from '@/src/lib/tema';

export default function VentasScreen() {
  const [texto, setTexto] = useState('');
  const busqueda = useDebounce(texto.trim(), 350);

  const consulta = useInfiniteQuery({
    queryKey: ['ventas', busqueda],
    queryFn: ({ pageParam }) =>
      listarVentas({ buscar: busqueda || undefined, pagina: Number(pageParam), porPagina: 20 }),
    initialPageParam: 1,
    getNextPageParam: (ultima) =>
      ultima.meta.pagina < ultima.meta.paginas ? ultima.meta.pagina + 1 : undefined,
  });

  const ventas = consulta.data?.pages.flatMap((pagina) => pagina.data) ?? [];

  return (
    <SafeAreaView style={styles.pantalla} edges={['left', 'right', 'bottom']}>
      <View style={styles.buscador}>
        <Ionicons name="search" size={18} color={colores.textoSuave} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Cliente, número o nota"
          placeholderTextColor={colores.textoSuave}
          style={styles.buscadorEntrada}
          autoCapitalize="none"
        />
      </View>

      {consulta.isLoading ? (
        <Cargando texto="Cargando ventas…" />
      ) : consulta.isError ? (
        <MensajeError
          mensaje="No se pudieron cargar las ventas."
          onReintentar={() => void consulta.refetch()}
        />
      ) : ventas.length === 0 ? (
        <Vacio mensaje={busqueda ? 'Sin resultados para esa búsqueda.' : 'Aún no hay ventas.'} />
      ) : (
        <FlatList
          data={ventas}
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
          renderItem={({ item }) => <FilaVenta venta={item} />}
        />
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nueva venta"
        onPress={() => router.push('/venta/nueva')}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPresionado]}
      >
        <Ionicons name="add" size={28} color="#ffffff" />
      </Pressable>
    </SafeAreaView>
  );
}

function FilaVenta({ venta }: { venta: Venta }) {
  const tono =
    venta.estado === 'CONFIRMADA' ? 'exito' : venta.estado === 'ANULADA' ? 'peligro' : 'aviso';

  return (
    <Pressable
      onPress={() => router.push(`/venta/${venta.id}`)}
      style={({ pressed }) => [styles.fila, pressed && styles.filaPresionada]}
    >
      <View style={styles.filaCabecera}>
        <Text style={styles.cliente} numberOfLines={1}>
          {venta.cliente.nombre} {venta.cliente.apellido ?? ''}
        </Text>
        <Insignia texto={venta.estado} tono={tono} />
      </View>
      <View style={styles.filaPie}>
        <Text style={styles.detalle}>
          #{venta.id} · {formatearFecha(venta.emitidaEn)} · {venta.items} ítems
        </Text>
        <Text style={styles.total}>{formatearCOP(venta.total)}</Text>
      </View>
    </Pressable>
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
    paddingBottom: 100,
    gap: espacio.sm,
  },
  fila: {
    backgroundColor: colores.superficie,
    borderRadius: radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    padding: espacio.md,
  },
  filaPresionada: {
    opacity: 0.85,
  },
  filaCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacio.sm,
  },
  cliente: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
  },
  filaPie: {
    marginTop: espacio.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacio.sm,
  },
  detalle: {
    flex: 1,
    fontSize: 12,
    color: colores.textoSuave,
  },
  total: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
  },
  pieLista: {
    paddingVertical: espacio.lg,
  },
  fab: {
    position: 'absolute',
    right: espacio.lg,
    bottom: espacio.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabPresionado: {
    opacity: 0.9,
  },
});
