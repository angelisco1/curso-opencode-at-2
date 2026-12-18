<!-- plan-feature:plan -->

# Gestión de mesas (API y web-clientes)

## Metadatos

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #5 |
| Tipo | feature |
| Estado | borrador |
| Prioridad | alta |
| Estimación | ~200 min en total |
| Rama | feature/5-gestion-mesas |

## Objetivo

Permitir que un cliente, al elegir un restaurante, indique el número de personas, vea las mesas libres con capacidad suficiente, seleccione una y la ocupe antes de pasar a la carta. En paralelo, la API debe ofrecer la gestión completa de mesas (CRUD para administración y cambio de estado para empleados) y asociar los pedidos a la mesa seleccionada.

## Alcance

### Incluye

- Dominio `table` en la API siguiendo el patrón por capas de `dish`, `ingredient` y `order`: modelo, repositorio SQLite, servicio, controlador y rutas.
- Tabla `tables` en SQLite con `id`, `restaurant_id`, `number`, `description`, `capacity`, `status`, `created_at` y `updated_at`, con unicidad de `number` por restaurante.
- Endpoints de administración para crear, listar, consultar, actualizar y borrar mesas.
- Endpoints para que empleados autenticados consulten mesas y cambien su estado (`libre`, `ocupada`, `reservada`).
- Endpoint público para consultar mesas disponibles filtradas por `partySize` y endpoint autenticado para que un cliente ocupe una mesa libre.
- Validación de la mesa al crear un pedido: si se envía `tableId`, debe existir, pertenecer al restaurante y estar ocupada.
- Datos de mesas de ejemplo en `npm run seed`.
- Flujo de selección de mesa en `web-clientes`: número de personas, mesas disponibles, selección, ocupación y navegación a la carta con la mesa asociada.
- Persistencia de la mesa seleccionada en `CartStore` y envío de `tableId` al confirmar el pedido.
- Actualización de la documentación de dominio, API y frontend afectada.

### No incluye

- Interfaz de administración de mesas en `web-admin` (etiqueta `proyecto:web-admin` de la issue).
- Vistas de estados de mesas y pedidos de mesas ocupadas en `web-empleados` (etiqueta `proyecto:web-empleados` de la issue).
- Liberación automática de la mesa al entregar todos los ítems del pedido o al abandonar el flujo; se asume que un empleado cambia el estado manualmente.
- Gestión de reservas con fecha, hora o cliente asociado; `reservada` es solo un estado de la mesa.
- Actualizaciones en tiempo real o websockets.
- Migración de `orders.table_id` a clave foránea en bases de datos ya existentes.
- Creación de `docs/openapi.yaml` o regeneración de documentación con Redocly; ese fichero no existe en el repositorio.

## Contexto

Actualmente no existe ningún dominio de mesas en la API. La tabla `orders` ya tiene una columna `table_id` de tipo `TEXT`, pero es un texto libre sin validación: el seed guarda `'5'` y `web-clientes` envía `tableId: null` al crear pedidos. En `web-clientes`, el listado de restaurantes enlaza directamente a la carta (`/restaurants/:id`); no hay paso intermedio de número de personas ni selección de mesa.

La API tiene dos estilos arquitectónicos: `employee` es hexagonal/DDD y `restaurant`, `dish`, `ingredient` y `order` usan capas transversales (`models/`, `repositories/`, `services/`, `controllers/`, `routes/`). El dominio de mesas debe seguir el segundo estilo. El esquema SQLite se crea en `Database.initialize()` con `CREATE TABLE IF NOT EXISTS`; una tabla nueva se crea automáticamente al arrancar aunque la base de datos ya exista, pero añadir columnas o claves foráneas a tablas existentes requeriría borrar `packages/api/resttek.db` y volver a sembrar.

Los roles del JWT son `admin`, `manager`, `camarero`, `cocinero` y `cliente`. La issue pide CRUD de mesas para administración, consulta y cambio de estado para empleados, y selección/ocupación por parte del cliente. La API se planifica completa para no tener que rehacer el contrato cuando se aborden `web-admin` y `web-empleados`, aunque sus interfaces queden fuera de este plan.

En `web-clientes` no hay tests: la verificación es `npm run build -w @resttek/web-clientes` y la comprobación manual del flujo. Los componentes consumen los servicios directamente con `.subscribe()` y el único store es `CartStore`, que es local y sin HTTP. Se mantiene ese patrón: la selección de mesa se guarda en `CartStore` en vez de crear un store nuevo.

