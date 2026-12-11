import type {
  Cliente,
  Cotizacion,
  CotizacionDetalle,
  CotizacionPayload,
  DashboardResumen,
  InventarioItem,
  MetaPaginacion,
  PerfilResponse,
  Respuesta,
  RespuestaLista,
  Venta,
  VentaDeCotizacion,
  VentaDetalle,
  VentaPayload,
} from '@soga/shared';

import { authClient } from './auth';
import { API_URL } from './config';

export class ApiError extends Error {
  readonly status: number;

  constructor(mensaje: string, status: number) {
    super(mensaje);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function peticion<T>(ruta: string, init?: RequestInit): Promise<T> {
  const cookie = await authClient.getCookie();

  const res = await fetch(`${API_URL}/api${ruta}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...((init?.headers as Record<string, string> | undefined) ?? {}),
    },
  });

  const texto = await res.text();
  let cuerpo: unknown = null;
  if (texto) {
    try {
      cuerpo = JSON.parse(texto);
    } catch {
      cuerpo = texto;
    }
  }

  if (!res.ok) {
    const mensaje =
      typeof cuerpo === 'object' && cuerpo !== null && 'message' in cuerpo
        ? (cuerpo as { message?: string | string[] }).message
        : undefined;
    const detalle = Array.isArray(mensaje) ? mensaje.join('. ') : mensaje;
    throw new ApiError(detalle || `Error ${res.status}`, res.status);
  }

  return cuerpo as T;
}

function query(filtros: object): string {
  const search = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== '') search.set(clave, String(valor));
  }
  const texto = search.toString();
  return texto ? `?${texto}` : '';
}

/* ------------------------------ Autenticación ------------------------------ */

export function obtenerPerfil(): Promise<PerfilResponse> {
  return peticion<PerfilResponse>('/perfil');
}

/* -------------------------------- Dashboard -------------------------------- */

export function obtenerDashboard(): Promise<Respuesta<DashboardResumen>> {
  return peticion<Respuesta<DashboardResumen>>('/dashboard');
}

/* ---------------------------------- Ventas --------------------------------- */

export interface FiltrosVentas {
  buscar?: string;
  pagina?: number;
  porPagina?: number;
}

export function listarVentas(filtros: FiltrosVentas = {}): Promise<RespuestaLista<Venta>> {
  return peticion<RespuestaLista<Venta>>(`/ventas${query(filtros)}`);
}

export function obtenerVenta(id: number): Promise<Respuesta<VentaDetalle>> {
  return peticion<Respuesta<VentaDetalle>>(`/ventas/${id}`);
}

export function crearVenta(payload: VentaPayload): Promise<Respuesta<VentaDetalle>> {
  return peticion<Respuesta<VentaDetalle>>('/ventas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function anularVenta(id: number, motivo?: string): Promise<Respuesta<VentaDetalle>> {
  return peticion<Respuesta<VentaDetalle>>(`/ventas/${id}/anular`, {
    method: 'POST',
    body: JSON.stringify({ motivo }),
  });
}

/** Productos disponibles para vender (sin costos). Requiere permiso de ventas. */
export interface OpcionVenta {
  id: number;
  sku: string;
  nombre: string;
  precio: string;
  stock: number;
  stockMinimo: number;
  bajoMinimo: boolean;
}

export function listarOpcionesVenta(buscar?: string): Promise<Respuesta<OpcionVenta[]>> {
  return peticion<Respuesta<OpcionVenta[]>>(`/ventas/opciones${query({ buscar })}`);
}

/* ------------------------------- Cotizaciones ------------------------------ */

export interface FiltrosCotizaciones {
  buscar?: string;
  estado?: string;
  pagina?: number;
  porPagina?: number;
}

export function listarCotizaciones(
  filtros: FiltrosCotizaciones = {},
): Promise<RespuestaLista<Cotizacion>> {
  return peticion<RespuestaLista<Cotizacion>>(`/cotizaciones${query(filtros)}`);
}

export function obtenerCotizacion(id: number): Promise<Respuesta<CotizacionDetalle>> {
  return peticion<Respuesta<CotizacionDetalle>>(`/cotizaciones/${id}`);
}

export function crearCotizacion(
  payload: CotizacionPayload,
): Promise<Respuesta<CotizacionDetalle>> {
  return peticion<Respuesta<CotizacionDetalle>>('/cotizaciones', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function venderCotizacion(id: number): Promise<Respuesta<VentaDeCotizacion>> {
  return peticion<Respuesta<VentaDeCotizacion>>(`/cotizaciones/${id}/vender`, {
    method: 'POST',
  });
}

export function anularCotizacion(id: number): Promise<Respuesta<CotizacionDetalle>> {
  return peticion<Respuesta<CotizacionDetalle>>(`/cotizaciones/${id}/anular`, {
    method: 'PATCH',
  });
}

/* --------------------------------- Clientes -------------------------------- */

export interface FiltrosClientes {
  buscar?: string;
  pagina?: number;
  porPagina?: number;
}

export function listarClientes(filtros: FiltrosClientes = {}): Promise<RespuestaLista<Cliente>> {
  return peticion<RespuestaLista<Cliente>>(`/clientes${query(filtros)}`);
}

/* -------------------------------- Inventario ------------------------------- */

export interface FiltrosInventario {
  buscar?: string;
  pagina?: number;
  porPagina?: number;
}

export function listarInventario(
  filtros: FiltrosInventario = {},
): Promise<RespuestaLista<InventarioItem>> {
  return peticion<RespuestaLista<InventarioItem>>(`/inventario${query(filtros)}`);
}

export type { MetaPaginacion };
