import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ImageOff,
  Package,
  Plus,
  Receipt,
  ShoppingCart,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { obtenerDashboard, obtenerPerfil } from '@/lib/api';
import { formatearCOP } from '@/lib/dinero';
import { tienePermiso } from '@/lib/permisos';
import type { DashboardResumen } from '@/lib/types';
import { cn } from '@/lib/utils';

type Periodo = 'mes' | '30d' | 'anio';

const PERIODOS: Array<{ valor: Periodo; etiqueta: string }> = [
  { valor: 'mes', etiqueta: 'Mes actual' },
  { valor: '30d', etiqueta: '30 días' },
  { valor: 'anio', etiqueta: 'Año actual' },
];

function rangoDe(periodo: Periodo): { desde: string; hasta: string } {
  const ahora = new Date();

  if (periodo === '30d') {
    const desde = new Date(ahora);
    desde.setDate(desde.getDate() - 29);
    desde.setHours(0, 0, 0, 0);
    return { desde: desde.toISOString(), hasta: ahora.toISOString() };
  }

  if (periodo === 'anio') {
    return {
      desde: new Date(ahora.getFullYear(), 0, 1, 0, 0, 0, 0).toISOString(),
      hasta: new Date(ahora.getFullYear(), 11, 31, 23, 59, 59, 999).toISOString(),
    };
  }

  return {
    desde: new Date(ahora.getFullYear(), ahora.getMonth(), 1, 0, 0, 0, 0).toISOString(),
    hasta: new Date(
      ahora.getFullYear(),
      ahora.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    ).toISOString(),
  };
}

const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short' }).format(new Date(iso));

function Variacion({ valor }: { valor: number | null }) {
  if (valor === null) {
    return <span className="text-[11px] text-muted-foreground">sin base anterior</span>;
  }

  const positivo = valor >= 0;
  const Icono = positivo ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-[11px] font-medium',
        positivo ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
      )}
    >
      <Icono className="size-3" />
      {Math.abs(valor).toLocaleString('es-CO', { maximumFractionDigits: 1 })}% vs periodo anterior
    </span>
  );
}

function TarjetaKpi({
  titulo,
  valor,
  detalle,
  icon: Icono,
  to,
  destacado,
}: {
  titulo: string;
  valor: string | number;
  detalle: React.ReactNode;
  icon: LucideIcon;
  to?: string;
  destacado?: 'normal' | 'alerta' | 'exito';
}) {
  const contenido = (
    <>
      <div className="flex items-center justify-between">
        <span className="flex size-8 items-center justify-center rounded-md border border-border/60 bg-secondary/50">
          <Icono className="size-4 text-primary" />
        </span>
        {to && <ArrowRight className="size-4 text-muted-foreground" />}
      </div>
      <p className="mt-4 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{titulo}</p>
      <p
        className={cn(
          'num mt-1 text-2xl font-semibold',
          destacado === 'alerta' && 'text-destructive',
          destacado === 'exito' && 'text-emerald-600 dark:text-emerald-400',
        )}
      >
        {valor}
      </p>
      <div className="mt-1 text-[11px] text-muted-foreground">{detalle}</div>
    </>
  );

  const clases = 'rounded-lg border border-border/60 bg-card p-4 transition-colors';

  return to ? (
    <Link to={to} className={cn(clases, 'hover:border-primary/40')}>
      {contenido}
    </Link>
  ) : (
    <div className={clases}>{contenido}</div>
  );
}

const varianteEstado = (estado: string): 'entry' | 'danger' | 'neutral' => {
  if (estado === 'CONFIRMADA') return 'entry';
  if (estado === 'ANULADA') return 'danger';
  return 'neutral';
};

function Cargando() {
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-lg" />
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Skeleton className="h-56 rounded-lg lg:col-span-2" />
        <Skeleton className="h-56 rounded-lg" />
      </div>
    </div>
  );
}