Contrato de endpoints que fija este plan (todas las rutas cuelgan de `/api/v1`):

| Método y ruta | Roles | Comportamiento |
| --- | --- | --- |
| `GET /public/restaurants/:restaurantId/tables?partySize=N` | público | Devuelve `Table[]` con `status = 'libre'` y `capacity >= N`. `partySize` es opcional (por defecto 1); si no es entero positivo responde 400. |
| `GET /public/restaurants/:restaurantId/tables/:id` | público | Devuelve una mesa del restaurante o 404. |
| `POST /restaurants/:restaurantId/tables` | admin | Crea una mesa (`number`, `description?`, `capacity`, `status?`). Responde 201. |
| `GET /restaurants/:restaurantId/tables` | admin, manager, camarero, cocinero | Lista todas las mesas del restaurante. |
| `GET /restaurants/:restaurantId/tables/:id` | admin, manager, camarero, cocinero | Devuelve una mesa del restaurante o 404. |
| `PUT /restaurants/:restaurantId/tables/:id` | admin | Actualiza `number`, `description`, `capacity` y `status`. Responde 200. |
| `DELETE /restaurants/:restaurantId/tables/:id` | admin | Borra la mesa. Responde 204. |
| `PATCH /restaurants/:restaurantId/tables/:id/status` | admin, manager, camarero, cocinero | Cambia el estado a `libre`, `ocupada` o `reservada`. Responde 200 con la mesa actualizada. |
| `POST /restaurants/:restaurantId/tables/:id/occupy` | cliente | Ocupa una mesa que esté `libre`. Responde 200 con la mesa en estado `ocupada`; 409 si no está libre. |

Forma JSON de una mesa: `{ id, restaurantId, number, description, capacity, status, createdAt, updatedAt }`. Estados válidos: `libre`, `ocupada`, `reservada`. Errores: `TableNotFoundError` → 404; `TableNotAvailableError` y `DuplicatedTableNumberError` → 409; `InvalidTableNumberError`, `InvalidTableCapacityError`, `InvalidTableStatusError` e `InvalidPartySizeError` → 400.

Al crear un pedido (`POST /orders`), si `tableId` no es nulo, la mesa debe existir, pertenecer al `restaurantId` del pedido y estar en estado `ocupada`; si no, el pedido se rechaza con 404 o 409. `tableId: null` sigue permitido para no romper pedidos existentes.

### Archivos implicados

