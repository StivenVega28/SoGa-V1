import { esPermisoValido, parsearPermisos, tienePermiso } from './permisos.constants';

describe('permisos', () => {
  it('normaliza la lista separada por comas', () => {
    expect(parsearPermisos(' Ventas, clientes ,COTIZACIONES ')).toEqual([
      'ventas',
      'clientes',
      'cotizaciones',
    ]);
  });

  it('da acceso total al permiso "todos"', () => {
    expect(tienePermiso('todos', 'usuarios')).toBe(true);
  });

  it('respeta el permiso requerido', () => {
    expect(tienePermiso('ventas,clientes', 'ventas')).toBe(true);
    expect(tienePermiso('ventas,clientes', 'inventario')).toBe(false);
  });

  it('valida el catálogo de permisos', () => {
    expect(esPermisoValido('cotizaciones')).toBe(true);
    expect(esPermisoValido('todos')).toBe(true);
    expect(esPermisoValido('root')).toBe(false);
  });
});
