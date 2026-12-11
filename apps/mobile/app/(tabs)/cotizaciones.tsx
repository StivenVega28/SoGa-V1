import { Ionicons } from '@expo/vector-icons';
import { formatearCOP, formatearFecha, type Cotizacion } from '@soga/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cargando, Insignia, MensajeError, Vacio } from '@/src/components/ui';
import { listarCotizaciones } from '@/src/lib/api';
import { useDebounce } from '@/src/lib/hooks';
import { colores, espacio, radio } from '@/src/lib/tema';

const FILTROS = [
  { valor: '', etiqueta: 'Todas' },
  { valor: 'PENDIENTE', etiqueta: 'Pendientes' },
  { valor: 'VENDIDA', etiqueta: 'Vendidas' },
  { valor: 'ANULADA', etiqueta: 'Anuladas' },
  { valor: 'VENCIDA', etiqueta: 'Vencidas' },
] as const;

export default function CotizacionesScreen() {
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState('');
  const busqueda = useDebounce(texto.trim(), 350);

  const consulta = useInfiniteQuery({
    queryKey: ['cotizaciones', busqueda, estado],
    queryFn: ({ pageParam }) =>
      listarCotizaciones({
        buscar: busqueda || undefined,
        estado: estado || undefined,
        pagina: Number(pageParam),
        porPagina: 20,
      }),
    initialPageParam: 1,
    getNextPageParam: (ultima) =>
      ultima.meta.pagina < ultima.meta.paginas ? ultima.meta.pagina + 1 : undefined,
  });

  const cotizaciones = consulta.data?.pages.flatMap((pagina) => pagina.data) ?? [];

  return (
    <SafeAreaView style={styles.pantalla} edges={['left', 'right', 'bottom']}>
      <View style={styles.buscador}>
        <Ionicons name="search" size={18} color={colores.textoSuave} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Cliente, NIT o nota"
          placeholderTextColor={colores.textoSuave}
          style={styles.buscadorEntrada}
          autoCapitalize="none"
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtros}
      >
        {FILTROS.map((filtro) => {
          const activo = estado === filtro.valor;
          return (
            <Pressable
              key={filtro.valor || 'todas'}
              onPress={() => setEstado(filtro.valor)}
              style={[styles.chip, activo && styles.chipActivo]}
            >
              <Text style={[styles.chipTexto, activo && styles.chipTextoActivo]}>
                {filtro.etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {consulta.isLoading ? (
        <Cargando texto="Cargando cotizaciones…" />
      ) : consulta.isError ? (
        <MensajeError
          mensaje="No se pudieron cargar las cotizaciones."
          onReintentar={() => void consulta.refetch()}
        />
      ) : cotizaciones.length === 0 ? (
        <Vacio
          mensaje={
            busqueda || estado
              ? 'Sin resultados para ese filtro.'
              : 'Aún no hay cotizaciones.'
          }
        />
      ) : (
        <FlatList
          data={cotizaciones}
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
          renderItem={({ item }) => <FilaCotizacion cotizacion={item} />}
        />
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nueva cotización"
        onPress={() => router.push('/cotizacion/nueva')}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPresionado]}
      >
        <Ionicons name="add" size={28} color="#ffffff" />
      </Pressable>
    </SafeAreaView>
  );
}

function FilaCotizacion({ cotizacion }: { cotizacion: Cotizacion }) {
  const tono =
    cotizacion.estado === 'VENDIDA'
      ? 'exito'
      : cotizacion.estado === 'VENCIDA'
        ? 'peligro'
        : cotizacion.estado === 'ANULADA'
          ? 'neutro'
          : 'aviso';

  return (
    <Pressable
      onPress={() => router.push(`/cotizacion/${cotizacion.id}`)}
      style={({ pressed }) => [styles.fila, pressed && styles.filaPresionada]}
    >
      <View style={styles.filaCabecera}>
        <Text style={styles.cliente} numberOfLines={1}>
          {cotizacion.cliente.nombre} {cotizacion.cliente.apellido ?? ''}
        </Text>
        <Insignia texto={cotizacion.estado} tono={tono} />
      </View>
      <View style={styles.filaPie}>
        <Text style={styles.detalle}>
          #{cotizacion.id} · {formatearFecha(cotizacion.emitidaEn)}
          {cotizacion.validaHasta
            ? ` · válida ${formatearFecha(cotizacion.validaHasta)}`
            : ''}
        </Text>
        <Text style={styles.total}>{formatearCOP(cotizacion.total)}</Text>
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
  filtros: {
    paddingHorizontal: espacio.lg,
    paddingBottom: espacio.sm,
    gap: espacio.sm,
  },
  chip: {
    paddingHorizontal: espacio.md,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  chipActivo: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primario,
  },
  chipTexto: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.textoSuave,
  },
  chipTextoActivo: {
    color: colores.primario,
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
