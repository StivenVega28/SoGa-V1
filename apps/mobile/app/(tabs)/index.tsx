import { Ionicons } from '@expo/vector-icons';
import { formatearCOP, formatearFecha } from '@soga/shared';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Cargando, MensajeError, Pantalla, Tarjeta } from '@/src/components/ui';
import { obtenerDashboard } from '@/src/lib/api';
import { usePerfil } from '@/src/lib/hooks';
import { tienePermiso } from '@/src/lib/permisos';
import { colores, espacio, radio } from '@/src/lib/tema';

export default function ResumenScreen() {
  const perfilQuery = usePerfil();
  const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: obtenerDashboard });

  const perfil = perfilQuery.data?.usuario;
  const kpis = dashboard.data?.data.kpis;
  const recientes = dashboard.data?.data.recientes.ventas ?? [];

  function refrescar() {
    void dashboard.refetch();
    void perfilQuery.refetch();
  }

  if (dashboard.isLoading) return <Cargando texto="Cargando resumen…" />;
  if (dashboard.isError) {
    return (
      <MensajeError
        mensaje="No se pudo cargar el resumen. Revisa tu conexión."
        onReintentar={refrescar}
      />
    );
  }

  return (
    <Pantalla refrescando={dashboard.isRefetching} onRefrescar={refrescar}>
      <View style={styles.saludo}>
        <Text style={styles.saludoTitulo}>
          Hola, {perfil?.nombre ?? 'bienvenido'}
        </Text>
        <Text style={styles.saludoTexto}>
          {perfil?.rol ? `${perfil.rol} · ` : ''}Resumen del periodo actual
        </Text>
      </View>

      <View style={styles.grid}>
        {kpis?.ventas ? (
          <Tarjeta style={styles.kpi}>
            <Text style={styles.kpiEtiqueta}>Ventas</Text>
            <Text style={styles.kpiValor}>{formatearCOP(kpis.ventas.total)}</Text>
            <Text style={styles.kpiDetalle}>
              {kpis.ventas.cantidad} ventas
              {kpis.ventas.variacion !== null
                ? ` · ${kpis.ventas.variacion >= 0 ? '+' : ''}${kpis.ventas.variacion}%`
                : ''}
            </Text>
          </Tarjeta>
        ) : null}

        {kpis?.stockBajo ? (
          <Tarjeta style={[styles.kpi, kpis.stockBajo.cantidad > 0 && styles.kpiAlerta]}>
            <Text style={styles.kpiEtiqueta}>Stock bajo</Text>
            <Text
              style={[
                styles.kpiValor,
                kpis.stockBajo.cantidad > 0 && { color: colores.peligro },
              ]}
            >
              {kpis.stockBajo.cantidad}
            </Text>
            <Text style={styles.kpiDetalle}>productos por reponer</Text>
          </Tarjeta>
        ) : null}

        {kpis?.valorInventario ? (
          <Tarjeta style={styles.kpi}>
            <Text style={styles.kpiEtiqueta}>Inventario</Text>
            <Text style={styles.kpiValor}>{formatearCOP(kpis.valorInventario)}</Text>
            <Text style={styles.kpiDetalle}>valor a costo promedio</Text>
          </Tarjeta>
        ) : null}
      </View>

      <Text style={styles.seccion}>Acciones rápidas</Text>
      <View style={styles.acciones}>
        {tienePermiso(perfil, 'ventas') ? (
          <Accion
            icono="add-circle-outline"
            titulo="Nueva venta"
            onPress={() => router.push('/venta/nueva')}
          />
        ) : null}
        {tienePermiso(perfil, 'cotizaciones') ? (
          <Accion
            icono="document-text-outline"
            titulo="Cotizar"
            onPress={() => router.push('/cotizacion/nueva')}
          />
        ) : null}
        {tienePermiso(perfil, 'clientes') ? (
          <Accion
            icono="people-outline"
            titulo="Clientes"
            onPress={() => router.push('/(tabs)/clientes')}
          />
        ) : null}
        {tienePermiso(perfil, 'inventario') ? (
          <Accion
            icono="cube-outline"
            titulo="Stock"
            onPress={() => router.push('/(tabs)/stock')}
          />
        ) : null}
      </View>

      {kpis?.stockBajo && kpis.stockBajo.productos.length > 0 ? (
        <>
          <Text style={styles.seccion}>Reponer pronto</Text>
          <Tarjeta>
            {kpis.stockBajo.productos.map((producto, indice) => (
              <View
                key={producto.id}
                style={[styles.filaAlerta, indice > 0 && styles.filaBorde]}
              >
                <View style={styles.filaTexto}>
                  <Text style={styles.filaTitulo}>{producto.nombre}</Text>
                  <Text style={styles.filaDetalle}>{producto.sku}</Text>
                </View>
                <Text style={styles.filaStock}>
                  <Text style={{ color: colores.peligro }}>{producto.stock}</Text>
                  <Text style={{ color: colores.textoSuave }}> / {producto.stockMinimo}</Text>
                </Text>
              </View>
            ))}
          </Tarjeta>
        </>
      ) : null}

      {recientes.length > 0 ? (
        <>
          <Text style={styles.seccion}>Últimas ventas</Text>
          <Tarjeta>
            {recientes.slice(0, 5).map((venta, indice) => (
              <View key={venta.id} style={[styles.fila, indice > 0 && styles.filaBorde]}>
                <View style={styles.filaTexto}>
                  <Text style={styles.filaTitulo} numberOfLines={1}>
                    {venta.cliente}
                  </Text>
                  <Text style={styles.filaDetalle}>
                    #{venta.id} · {formatearFecha(venta.fecha)}
                  </Text>
                </View>
                <Text style={styles.filaMonto}>{formatearCOP(venta.total)}</Text>
              </View>
            ))}
          </Tarjeta>
        </>
      ) : null}
    </Pantalla>
  );
}

