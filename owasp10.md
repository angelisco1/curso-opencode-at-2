# Auditoría OWASP Top 10 (2021) — `packages/api`

**Proyecto auditado:** `packages/api` (API Express + SQLite, monorepo Resttek)
**Fecha:** 2026-12-16
**Alcance:** revisión estática de solo lectura de rutas, controladores, servicios, repositorios, middlewares, configuración, scripts y dependencias (`npm audit`). No se modificó código fuente durante la auditoría.
**Metodología:** reparto de las 10 categorías OWASP Top 10 2021 entre dos auditorías paralelas y consolidación/deduplicación de hallazgos.

---

## Resumen ejecutivo

| Severidad | Hallazgos |
|---|---:|
| Crítica | 2 |
| Alta | 5 |
| Media | 6 |
| Baja | 5 |
| Informativa | 2 (A03 y A10 sin hallazgo explotable) |
| **Total** | **19** (más observaciones de configuración) |

**Riesgos más graves:**

1. **Falsificación de JWT** si `JWT_SECRET` no está definido, porque existe un fallback hardcodeado y público (`super-secret-resttek-key`). Permitiría obtener rol `admin`.
2. **Control de acceso roto multi-tenant y en pedidos**: cualquier usuario autenticado (incluido un cliente autorregistrado) puede leer pedidos ajenos, alterar estados de pedidos e incluso que un `manager` modifique/borre platos de otro restaurante.

### Tabla de hallazgos

| ID | Categoría OWASP | Severidad | Título | Evidencia principal |
|---|---|---|---|---|
| V-01 | A01 Broken Access Control | **Crítica** | IDOR y acciones no autorizadas en pedidos | `src/routes/order.routes.ts:14-18`, `src/controllers/order.controller.ts:28-40,57-77` |
| V-02 | A01 Broken Access Control | **Crítica** | Aislamiento multi-restaurante ausente en platos, ingredientes y pedidos | `src/routes/dish.routes.ts:14-18`, `src/routes/ingredient.routes.ts:15-16`, `src/controllers/dish.controller.ts:11-19,47-69`, `src/controllers/ingredient.controller.ts:23-38` |
| V-03 | A01 / A04 | **Alta** | Creación de pedidos sin validar pertenencia, disponibilidad ni cantidades | `src/controllers/order.controller.ts:9-16`, `src/services/order.service.ts:21-51`, `src/repositories/order.repository.ts:44-55` |
| V-04 | A01 / A05 | **Media** | CORS abierto a cualquier origen (`origin: '*'`) | `src/app.ts:16` |
| V-05 | A01 / A05 | **Baja** | Alcance inconsistente en restaurantes y sobreexposición de datos | `src/routes/restaurant.routes.ts:16`, `src/controllers/restaurant.controller.ts:25-31,80-92`, `src/routes/restaurant.public.routes.ts:13-14` |
| V-06 | A02 / A05 | **Crítica** | `JWT_SECRET` hardcodeado como fallback en dos módulos | `src/contexts/shared/infrastructure/http/middlewares.ts:4`, `src/contexts/employee/infrastructure/BcryptAuthService.ts:5` |
| V-07 | A02 / A05 | **Media** | Credenciales por defecto (contraseña = email) impresas en claro en `seed` | `src/scripts/seed.ts:15-27,44-56,204-216` |
| V-08 | A02 | **Baja (condicional)** | API sin TLS ni HSTS en el código | `src/server.ts:11`, `src/app.ts:14-27` |
| V-09 | A04 / A07 | **Alta** | Sin rate limiting ni protección ante fuerza bruta / abuso de registro | `src/app.ts:14-27`, `src/contexts/employee/infrastructure/http/auth.routes.ts:6-7` |
| V-10 | A07 / A04 | **Alta** | Sin política de contraseñas (se aceptan vacías/triviales; bcrypt trunca a 72 bytes) | `src/contexts/employee/application/RegisterClientUseCase.ts:32-38`, `CreateEmployeeUseCase.ts:28-38`, `src/contexts/employee/domain/Employee.ts:43-63` |
| V-11 | A07 | **Media** | Enumeración de usuarios (timing en login y error específico de email duplicado) | `src/contexts/employee/application/LoginUseCase.ts:29-35`, `RegisterClientUseCase.ts:33-36`, `src/errors/DomainErrors.ts:39-43` |
| V-12 | A07 / A04 | **Baja** | JWT de 8 h sin revocación/revalidación y verificación sin `algorithms`/`issuer`/`audience` | `src/contexts/employee/infrastructure/BcryptAuthService.ts:17-19`, `src/contexts/shared/infrastructure/http/middlewares.ts:24-27` |
| V-13 | A04 / A05 | **Baja** | Paginación de empleados sin cotas máximas ni validación (`limit=-1`) | `src/contexts/employee/infrastructure/http/EmployeeController.ts:38-42`, `SqliteEmployeeRepository.ts:26-38` |
| V-14 | A05 | **Baja** | Sin cabeceras de seguridad y `X-Powered-By` expuesto | `src/app.ts:14-33` |
| V-15 | A05 / A09 | **Baja** | Fuga de mensajes internos de error y JSON inválido devuelto como 500 | `src/controllers/order.controller.ts:19-24`, `src/contexts/shared/infrastructure/http/errorHandler.ts:15-32` |
| V-16 | A06 Vulnerable Components | **Alta** | Dependencias vulnerables/desactualizadas (críticas y altas en producción y desarrollo) | `packages/api/package.json:11-30`, `package-lock.json`, `npm audit` |
| V-17 | A08 Integrity Failures | **Media** | Ausencia de validación de esquema/tipos de datos externos | `src/controllers/dish.controller.ts:9-19`, `src/services/dish.service.ts:88-122`, `src/services/ingredient.service.ts:75-103` |
| V-18 | A09 Logging Failures | **Media** | Sin logging de seguridad, auditoría de eventos ni monitorización | `src/app.ts:14-33`, `errorHandler.ts:15-32`, `src/controllers/order.controller.ts:19-25,38-40,52-54,61-67,78-84` |
| V-19 | A08 Integrity Failures | **Informativa** | Existe lockfile, pero no hay CI ni auditoría automatizada de dependencias | `package-lock.json`, ausencia de `.github/` |

