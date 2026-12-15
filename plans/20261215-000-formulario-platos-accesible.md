# Formulario de platos accesible con teclado

## Metadatos

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | no aplica |
| Tipo | feature |
| Estado | borrador |
| Prioridad | alta |
| Estimación | ~155 min en total |
| Rama | — |

## Objetivo

Hacer que el formulario de creación y edición de platos de `web-admin` cumpla los criterios WCAG 2.2 nivel AA que afectan a su uso: etiquetado semántico, orden de tabulación lógico, foco visible, operación completa solo con teclado, manejo accesible de errores y contraste/tamaño de objetivos. El resultado debe poder demostrarse con un vídeo grabado por Playwright en el que se completa el flujo únicamente con teclado.

## Alcance

### Incluye

- Reestructurar el formulario de platos con HTML semántico: `form`, `h1`, `label` asociados por `for`/`id`, secciones con títulos, botones y enlaces nativos.
- Añadir un skip link en el layout de `web-admin` para saltar la navegación lateral y llegar al contenido principal.
- Garantizar orden de tabulación lógico, activación con Enter/Espacio, foco visible y gestión del foco al añadir/quitar ingredientes y al enviar errores.
- Validación accesible en cliente y presentación accesible de errores de campos y errores del servidor, con resumen de errores, mensajes en español y atributos ARIA.
- Ajustar contraste de textos de ayuda/error y tamaño mínimo de los objetivos interactivos del formulario.
- Replicar en los tres `src/styles.css` el bloque común de estilos de foco/contraste que exige la convención del design system duplicado.
- Configurar Playwright en la raíz con tests E2E de accesibilidad y un test dedicado que graba el vídeo de uso solo con teclado.
- Guardar el vídeo resultante en `docs/evidencias/dish-form-accesible.webm` y documentar cómo regenerarlo.

### No incluye

- Cambios en la API, en sus validaciones de servidor, en el contrato de endpoints o en `docs/openapi.yaml`.
- Accesibilidad de otros formularios (`employee-form`, `ingredient-form`, `restaurant-form`) ni rediseño visual de otras pantallas.
- Cambios funcionales en `web-empleados` o `web-clientes` más allá de replicar en sus `styles.css` el bloque común de foco/contraste.
- Tests unitarios de Angular ni configuración de Karma/Vitest para frontend; la cobertura se hará con Playwright y el build de Angular.
- Internacionalización general de la aplicación ni cambio de los textos del resto de la interfaz.

## Contexto

El formulario actual (`DishFormComponent`) sirve tanto para crear como para editar platos y usa `FormsModule` con `[(ngModel)]`, sin `form` ni validación en cliente. Los textos de campo son `div.fake-label` sin asociación con los controles, el título es un `div`, el enlace de volver solo contiene un icono, y los botones de guardar, cancelar, añadir y eliminar ingrediente son `div` con `(click)`, por lo que no son alcanzables ni operables con teclado. El error se pinta en un `div.alert-error` sin rol live y la API devuelve mensajes en inglés (`Dish name is required`, `Price must be a positive number`).

En estilos, `packages/web-admin/src/styles.css` declara `button { outline: none; }` y no hay reglas `:focus-visible` para enlaces/botones; `.form-control:focus` usa un borde y sombra verdes. El sistema de diseño está duplicado en los tres frontends según `AGENTS.md`, por lo que cualquier cambio común debe replicarse en `web-empleados` y `web-clientes`. El layout `ShellComponent` pinta la barra lateral antes de `<main>` sin mecanismo para saltarla.

La lista de platos muestra el resultado tras guardar y redirige a `/restaurants/:restaurantId/dishes`; el restaurante `rest-1` del seed tiene ingredientes (Tomate, Queso mozzarella, Aceite de oliva, Ajo, Albahaca) y platos como `Pizza Margarita` para probar edición. Las credenciales de admin del seed son `admin@resttek.com` / `admin@resttek.com`. El proyecto no tiene Playwright instalado; `npm test` solo ejecuta Vitest de la API y `npm run build -w @resttek/web-admin` valida tipos y plantillas Angular. La API persiste en `packages/api/resttek.db` y `npm run seed` es idempotente.

