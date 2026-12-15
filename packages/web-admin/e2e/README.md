# Tests E2E de accesibilidad del formulario de platos

Pruebas de extremo a extremo con Playwright sobre `web-admin` que verifican la accesibilidad con teclado del formulario de alta y edición de platos y generan el vídeo de evidencia.

## Requisitos e instalación

Ejecuta siempre los comandos desde la raíz del monorepo:

```bash
npm install
npx playwright install chromium
```

## Ejecución

```bash
npm run test:e2e        # toda la suite E2E (accesibilidad + test de vídeo)
npm run test:e2e:video  # solo el test que regenera el vídeo de evidencia
```

Para lanzar un único fichero o test:

```bash
npx playwright test packages/web-admin/e2e/dish-form-a11y.spec.ts
npx playwright test packages/web-admin/e2e/dish-form-a11y.spec.ts -g "modo edición"
```

## Servidores y puertos

La configuración (`playwright.config.ts` de la raíz) arranca automáticamente los servidores mediante `webServer`:

| Servicio | Comando | URL de comprobación | Puerto |
| --- | --- | --- | --- |
| API | `npm run seed && npm run dev:api` | `http://localhost:3000/health` | 3000 |
| Admin | `npm run dev:admin` | `http://localhost:4200` | 4200 |

- Cada servidor espera hasta 120 s a estar listo.
- Si ya hay un servidor escuchando en ese puerto, Playwright lo reutiliza fuera de CI (`reuseExistingServer: !process.env.CI`).
- Los tests navegan por `http://localhost:4200` y las peticiones a `/api` pasan por el proxy de Angular hasta la API en el puerto 3000.
- `webServer` ejecuta `npm run seed` antes de arrancar la API; el seed es idempotente y crea los datos de prueba.

## Credenciales y datos de prueba

- Usuario admin: `admin@resttek.com` / `admin@resttek.com`
- Restaurante: `rest-1`
- Plato de ejemplo para edición: `Pizza Margarita`
- Ingredientes disponibles: `Tomate`, `Queso mozzarella`, `Aceite de oliva`, `Ajo`, `Albahaca`

Los tests inyectan la sesión en `localStorage` (`auth_token` y `auth_user`) tras hacer login por API, y crean platos con nombres únicos para poder repetir la suite.

## Resultados y evidencia

- Vídeo de evidencia: `docs/evidencias/dish-form-accesible.webm`. Se regenera con `npm run test:e2e:video` (y también al ejecutar la suite completa).
- Artefactos de Playwright (vídeos por test y trazas en caso de fallo): `e2e-results/`, ignorado por Git.
- La configuración graba vídeo en todos los tests (`video: 'on'`), guarda la traza solo si falla (`trace: 'retain-on-failure'`) y fija la locale `es-ES`.
