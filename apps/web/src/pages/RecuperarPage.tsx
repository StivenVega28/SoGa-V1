import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/landing/ThemeToggle';
import { ApiError, solicitarRecuperacion } from '@/lib/api';

export function RecuperarPage() {
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!correo.trim()) {
      setError('Ingresa tu correo.');
      return;
    }

    setEnviando(true);
    try {
      await solicitarRecuperacion(correo.trim());
      setEnviado(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setError('Demasiadas solicitudes. Espera un minuto e inténtalo de nuevo.');
      } else {
        setError(err instanceof Error ? err.message : 'No fue posible enviar el correo.');
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Volver al inicio de sesión
        </Link>

        <div className="mt-8">
          <p className="eyebrow">Recuperar acceso</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tightest">Restablece tu contraseña</h1>
          <p className="mt-2 text-[13px] text-muted-foreground">
            Te enviaremos un enlace válido por una hora al correo de tu cuenta.
          </p>
        </div>

        {enviado ? (
          <div className="mt-6 rounded-lg border border-primary/25 bg-primary/5 p-4">
            <p className="flex items-center gap-2 text-[13px] font-medium text-foreground">
              <Mail className="size-4 text-primary" />
              Revisa tu correo
            </p>
            <p className="mt-2 text-[12px] text-muted-foreground">
              Si <span className="font-medium">{correo}</span> está registrado, recibirás un enlace
              para crear una contraseña nueva. Revisa también la carpeta de spam.
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="recuperar-correo">Correo</Label>
              <Input
                id="recuperar-correo"
                type="email"
                autoComplete="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="tu-correo@soga.com"
                className="h-10"
                required
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-sm border border-destructive/25 bg-destructive/10 px-3 py-2 text-[12px] text-destructive"
              >
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando && <Loader2 className="size-4 animate-spin" />}
              Enviar enlace
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
