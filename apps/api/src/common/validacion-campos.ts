/** Reglas compartidas para campos numéricos de identificación y contacto. */

export const REGEX_TELEFONO = /^\d{7,15}$/;
export const REGEX_NIT = /^\d{5,15}(-\d{1,2})?$/;
export const REGEX_DOCUMENTO = /^\d{5,20}$/;

export const MENSAJE_TELEFONO = 'El teléfono solo debe contener números (7 a 15 dígitos).';
export const MENSAJE_NIT =
  'El NIT solo debe contener números y, opcionalmente, un guion con el dígito de verificación.';
export const MENSAJE_DOCUMENTO = 'El documento solo debe contener números (5 a 20 dígitos).';