export function AdminInicioPage() {
  const [periodo, setPeriodo] = useState<Periodo>('mes');
  const rango = useMemo(() => rangoDe(periodo), [periodo]);

  const { data: perfil } = useQuery({ queryKey: ['perfil'], queryFn: obtenerPerfil });
  const permisos = perfil?.usuario?.permisos ?? null;
  const puedeVentas = tienePermiso(permisos, 'ventas');
  const puedeCompras = tienePermiso(permisos, 'compras');
  const puedeInventario = tienePermiso(permisos, 'inventario');
  const puedeProductos = tienePermiso(permisos, 'productos');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard', rango.desde, rango.hasta],
    queryFn: () => obtenerDashboard(rango.desde, rango.hasta),
    staleTime: 30_000,
  });

  const resumen: DashboardResumen | undefined = data?.data;

  if (isLoading) return <Cargando />;

  if (isError || !resumen) {
    return (
      <div className="mx-auto max-w-6xl rounded-lg border border-border/60 bg-card px-6 py-16 text-center">
        <p className="text-sm text-muted-foreground">No fue posible cargar el resumen.</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => void refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  const { kpis, alertas, recientes } = resumen;
  const mostrarAtencion =
    kpis.stockBajo !== null ||
    alertas.productosSinImagen !== null ||
    alertas.ventasBorrador !== null;
  const hayAlertas =
    (kpis.stockBajo?.cantidad ?? 0) > 0 ||
    (alertas.productosSinImagen ?? 0) > 0 ||
    (alertas.ventasBorrador ?? 0) > 0;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Panel administrativo</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tightest">Resumen operativo</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Ventas, compras e inventario del periodo, en un solo lugar.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {puedeVentas && (
            <Button asChild size="sm">
              <Link to="/admin/ventas">
                <Plus className="size-3.5" />
                Nueva venta
              </Link>
            </Button>
          )}
          {puedeCompras && (
            <Button asChild size="sm" variant="outline">
              <Link to="/admin/compras">
                <Plus className="size-3.5" />
                Nueva compra
              </Link>
            </Button>
          )}
          {puedeInventario && (
            <Button asChild size="sm" variant="outline">
              <Link to="/admin/inventario">
                <Boxes className="size-3.5" />
                Inventario
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {PERIODOS.map((opcion) => (
            <button
              key={opcion.valor}
              type="button"
              onClick={() => setPeriodo(opcion.valor)}
              className={cn(
                'rounded-sm border px-3 py-1.5 text-[12px] font-medium transition-colors',
                periodo === opcion.valor
                  ? 'border-primary/25 bg-primary/10 text-primary'
                  : 'border-border/60 text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
              )}
            >
              {opcion.etiqueta}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-muted-foreground">
          {fechaCorta(resumen.rango.desde)} — {fechaCorta(resumen.rango.hasta)}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.ventas && (
          <TarjetaKpi
            titulo="Ventas del periodo"
            valor={formatearCOP(kpis.ventas.total)}
            detalle={
              <>
                <span className="block">{kpis.ventas.cantidad} ventas confirmadas</span>
                <Variacion valor={kpis.ventas.variacion} />
              </>
            }
            icon={Receipt}
            to="/admin/ventas"
          />
        )}

        {kpis.compras && (
          <TarjetaKpi
            titulo="Compras del periodo"
            valor={formatearCOP(kpis.compras.total)}
            detalle={
              <>
                <span className="block">{kpis.compras.cantidad} compras registradas</span>
                <Variacion valor={kpis.compras.variacion} />
              </>
            }
            icon={ShoppingCart}
            to="/admin/compras"
          />
        )}

        {kpis.stockBajo && (
          <TarjetaKpi
            titulo="Stock bajo"
            valor={kpis.stockBajo.cantidad}
            detalle={
              <span className="block">
                {kpis.stockBajo.cantidad === 1
                  ? 'producto bajo el mínimo'
                  : 'productos bajo el mínimo'}
              </span>
            }
            icon={AlertTriangle}
            to="/admin/inventario"
            destacado={kpis.stockBajo.cantidad > 0 ? 'alerta' : 'exito'}
          />
        )}

        {kpis.valorInventario !== null && (
          <TarjetaKpi
            titulo="Valor del inventario"
            valor={formatearCOP(kpis.valorInventario)}
            detalle={<span className="block">costo × existencias</span>}
            icon={Wallet}
            to="/admin/inventario"
          />
        )}
      </div>

      <div
        className={cn(
          'mt-4 grid gap-3',
          mostrarAtencion ? 'lg:grid-cols-3' : 'lg:grid-cols-1',
        )}
      >
        {mostrarAtencion && (
        <section className="rounded-lg border border-border/60 bg-card lg:col-span-2">
          <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-primary" />
              <h2 className="text-[13px] font-semibold">Requiere atención</h2>
            </div>
            {kpis.stockBajo && kpis.stockBajo.cantidad > 0 && (
              <Badge variant="warning">{kpis.stockBajo.cantidad}</Badge>
            )}
          </header>

          <div className="p-4">
            {kpis.stockBajo ? (
              kpis.stockBajo.productos.length > 0 ? (
                <ul className="divide-y divide-border/50">
                  {kpis.stockBajo.productos.map((producto) => (
                    <li key={producto.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-medium">{producto.nombre}</p>
                        <p className="num text-[10px] text-muted-foreground">{producto.sku}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="num text-[12px]">
                          <span className="text-destructive">{producto.stock}</span>
                          <span className="text-muted-foreground"> / {producto.stockMinimo}</span>
                        </span>
                        <Link
                          to="/admin/inventario"
                          className="text-[11px] font-medium text-primary hover:underline"
                        >
                          Ver
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-[12px] text-muted-foreground">
                  Sin productos bajo el stock mínimo.
                </p>
              )
            ) : null}

            <div className="mt-3 flex flex-wrap gap-2 border-t border-border/50 pt-3">
              {(alertas.productosSinImagen ?? 0) > 0 && (
                <Link
                  to="/admin/productos"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-border/60 px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-secondary/60"
                >
                  <ImageOff className="size-3.5" />
                  {alertas.productosSinImagen} sin imagen
                </Link>
              )}
              {(alertas.ventasBorrador ?? 0) > 0 && (
                <Link
                  to="/admin/ventas"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-border/60 px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-secondary/60"
                >
                  <Receipt className="size-3.5" />
                  {alertas.ventasBorrador} ventas en borrador
                </Link>
              )}
              {!hayAlertas && (
                <span className="text-[11px] text-muted-foreground">Todo en orden por ahora.</span>
              )}
            </div>
          </div>
        </section>
        )}

        <section className="rounded-lg border border-border/60 bg-card">
          <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <Package className="size-4 text-primary" />
              <h2 className="text-[13px] font-semibold">Accesos rápidos</h2>
            </div>
          </header>
          <div className="grid gap-1 p-2">
            {puedeProductos && (
              <Link
                to="/admin/productos"
                className="flex items-center justify-between rounded-sm px-3 py-2 text-[12px] transition-colors hover:bg-secondary/60"
              >
                Gestionar productos
                <ArrowRight className="size-3.5 text-muted-foreground" />
              </Link>
            )}
            {puedeCompras && (
              <Link
                to="/admin/compras"
                className="flex items-center justify-between rounded-sm px-3 py-2 text-[12px] transition-colors hover:bg-secondary/60"
              >
                Registrar compra
                <ArrowRight className="size-3.5 text-muted-foreground" />
              </Link>
            )}
            {puedeVentas && (
              <Link
                to="/admin/ventas"
                className="flex items-center justify-between rounded-sm px-3 py-2 text-[12px] transition-colors hover:bg-secondary/60"
              >
                Registrar venta
                <ArrowRight className="size-3.5 text-muted-foreground" />
              </Link>
            )}
            {puedeInventario && (
              <Link
                to="/admin/inventario"
                className="flex items-center justify-between rounded-sm px-3 py-2 text-[12px] transition-colors hover:bg-secondary/60"
              >
                Consultar inventario
                <ArrowRight className="size-3.5 text-muted-foreground" />
              </Link>
            )}
          </div>
        </section>
      </div>

      <div
        className={cn(
          'mt-4 grid gap-3',
          puedeVentas && puedeCompras ? 'lg:grid-cols-2' : 'lg:grid-cols-1',
        )}
      >
        {puedeVentas && (
        <section className="rounded-lg border border-border/60 bg-card">
          <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <Receipt className="size-4 text-primary" />
              <h2 className="text-[13px] font-semibold">Últimas ventas</h2>
            </div>
            <Link to="/admin/ventas" className="text-[11px] text-primary hover:underline">
              Ver todas
            </Link>
          </header>
          {recientes.ventas.length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] text-muted-foreground">
              Sin ventas registradas.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {recientes.ventas.map((venta) => (
                <li key={venta.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium">{venta.cliente}</p>
                    <p className="num text-[10px] text-muted-foreground">
                      #{venta.id} · {fechaCorta(venta.fecha)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="num text-[12px]">{formatearCOP(venta.total)}</span>
                    <Badge variant={varianteEstado(venta.estado)}>{venta.estado}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        )}

        {puedeCompras && (
        <section className="rounded-lg border border-border/60 bg-card">
          <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="size-4 text-primary" />
              <h2 className="text-[13px] font-semibold">Últimas compras</h2>
            </div>
            <Link to="/admin/compras" className="text-[11px] text-primary hover:underline">
              Ver todas
            </Link>
          </header>
          {recientes.compras.length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] text-muted-foreground">
              Sin compras registradas.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {recientes.compras.map((compra) => (
                <li key={compra.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium">{compra.proveedor}</p>
                    <p className="num text-[10px] text-muted-foreground">
                      #{compra.id} · {fechaCorta(compra.fecha)} · {compra.lineas} líneas
                    </p>
                  </div>
                  <span className="num text-[12px]">{formatearCOP(compra.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        )}
      </div>
    </div>
  );
}
