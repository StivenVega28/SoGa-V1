import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { MailerService } from '../../common/mailer.service';
import { VentasService, type VentaDetalleSalida } from '../ventas/ventas.service';
import {
  CrearCotizacionDto,
  EnviarCotizacionDto,
  ListarCotizacionesQuery,
} from './dto/cotizacion.dto';

const INCLUDE_COTIZACION = {
  cliente: { select: { id: true, nombre: true, apellido: true } },
  venta: { select: { id: true } },
  _count: { select: { items: true } },
} satisfies Prisma.CotizacionInclude;

type CotizacionLista = Prisma.CotizacionGetPayload<{ include: typeof INCLUDE_COTIZACION }>;

const INCLUDE_COTIZACION_DETALLE = {
  cliente: {
    select: {
      id: true,
      nombre: true,
      apellido: true,
      nit: true,
      ciudad: true,
      telefono: true,
      correo: true,
      direccion: true,
    },
  },
  venta: { select: { id: true } },
  items: {
    include: { producto: { select: { id: true, sku: true, nombre: true } } },
    orderBy: { id: 'asc' as const },
  },
} satisfies Prisma.CotizacionInclude;

type CotizacionDetalle = Prisma.CotizacionGetPayload<{ include: typeof INCLUDE_COTIZACION_DETALLE }>;

export interface CotizacionSalida {
  id: number;
  cliente: {
    id: number;
    nombre: string;
    apellido: string | null;
    nit?: string;
    ciudad?: string;
    telefono?: string;
    correo?: string;
    direccion?: string;
  };
  emitidaEn: Date;
  validaHasta: Date | null;
  subtotal: string;
  impuesto: string;
  total: string;
  estado: string;
  notas: string | null;
  enviadaEn: Date | null;
  enviadaA: string | null;
  recordatorioEnviadoEn: Date | null;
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

function inicioDelDia(fecha = new Date()): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

function fechaBogota(fecha: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(fecha);
}

function sumarDiasFecha(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T12:00:00-05:00`);
  base.setDate(base.getDate() + dias);
  return fechaBogota(base);
}

function parseInicioDia(valor: string): Date {
  return new Date(`${valor}T00:00:00-05:00`);
}

function parseFinDia(valor: string): Date {
  return new Date(`${valor}T23:59:59.999-05:00`);
}

function formatoCOP(valor: string): string {
  const [entero, decimales = '00'] = valor.split('.');
  return `$ ${entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${decimales.padEnd(2, '0').slice(0, 2)}`;
}

function formatoFecha(fecha: Date): string {
  return fecha.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function escaparHtml(valor: string | null | undefined): string {
  return (valor ?? '').replace(
    /[&<>"']/g,
    (caracter) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[caracter]!,
  );
}

@Injectable()
export class CotizacionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ventas: VentasService,
    private readonly mailer: MailerService,
  ) {}

  async listar(query: ListarCotizacionesQuery) {
    await this.marcarVencidas();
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
    await this.marcarVencidas();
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
    const preparada = await this.prepararCotizacion(dto);

    const cotizacion = await this.prisma.cotizacion.create({
      data: {
        clienteId: preparada.clienteId,
        emitidaEn: preparada.emitidaEn,
        validaHasta: preparada.validaHasta,
        subtotal: preparada.subtotal,
        impuesto: new Prisma.Decimal(0),
        total: preparada.subtotal,
        estado: 'PENDIENTE',
        notas: preparada.notas,
        items: {
          create: preparada.lineas.map((linea) => ({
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
   * Edita una cotización pendiente y recalcula los totales en el servidor.
   * Bloquea la fila para que no se edite mientras otro usuario la vende.
   */
  async actualizar(id: number, dto: CrearCotizacionDto): Promise<CotizacionDetalleSalida> {
    const preparada = await this.prepararCotizacion(dto);

    return this.prisma.$transaction(async (tx) => {
      const bloqueo = await tx.$queryRaw<Array<{ id: number }>>`
        SELECT id FROM cotizaciones WHERE id = ${id} FOR UPDATE
      `;
      if (bloqueo.length === 0) throw new NotFoundException('Cotización no encontrada.');

      const actual = await tx.cotizacion.findUnique({
        where: { id },
        select: { estado: true, eliminadoEn: true },
      });
      if (!actual || actual.eliminadoEn) {
        throw new NotFoundException('Cotización no encontrada.');
      }
      if (actual.estado === 'VENCIDA') {
        throw new ConflictException('La cotización está vencida y no puede editarse.');
      }
      if (actual.estado !== 'PENDIENTE') {
        throw new BadRequestException('Solo se pueden editar cotizaciones pendientes.');
      }

      await tx.detalleCotizacion.deleteMany({ where: { cotizacionId: id } });
      const actualizada = await tx.cotizacion.update({
        where: { id },
        data: {
          clienteId: preparada.clienteId,
          emitidaEn: preparada.emitidaEn,
          validaHasta: preparada.validaHasta,
          subtotal: preparada.subtotal,
          impuesto: new Prisma.Decimal(0),
          total: preparada.subtotal,
          notas: preparada.notas,
          recordatorioEnviadoEn: null,
          items: {
            create: preparada.lineas.map((linea) => ({
              productoId: linea.item.productoId,
              cantidad: linea.item.cantidad,
              precioUnitario: linea.precioUnitario,
              totalLinea: linea.totalLinea,
            })),
          },
        },
        include: INCLUDE_COTIZACION_DETALLE,
      });

      return this.toSalidaDetalle(actualizada);
    });
  }

  private async prepararCotizacion(dto: CrearCotizacionDto) {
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

    return {
      clienteId: dto.clienteId,
      emitidaEn,
      validaHasta,
      notas: dto.notas?.trim() || null,
      subtotal,
      lineas,
    };
  }

  /**
   * Marca la cotización como vendida y crea la venta en la MISMA transacción:
   * cabecera, detalle, movimientos de salida y cambio de estado son atómicos.
   */
  async vender(id: number, vendedorId?: string): Promise<VentaDeCotizacionSalida> {
    await this.marcarVencidas();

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
      if (cotizacion.estado === 'VENCIDA') {
        throw new ConflictException('La cotización está vencida y no puede venderse.');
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
      }, vendedorId);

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

  /** Envía la cotización al cliente por correo y registra el envío. */
  async enviar(id: number, dto: EnviarCotizacionDto): Promise<CotizacionDetalleSalida> {
    const cotizacion = await this.obtener(id);

    if (cotizacion.estado === 'VENDIDA' || cotizacion.estado === 'ANULADA') {
      throw new BadRequestException('No se puede enviar una cotización vendida o anulada.');
    }

    const correo = (dto.correo ?? cotizacion.cliente.correo ?? '').trim();
    if (!correo) {
      throw new BadRequestException('El cliente no tiene correo registrado. Indica uno.');
    }

    const html = await this.generarHtml(id, true);
    await this.mailer.enviar({
      to: correo,
      subject: `Cotización #${id} · SoGa`,
      text: this.generarTexto(cotizacion, dto.mensaje),
      html,
    });

