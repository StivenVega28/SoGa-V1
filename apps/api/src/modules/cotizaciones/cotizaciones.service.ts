import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { VentasService, type VentaDetalleSalida } from '../ventas/ventas.service';
import { CrearCotizacionDto, ListarCotizacionesQuery } from './dto/cotizacion.dto';

const INCLUDE_COTIZACION = {
  cliente: { select: { id: true, nombre: true, apellido: true } },
  venta: { select: { id: true } },
  _count: { select: { items: true } },
} satisfies Prisma.CotizacionInclude;

type CotizacionLista = Prisma.CotizacionGetPayload<{ include: typeof INCLUDE_COTIZACION }>;

const INCLUDE_COTIZACION_DETALLE = {
  cliente: { select: { id: true, nombre: true, apellido: true } },
  venta: { select: { id: true } },
  items: {
    include: { producto: { select: { id: true, sku: true, nombre: true } } },
    orderBy: { id: 'asc' as const },
  },
} satisfies Prisma.CotizacionInclude;

type CotizacionDetalle = Prisma.CotizacionGetPayload<{ include: typeof INCLUDE_COTIZACION_DETALLE }>;

export interface CotizacionSalida {
  id: number;
  cliente: { id: number; nombre: string; apellido: string | null };
  emitidaEn: Date;
  validaHasta: Date | null;
  subtotal: string;
  impuesto: string;
  total: string;
  estado: string;
  notas: string | null;
  items: number;
  ventaId: number | null;
}

export interface CotizacionDetalleSalida extends Omit<CotizacionSalida, 'items'> {
  items: Array<{
    id: number;
    productoId: number;
    sku: string;
    producto: string;
    cantidad: number;
    precioUnitario: string;
    totalLinea: string;
  }>;
}

export interface VentaDeCotizacionSalida {
  cotizacionId: number;
  venta: VentaDetalleSalida;
}

/** Convierte "YYYY-MM-DD" a mediodía local para evitar saltos de zona horaria. */
function parseFecha(valor?: string): Date | null {
  if (!valor) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) ? new Date(`${valor}T12:00:00`) : new Date(valor);
}

function diaLocal(fecha: Date): number {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();
}

