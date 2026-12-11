import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { obtenerPerfil, obtenerReporteVentas } from '@/lib/api';
import { formatearCOP } from '@/lib/dinero';

function fechaLocal(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function mesAnterior(): { desde: string; hasta: string } {
  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const fin = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
  return { desde: fechaLocal(inicio), hasta: fechaLocal(fin) };
}

function descargarCsv(
  nombre: string,
  encabezados: string[],
  filas: Array<Array<string | number>>,
) {
  const escapar = (valor: string | number) => `"${String(valor).replace(/"/g, '""')}"`;
  const contenido = [encabezados, ...filas]
    .map((fila) => fila.map(escapar).join(','))
    .join('\r\n');
  const blob = new Blob([`\ufeff${contenido}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}

const HOY = fechaLocal(new Date());
const INICIO_MES = `${HOY.slice(0, 7)}-01`;

export function AdminReportesPage() {
  const [desde, setDesde] = useState(INICIO_MES);
  const [hasta, setHasta] = useState(HOY);
  const [rango, setRango] = useState({ desde: INICIO_MES, hasta: HOY });

  const perfilQuery = useQuery({
    queryKey: ['perfil'],
    queryFn: obtenerPerfil,
    staleTime: 60_000,
  });
  const esAdministrador = perfilQuery.data?.usuario?.rol === 'Administrador';

  const reporteQuery = useQuery({
    queryKey: ['reporte-ventas', rango],
    queryFn: () => obtenerReporteVentas(rango),
    enabled: esAdministrador,
  });

  if (perfilQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!esAdministrador) {
    return (
      <div className="mx-auto max-w-6xl">
        <div className="rounded-lg border border-border/60 bg-card px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            Los reportes con costos y márgenes son solo para Administradores.
          </p>
        </div>
      </div>
    );
  }

  const reporte = reporteQuery.data?.data;
  const maxDia = Math.max(
    ...(reporte?.porDia.map((dia) => Number(dia.total)) ?? [0]),
    1,
  );

  function aplicar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRango({ desde, hasta });
  }

  function exportarProductos() {
    if (!reporte) return;
    descargarCsv(
      `top-productos-${reporte.rango.desde}-${reporte.rango.hasta}.csv`,
      ['SKU', 'Producto', 'Categoría', 'Cantidad', 'Ventas', 'Costo', 'Margen'],
      reporte.topProductos.map((p) => [
        p.sku,
        p.producto,
        p.categoria,
        p.cantidad,
        p.total,
        p.costo,
        p.margen,
      ]),
    );
  }

  function exportarVendedores() {
    if (!reporte) return;
    descargarCsv(
      `vendedores-${reporte.rango.desde}-${reporte.rango.hasta}.csv`,
      ['Vendedor', 'Ventas', 'Total'],
      reporte.porVendedor.map((v) => [v.vendedor, v.cantidad, v.total]),
    );
  }

  function exportarCategorias() {
    if (!reporte) return;
    descargarCsv(
      `categorias-${reporte.rango.desde}-${reporte.rango.hasta}.csv`,
      ['Categoría', 'Unidades', 'Total'],
      reporte.porCategoria.map((c) => [c.categoria, c.cantidad, c.total]),
    );
  }

  function exportarClientes() {
    if (!reporte) return;
    descargarCsv(
      `clientes-${reporte.rango.desde}-${reporte.rango.hasta}.csv`,
      ['Cliente', 'Ventas', 'Total'],
      reporte.topClientes.map((c) => [c.cliente, c.cantidad, c.total]),
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Analítica</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tightest">Reportes</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Ventas confirmadas, margen real y desempeño por producto, cliente y vendedor.
          </p>
        </div>
      </div>

      <form
        onSubmit={aplicar}
        className="mt-5 flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
      >
        <div className="space-y-1">
          <Label htmlFor="reporte-desde" className="text-[10px] uppercase tracking-[0.12em]">
            Desde
          </Label>
          <Input
            id="reporte-desde"
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="h-9 w-[150px]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="reporte-hasta" className="text-[10px] uppercase tracking-[0.12em]">
            Hasta
          </Label>
          <Input
            id="reporte-hasta"
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="h-9 w-[150px]"
          />
        </div>
        <Button type="submit" variant="outline" size="sm">
          <Search className="size-3.5" />
          Aplicar
        </Button>
        <div className="ml-auto flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setDesde(INICIO_MES);
              setHasta(HOY);
              setRango({ desde: INICIO_MES, hasta: HOY });
            }}
          >
            Mes actual
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              const anterior = mesAnterior();
              setDesde(anterior.desde);
              setHasta(anterior.hasta);
              setRango(anterior);
            }}
          >
            Mes anterior
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              const anio = `${HOY.slice(0, 4)}-01-01`;
              setDesde(anio);
              setHasta(HOY);
              setRango({ desde: anio, hasta: HOY });
            }}
          >
            Año
          </Button>
        </div>
      </form>

      {reporteQuery.isLoading ? (
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, indice) => (
            <Skeleton key={indice} className="h-24 w-full" />
          ))}
        </div>
      ) : reporteQuery.isError || !reporte ? (
        <div className="mt-4 rounded-lg border border-border/60 bg-card px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">No fue posible calcular el reporte.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => void reporteQuery.refetch()}
          >
            Reintentar
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi etiqueta="Ventas" valor={formatearCOP(reporte.resumen.ventas)} detalle={`${reporte.resumen.cantidad} ventas`} />
            <Kpi etiqueta="Ticket promedio" valor={formatearCOP(reporte.resumen.ticketPromedio)} />
            <Kpi etiqueta="Costo de ventas" valor={formatearCOP(reporte.resumen.costo)} />
            <Kpi
              etiqueta="Margen bruto"
              valor={formatearCOP(reporte.resumen.margen)}
              detalle={`${reporte.resumen.margenPct}%`}
              destacado
            />
          </div>

          <section className="mt-4 rounded-lg border border-border/60 bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold">Ventas por día</h2>
              <span className="num text-[11px] text-muted-foreground">
                {reporte.rango.desde} — {reporte.rango.hasta}
              </span>
            </div>
            {reporte.porDia.length === 0 ? (
              <p className="py-10 text-center text-[12px] text-muted-foreground">
                Sin ventas en el periodo.
              </p>
            ) : (
              <div className="mt-4 flex h-40 items-end gap-1 overflow-x-auto">
                {reporte.porDia.map((dia) => (
                  <div
                    key={dia.fecha}
                    className="group flex min-w-[8px] flex-1 flex-col justify-end"
                    title={`${dia.fecha}: ${formatearCOP(dia.total)} (${dia.cantidad} ventas)`}
                  >
                    <div
                      className="w-full rounded-t bg-primary/70 transition-colors group-hover:bg-primary"
                      style={{ height: `${Math.max((Number(dia.total) / maxDia) * 100, 2)}%` }}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="mt-4 rounded-lg border border-border/60 bg-card">
            <CabeceraTabla
              titulo="Top productos"
              descripcion="Ordenados por ventas del periodo."
              onExportar={exportarProductos}
            />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[12px]">
                <thead className="border-y border-border/60 bg-secondary/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Producto</th>
                    <th className="px-3 py-2 font-medium">Categoría</th>
                    <th className="px-3 py-2 text-right font-medium">Cant.</th>
                    <th className="px-3 py-2 text-right font-medium">Ventas</th>
                    <th className="px-3 py-2 text-right font-medium">Costo</th>
                    <th className="px-3 py-2 text-right font-medium">Margen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {reporte.topProductos.map((producto) => (
                    <tr key={producto.productoId} className="hover:bg-secondary/30">
                      <td className="px-3 py-2">
                        <span className="font-medium">{producto.producto}</span>
                        <span className="num block text-[10px] text-muted-foreground">
                          {producto.sku}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{producto.categoria}</td>
                      <td className="num px-3 py-2 text-right">{producto.cantidad}</td>
                      <td className="num px-3 py-2 text-right">{formatearCOP(producto.total)}</td>
                      <td className="num px-3 py-2 text-right text-muted-foreground">
                        {formatearCOP(producto.costo)}
                      </td>
                      <td className="num px-3 py-2 text-right font-medium">
                        {formatearCOP(producto.margen)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {reporte.topProductos.length === 0 && (
                <p className="px-4 py-10 text-center text-[12px] text-muted-foreground">
                  Sin productos vendidos en el periodo.
                </p>
              )}
            </div>
          </section>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <TablaSimple
              titulo="Vendedores"
              encabezado="Vendedor"
              filas={reporte.porVendedor.map((v) => ({
                nombre: v.vendedor,
                cantidad: v.cantidad,
                total: v.total,
              }))}
              onExportar={exportarVendedores}
            />
            <TablaSimple
              titulo="Categorías"
              encabezado="Categoría"
              filas={reporte.porCategoria.map((c) => ({
                nombre: c.categoria,
                cantidad: c.cantidad,
                total: c.total,
              }))}
              onExportar={exportarCategorias}
            />
            <TablaSimple
              titulo="Clientes"
              encabezado="Cliente"
              filas={reporte.topClientes.map((c) => ({
                nombre: c.cliente,
                cantidad: c.cantidad,
                total: c.total,
              }))}
              onExportar={exportarClientes}
            />
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({
  etiqueta,
  valor,
  detalle,
  destacado,
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
  destacado?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card p-4">
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{etiqueta}</p>
      <p
        className={`num mt-2 text-lg font-bold ${destacado ? 'text-primary' : 'text-foreground'}`}
      >
        {valor}
      </p>
      {detalle && <p className="mt-1 text-[11px] text-muted-foreground">{detalle}</p>}
    </div>
  );
}

function CabeceraTabla({
  titulo,
  descripcion,
  onExportar,
}: {
  titulo: string;
  descripcion?: string;
  onExportar: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 p-4">
      <div>
        <h2 className="text-[13px] font-semibold">{titulo}</h2>
        {descripcion && <p className="text-[11px] text-muted-foreground">{descripcion}</p>}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onExportar}>
        <Download className="size-3.5" />
        CSV
      </Button>
    </div>
  );
}

function TablaSimple({
  titulo,
  encabezado,
  filas,
  onExportar,
}: {
  titulo: string;
  encabezado: string;
  filas: Array<{ nombre: string; cantidad: number; total: string }>;
  onExportar: () => void;
}) {
  return (
    <section className="rounded-lg border border-border/60 bg-card">
      <CabeceraTabla titulo={titulo} onExportar={onExportar} />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead className="border-y border-border/60 bg-secondary/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">{encabezado}</th>
              <th className="px-3 py-2 text-right font-medium">Ventas</th>
              <th className="px-3 py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {filas.map((fila) => (
              <tr key={fila.nombre} className="hover:bg-secondary/30">
                <td className="px-3 py-2">{fila.nombre}</td>
                <td className="num px-3 py-2 text-right">{fila.cantidad}</td>
                <td className="num px-3 py-2 text-right font-medium">
                  {formatearCOP(fila.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filas.length === 0 && (
          <p className="px-4 py-8 text-center text-[12px] text-muted-foreground">
            Sin datos en el periodo.
          </p>
        )}
      </div>
    </section>
  );
}
