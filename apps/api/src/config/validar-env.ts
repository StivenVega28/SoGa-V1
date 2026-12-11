/**
 * Valida las variables de entorno al arrancar. Falla rápido y con un mensaje
 * claro en vez de dejar la API a medio configurar.
 */
export function validarEnv(config: Record<string, unknown>): Record<string, unknown> {
  const errores: string[] = [];

  const requerido = (clave: string): string => {
    const valor = config[clave];
    if (typeof valor !== 'string' || valor.trim() === '') {
      errores.push(`${clave} es obligatorio.`);
      return '';
    }
    return valor.trim();
  };

  const databaseUrl = requerido('DATABASE_URL');
  if (databaseUrl && !databaseUrl.startsWith('mysql://')) {
    errores.push('DATABASE_URL debe tener el formato mysql://usuario:clave@host:puerto/base.');
  }

  const secreto = requerido('BETTER_AUTH_SECRET');
  if (secreto && secreto.length < 32) {
    errores.push('BETTER_AUTH_SECRET debe tener al menos 32 caracteres.');
  }

  requerido('BETTER_AUTH_URL');
  requerido('CORS_ORIGIN');

  const puerto = config.API_PORT;
  if (puerto !== undefined && puerto !== '' && Number.isNaN(Number(puerto))) {
    errores.push('API_PORT debe ser numérico.');
  }

  if (config.SMTP_HOST && !config.SMTP_PORT) {
    errores.push('SMTP_PORT es obligatorio cuando SMTP_HOST está definido.');
  }

  if (errores.length > 0) {
    throw new Error(`Configuración de entorno inválida:\n- ${errores.join('\n- ')}`);
  }

  return config;
}