> **Nota:** A03 (Injection) y A10 (SSRF) no presentan vulnerabilidades explotables confirmadas; se detallan abajo las verificaciones y recomendaciones preventivas.

---

## A01 — Broken Access Control

### V-01 — Crítica: IDOR y falta de autorización en pedidos

**Evidencia** — `packages/api/src/routes/order.routes.ts:14-18` usa solo `authenticate`, sin `authorize()` ni comprobación de pertenencia:

```ts
router.post('/', authenticate, orderController.createOrder.bind(orderController))
router.get('/active', authenticate, orderController.getActiveOrders.bind(orderController))
router.get('/mine', authenticate, orderController.getMyOrders.bind(orderController))
router.get('/:id', authenticate, orderController.getById.bind(orderController))
router.patch('/:orderId/items/:itemId/status', authenticate, orderController.updateItemStatus.bind(orderController))
```

`packages/api/src/controllers/order.controller.ts:28-40` toma `restaurantId` de la query confiando en el cliente:

```ts
const { restaurantId } = req.query
...
const orders = await this.orderService.listActive(restaurantId)
res.status(200).json(orders)
```

`packages/api/src/controllers/order.controller.ts:57-60` devuelve cualquier pedido por ID sin comprobar propietario ni restaurante:

```ts
async getById(req: Request, res: Response): Promise<void> {
    try {
        const order = await this.orderService.getById(req.params.id as string)
        res.status(200).json(order)
```

`packages/api/src/controllers/order.controller.ts:70-77` permite a cualquier autenticado cambiar el estado de cualquier ítem de cualquier pedido:

```ts
const orderId = req.params.orderId as string
const itemId = req.params.itemId as string
const { status } = req.body
await this.orderService.updateItemStatus(orderId, itemId, status)
```

Además, `packages/api/src/services/order.service.ts:69-84` no valida transiciones de estado (solo pertenencia al conjunto `pendiente | preparando | listo | entregado`); se puede saltar de `pendiente` a `entregado` o revertir estados.

**Impacto**

- Un `cliente` puede leer pedidos de otros clientes mediante `GET /orders/:id` (IDOR).
- Cualquier usuario autenticado, incluido un cliente, puede listar pedidos activos de cualquier restaurante con `GET /orders/active?restaurantId=...`, incluyendo `clientId`, mesa, notas e ítems.
- Cualquier cliente puede alterar el estado operativo de ítems de pedidos ajenos, saboteando la operación o falseando el flujo.
- La documentación `docs/arquitectura/arquitectura-api.md:323` reconoce explícitamente que ninguna ruta de pedidos aplica `authorize()`.

**Remediación**

- Restringir `GET /orders/active` y `PATCH /orders/:orderId/items/:itemId/status` por rol (`admin`, `manager`, `camarero`, `cocinero`) y comprobar que `req.user.restaurantId` coincide con el restaurante del pedido.
- En `GET /orders/:id`: permitir solo al `cliente` dueño (`order.clientId === req.user.id`), al personal del restaurante del pedido o a `admin`.
- Hacer la comprobación en servicio/repositorio: `WHERE id = ? AND (client_id = ? OR restaurant_id = ?)`.
- Implementar máquina de estados explícita (`pendiente → preparando → listo → entregado`, sin saltos ni retrocesos) y tests HTTP con `supertest` por rol y tenant.

---

### V-02 — Crítica: aislamiento multi-restaurante ausente en platos, ingredientes y pedidos

**Evidencia**

- `packages/api/src/routes/dish.routes.ts:14-18` autoriza por rol global, pero no por restaurante; `packages/api/src/controllers/dish.controller.ts:11-18` confía en `req.params.restaurantId`, y `update`/`delete`/`getById` (`dish.controller.ts:47-69`) operan solo por `req.params.id` sin comprobar el restaurante del manager ni que los ingredientes del plato pertenezcan al restaurante (`src/models/dish.model.ts:33-40` solo valida `ingredientId` no vacío y `quantity > 0`):

```ts
// dish.controller.ts:47-69
const dish = await this.dishService.update(req.params.id as string, { ... })
await this.dishService.delete(req.params.id as string)
```

