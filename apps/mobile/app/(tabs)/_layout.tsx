import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';

import { Cargando } from '@/src/components/ui';
import { authClient } from '@/src/lib/auth';
import { usePerfil } from '@/src/lib/hooks';
import { tienePermiso } from '@/src/lib/permisos';
import { colores } from '@/src/lib/tema';

export default function TabLayout() {
  const { data: sesion, isPending } = authClient.useSession();
  const perfilQuery = usePerfil();
  const perfil = perfilQuery.data?.usuario;

  if (isPending) return <Cargando texto="Verificando sesión…" />;
  if (!sesion) return <Redirect href="/login" />;

  const cargandoPerfil = perfilQuery.isLoading;
  const puedeVentas = cargandoPerfil || tienePermiso(perfil, 'ventas');
  const puedeCotizaciones = cargandoPerfil || tienePermiso(perfil, 'cotizaciones');
  const puedeClientes = cargandoPerfil || tienePermiso(perfil, 'clientes');
  const puedeInventario = cargandoPerfil || tienePermiso(perfil, 'inventario');

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colores.superficie },
        headerTitleStyle: { color: colores.texto, fontWeight: '700' },
        headerShadowVisible: false,
        headerTintColor: colores.texto,
        tabBarActiveTintColor: colores.primario,
        tabBarInactiveTintColor: colores.textoSuave,
        tabBarStyle: {
          backgroundColor: colores.superficie,
          borderTopColor: colores.borde,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Resumen',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" color={typeof color === 'string' ? color : colores.textoSuave} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="ventas"
        options={{
          title: 'Ventas',
          href: puedeVentas ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt-outline" color={typeof color === 'string' ? color : colores.textoSuave} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="cotizaciones"
        options={{
          title: 'Cotizaciones',
          href: puedeCotizaciones ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="document-text-outline"
              color={typeof color === 'string' ? color : colores.textoSuave}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="clientes"
        options={{
          title: 'Clientes',
          href: puedeClientes ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" color={typeof color === 'string' ? color : colores.textoSuave} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: 'Stock',
          href: puedeInventario ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cube-outline" color={typeof color === 'string' ? color : colores.textoSuave} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" color={typeof color === 'string' ? color : colores.textoSuave} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