| Archivo | Rol |
| --- | --- |
| `packages/api/src/config/database.ts` | Añadir la tabla `tables` a `runInitialMigrations()`. |
| `packages/api/src/models/table.model.ts` | Nuevo modelo `Table`, `TableStatusType`, `normalizeTableStatus()` y `normalizePartySize()`. |
| `packages/api/src/models/table.model.test.ts` | Tests del modelo y de los normalizadores. |
| `packages/api/src/errors/DomainErrors.ts` | Nuevos errores de dominio de mesas. |
| `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts` | Mapear errores de mesa a 404 y 409. |
| `packages/api/src/repositories/table.repository.ts` | Interfaz `TableRepository` e implementación `SqliteTableRepository`. |
| `packages/api/src/repositories/table.repository.test.ts` | Tests de integración contra SQLite en memoria. |
| `packages/api/src/repositories/mocks/MockTableRepository.ts` | Doble en memoria para tests de servicios y de pedidos. |
| `packages/api/src/services/table.service.ts` | Reglas de negocio de mesas: CRUD, disponibilidad, cambio de estado y ocupación. |
| `packages/api/src/services/table.service.test.ts` | Tests del servicio de mesas. |
| `packages/api/src/controllers/table.controller.ts` | Adaptador HTTP para mesas. |
| `packages/api/src/routes/table.routes.ts` | Rutas autenticadas de mesas y cableado de dependencias. |
| `packages/api/src/routes/table.public.routes.ts` | Rutas públicas de consulta de mesas. |
| `packages/api/src/app.ts` | Montar los routers de mesas. |
| `packages/api/src/services/order.service.ts` | Validar la mesa al crear un pedido. |
| `packages/api/src/services/order.service.test.ts` | Tests de creación de pedidos con mesa. |
| `packages/api/src/routes/order.routes.ts` | Inyectar `SqliteTableRepository` en `OrderService`. |
| `packages/api/src/scripts/seed.ts` | Crear mesas de ejemplo y asociar el pedido de muestra a una mesa ocupada. |
| `packages/web-clientes/src/app/core/models/table.model.ts` | Nuevo modelo `Table` y `TableStatus`. |
| `packages/web-clientes/src/app/core/services/table.service.ts` | Nuevo servicio HTTP de mesas. |
| `packages/web-clientes/src/app/core/services/order.service.ts` | Enviar `tableId` al crear un pedido. |
| `packages/web-clientes/src/app/core/store/cart.store.ts` | Guardar la mesa seleccionada y limpiarla al cambiar de restaurante o cerrar el pedido. |
| `packages/web-clientes/src/app/features/tables/table-selection.component.ts` | Nuevo componente de número de personas y selección de mesa. |
| `packages/web-clientes/src/app/features/menu/restaurant-menu.component.ts` | Leer `tableId`, recuperar la mesa y mostrarla en la carta. |
| `packages/web-clientes/src/app/features/cart/cart.component.ts` | Mostrar la mesa seleccionada y enviar su id al crear el pedido. |
| `packages/web-clientes/src/app/features/restaurants/restaurant-list.component.ts` | Ajustar el texto del listado al nuevo flujo de selección de mesa. |
| `packages/web-clientes/src/app/app.routes.ts` | Rutas `/restaurants/:id` (selección de mesa) y `/restaurants/:id/menu` (carta). |
| `packages/web-clientes/src/app/app.config.ts` | Registrar los iconos nuevos de Lucide usados por la selección de mesa. |
| `docs/dominio/modelo-datos.md` | Documentar la tabla `tables` y su relación con `restaurants` y `orders`. |
| `docs/arquitectura/arquitectura-api.md` | Documentar el dominio `table`, endpoints, roles y errores. |
| `docs/dominio/glosario.md` | Añadir `Table` y los estados de mesa. |
| `docs/arquitectura/arquitectura-frontend.md` | Documentar el flujo de selección de mesa en `web-clientes`. |
| `README.md` | Actualizar el recorrido de cliente con el paso de selección de mesa. |

### Referencias

- `https://github.com/angelisco1/curso-opencode-at-2/issues/5`: issue de origen.
- `docs/arquitectura/arquitectura-api.md`: patrón por capas, middlewares `authenticate`/`authorize`, gestión de errores y endpoints existentes.
- `docs/arquitectura/arquitectura-frontend.md`: estructura de `web-clientes`, uso directo de servicios con `.subscribe()` y `CartStore`.
- `docs/dominio/modelo-datos.md`: esquema SQLite actual y limitación de `CREATE TABLE IF NOT EXISTS` sin migraciones.
- `packages/api/src/repositories/dish.repository.ts` y `packages/api/src/services/dish.service.ts`: patrón de CRUD, validaciones y mapeo SQLite.
- `packages/api/src/services/order.service.ts`: creación de pedidos y expansión de cantidades.
- `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts`: `authenticate` y `authorize`.
- `packages/api/src/services/order.service.test.ts`: estilo de tests de servicios con mocks.
- `packages/web-clientes/src/app/features/cart/cart.component.ts`: confirmación actual del pedido.
- `packages/web-clientes/src/app/features/menu/restaurant-menu.component.ts`: carga actual de la carta.

### Comandos de verificación

- `npm test`: ejecuta todos los tests de Vitest de `packages/api`.
- `npm run test -w @resttek/api -- src/models/table.model.test.ts`: ejecuta un único fichero de tests de la API.
- `npm run build -w @resttek/web-clientes`: compila la app Angular y valida tipos y plantillas.
- `npm run seed`: crea las mesas de ejemplo; para reiniciar datos por completo, parar la API, borrar `packages/api/resttek.db` y volver a ejecutar `npm run seed`.
- `curl` contra `http://localhost:3000/api/v1` con token de admin, camarero o cliente para comprobar los endpoints de mesas y pedidos.
- `npm run dev:api` y `npm run dev:clientes`: comprobación manual del flujo completo en `http://localhost:4202`.

## Reparto por aplicación

| Grupo | Aplicación | Tareas | Depende de | Verificación | Paralelizable |
| --- | --- | --- | --- | --- | --- |
| A | `packages/api` | 1-16 | — | `npm test` | sí |
| B | `packages/web-clientes` | 17-25 | — (contrato fijado en este plan) | `npm run build -w @resttek/web-clientes` | sí |