- `packages/api/src/routes/ingredient.routes.ts:15-16` permite lectura a `admin`, `manager` y `cocinero`; `ingredient.controller.ts:23-29` usa `:restaurantId` de la URL sin contrastarlo con el JWT y `ingredient.controller.ts:32-38` ignora `:restaurantId` en `GET /:id`:

```ts
const ingredient = await this.ingredientService.findById(req.params.id as string)
```

- `GET /orders/active?restaurantId=...` (V-01) tampoco comprueba pertenencia del usuario al restaurante.

**Impacto**

- Un `manager` del restaurante A puede crear platos en el restaurante B cambiando `:restaurantId`, y editar/borrar platos de cualquier restaurante conociendo o enumerando su ID.
- Un `camarero` o `cocinero` puede leer platos, ingredientes e inventario de otro restaurante.
- Se pueden asociar ingredientes de otro restaurante a un plato propio, rompiendo el aislamiento de datos entre tenants.

**Remediación**

- Para roles distintos de `admin`, exigir `req.user.restaurantId === req.params.restaurantId`; para `admin` global, permitirlo explícitamente si es el diseño.
- En `getById`/`update`/`delete`, recuperar el recurso con `WHERE id = ? AND restaurant_id = ?` usando el restaurante efectivo del usuario, no solo el ID.
- Validar que todos los `ingredientId` de un plato pertenecen al mismo `restaurantId`.
- Considerar un middleware/política común de tenant para todas las rutas anidadas bajo `/restaurants/:restaurantId`.

---

### V-03 — Alta: creación de pedidos sin validar pertenencia, disponibilidad ni cantidades

**Evidencia** — `packages/api/src/controllers/order.controller.ts:9-16` acepta `restaurantId`, `tableId` e `items` del cuerpo, y `packages/api/src/services/order.service.ts:21-37` solo valida `restaurantId` no vacío y expande `quantity` sin comprobar platos, pertenencia ni cantidades:

```ts
const items: OrderItem[] = []
for (const item of request.items) {
    for (let i = 0; i < item.quantity; i++) {
        items.push({
            id: randomUUID(),
            dishId: item.dishId,
            quantity: 1,
            notes: item.notes,
            status: 'pendiente'
        })
    }
}
```

El repositorio inserta `dish_id` con una FK global a `dishes` (`src/repositories/order.repository.ts:44-55`), sin relación con el `restaurant_id` del pedido.

**Impacto**

- Un cliente o empleado puede crear pedidos en cualquier restaurante referenciando platos de otro restaurante (`dishId` ajeno), platos no disponibles o inexistentes.
- No se validan cantidades: `quantity` negativa, cero, decimal, no numérica o enorme. Un valor como `1e9` provoca un bucle gigantesco y agotamiento de CPU/memoria/BD (DoS de aplicación) desde una cuenta de cliente trivial de crear.
- Se pueden crear pedidos huérfanos o inconsistentes que luego aparecen en la cola del restaurante.

**Remediación**

- Validar con esquema (Zod/Joi/Validación manual consistente): `items` array no vacío con máximo de líneas, `quantity` entero positivo con límite razonable, `dishId` string, `notes` con longitud máxima.
- Consultar cada plato y comprobar que existe, está disponible y que `dish.restaurantId === order.restaurantId`; rechazar si no coincide; calcular precios en servidor.
- Crear el pedido y sus ítems en una transacción; limitar el número de ítems y la expansión total de cantidades por pedido.
- Añadir rate limiting también a `POST /orders`.

---

### V-04 — Media: CORS abierto a cualquier origen

**Evidencia** — `packages/api/src/app.ts:16`:

```ts
app.use(cors())
```

La configuración por defecto de `cors` equivale a `Access-Control-Allow-Origin: *`.

**Impacto**

- Cualquier sitio web puede realizar peticiones cross-origin a la API y leer respuestas si dispone de un token (por ejemplo, si hay XSS o el token se comparte).
- La autenticación usa cabecera `Authorization: Bearer`, no cookies, por lo que el riesgo directo es menor que con credenciales automáticas; aun así, amplía la superficie de abuso y es insegura por defecto.

**Remediación**

- Configurar lista blanca explícita de orígenes por entorno (`web-admin`, `web-empleados`, `web-clientes`), `allowedHeaders: ['Authorization', 'Content-Type']` y métodos permitidos; no usar `*` en producción.

---

### V-05 — Baja: alcance inconsistente en restaurantes y sobreexposición de datos

**Evidencia** — `packages/api/src/controllers/restaurant.controller.ts:34-48` filtra el listado para no admin por `user.restaurantId`, pero `GET /restaurants/:id` (`src/routes/restaurant.routes.ts:16`, `restaurant.controller.ts:25-31`) permite a cualquier autenticado consultar cualquier restaurante. Además, `src/routes/restaurant.public.routes.ts:13-14` expone todos los restaurantes y su detalle sin autenticación, y `toJSON()` (`restaurant.controller.ts:80-92`) incluye `email`, `phone`, `ownerFirstName` y `ownerLastName`.

**Impacto**

- Control de acceso inconsistente respecto al listado.
- Exposición pública de datos de contacto y nombres de propietarios que podrían no ser necesarios para la carta pública (privacidad).

**Remediación**