### Archivos implicados

| Archivo | Rol |
| --- | --- |
| `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html` | Semántica del formulario, labels, errores accesibles, botones/enlaces nativos y estados de carga. |
| `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.ts` | Estado de validación y envío, gestión de foco, mensajes de error en español y `aria-busy`/disabled. |
| `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.css` | Estilos locales de foco, tamaño de objetivos, espaciado de etiquetas y errores. |
| `packages/web-admin/src/app/core/layout/shell.component.html` | Skip link y `id`/`tabindex` del `main`. |
| `packages/web-admin/src/app/core/layout/shell.component.css` | Estilo del skip link visible al recibir foco. |
| `packages/web-admin/src/styles.css` | Reglas comunes `:focus-visible`, contraste de placeholder/error y estilos de `.btn`/enlaces. |
| `packages/web-empleados/src/styles.css` | Réplica del bloque común de estilos para no desincronizar el design system duplicado. |
| `packages/web-clientes/src/styles.css` | Réplica del bloque común de estilos para no desincronizar el design system duplicado. |
| `playwright.config.ts` | Configuración E2E en la raíz: `baseURL`, vídeo, `outputDir` y `webServer` de API + admin. |
| `package.json` | Dependencia `@playwright/test` y scripts `test:e2e` / `test:e2e:video`. |
| `.gitignore` | Ignorar `e2e-results/` y `test-results/` generados por Playwright. |
| `packages/web-admin/e2e/helpers.ts` | Utilidades de autenticación, navegación y teclado para los tests E2E. |
| `packages/web-admin/e2e/dish-form-a11y.spec.ts` | Tests de estructura, teclado, foco, contraste, validación, error de servidor y edición. |
| `packages/web-admin/e2e/dish-form-video.spec.ts` | Test del flujo completo solo con teclado que guarda el vídeo de evidencia. |
| `packages/web-admin/e2e/README.md` | Documentación de comandos, credenciales, servidores y ubicación del vídeo. |
| `docs/evidencias/dish-form-accesible.webm` | Vídeo generado por Playwright con la demostración de teclado. |

### Referencias

- WCAG 2.2 AA: 1.3.1 Info and Relationships, 1.4.3 Contrast (Minimum), 1.4.11 Non-text Contrast, 2.1.1 Keyboard, 2.4.1 Bypass Blocks, 2.4.3 Focus Order, 2.4.7 Focus Visible, 2.5.8 Target Size (Minimum), 3.3.1 Error Identification, 3.3.2 Labels or Instructions, 3.3.3 Error Suggestion, 4.1.2 Name, Role, Value y 4.1.3 Status Messages.
- `packages/api/src/errors/DomainErrors.ts`: mensajes de error que devuelve la API para nombre y precio.
- `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts`: formato `{ error, message }` con status 400/404/401.
- `packages/web-admin/src/app/features/dishes/pages/dish-list/dish-list.component.html`: lista donde aparece el plato guardado.
- `packages/web-shared/src/lib/auth/auth.store.ts`: claves `auth_token` y `auth_user` de `localStorage` usadas para inyectar sesión en los tests.
- `docs/arquitectura/arquitectura-frontend.md`: patrón store, rutas, proxy a la API y aviso de design system duplicado.

### Comandos de verificación

- `npm install -D @playwright/test` (desde la raíz): instala Playwright en el workspace raíz.
- `npx playwright install chromium`: instala el navegador necesario para los E2E.
- `npm run test:e2e`: ejecuta toda la suite E2E de accesibilidad con API y admin levantados por `webServer`.
- `npm run test:e2e:video`: ejecuta solo el test que genera `docs/evidencias/dish-form-accesible.webm`.
- `npm run build -w @resttek/web-admin`: valida tipos y plantillas Angular.
- `npm test`: comprueba que los tests de la API siguen pasando.
- `test -s docs/evidencias/dish-form-accesible.webm`: comprueba que el vídeo existe y no está vacío.

