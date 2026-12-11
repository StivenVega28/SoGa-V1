import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { anularCotizacion, ApiError, obtenerCotizacion, venderCotizacion } from '@/lib/api';
import { formatearCOP } from '@/lib/dinero';
import type { CotizacionDetalle, EstadoCotizacion } from '@/lib/types';

interface Props {
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  cotizacionId: number | null;
  onCambio: () => void;
  onEditar: (cotizacion: CotizacionDetalle) => void;
}

const VARIANTE_ESTADO: Record<EstadoCotizacion, 'entry' | 'warning' | 'neutral'> = {
  PENDIENTE: 'warning',
  VENDIDA: 'entry',
  ANULADA: 'neutral',
  VENCIDA: 'warning',
};

export function CotizacionDetalleDialog({
  abierto,
  onAbiertoChange,
  cotizacionId,
  onCambio,
  onEditar,
}: Props) {
  const queryClient = useQueryClient();
  const [confirmandoVenta, setConfirmandoVenta] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['cotizacion', cotizacionId],
    queryFn: () => obtenerCotizacion(cotizacionId!),
    enabled: abierto && cotizacionId !== null,
  });

  const cotizacion = data?.data;

  useEffect(() => {
    setConfirmandoVenta(false);
    setError(null);
  }, [cotizacionId, abierto]);

  function refrescar() {
    void queryClient.invalidateQueries({ queryKey: ['cotizacion', cotizacionId] });
    void queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    void queryClient.invalidateQueries({ queryKey: ['ventas'] });
    void queryClient.invalidateQueries({ queryKey: ['inventario'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    onCambio();
  }

  const vender = useMutation({
    mutationFn: () => venderCotizacion(cotizacionId!),
    onSuccess: () => {
      setConfirmandoVenta(false);
      refrescar();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'No fue posible registrar la venta.');
    },
  });

  const anular = useMutation({
    mutationFn: () => anularCotizacion(cotizacionId!),
    onSuccess: () => refrescar(),
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'No fue posible anular la cotización.');
    },
  });

  return (
    <Dialog open={abierto} onOpenChange={onAbiertoChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogTitle>Cotización #{cotizacionId ?? ''}</DialogTitle>
        <DialogDescription>
          {cotizacion
            ? `${cotizacion.cliente.nombre} ${cotizacion.cliente.apellido ?? ''} · ${new Date(cotizacion.emitidaEn).toLocaleDateString('es-CO')}`
            : 'Detalle de la cotización.'}
        </DialogDescription>

        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, indice) => (
              <Skeleton key={indice} className="h-8 w-full" />
            ))}
          </div>
        )}

        {!isLoading && cotizacion && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
              <Badge variant={VARIANTE_ESTADO[cotizacion.estado]}>{cotizacion.estado}</Badge>
              <span>
                Emitida el {new Date(cotizacion.emitidaEn).toLocaleDateString('es-CO')}
              </span>
              {cotizacion.validaHasta && (
                <span>
                  · Válida hasta{' '}
                  {new Date(cotizacion.validaHasta).toLocaleDateString('es-CO')}
                </span>
              )}
              {cotizacion.ventaId && (
                <span className="font-medium text-foreground">· Venta #{cotizacion.ventaId}</span>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-border/60">
              <table className="w-full min-w-[520px] text-left text-[12px]">
                <thead className="border-b border-border/60 bg-secondary/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Producto</th>
                    <th className="px-3 py-2 text-right font-medium">Cantidad</th>
                    <th className="px-3 py-2 text-right font-medium">Precio unit.</th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {cotizacion.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <span className="font-medium">{item.producto}</span>
                        <span className="num block text-[11px] text-muted-foreground">
                          {item.sku}
                        </span>
                      </td>
                      <td className="num px-3 py-2 text-right">{item.cantidad}</td>
                      <td className="num px-3 py-2 text-right">
                        {formatearCOP(item.precioUnitario)}
                      </td>
                      <td className="num px-3 py-2 text-right font-medium">
                        {formatearCOP(item.totalLinea)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1 rounded-md border border-border/60 bg-secondary/40 px-3 py-2 text-[12px]">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="num">{formatearCOP(cotizacion.subtotal)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Impuesto</span>
                <span className="num">{formatearCOP(cotizacion.impuesto)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span className="num">{formatearCOP(cotizacion.total)}</span>
              </div>
            </div>

            {cotizacion.notas && (
              <p className="rounded-sm border border-border/60 px-3 py-2 text-[12px] text-muted-foreground">
                {cotizacion.notas}
              </p>
            )}

            {cotizacion.estado === 'PENDIENTE' && (
              <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-700 dark:text-amber-300">
                Esta cotización aún no descuenta inventario.
                {confirmandoVenta
                  ? ' Al confirmar se crea la venta y se descuenta el stock.'
                  : ''}
              </div>
            )}

            {cotizacion.estado === 'VENCIDA' && (
              <div className="rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                Esta cotización venció y ya no puede venderse. Crea una nueva con la fecha
                actualizada o anula esta.
              </div>
            )}

            {error && (
              <p
                role="alert"
                aria-live="polite"
                className="rounded-sm border border-destructive/25 bg-destructive/10 px-3 py-2 text-[12px] text-destructive"
              >
                {error}
              </p>
            )}

            {cotizacion.estado === 'PENDIENTE' && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                {confirmandoVenta ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setConfirmandoVenta(false)}
                      disabled={vender.isPending}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      onClick={() => vender.mutate()}
                      disabled={vender.isPending}
                    >
                      {vender.isPending && <Loader2 className="size-4 animate-spin" />}
                      Confirmar venta
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onEditar(cotizacion)}
                      disabled={vender.isPending || anular.isPending}
                    >
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const confirma = window.confirm(
                          `¿Anular la cotización #${cotizacionId}?\n\nNo se tocará el inventario.`,
                        );
                        if (confirma) anular.mutate();
                      }}
                      disabled={anular.isPending}
                    >
                      {anular.isPending && <Loader2 className="size-4 animate-spin" />}
                      Anular
                    </Button>
                    <Button type="button" onClick={() => setConfirmandoVenta(true)}>
                      Marcar como vendida
                    </Button>
                  </>
                )}
              </div>
            )}
          </>
        )}

        <div className="flex items-center justify-between gap-2">
          <div>
            {!isLoading && cotizacion && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  window.open(`/api/cotizaciones/${cotizacionId}/html`, '_blank', 'noopener')
                }
              >
                Imprimir / PDF
              </Button>
            )}
          </div>
          <Button type="button" variant="outline" onClick={() => onAbiertoChange(false)}>
            Cerrar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