- Definir DTOs distintos: público solo nombre, dirección, logo y datos de contacto comercial necesarios; evitar nombre del propietario/email si no es imprescindible.
- Si `GET /restaurants/:id` es para datos internos, aplicar la misma restricción por `user.restaurantId` que `getAll()`.
- Documentar qué datos son públicos por diseño.

---

## A02 — Cryptographic Failures

### V-06 — Crítica: `JWT_SECRET` hardcodeado como fallback

**Evidencia** — `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:4`:

```ts
const JWT_SECRET: string = process.env.JWT_SECRET || 'super-secret-resttek-key'
```

`packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:5`:

```ts
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-resttek-key'
```

La verificación (`middlewares.ts:24-26`) confía en cualquier token firmado con ese secreto y vuelca el payload en `req.user`:

```ts
const decoded = jwt.verify(token, JWT_SECRET)
req.user = decoded
next()
```

**Impacto**

- El repositorio no carga `.env` (aunque `dotenv` esté instalado), por lo que sin exportar la variable en la shell la API usa un secreto público conocido.
- Un atacante puede firmar un JWT con `{ id, role: 'admin', restaurantId: null }` y obtener acceso administrativo total: empleados, restaurantes, platos, ingredientes, etc.
- La duplicación del fallback en dos ficheros aumenta el riesgo de configuraciones divergentes.

**Remediación**

- Eliminar el fallback y centralizar la configuración en un módulo único que lea `JWT_SECRET` y **falle al arrancar** si falta, es demasiado corto o coincide con un valor de ejemplo.
- Generar un secreto aleatorio de al menos 256 bits (32 bytes) con un gestor de secretos; rotarlo periódicamente (y rotar el actual si se ha usado el fallback).
- Cargar configuración con `dotenv` o el gestor de secretos del entorno antes de importar módulos que leen `process.env` al cargarse; o leer el secreto mediante función/servicio.
- Añadir un test que verifique que la aplicación no arranca sin `JWT_SECRET`.

---

### V-07 — Media: credenciales por defecto y contraseñas en claro en el seed

**Evidencia** — `packages/api/src/scripts/seed.ts:15-27` crea el administrador con contraseña igual a su email:

```ts
passwordHash: await authService.hashPassword('admin@resttek.com'),
...
console.log('Admin created: admin@resttek.com / admin@resttek.com')
```

`seed.ts:44-56` hace lo mismo con el resto de empleados/clientes, y `seed.ts:204-216` imprime todas las credenciales en claro (también documentadas en `README.md:94-113`).

**Impacto**

- En desarrollo son credenciales de prueba conocidas, pero si el seed se ejecuta en un entorno accesible o producción se crea una cuenta `admin` con contraseña pública trivial.
- Las contraseñas quedan registradas en consola/historial/logs.
- Combinado con V-09 (sin rate limiting) y V-10 (sin política de contraseñas), el riesgo aumenta.

**Remediación**

- Bloquear el seed si `NODE_ENV === 'production'` o exigir una bandera explícita de entorno de desarrollo.
- Generar contraseñas aleatorias por ejecución o leerlas de variables de entorno, sin imprimirlas en claro.
- Forzar cambio de contraseña en el primer acceso si se despliega con datos de ejemplo.

---

### V-08 — Baja (condicional): API sin TLS ni HSTS en el código

**Evidencia** — `packages/api/src/server.ts:11` inicia un servidor HTTP convencional; `packages/api/src/app.ts:14-27` no configura redirección a HTTPS ni cabecera `Strict-Transport-Security`.

**Impacto**

- En localhost es aceptable para desarrollo.
- Si la API se expone directamente en producción, las contraseñas de login y los tokens `Bearer` viajan sin cifrado y pueden ser interceptados.

**Remediación**

- En producción, servir siempre detrás de un proxy/plataforma con TLS obligatorio y redirección HTTP→HTTPS, añadiendo HSTS.
- No exponer directamente el puerto de la API a Internet sin TLS.
- Valorar cookies `Secure`/`HttpOnly`/`SameSite` si en el futuro se migra la sesión a cookies.

---

## A03 — Injection

**Sin hallazgos explotables confirmados.**

- Todas las consultas revisadas de los repositorios usan placeholders `?` y parámetros enlazados (`SqliteEmployeeRepository.ts:17-22,26-38`, `ingredient.repository.ts:25-58`, `dish.repository.ts:32-88`, `order.repository.ts:44-149`, `restaurant.repository.ts:26-53`). La única construcción dinámica (`findAll`) solo concatena la cláusula fija `WHERE role = ?` y envía el rol como parámetro.
- No se encontraron llamadas a `eval`, `new Function`, `child_process`, `exec`/`spawn` ni construcción de HTML en `packages/api/src`.
- La API devuelve JSON; los campos de texto almacenados no se escapan a HTML, pero la responsabilidad de escape corresponde a los frontends que los rendericen (no auditados aquí; revisar que usen interpolación Angular y no `innerHTML`).

**Recomendación preventiva**

- Mantener la parametrización actual y no concatenar identificadores/columnas desde input.
- Añadir validación de esquema a todos los bodies/query params (ver V-17).

---

## A04 — Insecure Design

