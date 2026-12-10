# Informe del proyecto Resttek

## 1. ¿De qué trata?

**Resttek** es una plataforma de gestión de restaurantes compuesta por tres aplicaciones web y una API central:

- **Panel de administración** para dar de alta restaurantes, empleados, platos e ingredientes.
- **App de empleados** para gestionar la operativa diaria: cocina (preparación de pedidos), barra y salón (entrega).
- **App de clientes** para consultar restaurantes, ver la carta, hacer pedidos y seguir su estado.
- **API** que centraliza la lógica de negocio, la autenticación y la persistencia en SQLite.

El dominio gira en torno a **restaurantes, empleados (que incluyen a los clientes), ingredientes, platos y pedidos**, con roles diferenciados (`admin`, `manager`, `cocinero`, `camarero`, `cliente`) y un flujo de estados de pedido (`pendiente → preparando → listo → entregado`).

---

## 2. Tecnologías utilizadas

| Ámbito | Tecnología |
| --- | --- |
| Monorepo | **npm workspaces** (un solo `npm install` para todo) |
| Backend | **Node.js 22+**, **Express 5**, **TypeScript 5.9**, ESM (`"type": "module"`) |
| Base de datos | **SQLite** (`sqlite3`), fichero `packages/api/resttek.db` |
| Autenticación | **JWT** (`jsonwebtoken`) + hash de contraseñas con **bcrypt** |
| Frontend | **Angular 21** standalone, **signals**, **zoneless**, RxJS para HTTP y **Lucide Angular** para iconos |
| Librería compartida | `@resttek/web-shared` (auth, interceptors, login/register, `API_URL`), consumida desde fuente |
| Tests | **Vitest** (solo API, tests unitarios junto al código) |
| Herramientas dev | `tsx watch` (API), Angular CLI / `ng serve` (frontends) |

> Requisitos mínimos: Node.js 22+, npm 10+ y Git 2.40+.

---

## 3. Arquitectura

### 3.1 Visión general

Es un **monorepo** con 5 paquetes bajo `packages/`:

```
packages/
├── api/             → Backend Express + SQLite (:3000)
├── web-admin/       → Panel de administración (:4200)
├── web-empleados/   → App de cocina / barra / salón (:4201)
├── web-clientes/    → App de pedidos para clientes (:4202)
└── web-shared/      → Librería Angular compartida (sin puerto)
```

Los tres frontends dependen de `web-shared` y **no dependen entre sí**. Todos envían las peticiones a la API a través de un **proxy de desarrollo** (`/api` → `http://localhost:3000`), definido en el `proxy.conf.json` de cada app.

### 3.2 Backend: dos estilos arquitectónicos

En la API conviven dos formas de organizar el código:

1. **Hexagonal + DDD** en el contexto `employee` (`src/contexts/employee/`), con tres capas:
   - `domain/` → entidad `Employee`, value objects (`Role`, `Email`), interfaces de repositorio.
   - `application/` → casos de uso (`LoginUseCase`, `CreateEmployeeUseCase`, `RegisterClientUseCase`).
   - `infrastructure/` → repositorio SQLite, servicio bcrypt y adaptadores HTTP.
2. **Arquitectura por capas** para `restaurant`, `dish`, `ingredient` y `order`, con carpetas transversales:
   - `models/` → interfaces TypeScript y funciones de normalización.
   - `repositories/` → interfaz + implementación SQLite en el mismo fichero.
   - `services/` → lógica de negocio.
   - `controllers/` → adaptadores HTTP.
   - `routes/` → rutas y composición de dependencias.

**Detalles clave de la API:**

- Todo cuelga de `/api/v1`, salvo `GET /health`.
- Middlewares `authenticate` (verifica JWT) y `authorize(roles)` (comprueba rol).
- Jerarquía de errores `AppError` traducida a códigos HTTP por un `errorHandler` central.
- Base de datos: el esquema se crea automáticamente con `CREATE TABLE IF NOT EXISTS` al arrancar (sin herramienta de migraciones). Con `NODE_ENV=test` usa SQLite en memoria.
- En los pedidos, `quantity: 3` se guarda como 3 filas de `order_items` con `quantity: 1` para seguir el estado de cada unidad.

### 3.3 Frontend: feature-based con signals

- **Angular 21 standalone**, sin NgModules, con **signals** y modo **zoneless**.
- **`web-admin` y `web-empleados`**: cada feature se organiza en `models/`, `pages/`, `services/` y `store/`. El patrón **Store** (servicio con signals de solo lectura) concentra el estado; los componentes hablan con el store y este usa `firstValueFrom`. `OrderStore` en empleados hace *polling* cada 30 s.
- **`web-clientes`**: modelos y servicios centralizados en `core/`; los componentes llaman directamente a los servicios con `.subscribe()`. El único store es `CartStore`, local y sin HTTP. Hay *polling* en "Mis pedidos" (10 s) y detalle de pedido (5 s).
- **Autenticación compartida**: `AuthStore` (signals + `localStorage`), `AuthService`, `authGuard`, `authInterceptor` (añade `Bearer <token>`) y `errorInterceptor` (401 → limpia sesión y redirige a login).
- **Routing** con lazy loading, aunque no de forma universal en todas las apps.

