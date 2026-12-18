# AGENTS.md

Monorepo **Resttek** (npm workspaces): API Express + SQLite y tres apps Angular 21 + una librería compartida. La documentación de arquitectura y dominio está en `docs/` y es fiable; este fichero solo recoge lo que no se deduce leyendo el código.

## Comandos (siempre desde la raíz)

```bash
npm install                 # instala todos los workspaces; no ejecutar dentro de packages/
npm run seed                # datos de prueba, idempotente; imprime credenciales
npm run dev:api             # API en :3000
npm run dev:admin           # :4200
npm run dev:empleados       # :4201
npm run dev:clientes        # :4202
npm test                    # solo tests de la API (Vitest)
npm run test:watch -w @resttek/api
npm test -w @resttek/api -- src/services/order.service.test.ts   # un solo fichero
npm run build -w @resttek/web-admin   # igual para web-empleados / web-clientes
```

- **No hay scripts de lint ni typecheck.** `npx tsc --noEmit -p packages/api` falla hoy en `src/scripts/seed.ts` (TS2532), así que no lo uses como puerta limpia. Las verificaciones reales son `npm test` y el `build` de Angular.
- Credenciales de prueba y happy paths: ver `README.md`. La contraseña de cada usuario es su propio email.

## Mapa del repo

- `packages/api`: backend. Entrada `src/server.ts` → inicializa SQLite y monta `src/app.ts`.
- `packages/web-admin`, `web-empleados`, `web-clientes`: apps Angular standalone + signals.
- `packages/web-shared`: auth, interceptors, login/register y `API_URL`. Se consume desde el fuente (`main: src/index.ts`), sin compilación.
- `docs/arquitectura/` y `docs/dominio/`: guía detallada; consúltala antes de cambios grandes.

## API: lo que hay que saber

- Hay **dos estilos arquitectónicos**. `employee` es hexagonal/DDD (`src/contexts/employee/{domain,application,infrastructure}`); `restaurant`, `dish`, `ingredient`, `order` y `table` usan capas transversales (`models/`, `repositories/`, `services/`, `controllers/`, `routes/`). Respeta el estilo del dominio que toques.
- Todo cuelga de `/api/v1` salvo `GET /health`. Los routers anidados bajo `:restaurantId` necesitan `Router({ mergeParams: true })` para leer el parámetro.
- El paquete es ESM (`"type": "module"`, `module: nodenext`): los imports llevan extensión **`.js`** aunque el fichero sea `.ts`. Los alias (`@config/*`, `@employee/*`, etc.) están en `packages/api/tsconfig.json`; tsx y `vite-tsconfig-paths` los resuelven.
- Fuera de `employee`, la interfaz de repositorio y su implementación SQLite conviven en el mismo fichero y sin prefijo `I`. Los DTOs se declaran junto al servicio/caso de uso que los consume.
- La base de datos es `packages/api/resttek.db`. El esquema se crea en `Database.initialize()` (`CREATE TABLE IF NOT EXISTS`); no hay herramienta de migraciones. Para reiniciar datos: parar la API, borrar `resttek.db` y `npm run seed`.
- `dbConfig` es una instancia creada al importar el módulo. En tests, no la importes: haz `process.env.NODE_ENV = 'test'` **antes** de `new Database()`; así se usa SQLite en memoria. Importar `dbConfig` en un test apuntaría a la BD de desarrollo.
- Auth: JWT con `JWT_SECRET` (fallback hardcodeado). No se carga `.env` aunque `dotenv` esté instalado; exporta las variables en la shell. El rol de gerente es **`manager`**, no `gerente`. Los clientes son filas de `employees` con `role = 'cliente'`.
- En pedidos, `quantity: 3` se persiste como 3 filas de `order_items` con `quantity: 1`, para seguir el estado de cada unidad.
- Tests: Vitest, unitarios y colocados junto al código. **No hay tests HTTP**; `supertest` está instalado pero sin usar. Los cambios en rutas, middlewares o `errorHandler` requieren verificación manual (`curl`).

## Frontend: lo que hay que saber

- Angular 21, standalone, signals y zoneless (sin NgModules). No hay tests de frontend: usa `npm run build -w <paquete>` para comprobar tipos y plantillas.
- `web-admin` y `web-empleados`: features con `models/`, `pages/`, `services/`, `store/`; los componentes hablan con stores de signals y estos usan `firstValueFrom`.
- `web-clientes`: modelos y servicios centralizados en `core/`; los componentes llaman a los servicios directamente con `.subscribe()`. El único store es `CartStore` (local, sin HTTP).
- `web-shared` se carga desde `src/`; tras modificarlo hay que **reiniciar** el dev server. El design system está **duplicado** en los `src/styles.css` de las tres apps (`web-shared/src/lib/styles/base.css` no se importa): replica los cambios de estilos comunes en las tres.
- Cada app proxya `/api` a `http://localhost:3000`; `environment.apiUrl` es `/api/v1`. Accede por el puerto del frontend, no directamente al 3000.
