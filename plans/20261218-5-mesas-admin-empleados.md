<!-- plan-feature:plan -->

# Gestión de mesas en web-admin y web-empleados

## Metadatos

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-18 |
| Issue | #5 |
| Tipo | feature |
| Estado | borrador |
| Prioridad | alta |
| Estimación | ~90 min en total |
| Rama | 5-mesas-admin-empleados |

## Objetivo

Completar la interfaz de la issue #5 en las dos aplicaciones que quedaron fuera del plan anterior: el CRUD de mesas en `web-admin` y la consulta y cambio de estado de mesas con seguimiento de pedidos de mesas ocupadas en `web-empleados`. La API de mesas ya está implementada y desplegada en `origin/development`, así que ambas interfaces consumen el contrato existente sin cambios de backend.

## Alcance

### Incluye

- Feature `tables` en `packages/web-admin` con modelo, servicio HTTP, store de signals, rutas, listado, formulario de alta/edición y borrado de mesas.
- Acceso a mesas desde el sidebar y el dashboard de cada restaurante en `web-admin`.
- Feature `tables` en `packages/web-empleados` con modelo, servicio HTTP y store con polling de mesas.
- Vista `/mesas` en `web-empleados` para que los empleados vean todas las mesas de su restaurante, cambien su estado (`libre`, `ocupada`, `reservada`) y consulten el estado de los pedidos activos asociados a las mesas ocupadas.
- Enlace a `Mesas` en la navegación de `web-empleados` visible para `cocinero`, `camarero` y `manager`.
- Actualización de la documentación de frontend y del README con los nuevos recorridos de administrador y empleado.

### No incluye

- Cambios en `packages/api`: los endpoints de mesas y de pedidos activos ya existen y cumplen el contrato.
- Cambios en `packages/web-clientes`: el flujo de selección de mesa del cliente ya está implementado.
- Liberación automática de mesas ni nuevas reglas de negocio en la API.
- Tiempo real por websockets: se mantiene el patrón de polling cada 30 s de `web-empleados`.
- Tests unitarios o E2E nuevos de frontend: ninguna de las tres apps Angular tiene suite de tests; la verificación es el build de Angular y la comprobación manual del flujo.
- Gestión de reservas con fecha, hora o cliente asociado: `reservada` es solo un estado de la mesa.

## Contexto

La issue #5 pidió tres bloques: flujo de cliente con selección de mesa, CRUD de mesas para administración y vista de estados/pedidos para empleados. El plan publicado anteriormente (`plans/20261216-5-gestion-mesas.md`) implementó la API completa y `web-clientes`, y excluyó expresamente `web-admin` y `web-empleados`. La API ya está en `origin/development` (PR #14) y expone:

- `GET /api/v1/restaurants/:restaurantId/tables` para `admin`, `manager`, `camarero` y `cocinero`.
- `POST` y `PUT`/`DELETE /api/v1/restaurants/:restaurantId/tables` solo para `admin`.
- `PATCH /api/v1/restaurants/:restaurantId/tables/:id/status` para `admin`, `manager`, `camarero` y `cocinero`.
- `GET /api/v1/orders/active?restaurantId=...` devuelve los pedidos activos con `tableId` e ítems con nombre de plato y estado.

La forma JSON de una mesa es `{ id, restaurantId, number, description, capacity, status, createdAt, updatedAt }`, con estados `libre`, `ocupada` y `reservada`. Los errores de API relevantes están en inglés: `Table number already exists in this restaurant`, `Table number must be a positive integer`, `Table capacity must be a positive integer` y `Table status must be provided`.

`web-admin` y `web-empleados` siguen el patrón feature-based con `models/`, `pages/`, `services/` y `store/`; los servicios importan `environment.apiUrl` directamente y los stores envuelven las llamadas HTTP con `firstValueFrom`. `web-admin` ya tiene los CRUD de platos e ingredientes como referencia. `web-empleados` ya tiene `OrderStore` con polling cada 30 s y `AuthStore` con `user().restaurantId` y `userRole()`.

### Archivos implicados

