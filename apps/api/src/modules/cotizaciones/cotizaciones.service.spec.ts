import { Prisma } from '@prisma/client';

import { CotizacionesService } from './cotizaciones.service';

function crearServicio() {
  const prisma: any = {
    cliente: { findFirst: jest.fn() },
    producto: { findMany: jest.fn() },
    cotizacion: {
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    detalleCotizacion: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const ventas: any = { crearEnTransaccion: jest.fn() };
  return { prisma, ventas, servicio: new CotizacionesService(prisma, ventas) };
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
});
