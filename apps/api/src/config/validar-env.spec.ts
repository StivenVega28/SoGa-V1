import { validarEnv } from './validar-env';

const BASE = {
  DATABASE_URL: 'mysql://root:root@localhost:3306/soga',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3001',
  CORS_ORIGIN: 'http://localhost:5173',
};

describe('validarEnv', () => {
  it('acepta una configuración válida', () => {
    expect(validarEnv({ ...BASE })).toEqual(expect.objectContaining(BASE));
  });

  it('rechaza un secreto corto', () => {
    expect(() => validarEnv({ ...BASE, BETTER_AUTH_SECRET: 'corto' })).toThrow(
      /al menos 32 caracteres/,
    );
  });

  it('rechaza una URL de base de datos que no es MySQL', () => {
    expect(() => validarEnv({ ...BASE, DATABASE_URL: 'postgres://x' })).toThrow(/mysql:\/\//);
  });

  it('exige el puerto cuando hay SMTP', () => {
    expect(() => validarEnv({ ...BASE, SMTP_HOST: 'smtp.test' })).toThrow(/SMTP_PORT/);
  });

  it('permite omitir SMTP en desarrollo', () => {
    expect(() => validarEnv({ ...BASE })).not.toThrow();
  });
});
