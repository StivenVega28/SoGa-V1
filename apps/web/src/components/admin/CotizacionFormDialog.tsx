import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  actualizarCotizacion,
  ApiError,
  crearCotizacion,
  listarClientes,
  listarOpcionesVenta,
} from '@/lib/api';
import { formatearCOP, totalLineas } from '@/lib/dinero';
import type { CotizacionDetalle, OpcionVenta } from '@/lib/types';

interface Props {
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  onGuardado: () => void;
  cotizacion?: CotizacionDetalle | null;
}

interface Linea {
  productoId: string;
  cantidad: string;
  precioUnitario: string;
}

const LINEA_VACIA: Linea = { productoId: '', cantidad: '', precioUnitario: '' };

const CLASE_SELECT =
  'h-9 w-full rounded-md border border-input bg-background px-2 text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60';

function fechaLocal(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function sumarDias(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T12:00:00`);
  base.setDate(base.getDate() + dias);
  return fechaLocal(base);
}

function fechaParaInput(valor: string | null): string {
  if (!valor) return '';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '';
  return fechaLocal(fecha);
}

export function CotizacionFormDialog({
  abierto,
  onAbiertoChange,
  onGuardado,
  cotizacion = null,
}: Props) {
  const [clienteId, setClienteId] = useState('');
  const [emitidaEn, setEmitidaEn] = useState(fechaLocal(new Date()));
  const [validaHasta, setValidaHasta] = useState(sumarDias(fechaLocal(new Date()), 15));
  const [notas, setNotas] = useState('');
  const [items, setItems] = useState<Linea[]>([{ ...LINEA_VACIA }]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const { data: clientesData } = useQuery({
    queryKey: ['clientes', 'opciones'],
    queryFn: () => listarClientes({ porPagina: 100 }),
    enabled: abierto,
  });
  const { data: productosData } = useQuery({
    queryKey: ['opciones-venta'],
    queryFn: () => listarOpcionesVenta(),
    enabled: abierto,
    staleTime: 30_000,
  });

  const clientes = clientesData?.data ?? [];
  const productos = productosData?.data ?? [];

  useEffect(() => {
    if (!abierto) return;
    setError(null);

    if (cotizacion) {
      setClienteId(String(cotizacion.cliente.id));
      setEmitidaEn(fechaParaInput(cotizacion.emitidaEn));
      setValidaHasta(fechaParaInput(cotizacion.validaHasta));
      setNotas(cotizacion.notas ?? '');
      setItems(
        cotizacion.items.map((item) => ({
          productoId: String(item.productoId),
          cantidad: String(item.cantidad),
          precioUnitario: item.precioUnitario,
        })),
      );
      return;
    }

    const hoy = fechaLocal(new Date());
    setClienteId('');
    setEmitidaEn(hoy);
    setValidaHasta(sumarDias(hoy, 15));
    setNotas('');
    setItems([{ ...LINEA_VACIA }]);
  }, [abierto, cotizacion]);

  function actualizarLinea(indice: number, campo: keyof Linea, valor: string) {
    setItems((prev) =>
      prev.map((linea, i) => (i === indice ? { ...linea, [campo]: valor } : linea)),
    );
  }

  function alSeleccionarProducto(indice: number, productoId: string, lista: OpcionVenta[]) {
    const producto = lista.find((item) => String(item.id) === productoId);
    setItems((prev) =>
      prev.map((linea, i) => {
        if (i !== indice) return linea;
        return {
          ...linea,
          productoId,
          precioUnitario: linea.precioUnitario || (producto ? producto.precio : ''),
        };
      }),
    );
  }

  function agregarLinea() {
    setItems((prev) => [...prev, { ...LINEA_VACIA }]);
  }

  function quitarLinea(indice: number) {
    setItems((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== indice)));
  }

  const total = totalLineas(
    items.map((linea) => ({ cantidad: linea.cantidad, monto: linea.precioUnitario })),
  );

  function productoDe(productoId: string): OpcionVenta | undefined {
    return productos.find((item) => String(item.id) === productoId);
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!clienteId) {
      setError('Selecciona un cliente.');
      return;
    }
    if (!emitidaEn) {
      setError('Selecciona la fecha de la cotización.');
      return;
    }
    if (validaHasta && validaHasta < emitidaEn) {
      setError('La fecha de validez no puede ser anterior a la fecha de emisión.');
      return;
    }

    const lineasValidas = items.filter(
      (linea) => linea.productoId || linea.cantidad || linea.precioUnitario,
    );
    if (lineasValidas.length === 0) {
      setError('Agrega al menos una línea de producto.');
      return;
    }
    for (const linea of lineasValidas) {
      if (!linea.productoId) {
        setError('Cada línea debe tener un producto seleccionado.');
        return;
      }
      const cantidad = parseInt(linea.cantidad, 10);
      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        setError('La cantidad de cada línea debe ser un entero mayor a cero.');
        return;
      }
      if (!/^\d{1,10}(\.\d{1,2})?$/.test(linea.precioUnitario)) {
        setError('El precio unitario debe ser un decimal válido.');
        return;
      }
    }

    setGuardando(true);
    try {
      const payload = {
        clienteId: Number(clienteId),
        emitidaEn,
        validaHasta: validaHasta || undefined,
        notas: notas.trim() || undefined,
        items: lineasValidas.map((linea) => ({
          productoId: Number(linea.productoId),
          cantidad: parseInt(linea.cantidad, 10),
          precioUnitario: linea.precioUnitario,
        })),
      };

      if (cotizacion) {
        await actualizarCotizacion(cotizacion.id, payload);
      } else {
        await crearCotizacion(payload);
      }

      onGuardado();
      onAbiertoChange(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible guardar la cotización.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={onAbiertoChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogTitle>{cotizacion ? 'Editar cotización' : 'Nueva cotización'}</DialogTitle>
        <DialogDescription>
          {cotizacion
            ? 'Actualiza los datos mientras la cotización siga pendiente. Los totales se recalculan en el servidor.'
            : 'Queda en estado '}
          {!cotizacion && <strong>pendiente</strong>}
          {!cotizacion &&
            ' y no descuenta inventario. El stock se descuenta cuando la marcas como vendida.'}
        </DialogDescription>

        <form onSubmit={guardar} className="mt-2 space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="cotizacion-cliente">Cliente *</Label>
              <select
                id="cotizacion-cliente"
                className={CLASE_SELECT}
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
                required
              >
                <option value="">Selecciona un cliente</option>
                {clientes.map((cliente) => (
                  <option key={cliente.id} value={cliente.id}>
                    {cliente.nombre} {cliente.apellido ?? ''} · {cliente.nit}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cotizacion-fecha">Fecha de emisión *</Label>
              <Input
                id="cotizacion-fecha"
                type="date"
                value={emitidaEn}
                onChange={(e) => setEmitidaEn(e.target.value)}
                className="h-9"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cotizacion-validez">Válida hasta</Label>
              <Input
                id="cotizacion-validez"
                type="date"
                value={validaHasta}
                onChange={(e) => setValidaHasta(e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                Líneas de producto
              </span>
              <Button type="button" variant="outline" size="sm" onClick={agregarLinea}>
                <Plus className="size-3.5" />
                Agregar línea
              </Button>
            </div>

            {items.map((linea, indice) => {
              const producto = productoDe(linea.productoId);
              const cantidad = parseInt(linea.cantidad, 10) || 0;
              const superaStock = producto ? cantidad > producto.stock : false;
              return (
                <div
                  key={indice}
                  className="grid grid-cols-1 items-end gap-2 rounded-md border border-border/60 p-2 sm:grid-cols-[1fr_90px_130px_auto]"
                >
                  <div className="space-y-1">
                    <Label className="text-[11px]">Producto</Label>
                    <select
                      className={CLASE_SELECT}
                      value={linea.productoId}
                      onChange={(e) => alSeleccionarProducto(indice, e.target.value, productos)}
                    >
                      <option value="">Selecciona…</option>
                      {productos.map((opcion) => (
                        <option key={opcion.id} value={opcion.id}>
                          {opcion.sku} · {opcion.nombre} ({opcion.stock} disp.)
                        </option>
                      ))}
                    </select>
                    {superaStock && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        Stock actual: {producto?.stock ?? 0}. La cotización no reserva inventario.
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Cantidad</Label>
                    <Input
                      type="number"
                      min={1}
                      value={linea.cantidad}
                      onChange={(e) => actualizarLinea(indice, 'cantidad', e.target.value)}
                      className="h-9"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Precio unitario</Label>
                    <Input
                      inputMode="decimal"
                      value={linea.precioUnitario}
                      onChange={(e) => actualizarLinea(indice, 'precioUnitario', e.target.value)}
                      placeholder="0.00"
                      className="h-9"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Quitar línea"
                    onClick={() => quitarLinea(indice)}
                    disabled={items.length === 1}
                    className="size-9"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cotizacion-notas">Notas</Label>
            <textarea
              id="cotizacion-notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Condiciones, tiempo de entrega, observaciones…"
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="flex items-center justify-between rounded-md border border-border/60 bg-secondary/40 px-3 py-2">
            <span className="text-[12px] text-muted-foreground">Total cotizado</span>
            <span className="num text-sm font-semibold">{formatearCOP(total)}</span>
          </div>

          {error && (
            <p
              role="alert"
              aria-live="polite"
              className="rounded-sm border border-destructive/25 bg-destructive/10 px-3 py-2 text-[12px] text-destructive"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onAbiertoChange(false)}
              disabled={guardando}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando && <Loader2 className="size-4 animate-spin" />}
              {cotizacion ? 'Guardar cambios' : 'Guardar cotización'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