## Tareas

### Grupo A — API (`packages/api`)

- [x] **1.** Añadir tests del modelo de mesa en `packages/api/src/models/table.model.test.ts`: estados válidos `libre`, `ocupada` y `reservada`, normalización de mayúsculas y espacios, `InvalidTableStatusError` para estados inválidos y `normalizePartySize` con enteros positivos y rechazo de 0, negativos, decimales y texto con `InvalidPartySizeError`.
- [x] **2.** Implementar `packages/api/src/models/table.model.ts` con `TableStatusType`, `Table`, `normalizeTableStatus()` y `normalizePartySize()`.
- [x] **3.** Añadir a `packages/api/src/errors/DomainErrors.ts` los errores `TableNotFoundError`, `TableNotAvailableError`, `DuplicatedTableNumberError`, `InvalidTableNumberError`, `InvalidTableCapacityError`, `InvalidTableStatusError` e `InvalidPartySizeError`, y mapear en `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts` `TableNotFoundError` a 404 y `TableNotAvailableError`/`DuplicatedTableNumberError` a 409.
- [x] **4.** Crear la tabla `tables` en `packages/api/src/config/database.ts` con `id`, `restaurant_id`, `number`, `description`, `capacity`, `status`, `created_at`, `updated_at`, `UNIQUE(restaurant_id, number)` y FK a `restaurants(id)`; definir la interfaz `TableRepository` en `packages/api/src/repositories/table.repository.ts` y el doble `MockTableRepository` en `packages/api/src/repositories/mocks/MockTableRepository.ts`.
- [x] **5.** Añadir tests de integración de `SqliteTableRepository` en `packages/api/src/repositories/table.repository.test.ts`: guardar y leer, actualizar, `findByRestaurantId`, `findAvailableByRestaurant` filtrando por capacidad mínima, `findByNumber`, borrar y unicidad de número por restaurante.
- [x] **6.** Implementar `SqliteTableRepository` en `packages/api/src/repositories/table.repository.ts` con `save()` INSERT/UPDATE, mapeo `snake_case` → `camelCase` y `delete()`.
- [x] **7.** Añadir tests de `TableService` en `packages/api/src/services/table.service.test.ts`: creación con estado `libre` por defecto, validación de número/capacidad/restaurante, duplicado de número, actualización, borrado, disponibles por `partySize`, cambio de estado, ocupación de mesa libre, rechazo de ocupación de mesa ocupada o reservada y aislamiento entre restaurantes.
- [x] **8.** Implementar `packages/api/src/services/table.service.ts` con `create`, `update`, `delete`, `findByRestaurantId`, `getById`, `findAvailable`, `updateStatus`, `occupy` y las validaciones correspondientes.
- [x] **9.** Crear `packages/api/src/controllers/table.controller.ts` con los handlers `create`, `getAll`, `getById`, `update`, `delete`, `updateStatus`, `occupy`, `getPublicAvailable` y `getPublicById`, y el mapeo `toJSON` de la mesa.
- [x] **10.** Crear `packages/api/src/routes/table.routes.ts` con `Router({ mergeParams: true })` y los middlewares `authenticate`/`authorize`: CRUD solo `admin`, lectura para `admin`, `manager`, `camarero` y `cocinero`, `PATCH /:id/status` para esos mismos roles y `POST /:id/occupy` solo para `cliente`.
- [x] **11.** Crear `packages/api/src/routes/table.public.routes.ts` con `GET /` y `GET /:id`, y montar ambos routers de mesas en `packages/api/src/app.ts` bajo `/api/v1/public/restaurants/:restaurantId/tables` y `/api/v1/restaurants/:restaurantId/tables`.
- [x] **12.** Ampliar `packages/api/src/services/order.service.test.ts` con tests de creación de pedidos con mesa: `tableId` nulo permitido, mesa existente del mismo restaurante en estado `ocupada` aceptada, `TableNotFoundError` si no existe o es de otro restaurante y `TableNotAvailableError` si está `libre` o `reservada`.
- [x] **13.** Actualizar `packages/api/src/services/order.service.ts` para recibir `TableRepository`, normalizar `tableId` vacío a nulo y validar la mesa antes de crear el pedido; inyectar `SqliteTableRepository` en el cableado de `packages/api/src/routes/order.routes.ts`.
- [x] **14.** Actualizar `packages/api/src/scripts/seed.ts` para insertar mesas con ids fijos en `rest-1` y `rest-2` (incluyendo una mesa `ocupada`) y asociar el pedido de ejemplo a una de esas mesas ocupadas.
- [x] **15.** Actualizar `docs/dominio/modelo-datos.md` con la entidad `tables`, sus columnas, la restricción única por restaurante y su relación con `restaurants` y `orders`.
- [x] **16.** Actualizar `docs/arquitectura/arquitectura-api.md` (dominio `table`, endpoints, roles, validación de pedidos y errores) y `docs/dominio/glosario.md` (entidad `Table` y estados de mesa).

