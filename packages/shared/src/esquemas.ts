import { z } from 'zod';

/** Validaciones compartidas entre web y móvil. */

export const esquemaLogin = z.object({
  correo: z.string().trim().min(1, 'Ingresa tu correo').email('Correo inválido'),
  contrasena: z.string().min(1, 'Ingresa tu contraseña'),
});

export type LoginInput = z.infer<typeof esquemaLogin>;

export const esquemaItemVenta = z.object({
  productoId: z.number().int().positive(),
  cantidad: z.number().int().min(1, 'La cantidad debe ser mayor a 0').max(9999),
});

export const esquemaVenta = z.object({
  clienteId: z.number().int().positive(),
  notas: z.string().max(2000, 'Máximo 2000 caracteres').optional(),
  items: z.array(esquemaItemVenta).min(1, 'Agrega al menos un producto'),
});

export type VentaInput = z.infer<typeof esquemaVenta>;

export const esquemaCliente = z.object({
  nit: z.string().trim().min(1, 'El NIT es obligatorio').max(30),
  nombre: z.string().trim().min(2, 'El nombre es obligatorio').max(120),
  apellido: z.string().trim().max(120).optional(),
  ciudad: z.string().trim().min(1, 'La ciudad es obligatoria').max(80),
  sucursal: z.string().trim().max(120).optional(),
  direccion: z.string().trim().min(1, 'La dirección es obligatoria').max(200),
  telefono: z.string().trim().min(1, 'El teléfono es obligatorio').max(30),
  correo: z.string().trim().email('Correo inválido').max(160),
});

export type ClienteInput = z.infer<typeof esquemaCliente>;