## Tareas

- [x] (5 min) Instalar `@playwright/test` como devDependency de la raíz y añadir en `package.json` los scripts `test:e2e` (`playwright test`) y `test:e2e:video` (`playwright test packages/web-admin/e2e/dish-form-video.spec.ts`); añadir `e2e-results/` y `test-results/` a `.gitignore`.
- [x] (10 min) Crear `playwright.config.ts` en la raíz con `testDir: 'packages/web-admin/e2e'`, `outputDir: 'e2e-results'`, `baseURL: 'http://localhost:4200'`, locale `es-ES`, `video: 'on'`, `trace: 'retain-on-failure'` y `webServer` en array para arrancar `npm run seed && npm run dev:api` y `npm run dev:admin` con health checks en `http://localhost:3000/health` y `http://localhost:4200` y timeout de 120 s.
- [x] (5 min) Crear `packages/web-admin/e2e/helpers.ts` con `authenticate(page)` (login por API como `admin@resttek.com`, inyección de `auth_token`/`auth_user` en `localStorage` con `addInitScript`), `openNewDishForm(page)` a `/restaurants/rest-1/dishes/new`, `openEditDishForm(page, name)` a la ruta de edición del plato existente y helpers de teclado para pulsar `Tab`, escribir y seleccionar opciones sin usar ratón.
- [x] (10 min) Escribir en `packages/web-admin/e2e/dish-form-a11y.spec.ts` el test de estructura accesible para alta y edición: `h1` "Nuevo plato"/"Editar plato", labels asociados a nombre, precio, categoría, disponible, descripción, ingrediente y cantidad, título de sección de ingredientes, enlace de volver con nombre accesible "Volver a la lista de platos" y skip link "Saltar al contenido principal" que al activarse mueve el foco a `main`.
- [x] (10 min) Implementar en `dish-form.component.html` y `dish-form.component.css` el formulario semántico con `<form novalidate (ngSubmit)="onSubmit()">`, `<h1>` y labels visibles asociados por `for`/`id`, secciones con `<h2>`/`aria-labelledby`, enlace de volver con `aria-label`, enlace "Cancelar" y botón `type="submit"`, y botones nativos `type="button"` para añadir/quitar ingredientes con `aria-label` que incluya el nombre del ingrediente a eliminar; añadir en `shell.component.html`/`shell.component.css` el skip link hacia `<main id="contenido-principal" tabindex="-1">`.
- [x] (10 min) Escribir en `dish-form-a11y.spec.ts` el test de teclado: el orden de `Tab` dentro del formulario es nombre → precio → categoría → disponible → descripción → selector de ingrediente → cantidad → añadir → eliminar ingredientes → cancelar → guardar; `Enter` envía el formulario, `Enter`/`Espacio` activan añadir y eliminar, se añaden dos ingredientes y se elimina uno solo con teclado y el foco vuelve al selector de ingrediente tras añadir y a un control válido tras eliminar.
- [x] (5 min) Implementar en `dish-form.component.ts`/`dish-form.component.html` la devolución de foco al selector tras añadir o eliminar ingredientes, la gestión de `aria-busy` y `disabled` durante el guardado y la limpieza de mensajes de error al reintentar.
- [x] (5 min) Escribir en `dish-form-a11y.spec.ts` el test de foco visible y tamaño de objetivo: tras tabular con teclado, cada control enfocado tiene `outline-style` distinto de `none`, `outline-width` >= 2px y color con contraste >= 3:1; los controles del formulario (incluidos quitar ingrediente, añadir, volver, cancelar y guardar) tienen caja interactiva de al menos 24×24 px.
- [x] (10 min) Implementar en `packages/web-admin/src/styles.css` y en `dish-form.component.css` las reglas `:focus-visible` con `outline: 2px solid var(--green-light)` y `outline-offset: 2px`, eliminar el `outline: none` global de `button`, ajustar el color de placeholder y de texto de error para contraste >= 4.5:1, y fijar `min-width`/`min-height: 24px` en objetivos pequeños como `.chip-remove` y `.back-link`; replicar el bloque común en `packages/web-empleados/src/styles.css` y `packages/web-clientes/src/styles.css`.
- [ ] (10 min) Escribir en `dish-form-a11y.spec.ts` el test de validación en cliente: enviar vacío con teclado no hace petición POST, muestra un resumen de errores `role="alert"` visible y enfocado con enlaces a los campos, marca nombre y precio con `aria-invalid="true"` y `aria-describedby` apuntando a mensajes en español ("El nombre del plato es obligatorio", "El precio debe ser mayor que 0"), y al intentar añadir ingrediente sin seleccionar o con cantidad <= 0 muestra un mensaje asociado y no añade el chip.
- [ ] (10 min) Implementar en `dish-form.component.ts`/`dish-form.component.html` la validación en cliente al enviar (nombre no vacío sin contar espacios y precio mayor que 0, más validación de añadir ingrediente), el resumen de errores con `role="alert"` y foco programático al enviar inválido, mensajes inline con `id` y `aria-describedby`, `aria-invalid` solo cuando hay error y bloqueo del guardado mientras el formulario sea inválido.
- [ ] (10 min) Escribir en `dish-form-a11y.spec.ts` el test de error de servidor: interceptar con `page.route` un 400 de `POST /api/v1/restaurants/rest-1/dishes`, enviar el formulario válido con teclado y comprobar que la alerta tiene `role="alert"`, muestra el mensaje en español, el botón de guardar se reactiva y `aria-busy` vuelve a `false`.
- [ ] (10 min) Implementar en `dish-form.component.ts`/`dish-form.component.html` la alerta de servidor con `role="alert"`, `aria-live` adecuado y foco/announcement accesible, el mapeo de los mensajes conocidos de la API a español con fallback "Error al guardar el plato.", y el estado `aria-busy`/`disabled` del botón durante el envío.
- [ ] (10 min) Cubrir en `dish-form-a11y.spec.ts` el modo edición accesible: abrir un plato existente (`Pizza Margarita`), comprobar `h1` "Editar plato", valores precargados con labels accesibles, modificar un campo y guardar solo con teclado, y verificar que la lista muestra el cambio.
- [ ] (10 min) Escribir `packages/web-admin/e2e/dish-form-video.spec.ts` con el flujo de vídeo solo con teclado: abrir el formulario nuevo con sesión inyectada, tabular por los campos, rellenar solo el nombre y enviar para mostrar los errores, añadir dos ingredientes y eliminar uno, rellenar todos los campos restantes, guardar el nuevo plato y terminar mostrando el plato guardado en la lista; guardar el vídeo con `video.saveAs('docs/evidencias/dish-form-accesible.webm')` y usar `slowMo` o pausas breves solo en este test para que la secuencia sea legible.
- [ ] (10 min) Ejecutar `npm run test:e2e:video`, `npm run test:e2e`, `npm run build -w @resttek/web-admin` y `npm test`; comprobar que `docs/evidencias/dish-form-accesible.webm` existe, no está vacío y que todos los tests y el build pasan sin errores.
- [ ] (5 min) Documentar en `packages/web-admin/e2e/README.md` los comandos de instalación/ejecución, credenciales del seed, puertos, comportamiento de `webServer` y ubicación del vídeo generado.