### Grupo B — Web Clientes (`packages/web-clientes`)

- [x] **17.** Crear `packages/web-clientes/src/app/core/models/table.model.ts` con `Table` y `TableStatus`, y `packages/web-clientes/src/app/core/services/table.service.ts` con `getAvailable(restaurantId, partySize)`, `getById(restaurantId, id)` y `occupy(restaurantId, id)` usando `API_URL`.
- [x] **18.** Actualizar `packages/web-clientes/src/app/core/store/cart.store.ts` para guardar la mesa seleccionada en una signal `table`, exponer `setTable(table)`, limpiarla al cambiar de restaurante o en `clear()` y conservarla cuando se vacían los ítems si hay mesa seleccionada.
- [x] **19.** Actualizar `packages/web-clientes/src/app/core/services/order.service.ts` para que `createOrder` reciba `tableId: string | null` y lo envíe en el cuerpo de `POST /orders`.
- [x] **20.** Crear `packages/web-clientes/src/app/features/tables/table-selection.component.ts` con el formulario de número de personas, la carga de mesas disponibles, la selección de una mesa y la acción de continuar: llamar a `occupy`, guardar la mesa en `CartStore` y navegar a `/restaurants/:id/menu?tableId=...`; incluir estados de carga, error, lista vacía y error de mesa ya no disponible.
- [x] **21.** Actualizar `packages/web-clientes/src/app/app.routes.ts` para que `/restaurants/:id/menu` cargue `RestaurantMenuComponent` y `/restaurants/:id` cargue `TableSelectionComponent`, y ajustar el texto de `packages/web-clientes/src/app/features/restaurants/restaurant-list.component.ts` para indicar que se selecciona una mesa.
- [x] **22.** Actualizar `packages/web-clientes/src/app/features/menu/restaurant-menu.component.ts` para leer `tableId` de los query params, recuperar la mesa con `TableService.getById` si no está en `CartStore`, guardarla en el store, mostrar la mesa seleccionada y redirigir a la selección de mesa si falta `tableId`.
- [x] **23.** Actualizar `packages/web-clientes/src/app/features/cart/cart.component.ts` para mostrar la mesa seleccionada y enviar `cartStore.table()?.id ?? null` al crear el pedido.
- [x] **24.** Actualizar `packages/web-clientes/src/app/app.config.ts` para registrar los iconos de Lucide que use el componente de selección de mesa (`Users`, `Check` y `Armchair`).
- [x] **25.** Actualizar `docs/arquitectura/arquitectura-frontend.md` y `README.md` con el nuevo flujo de selección de mesa, las rutas de `web-clientes` y el uso de `CartStore` para la mesa seleccionada.

## Criterios de aceptación

- [x] `npm test` pasa con todos los tests existentes y los nuevos de `table.model`, `table.repository`, `table.service` y `order.service`.
- [x] `npm run build -w @resttek/web-clientes` termina sin errores.
- [x] `npm run seed` crea mesas en `rest-1` y `rest-2` y el pedido de ejemplo apunta a una mesa existente.
- [x] `GET /api/v1/public/restaurants/rest-1/tables?partySize=4` devuelve solo mesas `libre` con `capacity >= 4`.
- [x] `POST /api/v1/restaurants/rest-1/tables/:id/occupy` con token de cliente cambia la mesa a `ocupada` y devuelve 200; repetir la llamada devuelve 409.
- [x] `POST /api/v1/restaurants/rest-1/tables` con token de admin crea una mesa y devuelve 201; con número duplicado devuelve 409; con capacidad inválida devuelve 400; con token de camarero devuelve 403.
- [x] `PATCH /api/v1/restaurants/rest-1/tables/:id/status` con token de camarero permite cambiar entre `libre`, `ocupada` y `reservada`; con token de cliente devuelve 403.
- [x] `POST /api/v1/orders` con un `tableId` de otro restaurante devuelve 404; con una mesa `libre` devuelve 409; con una mesa `ocupada` del mismo restaurante devuelve 201 y persiste el `tableId`.
- [x] En `web-clientes`, al elegir un restaurante se muestra el formulario de número de personas; al buscar se listan las mesas disponibles; al seleccionar una y pulsar continuar la mesa pasa a `ocupada` y se navega a la carta mostrando la mesa seleccionada.
- [x] Al confirmar el pedido desde `web-clientes`, el cuerpo de `POST /api/v1/orders` incluye el `tableId` de la mesa seleccionada.
- [x] `docs/dominio/modelo-datos.md`, `docs/arquitectura/arquitectura-api.md`, `docs/arquitectura/arquitectura-frontend.md`, `docs/dominio/glosario.md` y `README.md` reflejan la tabla `tables`, los endpoints y el nuevo flujo de cliente.

