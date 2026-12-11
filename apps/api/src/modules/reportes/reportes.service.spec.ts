import { Prisma } from '@prisma/client';

import { ReportesService } from './reportes.service';

function crearServicio() {
  const prisma: any = {
    venta: { findMany: jest.fn() },
    movimientoInventario: { findMany: jest.fn() },
  };
  return { prisma, servicio: new ReportesService(prisma) };
}

const ventas = [
  {
    id: 1,
    emitidaEn: new Date('2026-12-02T15:00:00.000Z'),
    total: new Prisma.Decimal('200.00'),
    cliente: { id: 1, nombre: 'Ana', apellido: 'Pérez' },
    vendedor: { id: 'u1', nombre: 'Carlos', apellido: 'Vega' },
    items: [
      {
        productoId: 10,
        cantidad: 2,
        precioUnitario: new Prisma.Decimal('100.00'),
        totalLinea: new Prisma.Decimal('200.00'),
        producto: { sku: 'S-10', nombre: 'Silla', categoria: { nombre: 'Sillas' } },
      },
    ],
  },
  {
    id: 2,
    emitidaEn: new Date('2026-12-03T15:00:00.000Z'),
    total: new Prisma.Decimal('100.00'),
    cliente: { id: 1, nombre: 'Ana', apellido: 'Pérez' },
    vendedor: null,
    items: [
      {
        productoId: 20,
        cantidad: 1,
        precioUnitario: new Prisma.Decimal('100.00'),
        totalLinea: new Prisma.Decimal('100.00'),
        producto: { sku: 'M-20', nombre: 'Mesa', categoria: { nombre: 'Mesas' } },
      },
    ],
  },
];

const movimientos = [
  {
    referenciaId: 1,
    productoId: 10,
    cantidad: 2,
    costoUnitario: new Prisma.Decimal('60.00'),
  },
  {
    referenciaId: 2,
    productoId: 20,
    cantidad: 1,
    costoUnitario: new Prisma.Decimal('40.00'),
  },
];

describe('ReportesService.ventas', () => {
  it('calcula totales, margen y agrupaciones', async () => {
    const { prisma, servicio } = crearServicio();
    prisma.venta.findMany.mockResolvedValue(ventas);
    prisma.movimientoInventario.findMany.mockResolvedValue(movimientos);

    const reporte = await servicio.ventas({
      desde: '2026-12-01',
      hasta: '2026-12-31',
    });

    expect(reporte.resumen).toEqual({
      ventas: '300.00',
      cantidad: 2,
      ticketPromedio: '150.00',
      costo: '160.00',
      margen: '140.00',
      margenPct: '46.67',
    });
    expect(reporte.topProductos.map((p) => p.producto)).toEqual(['Silla', 'Mesa']);
    expect(reporte.topProductos[0].margen).toBe('80.00');
    expect(reporte.porCategoria).toEqual([
      { categoria: 'Sillas', cantidad: 2, total: '200.00' },
      { categoria: 'Mesas', cantidad: 1, total: '100.00' },
    ]);
    expect(reporte.porVendedor.map((v) => v.vendedor)).toEqual(['Carlos Vega', 'Sin asignar']);
    expect(reporte.porDia).toHaveLength(2);
  });

  it('rechaza un rango invertido', async () => {
    const { servicio } = crearServicio();

    await expect(
      servicio.ventas({ desde: '2026-12-31', hasta: '2026-12-01' }),
    ).rejects.toThrow('no puede ser posterior');
  });

  it('rechaza rangos de más de un año', async () => {
    const { servicio } = crearServicio();

    await expect(
      servicio.ventas({ desde: '2025-01-01', hasta: '2026-12-31' }),
    ).rejects.toThrow('366 días');
  });
});
