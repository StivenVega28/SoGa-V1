import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { ListarAuditoriaQuery } from './dto/auditoria.dto';

const CLAVES_SENSIBLES = [
  'password',
  'contrasena',
  'contraseña',
  'token',
  'secret',
  'authorization',
  'cookie',
];

const LIMITE_DETALLE = 4000;

/** Oculta credenciales y limita el tamaño antes de guardar el detalle. */
export function sanearAuditoria(valor: unknown): unknown {
  if (valor === null || valor === undefined) return valor;
  if (typeof valor === 'string') {
    return valor.length > 1000 ? `${valor.slice(0, 1000)}…` : valor;
  }
  if (Array.isArray(valor)) return valor.map((item) => sanearAuditoria(item));
  if (typeof valor === 'object') {
    const salida: Record<string, unknown> = {};
    for (const [clave, contenido] of Object.entries(valor as Record<string, unknown>)) {
      if (CLAVES_SENSIBLES.some((sensible) => clave.toLowerCase().includes(sensible))) {
        salida[clave] = '[redactado]';
        continue;
      }
      salida[clave] = sanearAuditoria(contenido);
    }
    return salida;
  }
  return valor;
}

function serializar(valor: unknown): string | null {
  if (valor === undefined || valor === null) return null;
  const texto = JSON.stringify(sanearAuditoria(valor));
  return texto.length > LIMITE_DETALLE ? `${texto.slice(0, LIMITE_DETALLE)}…` : texto;
}

export interface RegistroAuditoria {
  actorId?: string | null;
  actorCorreo?: string | null;
  accion: string;
  entidad: string;
  entidadId?: number | null;
  ip?: string | null;
  metodo?: string | null;
  ruta?: string | null;
  datosAntes?: unknown;
  datosDespues?: unknown;
}

@Injectable()
export class AuditoriaService {
  private readonly logger = new Logger(AuditoriaService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registra un cambio. Si recibe una transacción, el registro es atómico con
   * la operación; si no, se escribe aparte. Nunca lanza: auditar no debe tumbar
   * la operación del usuario.
   */
  async registrar(
    registro: RegistroAuditoria,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const cliente = tx ?? this.prisma;
    try {
      await cliente.auditoria.create({
        data: {
          actorId: registro.actorId ?? null,
          actorCorreo: registro.actorCorreo ?? null,
          accion: registro.accion.slice(0, 80),
          entidad: registro.entidad.slice(0, 80),
          entidadId: registro.entidadId ?? null,
          ip: registro.ip ?? null,
          metodo: registro.metodo ?? null,
          ruta: registro.ruta?.slice(0, 255) ?? null,
          datosAntes: serializar(registro.datosAntes),
          datosDespues: serializar(registro.datosDespues),
        },
      });
    } catch (error) {
      this.logger.error(
        `No se pudo registrar auditoría (${registro.accion} ${registro.entidad}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async listar(query: ListarAuditoriaQuery) {
    const pagina = query.pagina ?? 1;
    const porPagina = query.porPagina ?? 25;

    const where: Prisma.AuditoriaWhereInput = {
      ...(query.entidad ? { entidad: query.entidad } : {}),
      ...(query.accion ? { accion: { contains: query.accion } } : {}),
      ...(query.actorCorreo ? { actorCorreo: { contains: query.actorCorreo } } : {}),
      ...(query.desde || query.hasta
        ? {
            creadoEn: {
              ...(query.desde ? { gte: new Date(query.desde) } : {}),
              ...(query.hasta ? { lte: new Date(query.hasta) } : {}),
            },
          }
        : {}),
    };

    const [total, filas] = await this.prisma.$transaction([
      this.prisma.auditoria.count({ where }),
      this.prisma.auditoria.findMany({
        where,
        orderBy: { creadoEn: 'desc' },
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
    ]);

    return {
      data: filas,
      meta: {
        total,
        pagina,
        porPagina,
        paginas: Math.max(1, Math.ceil(total / porPagina)),
      },
    };
  }
}