    await this.prisma.cotizacion.update({
      where: { id },
      data: { enviadaEn: new Date(), enviadaA: correo },
    });

    return this.obtener(id);
  }

  /**
   * Envía un recordatorio a las cotizaciones pendientes que vencen en N días.
   * Se ejecuta todos los días a las 8:00 (hora de Bogotá) y también puede
   * dispararse manualmente desde el panel.
   */
  @Cron('0 8 * * *', { timeZone: 'America/Bogota' })
  async enviarRecordatorios(): Promise<{
    dias: number;
    enviados: number;
    omitidos: number;
    errores: number;
    detalle: string[];
  }> {
    const dias = Math.min(Math.max(Number(process.env.RECORDATORIO_DIAS_ANTES ?? 3), 0), 30);
    const objetivo = sumarDiasFecha(fechaBogota(new Date()), dias);

    const pendientes = await this.prisma.cotizacion.findMany({
      where: {
        eliminadoEn: null,
        estado: 'PENDIENTE',
        enviadaEn: { not: null },
        recordatorioEnviadoEn: null,
        validaHasta: { gte: parseInicioDia(objetivo), lte: parseFinDia(objetivo) },
      },
      select: {
        id: true,
        validaHasta: true,
        total: true,
        cliente: { select: { correo: true, nombre: true, apellido: true } },
      },
      orderBy: { validaHasta: 'asc' },
      take: 100,
    });

    let enviados = 0;
    let omitidos = 0;
    let errores = 0;
    const detalle: string[] = [];

    for (const cotizacion of pendientes) {
      const correo = cotizacion.cliente.correo?.trim();
      if (!correo) {
        omitidos += 1;
        detalle.push(`#${cotizacion.id}: sin correo`);
        continue;
      }

      try {
        const nombre =
          `${cotizacion.cliente.nombre} ${cotizacion.cliente.apellido ?? ''}`.trim() || 'cliente';
        const vence = cotizacion.validaHasta ? formatoFecha(cotizacion.validaHasta) : 'pronto';
        const html = await this.generarHtml(cotizacion.id, true);

        await this.mailer.enviar({
          to: correo,
          subject: `Recordatorio: tu cotización #${cotizacion.id} vence el ${vence} · SoGa`,
          text: [
            `Hola ${nombre},`,
            '',
            `Te recordamos que la cotización #${cotizacion.id} por ${formatoCOP(cotizacion.total.toFixed(2))} vence el ${vence}.`,
            'Si deseas continuar con el pedido, respóndenos a este correo.',
            '',
            'SoGa · Soluciones Garantizadas PS S.A.S.',
          ].join('\n'),
          html,
        });

        await this.prisma.cotizacion.update({
          where: { id: cotizacion.id },
          data: { recordatorioEnviadoEn: new Date() },
        });

        enviados += 1;
        detalle.push(`#${cotizacion.id}: enviado a ${correo}`);
      } catch (error) {
        errores += 1;
        detalle.push(
          `#${cotizacion.id}: error ${error instanceof Error ? error.message : 'desconocido'}`,
        );
      }
    }

    return { dias, enviados, omitidos, errores, detalle };
  }

  private generarTexto(cotizacion: CotizacionDetalleSalida, mensaje?: string): string {
    const lineas = cotizacion.items.map(
      (item) =>
        `- ${item.cantidad} x ${item.producto} (${item.sku}): ${formatoCOP(item.totalLinea)}`,
    );

    return [
      `Cotización #${cotizacion.id} · SoGa`,
      `Cliente: ${cotizacion.cliente.nombre} ${cotizacion.cliente.apellido ?? ''}`.trim(),
      `Emitida: ${formatoFecha(cotizacion.emitidaEn)}`,
      cotizacion.validaHasta
        ? `Válida hasta: ${formatoFecha(cotizacion.validaHasta)}`
        : 'Sin fecha de vencimiento',
      '',
      'Productos:',
      ...lineas,
      '',
      `Subtotal: ${formatoCOP(cotizacion.subtotal)}`,
      `Impuesto: ${formatoCOP(cotizacion.impuesto)}`,
      `Total: ${formatoCOP(cotizacion.total)}`,
      cotizacion.notas ? `\nNotas: ${cotizacion.notas}` : '',
      mensaje?.trim() ? `\nMensaje: ${mensaje.trim()}` : '',
      '',
      'Esta cotización no descuenta inventario. Se convierte en venta cuando el cliente la confirma.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  /** Documento HTML listo para imprimir, guardar como PDF o enviar por correo. */
  async generarHtml(id: number, paraCorreo = false): Promise<string> {
    const cotizacion = await this.obtener(id);
    const cliente = cotizacion.cliente;
    const nombreCliente = `${cliente.nombre} ${cliente.apellido ?? ''}`.trim();
    const estados: Record<string, string> = {
      PENDIENTE: 'Pendiente',
      VENDIDA: 'Vendida',
      ANULADA: 'Anulada',
      VENCIDA: 'Vencida',
    };

    const filas = cotizacion.items
      .map(
        (item) => `
          <tr>
            <td>${escaparHtml(item.producto)}<span class="sku">${escaparHtml(item.sku)}</span></td>
            <td class="num">${item.cantidad}</td>
            <td class="num">${formatoCOP(item.precioUnitario)}</td>
            <td class="num">${formatoCOP(item.totalLinea)}</td>
          </tr>`,
      )
      .join('');

    const acciones = paraCorreo
      ? ''
      : '<div class="acciones no-print"><button onclick="window.print()">Imprimir / Guardar PDF</button></div>';

    return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Cotización #${cotizacion.id} · SoGa</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px; font-family: Arial, Helvetica, sans-serif; color: #14201c; background: #f6f7f5; }
    .hoja { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #dfe6e1; border-radius: 10px; padding: 32px; }
    .cabecera { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #0d6b5f; padding-bottom: 18px; }
    .marca { font-size: 24px; font-weight: 800; color: #0d6b5f; letter-spacing: -0.5px; }
    .marca small { display: block; font-size: 11px; font-weight: 500; color: #61716a; margin-top: 4px; letter-spacing: 0.3px; }
    .titulo { text-align: right; }
    .titulo h1 { margin: 0; font-size: 20px; }
    .titulo p { margin: 4px 0 0; font-size: 12px; color: #61716a; }
    .estado { display: inline-block; margin-top: 8px; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: #fffaeb; color: #b54708; }
    .estado.vendida { background: #ecfdf3; color: #067647; }
    .estado.anulada, .estado.vencida { background: #fef3f2; color: #b42318; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 22px 0; }
    .bloque h2 { margin: 0 0 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #61716a; }
    .bloque p { margin: 2px 0; font-size: 12px; }
    .cliente { font-size: 14px; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; padding: 8px; background: #f4f7f5; border-bottom: 1px solid #dfe6e1; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #61716a; }
    td { padding: 8px; border-bottom: 1px solid #eef2ef; vertical-align: top; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    .sku { display: block; font-size: 10px; color: #61716a; margin-top: 2px; }
    .totales { margin-left: auto; width: 280px; margin-top: 16px; font-size: 12px; }
    .totales div { display: flex; justify-content: space-between; padding: 4px 0; color: #61716a; }
    .totales .total { border-top: 1px solid #dfe6e1; margin-top: 6px; padding-top: 8px; font-size: 15px; font-weight: 800; color: #14201c; }
    .notas { margin-top: 22px; padding: 12px; border: 1px solid #dfe6e1; border-radius: 8px; font-size: 12px; color: #3c4a44; white-space: pre-wrap; }
    .pie { margin-top: 26px; border-top: 1px solid #dfe6e1; padding-top: 12px; font-size: 10px; color: #61716a; text-align: center; }
    .acciones { max-width: 820px; margin: 0 auto 16px; text-align: right; }
    .acciones button { background: #0d6b5f; color: #fff; border: 0; border-radius: 8px; padding: 10px 18px; font-size: 13px; font-weight: 700; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .hoja { border: 0; border-radius: 0; } .no-print { display: none; } }
    body.correo { background: #fff; padding: 0; }
    body.correo .hoja { border: 0; border-radius: 0; }
  </style>
</head>
<body class="${paraCorreo ? 'correo' : ''}">
  ${acciones}
  <main class="hoja">
    <header class="cabecera">
      <div class="marca">SoGa<small>Soluciones Garantizadas PS S.A.S. · Muebles para oficina y hogar</small></div>
      <div class="titulo">
        <h1>Cotización #${cotizacion.id}</h1>
        <p>Emitida el ${formatoFecha(cotizacion.emitidaEn)}</p>
        <p>${cotizacion.validaHasta ? `Válida hasta el ${formatoFecha(cotizacion.validaHasta)}` : 'Sin fecha de vencimiento'}</p>
        <span class="estado ${cotizacion.estado.toLowerCase()}">${escaparHtml(estados[cotizacion.estado] ?? cotizacion.estado)}</span>
      </div>
    </header>

    <section class="grid">
      <div class="bloque">
        <h2>Cliente</h2>
        <p class="cliente">${escaparHtml(nombreCliente)}</p>
        <p>${escaparHtml(cliente.nit)}</p>
        <p>${escaparHtml(cliente.ciudad)}</p>
        <p>${escaparHtml(cliente.direccion)}</p>
      </div>
      <div class="bloque">
        <h2>Contacto</h2>
        <p>${escaparHtml(cliente.telefono)}</p>
        <p>${escaparHtml(cliente.correo)}</p>
      </div>
    </section>

    <table>
      <thead>
        <tr>
          <th>Producto</th>
          <th class="num">Cantidad</th>
          <th class="num">Precio unitario</th>
          <th class="num">Total</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>
    </table>

    <div class="totales">
      <div><span>Subtotal</span><span>${formatoCOP(cotizacion.subtotal)}</span></div>
      <div><span>Impuesto</span><span>${formatoCOP(cotizacion.impuesto)}</span></div>
      <div class="total"><span>Total</span><span>${formatoCOP(cotizacion.total)}</span></div>
    </div>

    ${cotizacion.notas ? `<div class="notas">${escaparHtml(cotizacion.notas)}</div>` : ''}

    <footer class="pie">
      Esta cotización no descuenta inventario. Se convierte en venta cuando el cliente la confirma.
      ${cotizacion.ventaId ? `Venta asociada: #${cotizacion.ventaId}.` : ''}
    </footer>
  </main>
</body>
</html>`;
  }

  private async marcarVencidas(): Promise<void> {
    await this.prisma.cotizacion.updateMany({
      where: {
        estado: 'PENDIENTE',
        eliminadoEn: null,
        validaHasta: { lt: inicioDelDia() },
      },
      data: { estado: 'VENCIDA' },
    });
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
      enviadaEn: cotizacion.enviadaEn,
      enviadaA: cotizacion.enviadaA,
      recordatorioEnviadoEn: cotizacion.recordatorioEnviadoEn,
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
      enviadaEn: cotizacion.enviadaEn,
      enviadaA: cotizacion.enviadaA,
      recordatorioEnviadoEn: cotizacion.recordatorioEnviadoEn,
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
