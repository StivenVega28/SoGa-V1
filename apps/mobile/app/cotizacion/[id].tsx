import { formatearCOP, formatearFecha } from '@soga/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, router } from 'expo-router';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';

import { Boton, Cargando, Insignia, MensajeError, Pantalla, Tarjeta } from '@/src/components/ui';
import { anularCotizacion, obtenerCotizacion, venderCotizacion } from '@/src/lib/api';
import { colores, espacio } from '@/src/lib/tema';

export default function CotizacionDetalleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cotizacionId = Number(id);
  const queryClient = useQueryClient();

  const consulta = useQuery({
    queryKey: ['cotizacion', cotizacionId],
    queryFn: () => obtenerCotizacion(cotizacionId),
    enabled: Number.isFinite(cotizacionId) && cotizacionId > 0,
  });

  function refrescar() {
    void queryClient.invalidateQueries({ queryKey: ['cotizacion', cotizacionId] });
    void queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    void queryClient.invalidateQueries({ queryKey: ['ventas'] });
    void queryClient.invalidateQueries({ queryKey: ['inventario'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const vender = useMutation({
    mutationFn: () => venderCotizacion(cotizacionId),
    onSuccess: (respuesta) => {
      refrescar();
      const venta = respuesta.data.venta;
      Alert.alert(
        'Venta registrada',
        `Se creó la venta #${venta.id} por ${formatearCOP(venta.total)} y se descontó el stock.`,
        [{ text: 'Ver cotizaciones', onPress: () => router.replace('/(tabs)/cotizaciones') }],
      );
    },
    onError: (fallo) => {
      Alert.alert(
        'No se pudo vender',
        fallo instanceof Error ? fallo.message : 'Revisa el stock e intenta de nuevo.',
      );
    },
  });

  const anular = useMutation({
    mutationFn: () => anularCotizacion(cotizacionId),
    onSuccess: (respuesta) => {
      refrescar();
      Alert.alert('Cotización anulada', `La cotización #${respuesta.data.id} quedó anulada.`);
    },
    onError: (fallo) => {
      Alert.alert(
        'No se pudo anular',
        fallo instanceof Error ? fallo.message : 'Intenta de nuevo.',
      );
    },
  });

  function confirmarVenta() {
    Alert.alert(
      'Marcar como vendida',
      'Se creará la venta y se descontará el stock de los productos. ¿Continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Confirmar', onPress: () => vender.mutate() },
      ],
    );
  }

  function confirmarAnulacion() {
    Alert.alert('Anular cotización', 'La cotización quedará anulada sin tocar el inventario.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Anular', style: 'destructive', onPress: () => anular.mutate() },
    ]);
  }

  if (consulta.isLoading) return <Cargando texto="Cargando cotización…" />;
  if (consulta.isError || !consulta.data) {
    return (
      <MensajeError
        mensaje="No se pudo cargar la cotización."
        onReintentar={() => void consulta.refetch()}
      />
    );
  }

  const cotizacion = consulta.data.data;

  async function compartir() {
    const cliente =
      `${cotizacion.cliente.nombre} ${cotizacion.cliente.apellido ?? ''}`.trim();
    const vigencia = cotizacion.validaHasta
      ? ` Válida hasta ${formatearFecha(cotizacion.validaHasta)}.`
      : '';
    await Share.share({
      message: `Hola ${cliente}, te comparto la cotización #${cotizacion.id} de SoGa por ${formatearCOP(cotizacion.total)}.${vigencia}`,
    });
  }

  const tono =
    cotizacion.estado === 'VENDIDA'
      ? 'exito'
      : cotizacion.estado === 'VENCIDA'
        ? 'peligro'
        : cotizacion.estado === 'ANULADA'
          ? 'neutro'
          : 'aviso';

  return (
    <Pantalla refrescando={consulta.isRefetching} onRefrescar={() => void consulta.refetch()}>
      <Tarjeta>
        <View style={styles.cabecera}>
          <View>
            <Text style={styles.numero}>Cotización #{cotizacion.id}</Text>
            <Text style={styles.fecha}>{formatearFecha(cotizacion.emitidaEn)}</Text>
          </View>
          <Insignia texto={cotizacion.estado} tono={tono} />
        </View>
        <Text style={styles.cliente}>
          {cotizacion.cliente.nombre} {cotizacion.cliente.apellido ?? ''}
        </Text>
        <View style={styles.fechas}>
          {cotizacion.validaHasta ? (
            <Text style={styles.fechaDetalle}>
              Válida hasta {formatearFecha(cotizacion.validaHasta)}
            </Text>
          ) : null}
          {cotizacion.ventaId ? (
            <Text style={styles.venta}>Venta #{cotizacion.ventaId}</Text>
          ) : null}
        </View>
      </Tarjeta>

      <Text style={styles.seccion}>Productos</Text>
      <Tarjeta>
        {cotizacion.items.map((item, indice) => (
          <View key={item.id} style={[styles.item, indice > 0 && styles.borde]}>
            <View style={styles.itemTexto}>
              <Text style={styles.itemNombre}>{item.producto}</Text>
              <Text style={styles.itemDetalle}>
                {item.sku} · {item.cantidad} × {formatearCOP(item.precioUnitario)}
              </Text>
            </View>
            <Text style={styles.itemTotal}>{formatearCOP(item.totalLinea)}</Text>
          </View>
        ))}
      </Tarjeta>

      <Text style={styles.seccion}>Totales</Text>
      <Tarjeta>
        <Fila etiqueta="Subtotal" valor={formatearCOP(cotizacion.subtotal)} />
        <Fila etiqueta="Impuesto" valor={formatearCOP(cotizacion.impuesto)} borde />
        <Fila etiqueta="Total" valor={formatearCOP(cotizacion.total)} borde fuerte />
      </Tarjeta>

      {cotizacion.notas ? (
        <>
          <Text style={styles.seccion}>Notas</Text>
          <Tarjeta>
            <Text style={styles.notas}>{cotizacion.notas}</Text>
          </Tarjeta>
        </>
      ) : null}

      {cotizacion.estado === 'VENCIDA' ? (
        <Text style={styles.aviso}>
          Esta cotización venció y ya no puede venderse. Crea una nueva o anula esta.
        </Text>
      ) : null}

      {cotizacion.estado === 'PENDIENTE' ? (
        <>
          <Text style={styles.aviso}>
            Pendiente: no descuenta inventario. Al marcarla como vendida se crea la venta y se
            descuenta el stock.
          </Text>
          <Boton
            titulo="Marcar como vendida"
            onPress={confirmarVenta}
            cargando={vender.isPending}
            style={styles.accion}
          />
          <Boton
            titulo="Compartir con el cliente"
            variante="secundario"
            onPress={() => void compartir()}
            style={styles.accionSecundaria}
          />
          <Boton
            titulo="Anular cotización"
            variante="secundario"
            onPress={confirmarAnulacion}
            cargando={anular.isPending}
            style={styles.accionSecundaria}
          />
        </>
      ) : null}
    </Pantalla>
  );
}

