import type { Perfil } from '@soga/shared';

/**
 * Misma regla que la web: el rol Administrador ve todo y los demás
 * usan la lista de permisos separada por comas.
 */
export function tienePermiso(perfil: Perfil | null | undefined, permiso: string): boolean {
  if (!perfil) return false;
  if (perfil.rol === 'Administrador' || perfil.permisos === 'todos') return true;

  return (perfil.permisos ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .includes(permiso);
}
