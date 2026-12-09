import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colores, espacio, radio, sombra } from '@/src/lib/tema';

/* --------------------------------- Pantalla -------------------------------- */

interface PantallaProps {
  children: ReactNode;
  scroll?: boolean;
  refrescando?: boolean;
  onRefrescar?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function Pantalla({
  children,
  scroll = true,
  refrescando = false,
  onRefrescar,
  style,
}: PantallaProps) {
  const contenido = (
    <View style={[styles.pantallaContenido, style]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.pantalla} edges={['left', 'right', 'bottom']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.pantallaScroll}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefrescar ? (
              <RefreshControl
                refreshing={refrescando}
                onRefresh={onRefrescar}
                tintColor={colores.primario}
              />
            ) : undefined
          }
        >
          {contenido}
        </ScrollView>
      ) : (
        contenido
      )}
    </SafeAreaView>
  );
}

/* ---------------------------------- Tarjeta -------------------------------- */

export function Tarjeta({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.tarjeta, style]}>{children}</View>;
}

/* ---------------------------------- Botón ---------------------------------- */

type VarianteBoton = 'primario' | 'secundario' | 'peligro' | 'fantasma';

interface BotonProps {
  titulo: string;
  onPress?: () => void;
  variante?: VarianteBoton;
  cargando?: boolean;
  deshabilitado?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  cargando = false,
  deshabilitado = false,
  style,
}: BotonProps) {
  const inactivo = deshabilitado || cargando;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        styles.boton,
        estilosBoton[variante],
        inactivo && styles.botonInactivo,
        pressed && !inactivo && styles.botonPresionado,
        style,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={variante === 'primario' ? '#ffffff' : colores.primario} />
      ) : (
        <Text style={[styles.botonTexto, estilosBotonTexto[variante]]}>{titulo}</Text>
      )}
    </Pressable>
  );
}

/* ---------------------------------- Campo ---------------------------------- */

interface CampoProps extends TextInputProps {
  etiqueta: string;
  error?: string;
}

export function Campo({ etiqueta, error, style, ...props }: CampoProps) {
  return (
    <View style={styles.campo}>
      <Text style={styles.campoEtiqueta}>{etiqueta}</Text>
      <TextInput
        placeholderTextColor={colores.textoSuave}
        style={[styles.campoEntrada, props.multiline && styles.campoMultilinea, style]}
        {...props}
      />
      {error ? <Text style={styles.campoError}>{error}</Text> : null}
    </View>
  );
}

/* -------------------------------- Insignia --------------------------------- */

type Tono = 'neutro' | 'exito' | 'aviso' | 'peligro' | 'info';

const estilosInsignia: Record<Tono, { fondo: string; texto: string }> = {
  neutro: { fondo: '#eef2ef', texto: colores.textoSuave },
  exito: { fondo: colores.exitoSuave, texto: colores.exito },
  aviso: { fondo: colores.avisoSuave, texto: colores.aviso },
  peligro: { fondo: colores.peligroSuave, texto: colores.peligro },
  info: { fondo: colores.primarioSuave, texto: colores.primario },
};

export function Insignia({ texto, tono = 'neutro' }: { texto: string; tono?: Tono }) {
  const paleta = estilosInsignia[tono];
  return (
    <View style={[styles.insignia, { backgroundColor: paleta.fondo }]}>
      <Text style={[styles.insigniaTexto, { color: paleta.texto }]}>{texto}</Text>
    </View>
  );
}

/* ------------------------------- Estados ----------------------------------- */

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <View style={styles.estado}>
      <ActivityIndicator color={colores.primario} />
      <Text style={styles.estadoTexto}>{texto}</Text>
    </View>
  );
}

export function MensajeError({
  mensaje,
  onReintentar,
}: {
  mensaje: string;
  onReintentar?: () => void;
}) {
  return (
    <View style={styles.estado}>
      <Text style={[styles.estadoTexto, { color: colores.peligro }]}>{mensaje}</Text>
      {onReintentar ? (
        <Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} />
      ) : null}
    </View>
  );
}

export function Vacio({ mensaje }: { mensaje: string }) {
  return (
    <View style={styles.estado}>
      <Text style={styles.estadoTexto}>{mensaje}</Text>
    </View>
  );
}

/* ---------------------------------- Estilos -------------------------------- */

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  pantallaScroll: {
    flexGrow: 1,
  },
  pantallaContenido: {
    flex: 1,
    padding: espacio.lg,
    paddingBottom: espacio.xxl,
  },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radio.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colores.borde,
    padding: espacio.lg,
    ...sombra,
  },
  boton: {
    minHeight: 48,
    borderRadius: radio.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: espacio.lg,
  },
  botonTexto: {
    fontSize: 15,
    fontWeight: '700',
  },
  botonInactivo: {
    opacity: 0.5,
  },
  botonPresionado: {
    opacity: 0.85,
  },
  campo: {
    marginBottom: espacio.md,
  },
  campoEtiqueta: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.textoSuave,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: espacio.xs,
  },
  campoEntrada: {
    minHeight: 46,
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
    paddingHorizontal: espacio.md,
    fontSize: 15,
    color: colores.texto,
  },
  campoMultilinea: {
    minHeight: 90,
    paddingTop: espacio.md,
    textAlignVertical: 'top',
  },
  campoError: {
    marginTop: espacio.xs,
    fontSize: 12,
    color: colores.peligro,
  },
  insignia: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: espacio.sm,
    paddingVertical: 2,
  },
  insigniaTexto: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  estado: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacio.md,
    paddingVertical: espacio.xxl,
  },
  estadoTexto: {
    fontSize: 14,
    color: colores.textoSuave,
    textAlign: 'center',
  },
});

const estilosBoton: Record<VarianteBoton, ViewStyle> = {
  primario: { backgroundColor: colores.primario },
  secundario: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  peligro: { backgroundColor: colores.peligro },
  fantasma: { backgroundColor: 'transparent' },
};

const estilosBotonTexto: Record<VarianteBoton, { color: string }> = {
  primario: { color: '#ffffff' },
  secundario: { color: colores.texto },
  peligro: { color: '#ffffff' },
  fantasma: { color: colores.primario },
};
