import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { anularVenta, ApiError, obtenerPerfil, obtenerVenta } from '@/lib/api';
import { formatearCOP } from '@/lib/dinero';

interface Props {
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  ventaId: number | null;
}

export function VentaDetalleDialog({ abierto, onAbiertoChange, ventaId }: Props) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['venta', ventaId],
    queryFn: () => obtenerVenta(ventaId!),
    enabled: abierto && ventaId !== null,
  });

  const { data: perfilData } = useQuery({
    queryKey: ['perfil'],
    queryFn: obtenerPerfil,
    staleTime: 60_000,
    enabled: abierto,
  });

  const venta = data?.data;
  const esAdministrador = perfilData?.usuario?.rol === 'Administrador';

  const anular = useMutation({
    mutationFn: (motivo: string) => anularVenta(ventaId!, motivo),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['venta', ventaId] });
      void queryClient.invalidateQueries({ queryKey: ['ventas'] });
      void queryClient.invalidateQueries({ queryKey: ['inventario'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    },
    onError: (fallo) => {
      setError(fallo instanceof ApiError ? fallo.message : 'No se pudo anular la venta.');
    },
  });

  function confirmarAnulacion() {
    const motivo = window.prompt(
      'Motivo de la anulación (opcional). Se devolverá el stock al inventario:',
    );
    if (motivo === null) return;
    anular.mutate(motivo);
  }

  return (
    <Dialog open={abierto} onOpenChange={onAbiertoChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogTitle>Venta #{ventaId ?? ''}</DialogTitle>
        <DialogDescription>
          {venta
            ? `${venta.cliente.nombre} ${venta.cliente.apellido ?? ''} · ${new Date(venta.emitidaEn).toLocaleDateString('es-CO')}`
            : 'Detalle de la venta.'}
        </DialogDescription>

        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, indice) => (
              <Skeleton key={indice} className="h-8 w-full" />
            ))}
          </div>
        )}

        {!isLoading && venta && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={venta.estado === 'ANULADA' ? 'neutral' : 'entry'}>
                {venta.estado}
              </Badge>
              {venta.anuladaEn && (
                <span className="text-[12px] text-muted-foreground">
                  Anulada el {new Date(venta.anuladaEn).toLocaleDateString('es-CO')}
                </span>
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
                  {venta.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <span className="font-medium">{item.producto}</span>
                        <span className="num block text-[11px] text-muted-foreground">{item.sku}</span>
                      </td>
                      <td className="num px-3 py-2 text-right">{item.cantidad}</td>
                      <td className="num px-3 py-2 text-right">{formatearCOP(item.precioUnitario)}</td>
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
                <span className="num">{formatearCOP(venta.subtotal)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Impuesto</span>
                <span className="num">{formatearCOP(venta.impuesto)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span className="num">{formatearCOP(venta.total)}</span>
              </div>
            </div>

            {venta.notas && (
              <p className="rounded-sm border border-border/60 px-3 py-2 text-[12px] text-muted-foreground">
                {venta.notas}
              </p>
            )}

            {venta.motivoAnulacion && (
              <p className="rounded-sm border border-destructive/25 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                Motivo de anulación: {venta.motivoAnulacion}
              </p>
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
          </>
        )}

        <div className="flex items-center justify-between gap-2">
          <div>
            {!isLoading && venta?.estado === 'CONFIRMADA' && esAdministrador && (
              <Button
                type="button"
                variant="outline"
                onClick={confirmarAnulacion}
                disabled={anular.isPending}
              >
                Anular venta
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
