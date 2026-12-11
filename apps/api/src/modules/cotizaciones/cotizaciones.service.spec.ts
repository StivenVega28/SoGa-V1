import { Prisma } from '@prisma/client';

import { CotizacionesService } from './cotizaciones.service';

function crearServicio() {
  const prisma: any = {
    cliente: { findFirst: jest.fn() },
    producto: { findMany: jest.fn() },
    cotizacion: {
      create: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    detalleCotizacion: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const ventas: any = { crearEnTransaccion: jest.fn() };
  const mailer: any = { enviar: jest.fn().mockResolvedValue(undefined) };
  return { prisma, ventas, mailer, servicio: new CotizacionesService(prisma, ventas, mailer) };
}

function cotizacionCreada(data: any) {
  return {
    id: 7,
    ...data,
    eliminadoEn: null,
    creadoEn: new Date(),
    actualizadoEn: new Date(),
    cliente: { id: 1, nombre: 'Ana', apellido: null },
    venta: null,
    recordatorioEnviadoEn: null,
    items: data.items.create.map((item: any, indice: number) => ({
      id: indice + 1,
      cotizacionId: 7,
      ...item,
      producto: { id: item.productoId, sku: 'S-10', nombre: 'Silla' },
    })),
  };
}

describe('CotizacionesService', () => {
  it('crea la cotización en PENDIENTE y no toca inventario ni ventas', async () => {
    const { prisma, ventas, servicio } = crearServicio();
    prisma.cliente.findFirst.mockResolvedValue({ id: 1 });
    prisma.producto.findMany.mockResolvedValue([
      { id: 10, nombre: 'Silla', precio: new Prisma.Decimal('100.00'), activo: true },
    ]);
    prisma.cotizacion.create.mockImplementation(({ data }: any) =>
      cotizacionCreada(data),
    );

    const resultado = await servicio.crear({
      clienteId: 1,
      emitidaEn: '2026-12-10',
      validaHasta: '2026-12-20',
      items: [{ productoId: 10, cantidad: 2 }],
    });

    expect(resultado.estado).toBe('PENDIENTE');
    expect(resultado.total).toBe('200.00');
    expect(resultado.ventaId).toBeNull();
    expect(prisma.cotizacion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ estado: 'PENDIENTE' }),
      }),
    );
    expect(ventas.crearEnTransaccion).not.toHaveBeenCalled();
  });

  it('rechaza una validez anterior a la fecha de emisión', async () => {
    const { prisma, servicio } = crearServicio();
    prisma.cliente.findFirst.mockResolvedValue({ id: 1 });
    prisma.producto.findMany.mockResolvedValue([
      { id: 10, nombre: 'Silla', precio: new Prisma.Decimal('100.00'), activo: true },
    ]);

    await expect(
      servicio.crear({
        clienteId: 1,
        emitidaEn: '2026-12-20',
        validaHasta: '2026-12-10',
        items: [{ productoId: 10, cantidad: 1 }],
      }),
    ).rejects.toThrow('no puede ser anterior');
  });

  it('al vender delega la venta y marca la cotización como VENDIDA', async () => {
    const { prisma, ventas, servicio } = crearServicio();
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 5 }]),
      cotizacion: {
        findUnique: jest.fn().mockResolvedValue({
          id: 5,
          estado: 'PENDIENTE',
          eliminadoEn: null,
          clienteId: 1,
          notas: 'Entrega en obra',
          items: [
            {
              productoId: 10,
              cantidad: 2,
              precioUnitario: new Prisma.Decimal('100.00'),
            },
          ],
        }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    prisma.$transaction.mockImplementation((callback: any) => callback(tx));
    ventas.crearEnTransaccion.mockResolvedValue({ id: 99, estado: 'CONFIRMADA' });

    const resultado = await servicio.vender(5);

    expect(ventas.crearEnTransaccion).toHaveBeenCalledWith(
      tx,
      {
        clienteId: 1,
        notas: 'Entrega en obra',
        items: [{ productoId: 10, cantidad: 2, precioUnitario: '100.00' }],
      },
      undefined,
    );
    expect(tx.cotizacion.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { estado: 'VENDIDA', ventaId: 99 },
    });
    expect(resultado).toEqual({ cotizacionId: 5, venta: { id: 99, estado: 'CONFIRMADA' } });
  });

  it('no permite vender dos veces la misma cotización', async () => {
    const { prisma, ventas, servicio } = crearServicio();
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 5 }]),
      cotizacion: {
        findUnique: jest.fn().mockResolvedValue({
          id: 5,
          estado: 'VENDIDA',
          eliminadoEn: null,
          clienteId: 1,
          notas: null,
          items: [],
        }),
        update: jest.fn(),
      },
    };
    prisma.$transaction.mockImplementation((callback: any) => callback(tx));

    await expect(servicio.vender(5)).rejects.toThrow('ya fue vendida');
    expect(ventas.crearEnTransaccion).not.toHaveBeenCalled();
  });

  it('edita una cotización pendiente y reemplaza sus líneas', async () => {
    const { prisma, ventas, servicio } = crearServicio();
    prisma.cliente.findFirst.mockResolvedValue({ id: 1 });
    prisma.producto.findMany.mockResolvedValue([
      { id: 10, nombre: 'Silla', precio: new Prisma.Decimal('100.00'), activo: true },
    ]);

    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 5 }]),
      cotizacion: {
        findUnique: jest.fn().mockResolvedValue({ estado: 'PENDIENTE', eliminadoEn: null }),
        update: jest.fn().mockImplementation(({ data }: any) => cotizacionCreada(data)),
      },
      detalleCotizacion: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    prisma.$transaction.mockImplementation((callback: any) => callback(tx));

    const resultado = await servicio.actualizar(5, {
      clienteId: 1,
      items: [{ productoId: 10, cantidad: 2 }],
    });

    expect(resultado.total).toBe('200.00');
    expect(tx.detalleCotizacion.deleteMany).toHaveBeenCalledWith({
      where: { cotizacionId: 5 },
    });
    expect(tx.cotizacion.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 5 } }),
    );
    expect(ventas.crearEnTransaccion).not.toHaveBeenCalled();
  });

  it('no vende una cotización vencida', async () => {
    const { prisma, ventas, servicio } = crearServicio();
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 5 }]),
      cotizacion: {
        findUnique: jest.fn().mockResolvedValue({
          id: 5,
          estado: 'VENCIDA',
          eliminadoEn: null,
          clienteId: 1,
          notas: null,
          items: [],
        }),
        update: jest.fn(),
      },
    };
    prisma.$transaction.mockImplementation((callback: any) => callback(tx));

    await expect(servicio.vender(5)).rejects.toThrow('vencida');
    expect(ventas.crearEnTransaccion).not.toHaveBeenCalled();
  });

  it('envía la cotización por correo y registra el envío', async () => {
    const { prisma, mailer, servicio } = crearServicio();
    const cotizacion = {
      id: 5,
      cliente: { id: 1, nombre: 'Ana', apellido: null, correo: 'ana@test.com' },
      emitidaEn: new Date(),
      validaHasta: null,
      subtotal: '100.00',
      impuesto: '0.00',
      total: '100.00',
      estado: 'PENDIENTE',
      notas: null,
      enviadaEn: null,
      enviadaA: null,
      ventaId: null,
      items: [
        {
          id: 1,
          productoId: 10,
          sku: 'S-10',
          producto: 'Silla',
          cantidad: 1,
          precioUnitario: '100.00',
          totalLinea: '100.00',
        },
      ],
    };
    servicio.obtener = jest.fn().mockResolvedValue(cotizacion) as any;
    servicio.generarHtml = jest.fn().mockResolvedValue('<html>cotizacion</html>') as any;

    await servicio.enviar(5, {
      correo: 'cliente@test.com',
      mensaje: 'Adjunto la cotización solicitada',
    });

    expect(mailer.enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'cliente@test.com',
        subject: 'Cotización #5 · SoGa',
        html: '<html>cotizacion</html>',
      }),
    );
    const enviado = mailer.enviar.mock.calls[0][0];
    expect(enviado.text).toContain('Cotización #5');
    expect(enviado.text).toContain('Adjunto la cotización solicitada');
    expect(prisma.cotizacion.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { enviadaEn: expect.any(Date), enviadaA: 'cliente@test.com' },
    });
  });

  it('envía recordatorios de cotizaciones por vencer', async () => {
    const { prisma, mailer, servicio } = crearServicio();
    prisma.cotizacion.findMany.mockResolvedValue([
      {
        id: 9,
        validaHasta: new Date('2026-12-14T12:00:00-05:00'),
        total: new Prisma.Decimal('150.00'),
        cliente: { correo: 'ana@test.com', nombre: 'Ana', apellido: 'Pérez' },
      },
    ]);
    servicio.generarHtml = jest.fn().mockResolvedValue('<html>recordatorio</html>') as any;

    const resultado = await servicio.enviarRecordatorios();

    expect(resultado.enviados).toBe(1);
    expect(resultado.errores).toBe(0);
    expect(mailer.enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ana@test.com',
        subject: expect.stringContaining('Recordatorio'),
        html: '<html>recordatorio</html>',
      }),
    );
    expect(prisma.cotizacion.update).toHaveBeenCalledWith({
      where: { id: 9 },
      data: { recordatorioEnviadoEn: expect.any(Date) },
    });
  });
});