| Archivo | Rol |
| --- | --- |
| `packages/web-admin/src/app/features/tables/models/table.model.ts` | Nuevo modelo `Table`/`TableStatus` y DTOs de creación/edición. |
| `packages/web-admin/src/app/features/tables/services/table.service.ts` | Nuevo servicio HTTP CRUD contra `/restaurants/:restaurantId/tables`. |
| `packages/web-admin/src/app/features/tables/store/table.store.ts` | Nuevo store de signals de mesas. |
| `packages/web-admin/src/app/features/tables/tables.routes.ts` | Nuevas rutas hijas de mesas. |
| `packages/web-admin/src/app/features/tables/pages/table-list/table-list.component.{ts,html,css}` | Nuevo listado de mesas con acciones. |
| `packages/web-admin/src/app/features/tables/pages/table-form/table-form.component.{ts,html,css}` | Nuevo formulario de alta/edición de mesa. |
| `packages/web-admin/src/app/app.routes.ts` | Montar `tables` bajo `restaurants/:restaurantId`. |
| `packages/web-admin/src/app/core/layout/shell.component.html` | Añadir enlace `Mesas` en el submenú del restaurante. |
| `packages/web-admin/src/app/features/restaurants/pages/restaurant-dashboard/restaurant-dashboard.component.html` | Añadir tarjeta de acceso a mesas. |
| `packages/web-admin/src/app/app.config.ts` | Registrar el icono `Armchair` de Lucide. |
| `packages/web-empleados/src/app/features/tables/models/table.model.ts` | Nuevo modelo `Table`/`TableStatus`. |
| `packages/web-empleados/src/app/features/tables/services/table.service.ts` | Nuevo servicio HTTP de mesas (`getAll`, `updateStatus`). |
| `packages/web-empleados/src/app/features/tables/store/table.store.ts` | Nuevo store de signals con polling y actualización de estado. |
| `packages/web-empleados/src/app/features/tables/pages/tables/tables.component.{ts,html,css}` | Nueva vista de mesas y pedidos de mesas ocupadas. |
| `packages/web-empleados/src/app/app.routes.ts` | Añadir ruta `/mesas`. |
| `packages/web-empleados/src/app/core/layout/shell.component.{ts,html}` | Añadir enlace `Mesas` para los roles de empleado. |
| `docs/arquitectura/arquitectura-frontend.md` | Documentar las nuevas features de `web-admin` y `web-empleados`. |
| `README.md` | Actualizar los recorridos de administrador y empleado. |

### Referencias

- `https://github.com/angelisco1/curso-opencode-at-2/issues/5`: issue de origen.
- `plans/20261216-5-gestion-mesas.md`: plan anterior de API y `web-clientes`.
- `docs/arquitectura/arquitectura-api.md`: contrato y roles de los endpoints de mesas y pedidos.
- `docs/arquitectura/arquitectura-frontend.md`: patrón de features, stores y filtrado por rol en `web-empleados`.
- `packages/web-admin/src/app/features/dishes/`: referencia de CRUD con modelo, servicio, store, rutas, listado y formulario.
- `packages/web-empleados/src/app/features/orders/`: referencia de `OrderStore`, polling y vistas de empleados.

### Comandos de verificación

- `npm run build -w @resttek/web-admin`: valida tipos y plantillas de la app de administración.
- `npm run build -w @resttek/web-empleados`: valida tipos y plantillas de la app de empleados.
- `npm test`: comprueba que no hay regresiones en la API.
- `npm run dev:api`, `npm run dev:admin` y `npm run dev:empleados`: comprobación manual de los flujos en `http://localhost:4200` y `http://localhost:4201`.

## Reparto por aplicación

| Grupo | Aplicación | Tareas | Depende de | Verificación | Paralelizable |
| --- | --- | --- | --- | --- | --- |
| A | `packages/web-admin` | 1-5 | — | `npm run build -w @resttek/web-admin` | sí |
| B | `packages/web-empleados` | 6-10 | — | `npm run build -w @resttek/web-empleados` | sí |
| C | documentación (`docs/`, `README.md`) | 11-12 | A y B | revisión de los documentos | no |

## Tareas

### Grupo A — Web Admin (`packages/web-admin`)

- [x] **1.** Crear `packages/web-admin/src/app/features/tables/models/table.model.ts` con `TableStatus`, `Table`, `CreateTableDto` y `UpdateTableDto`, y `packages/web-admin/src/app/features/tables/services/table.service.ts` con `getAll`, `getById`, `create`, `update` y `delete` usando `environment.apiUrl`.
- [x] **2.** Crear `packages/web-admin/src/app/features/tables/store/table.store.ts` con signals `tables`, `loading` y `error`, y métodos `loadByRestaurant`, `create`, `update` y `delete` siguiendo el patrón de `DishStore`.
- [x] **3.** Crear `packages/web-admin/src/app/features/tables/tables.routes.ts` y la página `packages/web-admin/src/app/features/tables/pages/table-list/table-list.component.{ts,html,css}` con listado de mesas (número, descripción, capacidad, estado y acciones), estados de carga/error/vacío, confirmación antes de borrar y estilos coherentes con platos e ingredientes.
- [x] **4.** Crear la página `packages/web-admin/src/app/features/tables/pages/table-form/table-form.component.{ts,html,css}` con formulario de alta y edición (número, capacidad, descripción y estado), carga de la mesa al editar, validación local, traducción al español de los errores de la API y estilos.
- [x] **5.** Integrar la feature en `packages/web-admin/src/app/app.routes.ts` (ruta `tables` anidada bajo `restaurants/:restaurantId`), en `packages/web-admin/src/app/core/layout/shell.component.html` (enlace `Mesas`), en `packages/web-admin/src/app/features/restaurants/pages/restaurant-dashboard/restaurant-dashboard.component.html` (tarjeta `Mesas`) y en `packages/web-admin/src/app/app.config.ts` (icono `Armchair`).

### Grupo B — Web Empleados (`packages/web-empleados`)

