/**
 * Tipos compartidos entre la web y el módulo móvil.
 * Reflejan los contratos actuales de la API NestJS.
 */

export interface MetaPaginacion {
  total: number;
  pagina: number;
  porPagina: number;
  paginas: number;
}

export interface RespuestaLista<T> {
  ok: boolean;
  data: T[];
  meta: MetaPaginacion;
}

export interface Respuesta<T> {
  ok: boolean;
  data: T;
}

/* ------------------------------- Autenticación ------------------------------ */

export interface Perfil {
  id: string;
  nombre: string;
  apellido: string | null;
  correo: string;
  documento: string | null;
  telefono: string | null;
  imagen: string | null;
  rol: string | null;
  permisos: string | null;
}

export interface PerfilResponse {
  ok: boolean;
  usuario: Perfil | null;
  sesion: { expiraEn: string; creadaEn: string } | null;
}

/* --------------------------------- Clientes -------------------------------- */

export interface Cliente {
  id: number;
  nit: string;
  nombre: string;
  apellido: string | null;
  ciudad: string;
  sucursal: string | null;
  direccion: string;
  telefono: string;
  correo: string;
  ventas: number;
  cotizaciones: number;
  creadoEn: string;
  actualizadoEn: string;
}

export interface ClientePayload {
  nit: string;
  nombre: string;
  apellido?: string;
  ciudad: string;
  sucursal?: string;
  direccion: string;
  telefono: string;
  correo: string;
}

/* -------------------------------- Inventario ------------------------------- */

export interface InventarioItem {
  id: number;
  sku: string;
  nombre: string;
  categoria: string;
  proveedor: string | null;
  unidad: string;
  stock: number;
  stockMinimo: number;
  costo: string;
  precio: string;
  bajoMinimo: boolean;
}

/* ---------------------------------- Ventas --------------------------------- */

export interface VentaItem {
  id: number;
  productoId: number;
  sku: string;
  producto: string;
  cantidad: number;
  precioUnitario: string;
  totalLinea: string;
}

export interface Venta {
  id: number;
  cliente: { id: number; nombre: string; apellido: string | null };
  emitidaEn: string;
  subtotal: string;
  impuesto: string;
  total: string;
  estado: string;
  anuladaEn: string | null;
  motivoAnulacion: string | null;
  items: number;
}

export interface VentaDetalle extends Omit<Venta, 'items'> {
  notas: string | null;
  items: VentaItem[];
}

export interface VentaItemPayload {
  productoId: number;
  cantidad: number;
  precioUnitario?: string;
}

export interface VentaPayload {
  clienteId: number;
  emitidaEn?: string;
  notas?: string;
  items: VentaItemPayload[];
}

/* ------------------------------- Cotizaciones ------------------------------ */

export type EstadoCotizacion = 'PENDIENTE' | 'VENDIDA' | 'ANULADA' | 'VENCIDA';

export interface Cotizacion {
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
  emitidaEn: string;
  validaHasta: string | null;
  subtotal: string;
  impuesto: string;
  total: string;
  estado: EstadoCotizacion;
  notas: string | null;
  enviadaEn: string | null;
  enviadaA: string | null;
  recordatorioEnviadoEn: string | null;
  items: number;
  ventaId: number | null;
}

export interface CotizacionItem {
  id: number;
  productoId: number;
  sku: string;
  producto: string;
  cantidad: number;
  precioUnitario: string;
  totalLinea: string;
}

export interface CotizacionDetalle extends Omit<Cotizacion, 'items'> {
  items: CotizacionItem[];
}

export interface CotizacionItemPayload {
  productoId: number;
  cantidad: number;
  precioUnitario?: string;
}

export interface CotizacionPayload {
  clienteId: number;
  emitidaEn?: string;
  validaHasta?: string;
  notas?: string;
  items: CotizacionItemPayload[];
}

export interface VentaDeCotizacion {
  cotizacionId: number;
  venta: VentaDetalle;
}

/* -------------------------------- Dashboard -------------------------------- */

export interface DashboardStockBajoItem {
  id: number;
  sku: string;
  nombre: string;
  stock: number;
  stockMinimo: number;
}

export interface DashboardResumen {
  rango: { desde: string; hasta: string; previoDesde: string; previoHasta: string };
  kpis: {
    ventas: { total: string; cantidad: number; variacion: number | null } | null;
    compras: { total: string; cantidad: number; variacion: number | null } | null;
    stockBajo: { cantidad: number; productos: DashboardStockBajoItem[] } | null;
    valorInventario: string | null;
  };
  alertas: {
    productosSinImagen: number | null;
    ventasBorrador: number | null;
  };
  recientes: {
    ventas: Array<{
      id: number;
      fecha: string;
      total: string;
      estado: string;
      cliente: string;
    }>;
    compras: Array<{
      id: number;
      fecha: string;
      total: string;
      proveedor: string;
      lineas: number;
    }>;
  };
}
