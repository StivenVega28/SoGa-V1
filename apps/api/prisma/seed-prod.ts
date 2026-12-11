import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from 'better-auth/crypto';

/**
 * Bootstrap para una base de producción: crea solo roles y el administrador.
 * No inserta productos, clientes ni proveedores de demostración.
 *
 * Uso:
 *   ADMIN_EMAIL=admin@empresa.com ADMIN_PASSWORD='...' npx ts-node prisma/seed-prod.ts
 */
const prisma = new PrismaClient();

async function main() {
  const correo = (process.env.ADMIN_EMAIL ?? 'admin@soga.com').trim().toLowerCase();
  const contrasena = process.env.ADMIN_PASSWORD;
  const nombre = process.env.ADMIN_NAME ?? 'Administrador';
  const apellido = process.env.ADMIN_LASTNAME ?? 'SoGa';

  if (!contrasena || contrasena.length < 10) {
    throw new Error('Define ADMIN_PASSWORD con al menos 10 caracteres.');
  }

  const administrador = await prisma.rol.upsert({
    where: { nombre: 'Administrador' },
    update: { permisos: 'todos', descripcion: 'Acceso total al sistema.' },
    create: { nombre: 'Administrador', permisos: 'todos', descripcion: 'Acceso total al sistema.' },
  });

  await prisma.rol.upsert({
    where: { nombre: 'Vendedor' },
    update: { permisos: 'ventas,cotizaciones,clientes' },
    create: {
      nombre: 'Vendedor',
      permisos: 'ventas,cotizaciones,clientes',
      descripcion: 'Gestiona clientes, ventas y cotizaciones.',
    },
  });

  await prisma.rol.upsert({
    where: { nombre: 'Consultor' },
    update: { permisos: 'inventario,productos' },
    create: {
      nombre: 'Consultor',
      permisos: 'inventario,productos',
      descripcion: 'Puede consultar inventario y productos.',
    },
  });

  const hash = await hashPassword(contrasena);
  const datos = {
    rolId: administrador.id,
    nombre,
    apellido,
    correoVerificado: true,
    eliminadoEn: null,
  };

  const existente = await prisma.usuario.findUnique({ where: { correo } });
  const admin = existente
    ? await prisma.usuario.update({ where: { id: existente.id }, data: datos })
    : await prisma.usuario.create({ data: { id: randomUUID(), correo, ...datos } });

  const cuenta = await prisma.cuenta.findFirst({
    where: { usuarioId: admin.id, proveedorId: 'credential' },
  });

  if (cuenta) {
    await prisma.cuenta.update({
      where: { id: cuenta.id },
      data: { cuentaId: admin.id, contrasena: hash },
    });
  } else {
    await prisma.cuenta.create({
      data: {
        id: randomUUID(),
        cuentaId: admin.id,
        proveedorId: 'credential',
        usuarioId: admin.id,
        contrasena: hash,
      },
    });
  }

  console.log(`Administrador listo: ${correo}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
