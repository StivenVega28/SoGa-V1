import { Prisma } from '@prisma/client';

import { stockPorProducto } from './stock.util';

function txCon(filas: Array<{ productoId: number; tipo: string; _sum: { cantidad: number | null } }>) {
  return {
    movimientoInventario: {
      groupBy: jest.fn().mockResolvedValue(filas),
    },
  } as unknown as Prisma.TransactionClient;
}

describe('stockPorProducto', () => {
  it('suma entradas y ajustes positivos y resta salidas', async () => {
    const tx = txCon([
      { productoId: 1, tipo: 'ENTRADA', _sum: { cantidad: 10 } },
      { productoId: 1, tipo: 'SALIDA', _sum: { cantidad: 3 } },
      { productoId: 1, tipo: 'AJUSTE', _sum: { cantidad: -2 } },
      { productoId: 2, tipo: 'ENTRADA', _sum: { cantidad: 5 } },
    ]);

    const stock = await stockPorProducto(tx, [1, 2]);

    expect(stock.get(1)).toBe(5);
    expect(stock.get(2)).toBe(5);
  });

  it('devuelve un mapa vacío sin consultar cuando no hay productos', async () => {
    const tx = txCon([]);

    const stock = await stockPorProducto(tx, []);

    expect(stock.size).toBe(0);
    expect(tx.movimientoInventario.groupBy).not.toHaveBeenCalled();
  });

  it('trata los ajustes negativos como reducción de stock', async () => {
    const tx = txCon([
      { productoId: 3, tipo: 'ENTRADA', _sum: { cantidad: 4 } },
      { productoId: 3, tipo: 'AJUSTE', _sum: { cantidad: -6 } },
    ]);

    const stock = await stockPorProducto(tx, [3]);

    expect(stock.get(3)).toBe(-2);
  });
});
