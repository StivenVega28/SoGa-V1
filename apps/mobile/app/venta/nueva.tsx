import { Ionicons } from '@expo/vector-icons';
import {
  centavosAMonto,
  formatearCOP,
  parseCentavos,
  type Cliente,
} from '@soga/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Boton,
  Campo,
  Cargando,
  Pantalla,
  Tarjeta,
  Vacio,
} from '@/src/components/ui';
import {
  crearVenta,
  listarClientes,
  listarOpcionesVenta,
  type OpcionVenta,
} from '@/src/lib/api';
import { useDebounce, usePerfil } from '@/src/lib/hooks';
import { tienePermiso } from '@/src/lib/permisos';
import { colores, espacio, radio } from '@/src/lib/tema';

interface LineaCarrito {
  producto: OpcionVenta;
  cantidad: number;
}

export default function NuevaVentaScreen() {
  const queryClient = useQueryClient();
  const perfilQuery = usePerfil();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [lineas, setLineas] = useState<LineaCarrito[]>([]);
  const [busquedaProducto, setBusquedaProducto] = useState('');
  const [notas, setNotas] = useState('');
  const [error, setError] = useState('');

  const clienteBuscado = useDebounce(busquedaCliente.trim(), 350);
  const productoBuscado = useDebounce(busquedaProducto.trim(), 350);

  const clientesQuery = useQuery({
    queryKey: ['clientes-opciones', clienteBuscado],
    queryFn: () => listarClientes({ buscar: clienteBuscado, porPagina: 8 }),
    enabled: !cliente && clienteBuscado.length >= 2,
    staleTime: 30_000,
  });

  const productosQuery = useQuery({
    queryKey: ['ventas-opciones', productoBuscado],
    queryFn: () => listarOpcionesVenta(productoBuscado || undefined),
    enabled: productoBuscado.length >= 2,
    staleTime: 30_000,
  });

  const totalCentavos = useMemo(
    () =>
      lineas.reduce(
        (total, linea) => total + parseCentavos(linea.producto.precio) * linea.cantidad,
        0,
      ),
    [lineas],
  );
  const total = centavosAMonto(totalCentavos);

  const venta = useMutation({
    mutationFn: crearVenta,
    onSuccess: (respuesta) => {
      const creada = respuesta.data;
      void queryClient.invalidateQueries({ queryKey: ['ventas'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['inventario'] });
      void queryClient.invalidateQueries({ queryKey: ['ventas-opciones'] });

      Alert.alert(
        'Venta registrada',
        `#${creada.id} · ${formatearCOP(creada.total)}`,
        [{ text: 'Ver ventas', onPress: () => router.replace('/(tabs)/ventas') }],
      );
    },
    onError: (fallo) => {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo registrar la venta.');
    },
  });

  function agregarProducto(producto: OpcionVenta) {
    setError('');
    if (producto.stock <= 0) {
      Alert.alert('Sin stock', `${producto.nombre} no tiene unidades disponibles.`);
      return;
    }

    setLineas((actuales) => {
      const existente = actuales.find((linea) => linea.producto.id === producto.id);
      if (!existente) return [...actuales, { producto, cantidad: 1 }];

      if (existente.cantidad >= producto.stock) {
        Alert.alert('Stock insuficiente', `Solo hay ${producto.stock} unidades.`);
        return actuales;
      }

      return actuales.map((linea) =>
        linea.producto.id === producto.id
          ? { ...linea, cantidad: linea.cantidad + 1 }
          : linea,
      );
    });

    setBusquedaProducto('');
  }

  function cambiarCantidad(id: number, delta: number) {
    setLineas((actuales) =>
      actuales.map((linea) => {
        if (linea.producto.id !== id) return linea;
        const nueva = linea.cantidad + delta;
        if (nueva < 1) return linea;
        if (nueva > linea.producto.stock) {
          Alert.alert('Stock insuficiente', `Solo hay ${linea.producto.stock} unidades.`);
          return linea;
        }
        return { ...linea, cantidad: nueva };
      }),
    );
  }

  function quitarProducto(id: number) {
    setLineas((actuales) => actuales.filter((linea) => linea.producto.id !== id));
  }

  function confirmar() {
    setError('');
    if (!cliente) {
      setError('Selecciona un cliente.');
      return;
    }
    if (lineas.length === 0) {
      setError('Agrega al menos un producto.');
      return;
    }

    venta.mutate({
      clienteId: cliente.id,
      notas: notas.trim() || undefined,
      items: lineas.map((linea) => ({
        productoId: linea.producto.id,
        cantidad: linea.cantidad,
      })),
    });
  }

  if (perfilQuery.isLoading) return <Cargando texto="Verificando permisos…" />;
  if (!tienePermiso(perfilQuery.data?.usuario, 'ventas')) {
    return <Vacio mensaje="Tu rol no tiene permiso para registrar ventas." />;
  }

  const resultadosClientes = clientesQuery.data?.data ?? [];
  const resultadosProductos = (productosQuery.data?.data ?? []).slice(0, 8);

  return (
    <Pantalla>
      <Text style={styles.titulo}>Cliente</Text>
      {cliente ? (
        <Tarjeta style={styles.clienteElegido}>
          <View style={styles.clienteTexto}>
            <Text style={styles.clienteNombre}>
              {cliente.nombre} {cliente.apellido ?? ''}
            </Text>
            <Text style={styles.clienteDetalle}>
              {cliente.nit} · {cliente.ciudad}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setCliente(null);
              setBusquedaCliente('');
            }}
            style={styles.cambiar}
          >
            <Text style={styles.cambiarTexto}>Cambiar</Text>
          </Pressable>
        </Tarjeta>
      ) : (
        <Tarjeta>
          <Campo
            etiqueta="Buscar cliente"
            value={busquedaCliente}
            onChangeText={setBusquedaCliente}
            placeholder="Nombre, NIT o ciudad"
            autoCapitalize="none"
          />
          {busquedaCliente.trim().length < 2 ? (
            <Text style={styles.ayuda}>Escribe al menos 2 caracteres para buscar.</Text>
          ) : clientesQuery.isLoading ? (
            <ActivityIndicator color={colores.primario} />
          ) : resultadosClientes.length === 0 ? (
            <Text style={styles.ayuda}>Sin coincidencias.</Text>
          ) : (
            resultadosClientes.map((opcion) => (
              <Pressable
                key={opcion.id}
                onPress={() => {
                  setCliente(opcion);
                  setBusquedaCliente('');
                }}
                style={({ pressed }) => [styles.opcion, pressed && styles.opcionPresionada]}
              >
                <Text style={styles.opcionTitulo}>
                  {opcion.nombre} {opcion.apellido ?? ''}
                </Text>
                <Text style={styles.opcionDetalle}>
                  {opcion.nit} · {opcion.ciudad}
                </Text>
              </Pressable>
            ))
          )}
        </Tarjeta>
      )}

      <Text style={styles.titulo}>Productos</Text>
      <Tarjeta>
        <Campo
          etiqueta="Buscar producto"
          value={busquedaProducto}
          onChangeText={setBusquedaProducto}
          placeholder="Nombre o SKU"
          autoCapitalize="none"
        />

        {productoBuscado.length >= 2 ? (
          productosQuery.isLoading ? (
            <ActivityIndicator color={colores.primario} />
          ) : resultadosProductos.length === 0 ? (
            <Text style={styles.ayuda}>Sin coincidencias.</Text>
          ) : (
            resultadosProductos.map((producto) => (
              <Pressable
                key={producto.id}
                disabled={producto.stock <= 0}
                onPress={() => agregarProducto(producto)}
                style={({ pressed }) => [
                  styles.opcion,
                  pressed && styles.opcionPresionada,
                  producto.stock <= 0 && styles.opcionAgotada,
                ]}
              >
                <View style={styles.opcionFila}>
                  <View style={styles.opcionTexto}>
                    <Text style={styles.opcionTitulo}>{producto.nombre}</Text>
                    <Text style={styles.opcionDetalle}>
                      {producto.sku} · stock {producto.stock}
                    </Text>
                  </View>
                  <Text style={styles.opcionPrecio}>{formatearCOP(producto.precio)}</Text>
                </View>
              </Pressable>
            ))
          )
        ) : (
          <Text style={styles.ayuda}>Busca y toca un producto para agregarlo.</Text>
        )}

        {lineas.length > 0 ? (
          <View style={styles.carrito}>
            {lineas.map((linea) => (
              <View key={linea.producto.id} style={styles.linea}>
                <View style={styles.lineaTexto}>
                  <Text style={styles.lineaNombre} numberOfLines={1}>
                    {linea.producto.nombre}
                  </Text>
                  <Text style={styles.lineaDetalle}>
                    {formatearCOP(linea.producto.precio)} × {linea.cantidad}
                  </Text>
                </View>
                <View style={styles.controles}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Quitar una unidad"
                    onPress={() => cambiarCantidad(linea.producto.id, -1)}
                    style={styles.control}
                  >
                    <Ionicons name="remove" size={16} color={colores.primario} />
                  </Pressable>
                  <Text style={styles.cantidad}>{linea.cantidad}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Agregar una unidad"
                    onPress={() => cambiarCantidad(linea.producto.id, 1)}
                    style={styles.control}
                  >
                    <Ionicons name="add" size={16} color={colores.primario} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Quitar producto"
                    onPress={() => quitarProducto(linea.producto.id)}
                    style={styles.eliminar}
                  >
                    <Ionicons name="trash-outline" size={16} color={colores.peligro} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </Tarjeta>

      <Text style={styles.titulo}>Notas</Text>
      <Tarjeta>
        <Campo
          etiqueta="Observaciones (opcional)"
          value={notas}
          onChangeText={setNotas}
          placeholder="Entrega, dirección, referencia…"
          multiline
          maxLength={2000}
        />
      </Tarjeta>

      <Tarjeta style={styles.resumen}>
        <View style={styles.resumenFila}>
          <Text style={styles.resumenEtiqueta}>Total estimado</Text>
          <Text style={styles.resumenValor}>{formatearCOP(total)}</Text>
        </View>
        <Text style={styles.resumenNota}>
          El servidor recalcula precios, impuestos y stock al confirmar.
        </Text>
      </Tarjeta>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Boton
        titulo="Confirmar venta"
        onPress={confirmar}
        cargando={venta.isPending}
        deshabilitado={!cliente || lineas.length === 0}
      />
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  titulo: {
    marginTop: espacio.lg,
    marginBottom: espacio.sm,
    fontSize: 12,
    fontWeight: '700',
    color: colores.textoSuave,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  ayuda: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  clienteElegido: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.md,
  },
  clienteTexto: {
    flex: 1,
  },
  clienteNombre: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
  },
  clienteDetalle: {
    marginTop: 2,
    fontSize: 12,
    color: colores.textoSuave,
  },
  cambiar: {
    paddingHorizontal: espacio.md,
    paddingVertical: espacio.xs,
    borderRadius: radio.sm,
    backgroundColor: colores.primarioSuave,
  },
  cambiarTexto: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.primario,
  },
  opcion: {
    paddingVertical: espacio.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  opcionPresionada: {
    backgroundColor: colores.fondo,
  },
  opcionAgotada: {
    opacity: 0.45,
  },
  opcionFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.md,
  },
  opcionTexto: {
    flex: 1,
  },
  opcionTitulo: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
  },
  opcionDetalle: {
    marginTop: 2,
    fontSize: 11,
    color: colores.textoSuave,
  },
  opcionPrecio: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.texto,
  },
  carrito: {
    marginTop: espacio.sm,
  },
  linea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.md,
    paddingVertical: espacio.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  lineaTexto: {
    flex: 1,
    minWidth: 0,
  },
  lineaNombre: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
  },
  lineaDetalle: {
    marginTop: 2,
    fontSize: 11,
    color: colores.textoSuave,
  },
  controles: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.xs,
  },
  control: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cantidad: {
    minWidth: 20,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: colores.texto,
  },
  eliminar: {
    marginLeft: espacio.xs,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumen: {
    marginTop: espacio.lg,
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primarioSuave,
  },
  resumenFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resumenEtiqueta: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.primario,
  },
  resumenValor: {
    fontSize: 20,
    fontWeight: '800',
    color: colores.primario,
  },
  resumenNota: {
    marginTop: espacio.xs,
    fontSize: 11,
    color: colores.primario,
  },
  error: {
    marginTop: espacio.lg,
    fontSize: 13,
    color: colores.peligro,
  },
});
