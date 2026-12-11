import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Eye, Mail, Plus, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { CotizacionDetalleDialog } from '@/components/admin/CotizacionDetalleDialog';
import { CotizacionFormDialog } from '@/components/admin/CotizacionFormDialog';
import {
  ApiError,
  enviarRecordatorios,
  listarCotizaciones,
  obtenerPerfil,
  venderCotizacion,
} from '@/lib/api';
import { formatearCOP } from '@/lib/dinero';
import { tienePermiso } from '@/lib/permisos';
import type { CotizacionDetalle, EstadoCotizacion } from '@/lib/types';

const POR_PAGINA = 10;

const VARIANTE_ESTADO: Record<EstadoCotizacion, 'entry' | 'warning' | 'neutral'> = {
  PENDIENTE: 'warning',
  VENDIDA: 'entry',
  ANULADA: 'neutral',
  VENCIDA: 'warning',
};

const CLASE_SELECT =
  'h-9 w-full rounded-md border border-input bg-background px-2 text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function AdminCotizacionesPage() {
  const queryClient = useQueryClient();

  const [buscar, setBuscar] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [pagina, setPagina] = useState(1);

  const [formAbierto, setFormAbierto] = useState(false);
  const [cotizacionEditar, setCotizacionEditar] = useState<CotizacionDetalle | null>(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const [detalleId, setDetalleId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: perfilData } = useQuery({
    queryKey: ['perfil'],
    queryFn: obtenerPerfil,
    staleTime: 60_000,
  });
  const autorizado = tienePermiso(perfilData?.usuario?.permisos, 'cotizaciones');
  const esAdministrador = perfilData?.usuario?.rol === 'Administrador';

  const filtros = {
    buscar: busqueda || undefined,
    estado: estado || undefined,
    pagina,
    porPagina: POR_PAGINA,
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['cotizaciones', filtros],
    queryFn: () => listarCotizaciones(filtros),
    enabled: autorizado,
  });

  const cotizaciones = data?.data ?? [];
  const meta = data?.meta;

  function refrescar() {
    void queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    void queryClient.invalidateQueries({ queryKey: ['ventas'] });
    void queryClient.invalidateQueries({ queryKey: ['inventario'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const vender = useMutation({
    mutationFn: (id: number) => venderCotizacion(id),
    onSuccess: refrescar,
    onError: (err) => {
      window.alert(err instanceof ApiError ? err.message : 'No fue posible vender la cotización.');
    },
  });

  const recordatorios = useMutation({
    mutationFn: enviarRecordatorios,
    onSuccess: (respuesta) => {
      const { enviados, omitidos, errores, dias } = respuesta.data;
      window.alert(
        `Recordatorios (${dias} días antes): ${enviados} enviados, ${omitidos} omitidos, ${errores} errores.`,
      );
    },
    onError: (err) => {
      window.alert(
        err instanceof ApiError ? err.message : 'No fue posible enviar los recordatorios.',
      );
    },
  });

  function verDetalle(id: number) {
    setDetalleId(id);
    setDetalleAbierto(true);
  }

  function venderRapido(id: number) {
    const confirma = window.confirm(
      `¿Marcar la cotización #${id} como vendida?\n\nSe creará la venta y se descontará el stock.`,
    );
    if (!confirma) return;
    setError(null);
    vender.mutate(id);
  }

  if (perfilData && !autorizado) {
    return (
      <div className="mx-auto max-w-6xl">
        <div className="rounded-lg border border-border/60 bg-card px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            Tu rol no tiene permiso para ver cotizaciones.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Comercial</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tightest">Cotizaciones</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Quedan pendientes sin tocar el inventario. El stock se descuenta al marcarlas como
            vendidas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {esAdministrador && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => recordatorios.mutate()}
              disabled={recordatorios.isPending}
              title="Envía recordatorios a las cotizaciones pendientes que vencen pronto"
            >
              <Mail className="size-4" />
              {recordatorios.isPending ? 'Enviando…' : 'Recordatorios'}
            </Button>
          )}
          <Button
            onClick={() => {
              setCotizacionEditar(null);
              setFormAbierto(true);
            }}
            size="sm"
          >
            <Plus className="size-4" />
            Nueva cotización
          </Button>
        </div>
      </div>

      <form
        className="mt-5 flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
        onSubmit={(event) => {
          event.preventDefault();
          setPagina(1);
          setBusqueda(buscar.trim());
        }}
      >
        <div className="min-w-[220px] flex-1 space-y-1">
          <label className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            Buscar
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Cliente, NIT o nota"
              maxLength={100}
              className="h-9 pl-8"
            />
          </div>
        </div>
        <div className="w-[160px] space-y-1">
          <label className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            Estado
          </label>
          <select
            className={CLASE_SELECT}
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todas</option>
            <option value="PENDIENTE">Pendientes</option>
            <option value="VENDIDA">Vendidas</option>
            <option value="ANULADA">Anuladas</option>
            <option value="VENCIDA">Vencidas</option>
          </select>
        </div>
        <Button type="submit" variant="outline" size="sm">
          Buscar
        </Button>
      </form>

      <div className="mt-4 overflow-hidden rounded-lg border border-border/60 bg-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[12px]">
            <thead className="border-b border-border/60 bg-secondary/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 font-medium">#</th>
                <th className="px-3 py-2.5 font-medium">Fecha</th>
                <th className="px-3 py-2.5 font-medium">Cliente</th>
                <th className="px-3 py-2.5 font-medium">Válida hasta</th>
                <th className="px-3 py-2.5 text-center font-medium">Ítems</th>
                <th className="px-3 py-2.5 text-center font-medium">Estado</th>
                <th className="px-3 py-2.5 text-right font-medium">Total</th>
                <th className="px-3 py-2.5 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading &&
                Array.from({ length: 5 }).map((_, indice) => (
                  <tr key={indice}>
                    <td colSpan={8} className="px-3 py-3">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))}

              {!isLoading &&
                cotizaciones.map((cotizacion) => (
                  <tr key={cotizacion.id} className="transition-colors hover:bg-secondary/30">
                    <td className="num px-3 py-2.5 text-muted-foreground">#{cotizacion.id}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {new Date(cotizacion.emitidaEn).toLocaleDateString('es-CO')}
                    </td>
                    <td className="px-3 py-2.5 font-medium">
                      {cotizacion.cliente.nombre} {cotizacion.cliente.apellido ?? ''}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {cotizacion.validaHasta
                        ? new Date(cotizacion.validaHasta).toLocaleDateString('es-CO')
                        : '—'}
                    </td>
                    <td className="num px-3 py-2.5 text-center">{cotizacion.items}</td>
                    <td className="px-3 py-2.5 text-center">
                      <Badge variant={VARIANTE_ESTADO[cotizacion.estado]}>
                        {cotizacion.estado}
                      </Badge>
                    </td>
                    <td className="num px-3 py-2.5 text-right font-medium">
                      {formatearCOP(cotizacion.total)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Ver cotización ${cotizacion.id}`}
                          onClick={() => verDetalle(cotizacion.id)}
                        >
                          <Eye className="size-3.5" />
                        </Button>
                        {cotizacion.estado === 'PENDIENTE' && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Marcar cotización ${cotizacion.id} como vendida`}
                            onClick={() => venderRapido(cotizacion.id)}
                            disabled={vender.isPending}
                          >
                            <Check className="size-3.5 text-emerald-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {!isLoading && cotizaciones.length === 0 && (
          <div className="px-6 py-16 text-center">
            <p className="text-sm text-muted-foreground">
              {isError
                ? 'No fue posible cargar las cotizaciones.'
                : 'No hay cotizaciones registradas.'}
            </p>
            {isError && (
              <Button variant="outline" size="sm" className="mt-4" onClick={() => void refetch()}>
                Reintentar
              </Button>
            )}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-3 rounded-sm border border-destructive/25 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
          {error}
        </p>
      )}

      {meta && meta.total > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="num">
            {meta.total} cotización{meta.total === 1 ? '' : 'es'} · página {meta.pagina} de{' '}
            {meta.paginas}
          </span>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={meta.pagina <= 1}
              onClick={() => setPagina((valor) => Math.max(1, valor - 1))}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={meta.pagina >= meta.paginas}
              onClick={() => setPagina((valor) => Math.min(meta.paginas, valor + 1))}
            >
              Siguiente
            </Button>
          </div>
        </div>
      )}

      <CotizacionFormDialog
        abierto={formAbierto}
        cotizacion={cotizacionEditar}
        onAbiertoChange={(abierto) => {
          setFormAbierto(abierto);
          if (!abierto) setCotizacionEditar(null);
        }}
        onGuardado={refrescar}
      />
      <CotizacionDetalleDialog
        abierto={detalleAbierto}
        onAbiertoChange={setDetalleAbierto}
        cotizacionId={detalleId}
        onCambio={refrescar}
        onEditar={(cotizacion) => {
          setDetalleAbierto(false);
          setCotizacionEditar(cotizacion);
          setFormAbierto(true);
        }}
      />
    </div>
  );
}