## Decisiones del agente

| Decisión | Motivo |
| --- | --- |
| Incluir en la API el CRUD de administración y el cambio de estado para empleados aunque sus interfaces queden fuera del plan. | La issue pide esos comportamientos y la API es el contrato común; planificarla completa evita rehacerla al abordar `web-admin` y `web-empleados`. |
| Modelar la mesa con `number` (no `numero`) y estados `libre`, `ocupada` y `reservada` normalizados en `models/table.model.ts`. | Mantener el inglés en el código y el español en los valores de dominio, igual que `normalizeDishCategory` y `normalizeOrderStatus`. |
| Hacer único `number` por restaurante con `UNIQUE(restaurant_id, number)` y comprobación previa en el servicio. | Evita dos mesas con el mismo número en un restaurante y devuelve un error de dominio claro en vez de un fallo de SQLite. |
| No añadir clave foránea a `orders.table_id`. | La tabla `orders` ya existe y SQLite no permite añadir FK con `CREATE TABLE IF NOT EXISTS`; además `table_id` puede ser nulo. |
| Usar un endpoint específico `POST .../occupy` en vez de reutilizar `PATCH .../status` para el cliente. | El cliente solo debe poder ocupar una mesa libre, no cambiar estados arbitrariamente; el endpoint específico aplica esa regla y reserva `PATCH` para empleados. |
| Exigir que la mesa esté en estado `ocupada` al crear un pedido con `tableId`. | Refuerza el flujo de la issue (primero se ocupa la mesa y después se envía el pedido) y evita pedidos asociados a mesas libres o reservadas por llamadas directas a la API. |
| Mantener `tableId: null` permitido en `POST /orders`. | Evita romper pedidos existentes o futuros sin mesa y no afecta al flujo principal de la issue. |
| Exponer lectura pública de mesas disponibles y detalle de mesa; exigir autenticación solo para ocupar. | El listado de restaurantes y la carta ya son públicos y la disponibilidad no es sensible; la ocupación sí requiere un usuario autenticado. |
| Guardar la mesa seleccionada en `CartStore` en lugar de crear un store nuevo. | `CartStore` ya representa el pedido en curso y es el único store local de `web-clientes`; así se respeta el patrón existente. |
| Cambiar las rutas de `web-clientes` a `/restaurants/:id` para selección de mesa y `/restaurants/:id/menu` para la carta. | Permite mantener el enlace actual del listado de restaurantes y hace explícito el paso previo de selección de mesa. |
| Recuperar la mesa por `GET /public/restaurants/:restaurantId/tables/:id` si se recarga la carta. | Evita depender solo del estado en memoria del store y mantiene visible la mesa seleccionada tras recargar la página. |
| No crear `docs/openapi.yaml` ni tareas de Redocly. | El repositorio no contiene ese fichero; la documentación del contrato se actualiza en los documentos existentes de `docs/`. |
| Asumir prioridad alta. | Es el flujo principal de entrada de un cliente y bloquea la experiencia de pedido en mesa. |
| No liberar la mesa automáticamente al entregar el pedido; se queda `ocupada` hasta que un empleado la cambie de estado a `libre`. | Decisión confirmada por el usuario: la liberación es manual por parte del empleado. |
| Marcar ambos grupos como paralelizables y sin dependencia de integración. | El contrato de endpoints y la forma JSON quedan fijados en este plan; `web-clientes` se puede implementar contra él y la integración se valida al final. |

## Dudas abiertas

Ninguna.