## Criterios de aceptación

- [ ] `npm run build -w @resttek/web-admin` termina sin errores.
- [ ] `npm test` sigue pasando sin cambios en los tests de la API.
- [ ] `npm run test:e2e` pasa todos los tests E2E de accesibilidad descritos en el plan.
- [ ] El formulario de alta y el de edición tienen `h1`, labels asociados por `for`/`id`, secciones con títulos, nombre accesible en enlace de volver y skip link operativo hacia el contenido principal.
- [ ] Todos los controles del formulario son alcanzables en orden lógico con `Tab`, operables con `Enter`/`Espacio`, y cada control enfocado muestra un indicador visible con outline de al menos 2 px y contraste >= 3:1; los objetivos interactivos miden al menos 24×24 px.
- [ ] Los textos de etiquetas, placeholders y errores del formulario tienen contraste >= 4.5:1 sobre su fondo.
- [ ] Enviar el formulario vacío con teclado no llama a la API, enfoca un resumen de errores con `role="alert"` y enlaza cada error con su campo mediante `aria-invalid` y `aria-describedby` usando mensajes en español.
- [ ] Se pueden añadir dos ingredientes y eliminar uno usando solo teclado, sin perder el foco y con nombres accesibles que identifiquen cada acción.
- [ ] Un error 400 del servidor se anuncia con `role="alert"`, muestra el mensaje traducido al español, reactiva el botón de guardar y limpia el estado de carga.
- [ ] El modo edición permite modificar y guardar un plato existente solo con teclado y la lista refleja los cambios.
- [ ] Existe `docs/evidencias/dish-form-accesible.webm`, generado por `npm run test:e2e:video`, reproducible, no vacío, y muestra en ese orden: navegación por los campos, rellenado de uno y envío para mostrar los errores; añadido de dos ingredientes y eliminado de uno; rellenado de todos los campos, guardado del nuevo plato y visualización final del plato guardado, usando solo el teclado y con el foco visible durante todo el vídeo.