function Accion({
  icono,
  titulo,
  onPress,
}: {
  icono: keyof typeof Ionicons.glyphMap;
  titulo: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.accion, pressed && styles.accionPresionada]}
    >
      <View style={styles.accionIcono}>
        <Ionicons name={icono} size={20} color={colores.primario} />
      </View>
      <Text style={styles.accionTexto}>{titulo}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  saludo: {
    marginBottom: espacio.lg,
  },
  saludoTitulo: {
    fontSize: 24,
    fontWeight: '800',
    color: colores.texto,
    letterSpacing: -0.4,
  },
  saludoTexto: {
    marginTop: espacio.xs,
    fontSize: 13,
    color: colores.textoSuave,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espacio.md,
  },
  kpi: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 108,
    justifyContent: 'space-between',
  },
  kpiAlerta: {
    backgroundColor: colores.peligroSuave,
    borderColor: '#f6c9c5',
  },
  kpiEtiqueta: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: colores.textoSuave,
  },
  kpiValor: {
    marginTop: espacio.sm,
    fontSize: 18,
    fontWeight: '800',
    color: colores.texto,
  },
  kpiDetalle: {
    marginTop: espacio.xs,
    fontSize: 11,
    color: colores.textoSuave,
  },
  seccion: {
    marginTop: espacio.xl,
    marginBottom: espacio.sm,
    fontSize: 13,
    fontWeight: '700',
    color: colores.textoSuave,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  acciones: {
    flexDirection: 'row',
    gap: espacio.md,
  },
  accion: {
    flex: 1,
    backgroundColor: colores.superficie,
    borderRadius: radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    padding: espacio.md,
    alignItems: 'center',
    gap: espacio.xs,
  },
  accionPresionada: {
    opacity: 0.8,
  },
  accionIcono: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accionTexto: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.texto,
    textAlign: 'center',
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.md,
    paddingVertical: espacio.sm,
  },
  filaAlerta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.md,
    paddingVertical: espacio.sm,
  },
  filaBorde: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  filaTexto: {
    flex: 1,
    minWidth: 0,
  },
  filaTitulo: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
  },
  filaDetalle: {
    marginTop: 2,
    fontSize: 11,
    color: colores.textoSuave,
  },
  filaMonto: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.texto,
  },
  filaStock: {
    fontSize: 13,
    fontWeight: '700',
  },
});