> Los hallazgos V-01, V-02 y V-03 también aplican a diseño inseguro. Se listan aquí los específicos no cubiertos arriba.

### V-09 — Alta: ausencia de rate limiting y controles anti-abuso

**Evidencia** — `packages/api/src/contexts/employee/infrastructure/http/auth.routes.ts:6-7` expone login y registro sin limitador; `packages/api/src/app.ts:14-27` solo monta `cors`, `express.json()` y rutas; no hay `express-rate-limit`, bloqueo de cuentas, backoff ni CAPTCHA.

```ts
router.post('/login', authController.login)
router.post('/register', authController.register)
```

El registro (`RegisterClientUseCase.ts:52-56`) emite inmediatamente un JWT válido tras crear la cuenta.

**Impacto**

- Fuerza bruta de contraseñas, credential stuffing y enumeración/ataque a cuentas privilegiadas.
- Creación masiva de cuentas y spam de pedidos; agotamiento de BD.
- Las credenciales de seed (contraseña = email) son objetivos triviales si están activas.

**Remediación**

- Añadir `express-rate-limit` con almacén compartido (Redis) en producción: límite estricto por IP y por email en `/auth/login` y `/auth/register`, límite global por IP y límites específicos en escritura (`POST/PUT/PATCH/DELETE`).
- Backoff progresivo o bloqueo temporal tras intentos fallidos, con registro de eventos (ver V-18); valorar CAPTCHA/verificación de email en registro público.
- Configurar `trust proxy` correctamente si va detrás de proxy para no confiar en `X-Forwarded-For` de forma insegura.

### V-10 — Alta: sin política de contraseñas

Ver detalle en A07 (V-10).

### V-12 — Baja: JWT de 8 h sin revocación ni revalidación

Ver detalle en A07 (V-12).

### V-13 — Baja: paginación de empleados sin cotas máximas ni validación

**Evidencia** — `packages/api/src/contexts/employee/infrastructure/http/EmployeeController.ts:38-42`:

```ts
const limit = parseInt(req.query.limit as string) || 10
const offset = parseInt(req.query.offset as string) || 0
const employees = await this.employeeRepository.findAll(limit, offset, role)
```

`SqliteEmployeeRepository.ts:26-38` construye `LIMIT ? OFFSET ?` con esos valores. `limit=-1` se propaga como `-1`, y en SQLite `LIMIT -1` significa sin límite, devolviendo todos los empleados y sus emails/roles; `limit` puede ser arbitrariamente grande y `offset` negativo.

**Impacto**

Bajo (solo afecta a usuarios `admin`), pero permite extracción masiva de datos y respuestas lentas.

**Remediación**

- Clamp explícito: entero finito, `limit` entre 1 y 100/200, `offset >= 0`; rechazar valores inválidos con 400.

---

## A05 — Security Misconfiguration

> V-06 (JWT secreto hardcodeado), V-07 (seed), V-04 (CORS) y V-05 (datos de restaurantes) también son fallos de configuración; se detallan en sus categorías principales.

### V-14 — Baja: sin cabeceras de seguridad y `X-Powered-By` expuesto