## Decisiones del agente

| Decisión | Motivo |
| --- | --- |
| Configurar Playwright en la raíz y no dentro de `web-admin` | Permite levantar con `webServer` tanto la API como el frontend admin, ejecutar `seed` idempotente y compartir la configuración de vídeo/artefactos desde un único script raíz. |
| Guardar el vídeo final en `docs/evidencias/dish-form-accesible.webm` mediante `video.saveAs` en un test dedicado | Deja una ruta estable y versionable para la evidencia, sin depender del nombre aleatorio que Playwright da a los vídeos en `outputDir`. |
| Inyectar la sesión por API/localStorage en el test de vídeo | El vídeo empieza directamente en el formulario de platos y evita que la evidencia se llene de pantallas de login ajenas al objetivo. |
| Prioridad alta | Es un requisito explícito de accesibilidad WCAG 2.2 AA sobre un flujo crítico de creación/edición de datos. |
| Validación en cliente con `novalidate` y mensajes propios en español | La API devuelve mensajes en inglés y no asocia errores a campos; la validación cliente permite cumplir 3.3.1/3.3.2/3.3.3 con foco, `aria-invalid` y `aria-describedby` sin cambiar el contrato de la API. |
| Añadir skip link en el shell de `web-admin` | Es la forma más directa de cumplir 2.4.1 y evitar que el usuario de teclado recorra toda la navegación lateral antes de llegar al formulario. |
| Replicar foco/contraste en los tres `src/styles.css` | `AGENTS.md` advierte de que el design system está duplicado en las tres apps; cambiar solo `web-admin` lo desincronizaría. |
| Usar `slowMo` o pausas breves solo en el test de vídeo | Facilita que la secuencia de teclado y los cambios de foco/errores se aprecien en el vídeo sin ralentizar la suite de tests normal. |
| No añadir tests unitarios de Angular | El proyecto no tiene runner de tests de frontend y la verificación real según `AGENTS.md` es el build de Angular; Playwright cubre el comportamiento observable accesible. |

## Dudas abiertas

Ninguna.