- [x] **6.** Crear `packages/web-empleados/src/app/features/tables/models/table.model.ts` con `TableStatus` y `Table`, y `packages/web-empleados/src/app/features/tables/services/table.service.ts` con `getAll(restaurantId)` y `updateStatus(restaurantId, id, status)` usando `environment.apiUrl`.
- [x] **7.** Crear `packages/web-empleados/src/app/features/tables/store/table.store.ts` con signals `tables`, `loading` y `error`, métodos `loadByRestaurant` y `updateStatus` que actualicen la mesa en memoria, y polling cada 30 s con `startPolling(restaurantId)` / `stopPolling()`.
- [x] **8.** Crear `packages/web-empleados/src/app/features/tables/pages/tables/tables.component.{ts,html,css}` con listado de mesas (número, descripción, capacidad y estado), selector para cambiar entre `libre`, `ocupada` y `reservada`, estados de carga/error/vacío, bloqueo del control mientras se guarda y estilos coherentes con la app.
- [x] **9.** Ampliar la página de mesas para mostrar en las mesas `ocupada` los pedidos activos de `OrderStore` asociados por `tableId`, con el estado de cada ítem (`pendiente`, `preparando`, `listo`, `entregado`), polling de pedidos y mensaje cuando la mesa ocupada no tiene pedidos activos.
- [x] **10.** Registrar la ruta `/mesas` en `packages/web-empleados/src/app/app.routes.ts` y añadir el enlace `Mesas` en `packages/web-empleados/src/app/core/layout/shell.component.{ts,html}` visible para `cocinero`, `camarero` y `manager` usando el icono `armchair` ya registrado.

### Grupo C — Documentación (`docs/`, `README.md`)

- [x] **11.** Actualizar `docs/arquitectura/arquitectura-frontend.md` para documentar la feature `tables` de `web-admin` (CRUD y accesos) y la vista `/mesas` de `web-empleados` (roles, cambio de estado, polling y pedidos de mesas ocupadas).
- [x] **12.** Actualizar `README.md` en los recorridos de administrador y empleado para incluir la gestión de mesas en `web-admin` y la consulta/cambio de estado y pedidos de mesas ocupadas en `web-empleados`.

## Criterios de aceptación

- [x] `npm run build -w @resttek/web-admin` termina sin errores.
- [x] `npm run build -w @resttek/web-empleados` termina sin errores.
- [x] `npm test` pasa sin regresiones.
- [x] Con sesión de administrador, `/restaurants/rest-1/tables` muestra las mesas del seed y permite crear, editar, cambiar estado y borrar mesas; un número duplicado muestra el error de la API (409) y los campos inválidos muestran error de validación.
- [x] El administrador ve el acceso `Mesas` en el sidebar del restaurante y en la tarjeta del dashboard del restaurante.
- [x] Con sesión de `camarero`, `manager` o `cocinero`, `/mesas` muestra todas las mesas de su restaurante con su estado y permite cambiarlo a `libre`, `ocupada` o `reservada` mediante el endpoint `PATCH .../tables/:id/status`, persistiendo el cambio al recargar.
- [x] En `/mesas`, cada mesa `ocupada` muestra sus pedidos activos con el estado de cada ítem; si no hay pedidos activos, lo indica.
- [x] `docs/arquitectura/arquitectura-frontend.md` y `README.md` describen la gestión de mesas en `web-admin` y la vista de mesas y pedidos en `web-empleados`.

## Decisiones del agente

| Decisión | Motivo |
| --- | --- |
| Publicar un plan nuevo para `web-admin` y `web-empleados` en vez de modificar el plan anterior. | El plan de API y `web-clientes` ya está implementado y cerrado; así se conserva su historial y se cubre explícitamente el trabajo pendiente. |
| Crear una página dedicada `/mesas` en `web-empleados` en lugar de incrustar la gestión en Salón. | Los cuatro roles con restaurante pueden consultar y cambiar estados según la API; una vista propia permite ver todas las mesas y sus pedidos sin mezclar la entrega de ítems de Salón. |
| Mostrar los pedidos de mesas ocupadas reutilizando `OrderStore` y `GET /orders/active?restaurantId=...`. | Ya existe el endpoint y el store con polling; no hace falta tocar la API ni duplicar lógica de pedidos. |
| Usar un selector por mesa para cambiar el estado con `PATCH .../status`. | Es el endpoint existente para empleados y refleja los tres estados válidos de forma directa y accesible. |
| Mantener `environment.apiUrl` en los servicios nuevos de `web-admin` y `web-empleados`. | Es el patrón real de ambas apps, aunque `web-clientes` inyecte `API_URL`. |
| Reutilizar el icono `armchair` en `web-empleados` y añadir `Armchair` en `web-admin`. | Minimiza iconos nuevos y respeta el registro explícito de `LucideAngularModule.pick()`. |
| No añadir tests de frontend ni cambios en la API. | Las apps Angular no tienen suite de tests y la API ya está cubierta por Vitest; la verificación se hace con los builds y la comprobación manual. |

## Dudas abiertas

Ninguna.
