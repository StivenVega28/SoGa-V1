import { Platform } from 'react-native';

/**
 * URL base de la API.
 *
 * - Emulador Android: 10.0.2.2 apunta al localhost del PC.
 * - Simulador iOS: localhost.
 * - Celular físico: define EXPO_PUBLIC_API_URL con la IP del PC en la misma red.
 */
const POR_DEFECTO =
  Platform.OS === 'android' ? 'http://10.0.2.2:3001' : 'http://localhost:3001';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? POR_DEFECTO).replace(/\/$/, '');
