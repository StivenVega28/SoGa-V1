import type { ValidationError } from 'class-validator';

/**
 * Traduce los mensajes por defecto de class-validator al español.
 * Si un decorador ya trae un mensaje personalizado en español, se respeta.
 */

const PATRON_INGLES =
  /\b(must|should|is not|property|array|each value|expected|cannot|only|at least|not more|not less|greater|shorter|longer)\b/i;

function unirRuta(base: string, propiedad: string): string {
  if (!base) return propiedad;
  return /^\d+$/.test(propiedad) ? `${base}[${propiedad}]` : `${base}.${propiedad}`;
}

function valorDe(mensaje: string, patron: RegExp): string | null {
  const coincidencia = mensaje.match(patron);
  return coincidencia?.[1] ?? null;
}

function traducir(clave: string, campo: string, mensaje: string): string {
  // Si el mensaje no parece un texto por defecto de class-validator, se
  // conserva: así respetamos los mensajes personalizados en español.
  if (!PATRON_INGLES.test(mensaje)) return mensaje;

  const etiqueta = `El campo ${campo}`;

  switch (clave) {
    case 'whitelistValidation':
      return `${etiqueta} no está permitido.`;
    case 'isDefined':
    case 'isNotEmpty':
      return `${etiqueta} es obligatorio.`;
    case 'isString':
      return `${etiqueta} debe ser texto.`;
    case 'isInt':
      return `${etiqueta} debe ser un número entero.`;
    case 'isNumber':
      return `${etiqueta} debe ser un número.`;
    case 'isBoolean':
      return `${etiqueta} debe ser verdadero o falso.`;
    case 'isArray':
      return `${etiqueta} debe ser una lista.`;
    case 'isObject':
      return `${etiqueta} debe ser un objeto.`;
    case 'isEmail':
      return `${etiqueta} debe ser un correo válido.`;
    case 'isDate':
    case 'isDateString':
      return `${etiqueta} debe ser una fecha válida.`;
    case 'matches':
      return `${etiqueta} tiene un formato inválido.`;
    case 'isIn':
    case 'isEnum':
      return `${etiqueta} debe ser uno de los valores permitidos.`;
    case 'isPositive':
      return `${etiqueta} debe ser mayor que cero.`;
    case 'isUrl':
      return `${etiqueta} debe ser una URL válida.`;
    case 'isUUID':
      return `${etiqueta} debe ser un identificador válido.`;
    case 'min': {
      const minimo = valorDe(mensaje, /not be less than (\d+)/);
      return minimo
        ? `${etiqueta} debe ser mayor o igual a ${minimo}.`
        : `${etiqueta} debe ser mayor o igual al mínimo permitido.`;
    }
    case 'max': {
      const maximo = valorDe(mensaje, /not be greater than (\d+)/);
      return maximo
        ? `${etiqueta} debe ser menor o igual a ${maximo}.`
        : `${etiqueta} debe ser menor o igual al máximo permitido.`;
    }
    case 'minLength': {
      const longitud = valorDe(mensaje, /longer than or equal to (\d+)/);
      return longitud
        ? `${etiqueta} debe tener al menos ${longitud} caracteres.`
        : `${etiqueta} es demasiado corto.`;
    }
    case 'maxLength': {
      const longitud = valorDe(mensaje, /shorter than or equal to (\d+)/);
      return longitud
        ? `${etiqueta} no puede superar ${longitud} caracteres.`
        : `${etiqueta} es demasiado largo.`;
    }
    case 'length': {
      const rango = mensaje.match(/between (\d+) and (\d+)/);
      return rango
        ? `${etiqueta} debe tener entre ${rango[1]} y ${rango[2]} caracteres.`
        : `${etiqueta} tiene una longitud inválida.`;
    }
    case 'arrayMinSize': {
      const minimo = valorDe(mensaje, /at least (\d+)/);
      return minimo
        ? `${etiqueta} debe tener al menos ${minimo} elemento(s).`
        : `${etiqueta} debe tener más elementos.`;
    }
    case 'arrayMaxSize': {
      const maximo = valorDe(mensaje, /not more than (\d+)/);
      return maximo
        ? `${etiqueta} no puede tener más de ${maximo} elemento(s).`
        : `${etiqueta} tiene demasiados elementos.`;
    }
    case 'nestedValidation':
      return `${etiqueta} contiene datos inválidos.`;
    default:
      return `${etiqueta} no es válido.`;
  }
}

export function erroresValidacionEnEspanol(errors: ValidationError[]): string[] {
  const mensajes: string[] = [];

  const recorrer = (lista: ValidationError[], prefijo = '') => {
    for (const error of lista) {
      const campo = unirRuta(prefijo, error.property);

      if (error.constraints) {
        for (const [clave, mensaje] of Object.entries(error.constraints)) {
          mensajes.push(traducir(clave, campo, mensaje));
        }
      }

      if (error.children?.length) {
        recorrer(error.children, campo);
      }
    }
  };

  recorrer(errors);
  return [...new Set(mensajes)];
}
