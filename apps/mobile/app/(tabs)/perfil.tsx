import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Boton, Cargando, Pantalla, Tarjeta } from '@/src/components/ui';
import { authClient } from '@/src/lib/auth';
import { API_URL } from '@/src/lib/config';
import { usePerfil } from '@/src/lib/hooks';
import { queryClient } from '@/src/lib/query';
import { colores, espacio, radio } from '@/src/lib/tema';

export default function PerfilScreen() {
  const perfilQuery = usePerfil();
  const [saliendo, setSaliendo] = useState(false);
  const perfil = perfilQuery.data?.usuario;

  async function cerrarSesion() {
    setSaliendo(true);
    try {
      await authClient.signOut();
    } finally {
      queryClient.clear();
      setSaliendo(false);
      router.replace('/login');
    }
  }

  function confirmarSalida() {
    Alert.alert('Cerrar sesión', '¿Quieres salir de tu cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: () => void cerrarSesion() },
    ]);
  }

  if (perfilQuery.isLoading) return <Cargando texto="Cargando perfil…" />;

  const permisos = (perfil?.permisos ?? '')
    .split(',')
    .map((permiso) => permiso.trim())
    .filter(Boolean);

  return (
    <Pantalla refrescando={perfilQuery.isRefetching} onRefrescar={() => void perfilQuery.refetch()}>
      <Tarjeta style={styles.perfil}>
        <View style={styles.avatar}>
          <Text style={styles.avatarTexto}>
            {(perfil?.nombre ?? 'S').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.nombre}>
          {perfil?.nombre} {perfil?.apellido ?? ''}
        </Text>
        <Text style={styles.correo}>{perfil?.correo}</Text>
        <View style={styles.rol}>
          <Ionicons name="shield-checkmark-outline" size={14} color={colores.primario} />
          <Text style={styles.rolTexto}>{perfil?.rol ?? 'Sin rol'}</Text>
        </View>
      </Tarjeta>

      <Text style={styles.seccion}>Permisos</Text>
      <Tarjeta>
        {perfil?.permisos === 'todos' ? (
          <Text style={styles.texto}>Acceso total (Administrador).</Text>
        ) : permisos.length > 0 ? (
          <View style={styles.permisos}>
            {permisos.map((permiso) => (
              <View key={permiso} style={styles.chip}>
                <Text style={styles.chipTexto}>{permiso}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.texto}>Sin permisos asignados.</Text>
        )}
      </Tarjeta>

      <Text style={styles.seccion}>Aplicación</Text>
      <Tarjeta>
        <Fila etiqueta="Versión" valor={Constants.expoConfig?.version ?? '0.1.0'} />
        <Fila etiqueta="API" valor={API_URL} borde />
      </Tarjeta>

      <Boton
        titulo="Cerrar sesión"
        variante="peligro"
        onPress={confirmarSalida}
        cargando={saliendo}
        style={styles.salir}
      />
    </Pantalla>
  );
}

function Fila({ etiqueta, valor, borde }: { etiqueta: string; valor: string; borde?: boolean }) {
  return (
    <View style={[styles.fila, borde && styles.filaBorde]}>
      <Text style={styles.filaEtiqueta}>{etiqueta}</Text>
      <Text style={styles.filaValor} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  perfil: {
    alignItems: 'center',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacio.md,
  },
  avatarTexto: {
    fontSize: 26,
    fontWeight: '800',
    color: colores.primario,
  },
  nombre: {
    fontSize: 18,
    fontWeight: '700',
    color: colores.texto,
    textAlign: 'center',
  },
  correo: {
    marginTop: espacio.xs,
    fontSize: 13,
    color: colores.textoSuave,
  },
  rol: {
    marginTop: espacio.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.xs,
    backgroundColor: colores.primarioSuave,
    paddingHorizontal: espacio.md,
    paddingVertical: espacio.xs,
    borderRadius: 999,
  },
  rolTexto: {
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
  texto: {
    fontSize: 13,
    color: colores.texto,
  },
  permisos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espacio.sm,
  },
  chip: {
    backgroundColor: colores.fondo,
    borderRadius: radio.sm,
    paddingHorizontal: espacio.md,
    paddingVertical: espacio.xs,
  },
  chipTexto: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.texto,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacio.md,
    paddingVertical: espacio.sm,
  },
  filaBorde: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  filaEtiqueta: {
    fontSize: 13,
    color: colores.textoSuave,
  },
  filaValor: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
  },
  salir: {
    marginTop: espacio.xl,
  },
});
