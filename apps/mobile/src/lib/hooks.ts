import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { obtenerPerfil } from './api';

/** Perfil del usuario con su rol y permisos. */
export function usePerfil() {
  return useQuery({
    queryKey: ['perfil'],
    queryFn: obtenerPerfil,
    staleTime: 5 * 60_000,
  });
}

/** Espera un valor estable para no consultar en cada tecla. */
export function useDebounce<T>(valor: T, ms = 300): T {
  const [estable, setEstable] = useState(valor);

  useEffect(() => {
    const id = setTimeout(() => setEstable(valor), ms);
    return () => clearTimeout(id);
  }, [valor, ms]);

  return estable;
}