> Aviso de mantenimiento: el **design system está duplicado** en los `src/styles.css` de las tres apps; `web-shared/src/lib/styles/base.css` no se importa. Los cambios de estilos comunes deben replicarse en las tres.

### 3.4 Modelo de datos

Tablas principales: `restaurants`, `employees` (incluye clientes con `role = 'cliente'`), `ingredients`, `dishes`, `dish_ingredients` (N:M), `orders` y `order_items`. Todas las entidades se relacionan con un restaurante salvo clientes y admin, que no tienen `restaurant_id`.

---

## 4. Diagrama de aplicaciones, puertos y arranque

```mermaid
graph TB
    subgraph MONOREPO["Monorepo Resttek (npm workspaces)"]
        subgraph FRONT["Frontends Angular 21"]
            ADMIN["<b>web-admin</b><br/>Puerto 4200<br/><i>Panel de administración</i><br/>Restaurantes, empleados, platos e ingredientes<br/><code>npm run dev:admin</code>"]
            EMP["<b>web-empleados</b><br/>Puerto 4201<br/><i>Operativa de empleados</i><br/>Cocina, barra y salón<br/><code>npm run dev:empleados</code>"]
            CLI["<b>web-clientes</b><br/>Puerto 4202<br/><i>App de pedidos</i><br/>Carta, carrito y seguimiento<br/><code>npm run dev:clientes</code>"]
        end

        SHARED["<b>@resttek/web-shared</b><br/><i>Librería compartida</i><br/>Auth, interceptors, login/register, API_URL<br/>(sin puerto, se consume desde fuente)"]

        API["<b>@resttek/api</b><br/>Puerto 3000<br/><i>Backend Express 5 + TypeScript</i><br/>REST /api/v1 + JWT<br/><code>npm run dev:api</code>"]

        DB[("<b>SQLite</b><br/>packages/api/resttek.db")]
    end

    ADMIN -->|"depende de"| SHARED
    EMP -->|"depende de"| SHARED
    CLI -->|"depende de"| SHARED

    ADMIN -->|"proxy /api → :3000"| API
    EMP -->|"proxy /api → :3000"| API
    CLI -->|"proxy /api → :3000"| API

    API -->|"sqlite3"| DB
```

### Resumen de aplicaciones

| Aplicación | Puertos | Comando de arranque | Para qué sirve |
| --- | --- | --- | --- |
| `@resttek/api` | **3000** | `npm run dev:api` | API REST (`/api/v1`) con autenticación JWT y persistencia SQLite. Expone `/health`. |
| `@resttek/web-admin` | **4200** | `npm run dev:admin` | Administración global: restaurantes, empleados, ingredientes y platos. |
| `@resttek/web-empleados` | **4201** | `npm run dev:empleados` | Vista operativa por rol: cocina (preparar), barra y salón (entregar). |
| `@resttek/web-clientes` | **4202** | `npm run dev:clientes` | Experiencia de cliente: navegar restaurantes, ver carta, pedir y seguir pedidos. |
| `@resttek/web-shared` | — | — | Librería Angular compartida: auth, interceptores, componentes de login/registro y token `API_URL`. |

### Puesta en marcha rápida

```bash
npm install        # instala todos los workspaces
npm run seed       # crea datos de prueba e imprime credenciales

# En terminales separadas:
npm run dev:api          # API       → http://localhost:3000
npm run dev:admin        # Admin     → http://localhost:4200
npm run dev:empleados    # Empleados → http://localhost:4201
npm run dev:clientes     # Clientes  → http://localhost:4202
```

Acceso de prueba: la contraseña de cada usuario es su propio email (p. ej. `admin@resttek.com` / `admin@resttek.com`). Ver `README.md` para el listado completo.

> En desarrollo, accede siempre por el puerto del frontend: su proxy reenvía `/api` al backend y evita problemas de CORS.

---

## 5. Verificación y tests

- Tests solo en la API, con **Vitest**: `npm test` desde la raíz.
- No hay tests de frontend: la comprobación es `npm run build -w <paquete>`.
- No existen scripts de lint ni typecheck; `tsc --noEmit` falla hoy en `src/scripts/seed.ts`, así que no se usa como puerta limpia.

---

## 6. Documentación adicional

- `docs/arquitectura/arquitectura-general.md` — visión macro, flujo de datos y auth.
- `docs/arquitectura/arquitectura-api.md` — estilos, capas, endpoints y middlewares.
- `docs/arquitectura/arquitectura-frontend.md` — stores, signals, routing y design system.
- `docs/dominio/modelo-datos.md` — esquema completo y relaciones.
- `docs/dominio/glosario.md` — terminología de dominio y patrones.
