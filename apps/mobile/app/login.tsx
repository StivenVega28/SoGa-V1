import { zodResolver } from '@hookform/resolvers/zod';
import { esquemaLogin, type LoginInput } from '@soga/shared';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';

import { Boton, Campo, Pantalla, Tarjeta } from '@/src/components/ui';
import { authClient } from '@/src/lib/auth';
import { API_URL } from '@/src/lib/config';
import { queryClient } from '@/src/lib/query';
import { colores, espacio, radio } from '@/src/lib/tema';

export default function LoginScreen() {
  const { data: sesion } = authClient.useSession();
  const [error, setError] = useState('');

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(esquemaLogin),
    defaultValues: { correo: '', contrasena: '' },
  });

  async function entrar(datos: LoginInput) {
    setError('');
    const { error: fallo } = await authClient.signIn.email({
      email: datos.correo.trim(),
      password: datos.contrasena,
    });

    if (fallo) {
      setError(
        fallo.status === 401
          ? 'Correo o contraseña incorrectos.'
          : fallo.message ?? 'No se pudo iniciar sesión.',
      );
      return;
    }

    queryClient.clear();
    router.replace('/(tabs)');
  }

  if (sesion) return <Redirect href="/(tabs)" />;

  return (
    <Pantalla>
      <View style={styles.encabezado}>
        <View style={styles.logo}>
          <Text style={styles.logoTexto}>S</Text>
        </View>
        <Text style={styles.titulo}>SoGa</Text>
        <Text style={styles.subtitulo}>Ventas y clientes en campo</Text>
      </View>

      <Tarjeta>
        <Text style={styles.tituloTarjeta}>Inicia sesión</Text>
        <Text style={styles.ayuda}>Usa las mismas credenciales del panel administrativo.</Text>

        <Controller
          control={control}
          name="correo"
          render={({ field }) => (
            <Campo
              etiqueta="Correo"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.correo?.message}
              placeholder="vendedor@soga.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
            />
          )}
        />

        <Controller
          control={control}
          name="contrasena"
          render={({ field }) => (
            <Campo
              etiqueta="Contraseña"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.contrasena?.message}
              placeholder="••••••••"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
            />
          )}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Boton
          titulo="Entrar"
          onPress={handleSubmit(entrar)}
          cargando={isSubmitting}
          style={styles.boton}
        />
      </Tarjeta>

      <Text style={styles.pie}>API: {API_URL}</Text>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  encabezado: {
    alignItems: 'center',
    marginTop: espacio.xxl,
    marginBottom: espacio.xl,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radio.lg,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacio.md,
  },
  logoTexto: {
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '800',
  },
  titulo: {
    fontSize: 28,
    fontWeight: '800',
    color: colores.texto,
    letterSpacing: -0.5,
  },
  subtitulo: {
    marginTop: espacio.xs,
    fontSize: 14,
    color: colores.textoSuave,
  },
  tituloTarjeta: {
    fontSize: 18,
    fontWeight: '700',
    color: colores.texto,
  },
  ayuda: {
    marginTop: espacio.xs,
    marginBottom: espacio.lg,
    fontSize: 13,
    color: colores.textoSuave,
  },
  error: {
    marginBottom: espacio.md,
    fontSize: 13,
    color: colores.peligro,
  },
  boton: {
    marginTop: espacio.sm,
  },
  pie: {
    marginTop: espacio.xl,
    textAlign: 'center',
    fontSize: 11,
    color: colores.textoSuave,
  },
});
