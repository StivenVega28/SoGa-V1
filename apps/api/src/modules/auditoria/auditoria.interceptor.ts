import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { Observable, tap } from 'rxjs';

import { AuditoriaService } from './auditoria.service';

const ENTIDADES: Record<string, string> = {
  ventas: 'Venta',
  cotizaciones: 'Cotizacion',
  compras: 'Compra',
  productos: 'Producto',
  categorias: 'Categoria',
  proveedores: 'Proveedor',
  clientes: 'Cliente',
  usuarios: 'Usuario',
  roles: 'Rol',
  inventario: 'Inventario',
  contacto: 'Mensaje',
};

const METODOS_AUDITABLES = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * Registra automáticamente las mutaciones autenticadas (POST/PATCH/PUT/DELETE)
 * con actor, ruta, IP y un resumen saneado del cuerpo y la respuesta.
 * No audita rutas públicas ni el flujo de autenticación.
 */
@Injectable()
export class AuditoriaInterceptor implements NestInterceptor {
  constructor(private readonly auditoria: AuditoriaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();

    if (!METODOS_AUDITABLES.has(request.method)) return next.handle();
    if (!request.usuario) return next.handle();

    const ruta = (request.originalUrl ?? request.url ?? '').split('?')[0];
    if (ruta.startsWith('/api/auth')) return next.handle();

    const segmentos = ruta.replace(/^\/api\/?/, '').split('/').filter(Boolean);
    const entidad = ENTIDADES[segmentos[0] ?? ''] ?? segmentos[0] ?? 'desconocida';
    const idSegmento = segmentos.find((segmento) => /^\d+$/.test(segmento));
    const entidadId = idSegmento ? Number(idSegmento) : null;
    const accion = `${request.method} /${segmentos.join('/')}`.slice(0, 80);
    const ip =
      (typeof request.headers['x-forwarded-for'] === 'string'
        ? request.headers['x-forwarded-for'].split(',')[0].trim()
        : request.ip) ?? null;

    return next.handle().pipe(
      tap((respuesta) => {
        void this.auditoria.registrar({
          actorId: request.usuario?.id ?? null,
          actorCorreo: request.usuario?.correo ?? null,
          accion,
          entidad,
          entidadId,
          ip,
          metodo: request.method,
          ruta,
          datosDespues: {
            cuerpo: request.body ?? null,
            respuesta: respuesta ?? null,
          },
        });
      }),
    );
  }
}