**Evidencia** — `packages/api/src/app.ts:14-33` no usa `helmet`, no define `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, `Referrer-Policy` ni `Strict-Transport-Security`, y no desactiva `x-powered-by` (Express envía `X-Powered-By: Express`).

**Impacto**

Menor en una API JSON, pero facilita fingerprinting y carece de defensas en profundidad.

**Remediación**

- Añadir `helmet()` con configuración para API y `app.disable('x-powered-by')`.
- Servir siempre detrás de HTTPS/reverse proxy con HSTS y valorar restringir interface de escucha.

### V-15 — Baja: fuga de mensajes internos de error y JSON inválido tratado como 500

**Evidencia** — `packages/api/src/controllers/order.controller.ts:19-24` devuelve directamente `error.message` de **cualquier** `Error`:

```ts
} catch (error) {
    if (error instanceof Error) {
        res.status(400).json({ error: error.message })
    } else {
        res.status(500).json({ error: 'Internal Server Error' })
    }
}
```

Puede exponer mensajes internos de SQLite (por ejemplo `SQLITE_CONSTRAINT`/FK) o de implementación (`request.items is not iterable`). Además, `errorHandler.ts:15-32` trata cualquier error no-`AppError` como 500; un `SyntaxError` de `express.json()` por JSON malformado debería responder 400, no 500.

**Remediación**

- En `OrderController`, no devolver `error.message` salvo para errores de dominio esperados; usar `next(error)` y centralizar en `errorHandler`.
- En `errorHandler`, respetar `err.status`/`err.statusCode` de errores de body-parser (400) y mapear errores conocidos; nunca devolver mensajes de errores no controlados.
- Añadir validación de entrada para que entradas inválidas no lleguen a SQLite.

### Observaciones de configuración (informativas)

- `packages/api/resttek.db` tiene permisos `644` (`-rw-r--r--`), legible por cualquier usuario local, y contiene hashes bcrypt y datos personales. En producción usar permisos `600`/directorio restringido y almacenamiento separado. No está trackeado en git y `.gitignore` ignora `*.db` y `.env*`, lo cual es correcto.
- `server.ts:11` usa `app.listen(PORT)` sin host, escuchando en todas las interfaces por defecto; en producción ir detrás de reverse proxy HTTPS y, si aplica, bind a `127.0.0.1`/red privada.
- `express.json()` no configura `limit` explícito; el valor por defecto de `body-parser` es `100kb`, lo que acota el impacto, pero conviene fijarlo explícitamente y ajustarlo a lo esperado.

---

## A06 — Vulnerable and Outdated Components

### V-16 — Alta: dependencias vulnerables/desactualizadas

**Evidencia** — `npm audit --workspace=@resttek/api --omit=dev` sobre el árbol de producción de la API reporta **16 vulnerabilidades**: 2 críticas, 6 altas, 6 moderadas y 2 bajas. Con desarrollo incluido: **26 vulnerabilidades** (4 críticas, 12 altas, 7 moderadas, 3 bajas).

- Directa en producción: `sqlite3` `5.1.7` (`^5.1.7`) marcada **high**; su corrección disponible requiere salto mayor a `6.0.1`. Arrastra `tar 6.2.1` (**critical**), `node-gyp 8.4.1` (**high**), `ip-address 10.1.0` (**high**, con advisories de bypass SSRF/trust-boundary), `cacache`/`glob`/`rimraf`/`@tootallnate/once`, etc.
- Transitivas de `express 5.2.1`:
  - `proxy-addr 2.0.7` — **critical** (IP spoofing vía IPv4-mapped IPv6 trust subnet).
  - `body-parser 2.2.2` — **high** (DoS con `limit` inválido y DoS por trailing bytes tras cuerpo comprimido; alcanzable vía `express.json()`).
  - `qs 6.15.0` — **moderate** (varias DoS).
  - `semver 7.7.4`, `brace-expansion 1.1.13` — high/moderate (ReDoS/expansión).
- Desarrollo: `vitest 3.2.4` (**critical**, incluye `tinypool 1.1.1` critical por prototype pollution/RCE en opciones de worker), `vite 7.3.1` (**high**), `esbuild 0.27.4` (**low**).

**Impacto**

- `body-parser`: DoS remoto sobre la API al procesar peticiones JSON comprimidas o valores límite.
- `sqlite3`/`tar`/`node-gyp`/`ip-address`: vulnerabilidades críticas/altas en el árbol de producción; `tar` y `node-gyp` se explotan principalmente en instalación/build, pero quedan expuestas y son corregibles.
- `proxy-addr`: riesgo crítico si se confía en proxies/`X-Forwarded-For`; actualmente no hay `trust proxy` configurado, por lo que la explotabilidad directa es menor.
- `vitest`/`tinypool`: afecta a desarrollo/CI (RCE si se ejecuta UI o se procesan mocks no confiables).

**Remediación**

- Actualizar `sqlite3` a `6.0.1` (revisar compatibilidad), actualizar `express`/transitivas a versiones corregidas y `vitest`/`vite` a versiones parcheadas; revisar `package-lock.json` tras actualizar.
- Añadir `overrides` en `package.json` si alguna transitiva no se actualiza con el padre.
- Integrar `npm audit --omit=dev --audit-level=high` en CI y Dependabot/Renovate; fijar `engines`/`.nvmrc`.

---

## A07 — Identification and Authentication Failures

### V-10 — Alta: ausencia de política de contraseñas

**Evidencia** — `packages/api/src/contexts/employee/infrastructure/http/AuthController.ts:28-33` pasa la contraseña del registro sin validación; `RegisterClientUseCase.ts:32-38` solo comprueba email duplicado y hashea lo recibido; `CreateEmployeeUseCase.ts:28-38` tiene el mismo patrón. `Employee.create()` (`src/contexts/employee/domain/Employee.ts:43-63`) solo valida que el hash no esté vacío:

```ts
if (!props.passwordHash || props.passwordHash.trim() === '') {
    throw new PasswordHashRequiredError()
}
```

**Impacto**

- Se aceptan contraseñas vacías (`""`), de un solo carácter o triviales.
- `bcrypt` acepta cadenas vacías y trunca a 72 bytes: contraseñas que difieran solo a partir del byte 72 serían equivalentes si no se rechazan explícitamente.
- Credenciales débiles facilitan fuerza bruta y reutilización en credential stuffing.
- No hay verificación de email en el registro.

**Remediación**

- Validar en caso de uso/dominio (no solo en el controlador): tipo string, longitud mínima (por ejemplo 12 caracteres), máximo razonable (72 bytes si se mantiene bcrypt; valorar Argon2id/scrypt), rechazar vacías, comunes, filtradas o iguales al email.
- Aplicar la misma política en registro, alta de empleados y cualquier cambio de contraseña.
- Añadir verificación de email y considerar subir el coste de bcrypt (12+) manteniendo protección ante contraseñas largas.

---

### V-11 — Media: enumeración de usuarios

**Evidencia** — `packages/api/src/contexts/employee/application/LoginUseCase.ts:29-35` evita `bcrypt.compare` cuando el email no existe:

```ts
const employee = await this.employeeRepository.findByEmail(dto.email)
if (!employee) {
    throw new InvalidCredentialsError()
}
const isValid = await this.authService.comparePasswords(dto.passwordRaw, employee.passwordHash)
```

Esto produce una diferencia de tiempos medible entre email inexistente y existente. Además, `RegisterClientUseCase.ts:33-36` devuelve un error específico `DuplicatedEmailError` (`src/errors/DomainErrors.ts:39-43`, mensaje `"El email ya está en uso"`, estado 400 vía `errorHandler.ts:15-28`).

**Impacto**

- Permite confirmar si un correo pertenece a un empleado, manager o administrador, útil para ataques dirigidos y fuerza bruta.
- La diferencia de tiempos puede explotarse remotamente con suficientes muestras.

**Remediación**

- Ejecutar un hash/comparación ficticia con `bcrypt` cuando el usuario no exista para igualar tiempos.
- En registro, considerar respuesta genérica y verificación por email en lugar de revelar duplicados.
- Unificar mensajes de error de autenticación.

---

### V-12 — Baja: ciclo de vida y validación de JWT mejorables

**Evidencia** — `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:17-19` firma con `expiresIn: '8h'`; `middlewares.ts:24-27` hace `jwt.verify(token, JWT_SECRET)` sin `algorithms`, `issuer` ni `audience`, asigna el payload tal cual a `req.user` y no consulta la BD. El JWT incluye `id`, `role` y `restaurantId` (`LoginUseCase.ts:40-44`) y `authorize` confía en `req.user.role`; no hay `jti`, lista de revocación ni invalidación al eliminar/cambiar de rol a un empleado.

**Impacto**

- Un empleado eliminado o degradado conserva sus privilegios anteriores hasta 8 horas; un token filtrado no puede revocarse.
- `jsonwebtoken` 9 rechaza `none` por defecto y con secreto string restringe a HMAC, por lo que no se observó bypass `alg:none`; son medidas de defensa en profundidad pendientes.
- Aumenta el riesgo si se migra a claves asimétricas/multi-issuer o se reutiliza el middleware.

**Remediación**

- Reducir la vida del access token (por ejemplo 15 minutos) con refresh tokens rotativos revocables, o incluir `tokenVersion`/`jti` y comprobar versión/estado del usuario en BD en `authenticate`.
- Invalidar tokens al cambiar contraseña/rol o eliminar empleado; almacenar refresh tokens hasheados.
- Verificar con `{ algorithms: ['HS256'], issuer: 'resttek-api', audience: 'resttek-clients' }` y validar el payload con esquema antes de usarlo; firmar con los mismos claims.

---

## A08 — Software and Data Integrity Failures

### V-17 — Media: ausencia de validación de esquema/tipos de datos externos

**Evidencia** — Los controladores pasan `req.body.*` directamente a los servicios sin validación estructural ni de tipos. Por ejemplo, `packages/api/src/controllers/dish.controller.ts:9-19` y `src/services/dish.service.ts:88-122`:

```ts
price: req.body.price,
available: req.body.available ?? true,
...
if (props.price <= 0) throw new InvalidPriceError()
```

- `price: "abc"` hace que `"abc" <= 0` sea `false` (comparación NaN), por lo que se acepta y persiste; `price: "10"` también se acepta como cadena.
- `available: "false"` es truthy y el repositorio lo convierte a `1` (`dish.repository.ts:62,67`), ignorando la intención del cliente.
- `currentStock: "abc"` en `IngredientService` (`ingredient.service.ts:75-103`) pasa `props.currentStock < 0` como `false` y persiste un valor no numérico en una columna `REAL`.
- `ingredients` no se valida como array; un objeto u otro tipo provoca errores de runtime (y en pedidos, el bucle de cantidad, ver V-03).
- `logoUrl` se almacena y devuelve sin validar esquema/longitud (`restaurant.controller.ts:17,72`, `restaurant.service.ts`).

No se detectó deserialización insegura (`eval`, `node-serialize`, etc.) ni mass assignment: los controladores extraen campos explícitos, lo cual es correcto.

**Impacto**

Corrupción de datos y reglas de negocio, comportamientos inesperados por coerción de tipos, errores 500 y posible bypass de validaciones (disponibilidad o stock con tipos incorrectos).

**Remediación**

- Validar todos los cuerpos/query/params con un esquema tipado (Zod/Joi/Ajv) en un middleware o capa de entrada, incluyendo `typeof`, rangos, longitudes máximas y arrays; convertir/normalizar antes de llegar al servicio.
- Validar `logoUrl` como URL `https?://` o ruta permitida con longitud máxima; si en el futuro se descarga desde servidor, aplicar controles anti-SSRF (ver A10).
- Añadir tests de integración HTTP con `supertest` (ya instalado, sin uso) para tipos inválidos y límites.