function Fila({
  etiqueta,
  valor,
  borde,
  fuerte,
}: {
  etiqueta: string;
  valor: string;
  borde?: boolean;
  fuerte?: boolean;
}) {
  return (
    <View style={[styles.fila, borde && styles.borde]}>
      <Text style={[styles.filaEtiqueta, fuerte && styles.fuerteEtiqueta]}>{etiqueta}</Text>
      <Text style={[styles.filaValor, fuerte && styles.fuerteValor]}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: espacio.md,
  },
  numero: {
    fontSize: 18,
    fontWeight: '800',
    color: colores.texto,
  },
  fecha: {
    marginTop: 2,
    fontSize: 12,
    color: colores.textoSuave,
  },
  cliente: {
    marginTop: espacio.md,
    fontSize: 14,
    fontWeight: '600',
    color: colores.texto,
  },
  fechas: {
    marginTop: espacio.xs,
    gap: 2,
  },
  fechaDetalle: {
    fontSize: 12,
    color: colores.textoSuave,
  },
  venta: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.primario,
  },
  seccion: {
    marginTop: espacio.xl,
    marginBottom: espacio.sm,
    fontSize: 12,
    fontWeight: '700',
    color: colores.textoSuave,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.md,
    paddingVertical: espacio.sm,
  },
  itemTexto: {
    flex: 1,
  },
  itemNombre: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
  },
  itemDetalle: {
    marginTop: 2,
    fontSize: 11,
    color: colores.textoSuave,
  },
  itemTotal: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.texto,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: espacio.sm,
  },
  borde: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  filaEtiqueta: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  filaValor: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
  },
  fuerteEtiqueta: {
    fontWeight: '700',
    color: colores.texto,
  },
  fuerteValor: {
    fontSize: 16,
    fontWeight: '800',
  },
  notas: {
    fontSize: 13,
    color: colores.texto,
    lineHeight: 19,
  },
  aviso: {
    marginTop: espacio.xl,
    padding: espacio.md,
    borderRadius: 10,
    backgroundColor: colores.avisoSuave,
    color: colores.aviso,
    fontSize: 12,
    lineHeight: 18,
  },
  accion: {
    marginTop: espacio.md,
  },
  accionSecundaria: {
    marginTop: espacio.sm,
  },
});
