/** Reglas compartidas para campos numéricos de identificación y contacto. */

export const REGEX_TELEFONO = /^\d{7,15}$/;
export const REGEX_NIT = /^\d{5,15}(-\d{1,2})?$/;
export const REGEX_DOCUMENTO = /^\d{5,20}$/;

export function soloDigitos(valor: string, max = 15): string {
  return valor.replace(/\D/g, '').slice(0, max);
}

export function normalizarNit(valor: string): string {
  const limpio = valor.replace(/[^\d-]/g, '').slice(0, 20);
  const [base, ...resto] = limpio.split('-');
  if (resto.length === 0) return base;
  return `${base}-${resto.join('').slice(0, 2)}`;
}