### V-19 — Informativa: lockfile presente pero sin CI/auditoría automatizada

**Evidencia**

- Existe `package-lock.json` en la raíz con resolución determinista de dependencias; no se encontró `.github/` ni workflows de CI, ni `engines` en `package.json`.
- No hay integración de `npm audit`/SCA en pipeline ni pruebas HTTP de seguridad; las pruebas existentes son unitarias en `packages/api/src`.

**Impacto**

La integridad de dependencias y los regresiones de control de acceso dependen de ejecuciones manuales; no se detectan automáticamente.

**Remediación**

Crear CI que ejecute `npm ci`, `npm test`, `npm audit --omit=dev --audit-level=high`, build de frontends y tests HTTP con `supertest` para autorizaciones; añadir Dependabot/Renovate y `engines`/`.nvmrc`.

---

## A09 — Security Logging and Monitoring Failures

### V-18 — Media: sin logging de seguridad, auditoría de eventos ni monitorización

**Evidencia**

- No hay middleware de logs de peticiones (`morgan`, `pino`, `winston` o equivalente) en `packages/api/src/app.ts:14-33`.
- Los únicos `console.log`/`console.error` están en `server.ts` (arranque) y `seed.ts`; no hay logs en controladores, casos de uso ni rutas.
- `errorHandler.ts:15-32` no registra errores 500 ni `AppError`; simplemente responde.
- `OrderController` captura los errores y responde sin registrar nada (`order.controller.ts:19-25,38-40,52-54,61-67,78-84`).
- No se registran eventos sensibles: logins exitosos/fallidos, registros, altas/cambios de empleados, cambios de platos/ingredientes, cambios de estado de pedidos, accesos 401/403, ni hay alertas.

