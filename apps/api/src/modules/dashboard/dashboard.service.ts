import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { stockPorProducto } from '../../common/stock.util';
import { PrismaService } from '../../prisma/prisma.service';

const DIAS = 24 * 60 * 60 * 1000;

const aDinero = (valor: Prisma.Decimal | null | undefined): string =>
  (valor ?? new Prisma.Decimal(0)).toFixed(2);

const variacion = (
  actual: Prisma.Decimal | null | undefined,
  previo: Prisma.Decimal | null | undefined,
): number | null => {
  const anterior = previo?.toNumber() ?? 0;
  if (anterior === 0) return null;
  const hoy = actual?.toNumber() ?? 0;
  return Number((((hoy - anterior) / anterior) * 100).toFixed(1));
};

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async resumen(desde?: string, hasta?: string, permisosRaw?: string | null) {
    const permisos = (permisosRaw ?? '')
      .split(',')
      .map((permiso) => permiso.trim().toLowerCase())
      .filter(Boolean);
    const puede = (permiso: string) => permisos.includes('todos') || permisos.includes(permiso);

    const verVentas = puede('ventas');
    const verCompras = puede('compras');
    const verInventario = puede('inventario');
    const verProductos = puede('productos');

    const { inicio, fin, previoInicio, previoFin } = this.calcularRango(desde, hasta);

    const [
      ventasActual,
      ventasPrevio,
      ventasBorrador,
      comprasActual,
      comprasPrevio,
      recientesVentas,
      recientesCompras,
    ] = await Promise.all([
      verVentas
        ? this.prisma.venta.aggregate({
            where: {
              eliminadoEn: null,
              estado: 'CONFIRMADA',
              emitidaEn: { gte: inicio, lte: fin },
            },
            _sum: { total: true },
            _count: { _all: true },
          })
        : null,
      verVentas
        ? this.prisma.venta.aggregate({
            where: {
              eliminadoEn: null,
              estado: 'CONFIRMADA',
              emitidaEn: { gte: previoInicio, lte: previoFin },
            },
            _sum: { total: true },
          })
        : null,
      verVentas
        ? this.prisma.venta.count({
            where: { eliminadoEn: null, estado: 'BORRADOR' },
          })
        : null,
      verCompras
        ? this.prisma.compra.aggregate({
            where: { compradoEn: { gte: inicio, lte: fin } },
            _sum: { total: true },
            _count: { _all: true },
          })
        : null,
      verCompras
        ? this.prisma.compra.aggregate({
            where: { compradoEn: { gte: previoInicio, lte: previoFin } },
            _sum: { total: true },
          })
        : null,
      verVentas
        ? this.prisma.venta.findMany({
            where: { eliminadoEn: null },
            select: {
              id: true,
              emitidaEn: true,
              total: true,
              estado: true,
              cliente: { select: { nombre: true, apellido: true } },
            },
            orderBy: { emitidaEn: 'desc' },
            take: 5,
          })
        : Promise.resolve([]),
      verCompras
        ? this.prisma.compra.findMany({
            select: {
              id: true,
              compradoEn: true,
              total: true,
              proveedor: { select: { nombre: true } },
              _count: { select: { detalles: true } },
            },
            orderBy: { compradoEn: 'desc' },
            take: 5,
          })
        : Promise.resolve([]),
    ]);

    let stockBajo: {
      cantidad: number;
      productos: Array<{
        id: number;
        sku: string;
        nombre: string;
        stock: number;
        stockMinimo: number;
      }>;
    } | null = null;

    let valorInventario: string | null = null;
    let productosSinImagen: number | null = null;

    if (verInventario || verProductos) {
      const productos = await this.prisma.producto.findMany({
        where: { eliminadoEn: null },
        select: {
          id: true,
          sku: true,
          nombre: true,
          activo: true,
          costo: true,
          stockMinimo: true,
          imagen: true,
          imagenes: true,
        },
        orderBy: { nombre: 'asc' },
      });

      const stock = await this.prisma.$transaction((tx) =>
        stockPorProducto(
          tx,
          productos.map((producto) => producto.id),
        ),
      );

      if (verInventario) {
        let valor = new Prisma.Decimal(0);
        for (const producto of productos) {
          const cantidad = stock.get(producto.id) ?? 0;
          // El valor del inventario físico no depende de si el producto está activo.
          if (cantidad !== 0) valor = valor.add(producto.costo.mul(cantidad));
        }
        valorInventario = valor.toFixed(2);

        const bajos = productos
          .filter((producto) => producto.activo)
          .map((producto) => ({
            id: producto.id,
            sku: producto.sku,
            nombre: producto.nombre,
            stock: stock.get(producto.id) ?? 0,
            stockMinimo: producto.stockMinimo,
          }))
          .filter((producto) => producto.stockMinimo > 0 && producto.stock <= producto.stockMinimo)
          .sort((a, b) => a.stock - b.stock || a.nombre.localeCompare(b.nombre));

        stockBajo = {
          cantidad: bajos.length,
          productos: bajos.slice(0, 5),
        };
      }

      if (verProductos) {
        productosSinImagen = productos.filter((producto) => {
          if (!producto.activo) return false;
          if (producto.imagen) return false;
          return !Array.isArray(producto.imagenes) || producto.imagenes.length === 0;
        }).length;
      }
    }

    return {
      rango: {
        desde: inicio,
        hasta: fin,
        previoDesde: previoInicio,
        previoHasta: previoFin,
      },
      kpis: {
        ventas:
          verVentas && ventasActual
            ? {
                total: aDinero(ventasActual._sum.total),
                cantidad: ventasActual._count._all,
                variacion: variacion(ventasActual._sum.total, ventasPrevio?._sum.total),
              }
            : null,
        compras:
          verCompras && comprasActual
            ? {
                total: aDinero(comprasActual._sum.total),
                cantidad: comprasActual._count._all,
                variacion: variacion(comprasActual._sum.total, comprasPrevio?._sum.total),
              }
            : null,
        stockBajo,
        valorInventario,
      },
      alertas: {
        productosSinImagen,
        ventasBorrador: ventasBorrador ?? null,
      },
      recientes: {
        ventas: recientesVentas.map((venta) => ({
          id: venta.id,
          fecha: venta.emitidaEn,
          total: venta.total.toFixed(2),
          estado: venta.estado,
          cliente: `${venta.cliente.nombre} ${venta.cliente.apellido ?? ''}`.trim(),
        })),
        compras: recientesCompras.map((compra) => ({
          id: compra.id,
          fecha: compra.compradoEn,
          total: compra.total.toFixed(2),
          proveedor: compra.proveedor.nombre,
          lineas: compra._count.detalles,
        })),
      },
    };
  }

  private calcularRango(desde?: string, hasta?: string) {
    const ahora = new Date();
    const inicioPorDefecto = new Date(ahora.getFullYear(), ahora.getMonth(), 1, 0, 0, 0, 0);
    const finPorDefecto = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0, 23, 59, 59, 999);

    const inicio = desde ? new Date(desde) : inicioPorDefecto;
    const fin = hasta ? new Date(hasta) : finPorDefecto;

    const duracion = Math.max(fin.getTime() - inicio.getTime(), DIAS);
    const previoFin = new Date(inicio.getTime() - 1);
    const previoInicio = new Date(previoFin.getTime() - duracion + 1);

    return { inicio, fin, previoInicio, previoFin };
  }
}
