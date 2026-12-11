import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { anularCompra, ApiError, obtenerCompra, obtenerPerfil } from '@/lib/api';
import { formatearCOP } from '@/lib/dinero';

interface Props {
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  compraId: number | null;
}

export function CompraDetalleDialog({ abierto, onAbiertoChange, compraId }: Props) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['compra', compraId],
    queryFn: () => obtenerCompra(compraId!),
    enabled: abierto && compraId !== null,
  });

  const { data: perfilData } = useQuery({
    queryKey: ['perfil'],
    queryFn: obtenerPerfil,
    staleTime: 60_000,
    enabled: abierto,
  });

  const compra = data?.data;
  const esAdministrador = perfilData?.usuario?.rol === 'Administrador';

  const anular = useMutation({
    mutationFn: (motivo: string) => anularCompra(compraId!, motivo),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['compra', compraId] });
      void queryClient.invalidateQueries({ queryKey: ['compras'] });
      void queryClient.invalidateQueries({ queryKey: ['inventario'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (fallo) => {
      setError(fallo instanceof ApiError ? fallo.message : 'No se pudo anular la compra.');
    },
  });

  function confirmarAnulacion() {
    const motivo = window.prompt(
      'Motivo de la anulación (opcional). Se retirará del inventario lo que ingresó esta compra:',
    );
    if (motivo === null) return;
    anular.mutate(motivo);
  }

  return (
    <Dialog open={abierto} onOpenChange={onAbiertoChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogTitle>Compra #{compraId ?? ''}</DialogTitle>
        <DialogDescription>
          {compra
            ? `${compra.proveedor.nombre} · ${new Date(compra.compradoEn).toLocaleDateString('es-CO')}`
            : 'Detalle de la compra.'}
        </DialogDescription>

        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, indice) => (
              <Skeleton key={indice} className="h-8 w-full" />
            ))}
          </div>
        )}

        {!isLoading && compra && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={compra.anuladaEn ? 'neutral' : 'entry'}>
                {compra.anuladaEn ? 'ANULADA' : 'RECIBIDA'}
              </Badge>
              {compra.anuladaEn && (
                <span className="text-[12px] text-muted-foreground">
                  Anulada el {new Date(compra.anuladaEn).toLocaleDateString('es-CO')}
                </span>
              )}
            </div>
            <div className="overflow-x-auto rounded-lg border border-border/60">
              <table className="w-full min-w-[520px] text-left text-[12px]">
                <thead className="border-b border-border/60 bg-secondary/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Producto</th>
                    <th className="px-3 py-2 text-right font-medium">Cantidad</th>
                    <th className="px-3 py-2 text-right font-medium">Costo unit.</th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {compra.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <span className="font-medium">{item.producto}</span>
                        <span className="num block text-[11px] text-muted-foreground">{item.sku}</span>
                      </td>
                      <td className="num px-3 py-2 text-right">{item.cantidad}</td>
                      <td className="num px-3 py-2 text-right">{formatearCOP(item.costoUnitario)}</td>
                      <td className="num px-3 py-2 text-right font-medium">
                        {formatearCOP(item.totalLinea)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border/60 bg-secondary/40 px-3 py-2">
              <span className="text-[12px] text-muted-foreground">Total</span>
              <span className="num text-sm font-semibold">{formatearCOP(compra.total)}</span>
            </div>

            {compra.motivoAnulacion && (
              <p className="rounded-sm border border-destructive/25 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                Motivo de anulación: {compra.motivoAnulacion}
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
            {!isLoading && compra && !compra.anuladaEn && esAdministrador && (
              <Button
                type="button"
                variant="outline"
                onClick={confirmarAnulacion}
                disabled={anular.isPending}
              >
                Anular compra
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
