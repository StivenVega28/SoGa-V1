import { formatearCOP, formatearFecha } from '@soga/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Cargando, Insignia, MensajeError, Pantalla, Tarjeta } from '@/src/components/ui';
import { obtenerVenta } from '@/src/lib/api';
import { colores, espacio } from '@/src/lib/tema';

export default function VentaDetalleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ventaId = Number(id);

  const consulta = useQuery({
    queryKey: ['venta', ventaId],
    queryFn: () => obtenerVenta(ventaId),
    enabled: Number.isFinite(ventaId) && ventaId > 0,
  });

  if (consulta.isLoading) return <Cargando texto="Cargando venta…" />;
  if (consulta.isError || !consulta.data) {
    return (
      <MensajeError
        mensaje="No se pudo cargar la venta."
        onReintentar={() => void consulta.refetch()}
      />
    );
  }

  const venta = consulta.data.data;
  const tono =
    venta.estado === 'CONFIRMADA' ? 'exito' : venta.estado === 'ANULADA' ? 'peligro' : 'aviso';

  return (
    <Pantalla refrescando={consulta.isRefetching} onRefrescar={() => void consulta.refetch()}>
      <Tarjeta>
        <View style={styles.cabecera}>
          <View>
            <Text style={styles.numero}>Venta #{venta.id}</Text>
            <Text style={styles.fecha}>{formatearFecha(venta.emitidaEn)}</Text>
          </View>
          <Insignia texto={venta.estado} tono={tono} />
        </View>
        <Text style={styles.cliente}>
          {venta.cliente.nombre} {venta.cliente.apellido ?? ''}
        </Text>
      </Tarjeta>

      <Text style={styles.seccion}>Productos</Text>
      <Tarjeta>
        {venta.items.map((item, indice) => (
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
        <Fila etiqueta="Subtotal" valor={formatearCOP(venta.subtotal)} />
        <Fila etiqueta="Impuesto" valor={formatearCOP(venta.impuesto)} borde />
        <Fila etiqueta="Total" valor={formatearCOP(venta.total)} borde fuerte />
      </Tarjeta>

      {venta.notas ? (
        <>
          <Text style={styles.seccion}>Notas</Text>
          <Tarjeta>
            <Text style={styles.notas}>{venta.notas}</Text>
          </Tarjeta>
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
});
