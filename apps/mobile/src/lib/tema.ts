export const colores = {
  fondo: '#f4f7f5',
  superficie: '#ffffff',
  texto: '#101c17',
  textoSuave: '#61716a',
  borde: '#dfe6e1',
  primario: '#0d6b5f',
  primarioSuave: '#e3f2ee',
  peligro: '#b42318',
  peligroSuave: '#fef3f2',
  exito: '#067647',
  exitoSuave: '#ecfdf3',
  aviso: '#b54708',
  avisoSuave: '#fffaeb',
} as const;

export const espacio = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radio = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
} as const;

export const sombra = {
  shadowColor: '#0b1f18',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;
