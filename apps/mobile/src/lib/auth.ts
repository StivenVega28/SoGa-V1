import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

import { API_URL } from './config';

/**
 * Cliente de Better Auth para React Native.
 * El plugin de Expo guarda la cookie de sesión en SecureStore
 * (Keychain en iOS, Keystore en Android).
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({
      scheme: 'soga',
      storage: SecureStore,
      storagePrefix: 'soga',
    }),
  ],
});

export type Sesion = typeof authClient.$Infer.Session;
