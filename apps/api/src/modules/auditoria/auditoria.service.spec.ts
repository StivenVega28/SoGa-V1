import { sanearAuditoria } from './auditoria.service';

describe('sanearAuditoria', () => {
  it('oculta credenciales en cualquier nivel', () => {
    const saneado = sanearAuditoria({
      correo: 'admin@soga.com',
      password: 'secreto',
      contrasena: 'otro',
      anidado: { token: 'abc', valor: 1 },
      lista: [{ secret: 'x' }],
    });

    expect(saneado).toEqual({
      correo: 'admin@soga.com',
      password: '[redactado]',
      contrasena: '[redactado]',
      anidado: { token: '[redactado]', valor: 1 },
      lista: [{ secret: '[redactado]' }],
    });
  });

  it('recorta textos largos', () => {
    const largo = 'a'.repeat(1500);
    const saneado = sanearAuditoria({ nota: largo }) as { nota: string };

    expect(saneado.nota.length).toBeLessThan(1100);
    expect(saneado.nota.endsWith('…')).toBe(true);
  });

  it('deja intactos los valores primitivos', () => {
    expect(sanearAuditoria(42)).toBe(42);
    expect(sanearAuditoria(true)).toBe(true);
    expect(sanearAuditoria(null)).toBeNull();
  });
});
