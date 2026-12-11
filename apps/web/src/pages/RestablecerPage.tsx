import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/landing/ThemeToggle';
import { ApiError, restablecerContrasenaConToken } from '@/lib/api';

export function RestablecerPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';

  const [contrasena, setContrasena] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (contrasena.length < 10) {
      setError('La contraseña debe tener al menos 10 caracteres.');
      return;
    }
    if (contrasena !== confirmar) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setEnviando(true);
    try {
      await restablecerContrasenaConToken(token, contrasena);
      setListo(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError('El enlace no es válido o ya expiró. Solicita uno nuevo.');
      } else {
        setError(err instanceof Error ? err.message : 'No fue posible cambiar la contraseña.');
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
          <p className="eyebrow">Nueva contraseña</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tightest">Crea tu contraseña</h1>
          <p className="mt-2 text-[13px] text-muted-foreground">
            Usa al menos 10 caracteres. La sesión anterior seguirá activa hasta que cierres sesión.
          </p>
        </div>

        {!token ? (
          <div className="mt-6 rounded-lg border border-destructive/25 bg-destructive/10 p-4 text-[13px] text-destructive">
            El enlace no incluye un token válido.{' '}
            <Link to="/recuperar" className="font-medium underline">
              Solicita uno nuevo
            </Link>
            .
          </div>
        ) : listo ? (
          <div className="mt-6 rounded-lg border border-primary/25 bg-primary/5 p-4">
            <p className="flex items-center gap-2 text-[13px] font-medium">
              <CheckCircle2 className="size-4 text-primary" />
              Contraseña actualizada
            </p>
            <p className="mt-2 text-[12px] text-muted-foreground">
              Ya puedes iniciar sesión con tu nueva contraseña.
            </p>
            <Button asChild className="mt-4 w-full">
              <Link to="/login">Ir a iniciar sesión</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="nueva-contrasena">Nueva contraseña</Label>
              <Input
                id="nueva-contrasena"
                type="password"
                autoComplete="new-password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                className="h-10"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirmar-contrasena">Confirmar contraseña</Label>
              <Input
                id="confirmar-contrasena"
                type="password"
                autoComplete="new-password"
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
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
              Guardar contraseña
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
