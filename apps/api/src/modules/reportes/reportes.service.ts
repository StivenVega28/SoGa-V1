import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { ReporteVentasQuery } from './dto/reporte.dto';

const ZONA = 'America/Bogota';

function fechaBogota(fecha: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(fecha);
}

function parseInicio(valor: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor)
    ? new Date(`${valor}T00:00:00-05:00`)
    : new Date(valor);
}

function parseFin(valor: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor)
    ? new Date(`${valor}T23:59:59.999-05:00`)
    : new Date(valor);
}

interface AcumuladoProducto {
  productoId: number;
  sku: string;
  producto: string;
  categoria: string;
  cantidad: number;
  total: Prisma.Decimal;
  costo: Prisma.Decimal;
}

interface AcumuladoSimple {
  total: Prisma.Decimal;
  cantidad: number;
}

@Injectable()
export class ReportesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Reporte de ventas confirmadas en un rango. El costo se toma de las salidas
   * del kardex (costo promedio al momento de la venta), por lo que el margen es
   * histórico y no se recalcula si el costo del producto cambia después.
   */
  async ventas(query: ReporteVentasQuery) {
    const hoy = fechaBogota(new Date());
    const [anio, mes] = hoy.split('-');
    const desdeTexto = query.desde?.slice(0, 10) ?? `${anio}-${mes}-01`;
    const hastaTexto = query.hasta?.slice(0, 10) ?? hoy;

    const desde = parseInicio(desdeTexto);
    const hasta = parseFin(hastaTexto);

    if (Number.isNaN(desde.getTime()) || Number.isNaN(hasta.getTime())) {
      throw new BadRequestException('Las fechas del reporte no son válidas.');
    }
    if (desde > hasta) {
      throw new BadRequestException('La fecha inicial no puede ser posterior a la final.');
    }
    if (hasta.getTime() - desde.getTime() > 366 * 24 * 60 * 60 * 1000) {
      throw new BadRequestException('El rango máximo del reporte es de 366 días.');
    }

    const ventas = await this.prisma.venta.findMany({
      where: {
        eliminadoEn: null,
        estado: 'CONFIRMADA',
        emitidaEn: { gte: desde, lte: hasta },
        ...(query.vendedorId ? { vendedorId: query.vendedorId } : {}),
      },
      select: {
        id: true,
        emitidaEn: true,
        total: true,
        cliente: { select: { id: true, nombre: true, apellido: true } },
        vendedor: { select: { id: true, nombre: true, apellido: true } },
        items: {
          select: {
            productoId: true,
            cantidad: true,
            precioUnitario: true,
            totalLinea: true,
            producto: {
              select: {
                sku: true,
                nombre: true,
                categoria: { select: { nombre: true } },
              },
            },
          },
        },
      },
      orderBy: { emitidaEn: 'asc' },
    });

    const ids = ventas.map((venta) => venta.id);
    const movimientos = ids.length
      ? await this.prisma.movimientoInventario.findMany({
          where: {
            tipo: 'SALIDA',
            tipoReferencia: 'venta',
            referenciaId: { in: ids },
          },
          select: { referenciaId: true, productoId: true, cantidad: true, costoUnitario: true },
        })
      : [];

    const costos = new Map<string, Prisma.Decimal>();
    for (const movimiento of movimientos) {
      if (movimiento.referenciaId === null) continue;
      const clave = `${movimiento.referenciaId}:${movimiento.productoId}`;
      const costo = (movimiento.costoUnitario ?? new Prisma.Decimal(0)).mul(movimiento.cantidad);
      costos.set(clave, (costos.get(clave) ?? new Prisma.Decimal(0)).add(costo));
    }

    let total = new Prisma.Decimal(0);
    let costoTotal = new Prisma.Decimal(0);

    const porDia = new Map<string, AcumuladoSimple>();
    const porProducto = new Map<number, AcumuladoProducto>();
    const porCategoria = new Map<string, AcumuladoSimple>();
    const porCliente = new Map<number, { nombre: string } & AcumuladoSimple>();
    const porVendedor = new Map<string, { nombre: string } & AcumuladoSimple>();

    for (const venta of ventas) {
      total = total.add(venta.total);

      const dia = fechaBogota(venta.emitidaEn);
      const acumuladoDia = porDia.get(dia) ?? {
        total: new Prisma.Decimal(0),
        cantidad: 0,
      };
      acumuladoDia.total = acumuladoDia.total.add(venta.total);
      acumuladoDia.cantidad += 1;
      porDia.set(dia, acumuladoDia);

      const nombreCliente =
        `${venta.cliente.nombre} ${venta.cliente.apellido ?? ''}`.trim() || 'Sin nombre';
      const acumuladoCliente = porCliente.get(venta.cliente.id) ?? {
        nombre: nombreCliente,
        total: new Prisma.Decimal(0),
        cantidad: 0,
      };
      acumuladoCliente.total = acumuladoCliente.total.add(venta.total);
      acumuladoCliente.cantidad += 1;
      porCliente.set(venta.cliente.id, acumuladoCliente);

      const claveVendedor = venta.vendedor?.id ?? 'sin-asignar';
      const nombreVendedor = venta.vendedor
        ? `${venta.vendedor.nombre} ${venta.vendedor.apellido ?? ''}`.trim()
        : 'Sin asignar';
      const acumuladoVendedor = porVendedor.get(claveVendedor) ?? {
        nombre: nombreVendedor,
        total: new Prisma.Decimal(0),
        cantidad: 0,
      };
      acumuladoVendedor.total = acumuladoVendedor.total.add(venta.total);
      acumuladoVendedor.cantidad += 1;
      porVendedor.set(claveVendedor, acumuladoVendedor);

      for (const item of venta.items) {
        const costo = costos.get(`${venta.id}:${item.productoId}`) ?? new Prisma.Decimal(0);
        costoTotal = costoTotal.add(costo);

        const categoria = item.producto.categoria.nombre;
        const acumuladoCategoria = porCategoria.get(categoria) ?? {
          total: new Prisma.Decimal(0),
          cantidad: 0,
        };
        acumuladoCategoria.total = acumuladoCategoria.total.add(item.totalLinea);
        acumuladoCategoria.cantidad += item.cantidad;
        porCategoria.set(categoria, acumuladoCategoria);

        const acumuladoProducto = porProducto.get(item.productoId) ?? {
          productoId: item.productoId,
          sku: item.producto.sku,
          producto: item.producto.nombre,
          categoria,
          cantidad: 0,
          total: new Prisma.Decimal(0),
          costo: new Prisma.Decimal(0),
        };
        acumuladoProducto.cantidad += item.cantidad;
        acumuladoProducto.total = acumuladoProducto.total.add(item.totalLinea);
        acumuladoProducto.costo = acumuladoProducto.costo.add(costo);
        porProducto.set(item.productoId, acumuladoProducto);
      }
    }

    const margen = total.sub(costoTotal);
    const serie = [...porDia.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, valor]) => ({
        fecha,
        total: valor.total.toFixed(2),
        cantidad: valor.cantidad,
      }));

    const productos = [...porProducto.values()]
      .map((producto) => ({
        productoId: producto.productoId,
        sku: producto.sku,
        producto: producto.producto,
        categoria: producto.categoria,
        cantidad: producto.cantidad,
        total: producto.total.toFixed(2),
        costo: producto.costo.toFixed(2),
        margen: producto.total.sub(producto.costo).toFixed(2),
      }))
      .sort((a, b) => Number(b.total) - Number(a.total));

    return {
      rango: { desde: desdeTexto, hasta: hastaTexto },
      resumen: {
        ventas: total.toFixed(2),
        cantidad: ventas.length,
        ticketPromedio: ventas.length
          ? total.div(ventas.length).toFixed(2)
          : '0.00',
        costo: costoTotal.toFixed(2),
        margen: margen.toFixed(2),
        margenPct: total.isZero() ? '0.00' : margen.div(total).mul(100).toFixed(2),
      },
      porDia: serie,
      topProductos: productos.slice(0, 10),
      porCategoria: [...porCategoria.entries()]
        .map(([categoria, valor]) => ({
          categoria,
          cantidad: valor.cantidad,
          total: valor.total.toFixed(2),
        }))
        .sort((a, b) => Number(b.total) - Number(a.total)),
      topClientes: [...porCliente.entries()]
        .map(([id, valor]) => ({
          clienteId: id,
          cliente: valor.nombre,
          cantidad: valor.cantidad,
          total: valor.total.toFixed(2),
        }))
        .sort((a, b) => Number(b.total) - Number(a.total))
        .slice(0, 10),
      porVendedor: [...porVendedor.entries()]
        .map(([id, valor]) => ({
          vendedorId: id,
          vendedor: valor.nombre,
          cantidad: valor.cantidad,
          total: valor.total.toFixed(2),
        }))
        .sort((a, b) => Number(b.total) - Number(a.total)),
    };
  }
}
