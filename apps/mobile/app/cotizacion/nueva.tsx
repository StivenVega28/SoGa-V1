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

import { Boton, Campo, Cargando, Pantalla, Tarjeta, Vacio } from '@/src/components/ui';
import {
  crearCotizacion,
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

function fechaLocal(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function sumarDias(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T12:00:00`);
  base.setDate(base.getDate() + dias);
  return fechaLocal(base);
}

const HOY = fechaLocal(new Date());

export default function NuevaCotizacionScreen() {
  const queryClient = useQueryClient();
  const perfilQuery = usePerfil();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [lineas, setLineas] = useState<LineaCarrito[]>([]);
  const [busquedaProducto, setBusquedaProducto] = useState('');
  const [emitidaEn, setEmitidaEn] = useState(HOY);
  const [validaHasta, setValidaHasta] = useState(sumarDias(HOY, 15));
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

  const cotizacion = useMutation({
    mutationFn: crearCotizacion,
    onSuccess: (respuesta) => {
      const creada = respuesta.data;
      void queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });

      Alert.alert(
        'Cotización guardada',
        `#${creada.id} · ${formatearCOP(creada.total)}\nQueda pendiente y no descuenta stock.`,
        [
          {
            text: 'Ver cotizaciones',
            onPress: () => router.replace('/(tabs)/cotizaciones'),
          },
        ],
      );
    },
    onError: (fallo) => {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo guardar la cotización.');
    },
  });

  function agregarProducto(producto: OpcionVenta) {
    setError('');
    setLineas((actuales) => {
      const existente = actuales.find((linea) => linea.producto.id === producto.id);
      if (!existente) return [...actuales, { producto, cantidad: 1 }];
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
        return nueva < 1 ? linea : { ...linea, cantidad: nueva };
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
    if (!/^\d{4}-\d{2}-\d{2}$/.test(emitidaEn)) {
      setError('La fecha de emisión debe tener formato AAAA-MM-DD.');
      return;
    }
    if (validaHasta && !/^\d{4}-\d{2}-\d{2}$/.test(validaHasta)) {
      setError('La fecha de validez debe tener formato AAAA-MM-DD.');
      return;
    }
    if (validaHasta && validaHasta < emitidaEn) {
      setError('La validez no puede ser anterior a la fecha de emisión.');
      return;
    }
    if (lineas.length === 0) {
      setError('Agrega al menos un producto.');
      return;
    }

    cotizacion.mutate({
      clienteId: cliente.id,
      emitidaEn,
      validaHasta: validaHasta || undefined,
      notas: notas.trim() || undefined,
      items: lineas.map((linea) => ({
        productoId: linea.producto.id,
        cantidad: linea.cantidad,
      })),
    });
  }

  if (perfilQuery.isLoading) return <Cargando texto="Verificando permisos…" />;
  if (!tienePermiso(perfilQuery.data?.usuario, 'cotizaciones')) {
    return <Vacio mensaje="Tu rol no tiene permiso para crear cotizaciones." />;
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

      <Text style={styles.titulo}>Fechas</Text>
      <Tarjeta>
        <Campo
          etiqueta="Emisión (AAAA-MM-DD)"
          value={emitidaEn}
          onChangeText={setEmitidaEn}
          placeholder="2026-12-10"
          autoCapitalize="none"
        />
        <Campo
          etiqueta="Válida hasta (AAAA-MM-DD)"
          value={validaHasta}
          onChangeText={setValidaHasta}
          placeholder="2026-12-25"
          autoCapitalize="none"
        />
      </Tarjeta>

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
                onPress={() => agregarProducto(producto)}
                style={({ pressed }) => [styles.opcion, pressed && styles.opcionPresionada]}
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
                    {linea.cantidad > linea.producto.stock
                      ? ` · stock ${linea.producto.stock} (no reserva)`
                      : ''}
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
          placeholder="Condiciones, entrega, observaciones…"
          multiline
          maxLength={2000}
        />
      </Tarjeta>

      <Tarjeta style={styles.resumen}>
        <View style={styles.resumenFila}>
          <Text style={styles.resumenEtiqueta}>Total cotizado</Text>
          <Text style={styles.resumenValor}>{formatearCOP(total)}</Text>
        </View>
        <Text style={styles.resumenNota}>
          Queda pendiente y no descuenta stock hasta marcarla como vendida.
        </Text>
      </Tarjeta>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Boton
        titulo="Guardar cotización"
        onPress={confirmar}
        cargando={cotizacion.isPending}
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