@Injectable()
export class CotizacionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ventas: VentasService,
  ) {}

  async listar(query: ListarCotizacionesQuery) {
    const pagina = query.pagina ?? 1;
    const porPagina = query.porPagina ?? 20;
    const buscar = query.buscar?.trim();

    const where: Prisma.CotizacionWhereInput = {
      eliminadoEn: null,
      ...(query.clienteId ? { clienteId: query.clienteId } : {}),
      ...(query.estado ? { estado: query.estado } : {}),
      ...(buscar
        ? {
            OR: [
              { notas: { contains: buscar } },
              {
                cliente: {
                  OR: [
                    { nombre: { contains: buscar } },
                    { apellido: { contains: buscar } },
                    { nit: { contains: buscar } },
                  ],
                },
              },
            ],
          }
        : {}),
    };

    const [total, filas] = await this.prisma.$transaction([
      this.prisma.cotizacion.count({ where }),
      this.prisma.cotizacion.findMany({
        where,
        include: INCLUDE_COTIZACION,
        orderBy: [{ emitidaEn: 'desc' }, { id: 'desc' }],
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
    ]);

    return {
      data: filas.map((fila) => this.toSalida(fila)),
      meta: {
        total,
        pagina,
        porPagina,
        paginas: Math.max(1, Math.ceil(total / porPagina)),
      },
    };
  }

  async obtener(id: number): Promise<CotizacionDetalleSalida> {
    const cotizacion = await this.prisma.cotizacion.findFirst({
      where: { id, eliminadoEn: null },
      include: INCLUDE_COTIZACION_DETALLE,
    });
    if (!cotizacion) throw new NotFoundException('Cotización no encontrada.');
    return this.toSalidaDetalle(cotizacion);
  }

  /**
   * Crea una cotización pendiente. No toca el inventario: el stock solo se
   * descuenta cuando la cotización se marca como vendida.
   */
  async crear(dto: CrearCotizacionDto): Promise<CotizacionDetalleSalida> {
    this.validarSinDuplicados(dto.items);

    const cliente = await this.prisma.cliente.findFirst({
      where: { id: dto.clienteId, eliminadoEn: null },
      select: { id: true },
    });
    if (!cliente) throw new BadRequestException('El cliente no existe.');

    const productoIds = [...new Set(dto.items.map((item) => item.productoId))];
    const productos = await this.prisma.producto.findMany({
      where: { id: { in: productoIds }, eliminadoEn: null },
      select: { id: true, nombre: true, precio: true, activo: true },
    });
    const porId = new Map(productos.map((producto) => [producto.id, producto]));

    for (const item of dto.items) {
      const producto = porId.get(item.productoId);
      if (!producto) throw new NotFoundException('Uno de los productos no existe.');
      if (!producto.activo) {
        throw new BadRequestException(`El producto "${producto.nombre}" está inactivo.`);
      }
    }

    const emitidaEn = parseFecha(dto.emitidaEn) ?? new Date();
    const validaHasta = parseFecha(dto.validaHasta);
    if (validaHasta && diaLocal(validaHasta) < diaLocal(emitidaEn)) {
      throw new BadRequestException('La fecha de validez no puede ser anterior a la emisión.');
    }

    let subtotal = new Prisma.Decimal(0);
    const lineas = dto.items.map((item) => {
      const producto = porId.get(item.productoId)!;
      const precioUnitario = item.precioUnitario
        ? new Prisma.Decimal(item.precioUnitario)
        : producto.precio;
      const totalLinea = precioUnitario.mul(item.cantidad);
      subtotal = subtotal.add(totalLinea);
      return { item, precioUnitario, totalLinea };
    });

    const cotizacion = await this.prisma.cotizacion.create({
      data: {
        clienteId: dto.clienteId,
        emitidaEn,
        validaHasta,
        subtotal,
        impuesto: new Prisma.Decimal(0),
        total: subtotal,
        estado: 'PENDIENTE',
        notas: dto.notas?.trim() || null,
        items: {
          create: lineas.map((linea) => ({
            productoId: linea.item.productoId,
            cantidad: linea.item.cantidad,
            precioUnitario: linea.precioUnitario,
            totalLinea: linea.totalLinea,
          })),
        },
      },
      include: INCLUDE_COTIZACION_DETALLE,
    });

    return this.toSalidaDetalle(cotizacion);
  }

  /**
   * Marca la cotización como vendida y crea la venta en la MISMA transacción:
   * cabecera, detalle, movimientos de salida y cambio de estado son atómicos.
   */
  async vender(id: number): Promise<VentaDeCotizacionSalida> {
    return this.prisma.$transaction(async (tx) => {
      // Bloquea la cotización para que dos usuarios no la vendan a la vez.
      const bloqueo = await tx.$queryRaw<Array<{ id: number }>>`
        SELECT id FROM cotizaciones WHERE id = ${id} FOR UPDATE
      `;
      if (bloqueo.length === 0) throw new NotFoundException('Cotización no encontrada.');

      const cotizacion = await tx.cotizacion.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!cotizacion || cotizacion.eliminadoEn) {
        throw new NotFoundException('Cotización no encontrada.');
      }
      if (cotizacion.estado === 'VENDIDA') {
        throw new ConflictException('La cotización ya fue vendida.');
      }
      if (cotizacion.estado !== 'PENDIENTE') {
        throw new BadRequestException('Solo se pueden vender cotizaciones pendientes.');
      }
      if (cotizacion.items.length === 0) {
        throw new BadRequestException('La cotización no tiene productos.');
      }

      const venta = await this.ventas.crearEnTransaccion(tx, {
        clienteId: cotizacion.clienteId,
        notas: cotizacion.notas ?? undefined,
        items: cotizacion.items.map((item) => ({
          productoId: item.productoId,
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitario.toFixed(2),
        })),
      });

      await tx.cotizacion.update({
        where: { id },
        data: { estado: 'VENDIDA', ventaId: venta.id },
      });

      return { cotizacionId: id, venta };
    });
  }

  async anular(id: number): Promise<CotizacionDetalleSalida> {
    const cotizacion = await this.prisma.cotizacion.findFirst({
      where: { id, eliminadoEn: null },
      select: { id: true, estado: true },
    });
    if (!cotizacion) throw new NotFoundException('Cotización no encontrada.');
    if (cotizacion.estado === 'VENDIDA') {
      throw new ConflictException('Una cotización vendida no se puede anular.');
    }
    if (cotizacion.estado === 'ANULADA') return this.obtener(id);

    await this.prisma.cotizacion.update({
      where: { id },
      data: { estado: 'ANULADA' },
    });

    return this.obtener(id);
  }

  private validarSinDuplicados(items: Array<{ productoId: number }>) {
    const ids = items.map((item) => item.productoId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Hay productos repetidos en las líneas de la cotización.');
    }
  }

  private toSalida(cotizacion: CotizacionLista): CotizacionSalida {
    return {
      id: cotizacion.id,
      cliente: cotizacion.cliente,
      emitidaEn: cotizacion.emitidaEn,
      validaHasta: cotizacion.validaHasta,
      subtotal: cotizacion.subtotal.toFixed(2),
      impuesto: cotizacion.impuesto.toFixed(2),
      total: cotizacion.total.toFixed(2),
      estado: cotizacion.estado,
      notas: cotizacion.notas,
      items: cotizacion._count.items,
      ventaId: cotizacion.venta?.id ?? null,
    };
  }

  private toSalidaDetalle(cotizacion: CotizacionDetalle): CotizacionDetalleSalida {
    return {
      id: cotizacion.id,
      cliente: cotizacion.cliente,
      emitidaEn: cotizacion.emitidaEn,
      validaHasta: cotizacion.validaHasta,
      subtotal: cotizacion.subtotal.toFixed(2),
      impuesto: cotizacion.impuesto.toFixed(2),
      total: cotizacion.total.toFixed(2),
      estado: cotizacion.estado,
      notas: cotizacion.notas,
      ventaId: cotizacion.venta?.id ?? null,
      items: cotizacion.items.map((item) => ({
        id: item.id,
        productoId: item.productoId,
        sku: item.producto.sku,
        producto: item.producto.nombre,
        cantidad: item.cantidad,
        precioUnitario: item.precioUnitario.toFixed(2),
        totalLinea: item.totalLinea.toFixed(2),
      })),
    };
  }
}
