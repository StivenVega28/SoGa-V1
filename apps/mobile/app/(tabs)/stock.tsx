import { Ionicons } from '@expo/vector-icons';
import { formatearCOP, type InventarioItem } from '@soga/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cargando, Insignia, MensajeError, Vacio } from '@/src/components/ui';
import { listarInventario } from '@/src/lib/api';
import { useDebounce, usePerfil } from '@/src/lib/hooks';
import { tienePermiso } from '@/src/lib/permisos';
import { colores, espacio, radio } from '@/src/lib/tema';

export default function StockScreen() {
  const perfilQuery = usePerfil();
  const [texto, setTexto] = useState('');
  const busqueda = useDebounce(texto.trim(), 350);
  const autorizado = tienePermiso(perfilQuery.data?.usuario, 'inventario');

  const consulta = useInfiniteQuery({
    queryKey: ['inventario', busqueda],
    queryFn: ({ pageParam }) =>
      listarInventario({ buscar: busqueda || undefined, pagina: Number(pageParam), porPagina: 20 }),
    initialPageParam: 1,
    getNextPageParam: (ultima) =>
      ultima.meta.pagina < ultima.meta.paginas ? ultima.meta.pagina + 1 : undefined,
    enabled: autorizado,
  });

  const productos = consulta.data?.pages.flatMap((pagina) => pagina.data) ?? [];

  if (perfilQuery.isLoading) return <Cargando texto="Verificando permisos…" />;

  if (!autorizado) {
    return (
      <Vacio mensaje="Tu rol no tiene permiso para consultar el inventario." />
    );
  }

  return (
    <SafeAreaView style={styles.pantalla} edges={['left', 'right', 'bottom']}>
      <View style={styles.buscador}>
        <Ionicons name="search" size={18} color={colores.textoSuave} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Producto, SKU o categoría"
          placeholderTextColor={colores.textoSuave}
          style={styles.buscadorEntrada}
          autoCapitalize="none"
        />
      </View>

      {consulta.isLoading ? (
        <Cargando texto="Cargando inventario…" />
      ) : consulta.isError ? (
        <MensajeError
          mensaje="No se pudo cargar el inventario."
          onReintentar={() => void consulta.refetch()}
        />
      ) : productos.length === 0 ? (
        <Vacio mensaje={busqueda ? 'Sin resultados para esa búsqueda.' : 'Sin productos.'} />
      ) : (
        <FlatList
          data={productos}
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
          renderItem={({ item }) => <FilaStock producto={item} />}
        />
      )}
    </SafeAreaView>
  );
}

function FilaStock({ producto }: { producto: InventarioItem }) {
  return (
    <View style={[styles.fila, producto.bajoMinimo && styles.filaAlerta]}>
      <View style={styles.filaCabecera}>
        <View style={styles.filaTexto}>
          <Text style={styles.nombre} numberOfLines={1}>
            {producto.nombre}
          </Text>
          <Text style={styles.detalle}>
            {producto.sku} · {producto.categoria}
          </Text>
        </View>
        {producto.bajoMinimo ? <Insignia texto="Bajo mínimo" tono="peligro" /> : null}
      </View>
      <View style={styles.filaPie}>
        <Text style={styles.precio}>{formatearCOP(producto.precio)}</Text>
        <Text style={styles.stock}>
          <Text style={producto.bajoMinimo ? { color: colores.peligro } : undefined}>
            {producto.stock}
          </Text>
          <Text style={{ color: colores.textoSuave }}> / mín. {producto.stockMinimo}</Text>
        </Text>
      </View>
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
  filaAlerta: {
    backgroundColor: colores.peligroSuave,
    borderColor: '#f6c9c5',
  },
  filaCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.sm,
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
  filaPie: {
    marginTop: espacio.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  precio: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
  },
  stock: {
    fontSize: 13,
  },
  pieLista: {
    paddingVertical: espacio.lg,
  },
});
