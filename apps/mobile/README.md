# SoGa Móvil

Módulo móvil de SoGa para **ventas y clientes en campo**, construido con React Native + Expo. Consume la misma API NestJS y usa Better Auth para la sesión.

## Stack

- Expo SDK 58 + `expo-router` + TypeScript strict.
- TanStack Query para datos y caché.
- React Hook Form + Zod (esquemas compartidos en `packages/shared`).
- Better Auth + `@better-auth/expo` (cookie en SecureStore).
- Ionicons y componentes nativos ligeros (sin shadcn, que no corre en React Native).

## Pantallas

| Pantalla | Descripción |
|---|---|
| Login | Correo y contraseña del panel; sesión persistente y segura. |
| Resumen | KPIs del periodo, alertas de stock y últimas ventas según permisos. |
| Ventas | Listado con búsqueda, paginación y detalle. |
| Nueva venta | Cliente, productos, cantidades, notas y confirmación. |
| Cotizaciones | Listado con filtros por estado (pendientes, vendidas, anuladas). |
| Nueva cotización | Cliente, fechas, productos y notas. No descuenta stock. |
| Detalle cotización | Ítems, totales y acciones para marcar como vendida o anular. |
| Clientes | Búsqueda y acciones de llamar/escribir. |
| Stock | Inventario con resaltado de productos bajo mínimo (solo con permiso `inventario`). |
| Perfil | Rol, permisos, versión y cierre de sesión. |

Los tabs se ocultan automáticamente según el rol/permisos del usuario.

## Requisitos

- Node 20.19 o superior.
- API de SoGa corriendo (por defecto `http://localhost:3001`).
- Para probar en el celular: Expo Go o un development build.

## Configuración

1. Instala dependencias desde la raíz del monorepo:

```powershell
npm install
```

2. Crea `apps/mobile/.env` a partir de `.env.example`:

```env
EXPO_PUBLIC_API_URL=http://localhost:3001
```

Valores según el dispositivo:

| Dispositivo | URL |
|---|---|
| Emulador Android | `http://10.0.2.2:3001` |
| Simulador iOS | `http://localhost:3001` |
| Celular físico | `http://IP_DE_TU_PC:3001` (misma red Wi-Fi) |

3. Arranca la app:

```powershell
npm run dev:mobile
```

Luego escanea el QR con Expo Go o presiona `a`/`i` para abrir el emulador.

## Autenticación

- El servidor registra el plugin `expo()` de Better Auth y confía en el esquema `soga://`.
- En desarrollo el plugin añade `exp://` automáticamente.
- La cookie de sesión se guarda en SecureStore (Keychain en iOS, Keystore en Android).
- Las peticiones a la API adjuntan la cookie con `authClient.getCookie()`.

## Permisos

El módulo respeta los permisos del panel:

- `ventas`: listar y registrar ventas.
- `clientes`: consultar clientes.
- `inventario`: ver stock y alertas.
- Administrador: acceso total.

El endpoint `GET /api/ventas/opciones` devuelve productos con precio y stock **sin costo**, para que un vendedor pueda vender sin ver el margen.

## Verificación

```powershell
npm run typecheck:mobile
npm run export:android -w @soga/mobile
npm run export:ios -w @soga/mobile
```

## Pendientes

- Edición de cotizaciones mientras siguen pendientes.
- PDF de la cotización para compartir con el cliente.
- Escaneo de códigos de barras (`expo-camera`).
- Offline con SQLite y cola de sincronización (no requerido por ahora).
- Builds de tienda con EAS (`eas build`), TestFlight y Play interno.