**Impacto**

No hay trazabilidad forense ni detección de ataques: fuerza bruta (V-09), manipulación de pedidos (V-01), accesos cruzados (V-02) o errores 500 pasan desapercibidos. Dificulta la respuesta a incidentes y la auditoría de acciones administrativas.

**Remediación**

- Introducir logger estructurado (por ejemplo `pino`) con `requestId`, método, ruta, estado, latencia e IP; nunca loguear contraseñas, tokens ni secretos.
- Registrar eventos de seguridad con usuario (si existe), resultado y motivo: login OK/fallo, registro, 401/403, cambios de rol/empleado, modificaciones de carta y transiciones de estado de pedidos.
- Loguear errores 500 con stack solo en servidor (nunca en respuesta) y configurar alertas por tasa de 401/403, errores 5xx y patrones anómalos.
- Corregir V-07 para no imprimir credenciales en logs.

---

## A10 — Server-Side Request Forgery (SSRF)

**Sin hallazgo confirmado.**

- Se buscó en todo `packages/api/src` el uso de `fetch`, `axios`, `http.request`, `https.request`, `got` o similar: **no existen peticiones salientes** desde la API.
- `logoUrl` de restaurantes se guarda en BD y se devuelve en respuestas (`restaurant.controller.ts:17,72,89`; `restaurant.repository.ts:42-53`), pero no se descarga ni se solicita desde el servidor; no hay sink SSRF.
- Las únicas conexiones externas son a SQLite local (`config/database.ts`), no controladas por el usuario.
- La dependencia transitiva `ip-address` aparece con advisories relacionados con SSRF en `npm audit` (V-16), pero pertenece al árbol de herramientas de compilación de `sqlite3`/`node-gyp`, no a una ruta de petición de la aplicación.

**Recomendación preventiva (si se añade descarga de logos/imágenes o webhooks)**

Validar esquema (`http`/`https`), resolver DNS y bloquear rangos privados/loopback/link-local/metadatos, no seguir redirecciones sin revalidar cada salto, imponer timeouts y límites de tamaño, y considerar lista blanca de dominios.

---

## Controles positivos observados

- Consultas SQL parametrizadas (`?`) de forma consistente en todos los repositorios revisados; sin concatenación de entrada de usuario en SQL.
- Contraseñas almacenadas con `bcrypt` (10 rondas); no se exponen hashes en las respuestas de los controladores.
- JWT con expiración de 8 h y verificación de firma; `authorize` comprueba el rol contra listas explícitas.
- `errorHandler` devuelve mensaje genérico y sin stack para errores no controlados en el flujo que pasa por `next(error)`.
- En creación de pedidos, `clientId` se obtiene del JWT y no del body (`order.controller.ts:10-16`), evitando suplantación directa de cliente en ese campo.
- Registro de clientes no permite mass assignment de rol: `RegisterClientUseCase.ts:46-47` fuerza `role: 'cliente'` y `restaurantId: null`; el controlador solo extrae campos concretos.
- Rutas de empleados y escritura de restaurantes/ingredientes protegidas por rol (`employee.routes.ts:7-9`, `restaurant.routes.ts:14,17`, `ingredient.routes.ts:14,17-18`).
- `.gitignore` excluye `.env*` y `*.db`; `packages/api/resttek.db` no está trackeado en git; existe `package-lock.json`.
- No hay `eval`, `new Function`, deserialización insegura ni peticiones salientes (SSRF).

---

## Prioridad recomendada de corrección

1. **V-06** — Eliminar el fallback de `JWT_SECRET` y exigir secreto robusto al arrancar.
2. **V-01, V-02, V-03** — Autorización por rol/tenant en pedidos, platos e ingredientes; validación y límites en creación de pedidos.
3. **V-16** — Actualizar dependencias vulnerables (especialmente `body-parser`, `sqlite3`, `proxy-addr`, `vitest`).
4. **V-09, V-10** — Rate limiting en autenticación y política de contraseñas.
5. **V-11, V-12, V-04, V-17, V-18** — Endurecimiento de autenticación, CORS, validación de entrada y logging.
6. **V-05, V-07, V-08, V-13, V-14, V-15, V-19** — Endurecimiento de configuración, despliegue y CI.
