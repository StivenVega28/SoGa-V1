import type { ValidationError } from 'class-validator';

import { erroresValidacionEnEspanol } from './validacion-es';

function error(
  property: string,
  constraints: Record<string, string>,
  children: ValidationError[] = [],
): ValidationError {
  return { property, constraints, children, target: {}, value: undefined } as ValidationError;
}

describe('erroresValidacionEnEspanol', () => {
  it('traduce los mensajes por defecto de class-validator', () => {
    const mensajes = erroresValidacionEnEspanol([
      error('correo', { isEmail: 'correo must be an email' }),
      error('nombre', { isNotEmpty: 'nombre should not be empty' }),
      error('cantidad', { isInt: 'cantidad must be an integer number' }),
    ]);

    expect(mensajes).toEqual([
      'El campo correo debe ser un correo válido.',
      'El campo nombre es obligatorio.',
      'El campo cantidad debe ser un número entero.',
    ]);
  });

  it('respeta los mensajes personalizados que ya están en español', () => {
    const personalizado =
      'El precio unitario debe ser un decimal con hasta 2 decimales.';

    const mensajes = erroresValidacionEnEspanol([
      error('precioUnitario', { matches: personalizado }),
    ]);

    expect(mensajes).toEqual([personalizado]);
  });

  it('arma la ruta de los campos anidados', () => {
    const mensajes = erroresValidacionEnEspanol([
      error('items', {}, [
        error('0', {}, [error('cantidad', { isInt: 'cantidad must be an integer number' })]),
      ]),
    ]);

    expect(mensajes).toEqual(['El campo items[0].cantidad debe ser un número entero.']);
  });

  it('incluye los límites numéricos cuando están disponibles', () => {
    const mensajes = erroresValidacionEnEspanol([
      error('stockMinimo', { min: 'stockMinimo must not be less than 0' }),
      error('nombre', {
        maxLength: 'nombre must be shorter than or equal to 20 characters',
      }),
      error('items', { arrayMinSize: 'array must contain at least 1 elements' }),
    ]);

    expect(mensajes).toEqual([
      'El campo stockMinimo debe ser mayor o igual a 0.',
      'El campo nombre no puede superar 20 caracteres.',
      'El campo items debe tener al menos 1 elemento(s).',
    ]);
  });

  it('traduce los campos no permitidos', () => {
    const mensajes = erroresValidacionEnEspanol([
      error('foo', { whitelistValidation: 'property foo should not exist' }),
    ]);

    expect(mensajes).toEqual(['El campo foo no está permitido.']);
  });

  it('elimina mensajes repetidos', () => {
    const mensajes = erroresValidacionEnEspanol([
      error('correo', { isEmail: 'correo must be an email' }),
      error('correo', { isEmail: 'correo must be an email' }),
    ]);

    expect(mensajes).toHaveLength(1);
  });
});
