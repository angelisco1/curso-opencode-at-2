---
name: update-openapi-doc
description: actualiza `docs/openapi.yaml` cuando un cambio en el código de la API afecte al contrato (rutas, parámetros, cuerpos, respuestas, esquemas o errores) y después genera la documentación HTML con redocly. Usala al terminar de añadir, modificar o eliminar un endpoint, un controlador, un servicio, un modelo o un middleware que cambie lo que la API expone, o cuando se pida revisar o regenerar la documentación de la API.
---

# Actualizar la documentación de la API

Esta skill mantiene `docs/openapi.yaml` sincronizado con el código de la API y, cuando el YAML cambia, genera la documentación HTML con Redocly. No cambia el contrato ni el código: documenta lo que el código ya hace.

## Cuándo usarla

- Se ha añadido, modificado o eliminado algo que la API expone: rutas, parámetros, cuerpos de petición, respuestas, códigos de estado, cabeceras, esquemas o mensajes de error.
- Se pide actualizar, revisar o sincronizar `docs/openapi.yaml`, o regenerar el HTML de la documentación.
- Se termina de implementar un cambio que afecta al contrato, aunque no se haya pedido explícitamente la documentación.

## Reglas

- No modifiques código de producción ni tests. Los únicos archivos que creas o actualizas son `docs/openapi.yaml` y el HTML que se genera a partir de él.
- Esta skill no decide el contrato. Si el usuario pide cambiar lo que la API expone, ese cambio se implementa primero en el código y en sus tests; documentas el resultado cuando esté hecho.
- La fuente de la verdad es el código y sus tests. Documenta lo que la API hace, no lo que debería hacer: no inventes rutas, campos, códigos de estado ni mensajes, y no borres del YAML nada que el código siga haciendo.
- Los tests en `tests/` son la referencia de lo que la API responde: saca de ahí los códigos de estado, los cuerpos y los valores de los ejemplos.
- Conserva el estilo del YAML (véase «Convenciones de `docs/openapi.yaml`») y no reformatees ni reordenes lo que no cambie.
- No actualices `README.md`. Si su sección «Endpoint» queda desactualizada, indícalo en el informe.
- Genera el HTML solo con `scripts/build_docs.sh`. No lo edites a mano ni lo añadas a git: es un artefacto generado y está ignorado en `.gitignore`.
- No hagas commits, `push` ni `merge` salvo que el usuario lo pida.

## Flujo

### 1. Localiza el cambio

- Si el usuario te indica qué ha cambiado, parte de ahí y confírmalo leyendo el código.
- Si no, revisa lo que haya pendiente con `git status --short`, `git diff -- src tests` y `git diff --staged -- src tests`. Si no hay nada pendiente, usa `git log -5 --stat -- src` para localizar el último cambio en la API.
- Si no hay ningún cambio que revisar y el usuario no ha pedido una revisión completa, no hay nada que actualizar: dilo y termina.

### 2. Decide si afecta al contrato

Recorre los archivos implicados y mira lo que aporta cada capa:

| Archivo | Qué mirar |
| --- | --- |
| `src/routes/*.ts`, `src/app.ts` | Métodos y rutas registrados (`app.get("/vendehumos", ...)`), parámetros de ruta (`:id` equivale a `{id}`) y middlewares globales. |
| `src/controllers/*.ts` | Parámetros de consulta (`req.query`), códigos de estado (`res.status(...)`), cabeceras de respuesta (`.set("Location", ...)`) y la forma del cuerpo que se envía con `res.json(...)`. |
| `src/services/*.ts` | Validaciones del cuerpo (`HttpError(400, ...)`), sus mensajes y los errores 404, 409... de las reglas de negocio. |
| `src/models/*.ts` | Tipos y enumerados (`CATEGORIAS`): definen los esquemas. |
| `src/middlewares/*.ts`, `src/errors/*.ts` | Respuestas comunes a todas las rutas: 404 de rutas desconocidas, 500 de errores no controlados y 413 de cuerpos demasiado grandes. |
| `src/server.ts`, `package.json` | Puerto por defecto (`servers`) y versión del paquete (`info.version`). |

Afectan al contrato los cambios en lo que un cliente puede observar al llamar a la API. No afectan, mientras las respuestas no cambien, los refactors internos, los nombres de funciones, el logging, el rendimiento ni los cambios limitados a `src/repositories/`, `src/db/` o `tests/`.

- Si nada de lo que ha cambiado afecta al contrato, no toques el YAML. Explica por qué y termina.
- Si el usuario ha pedido revisar la documentación sin un cambio concreto, compara todas las rutas registradas con las operaciones documentadas antes de seguir:

  ```sh
  grep -rhoE "app\.(get|post|put|patch|delete)\(\"[^\"]+\"" src/routes | sort
  grep -nE "^  /|^    (get|post|put|patch|delete):" docs/openapi.yaml
  ```

### 3. Actualiza `docs/openapi.yaml`

Lee el archivo entero antes de editar y cambia solo lo que se derive del cambio de código:

- **Operación nueva.** Añade `<ruta>.<método>` en `paths` con `tags`, `operationId`, `summary`, `description`, sus parámetros, su `requestBody` si lo tiene y sus `responses`, siguiendo el patrón de las operaciones existentes. Declara el tag en la lista raíz `tags` si es nuevo.
- **Operación eliminada.** Borra la operación y, si el path queda vacío, el path entero. Elimina también los componentes que hayan quedado sin referencias, tras comprobarlo con `grep`; si un tag se queda sin operaciones, bórralo de `tags`.
- **Parámetro nuevo o cambiado.** Actualiza su `description` y su `schema` (tipo, `minimum`, `maximum`, `enum`, `default`), y añade o reutiliza un componente en `components.parameters`.
- **Esquema nuevo o cambiado.** Actualiza `required` y `properties` en `components.schemas`, y todos los `example` en los que aparezca el campo, también los que van en línea dentro de `paths`.
- **Código de estado nuevo o cambiado.** Añade o quita la respuesta en cada operación que lo devuelva. Las respuestas de error se definen en `components.responses`, con su `description` y sus ejemplos, y se referencian con `$ref`.
- **Mensaje de error nuevo o cambiado.** Copia el texto literal de `HttpError` en el `example` de la respuesta correspondiente, o añade un nuevo ejemplo nombrado.
- **Cambio global** (un middleware, el puerto por defecto, la autenticación...). Revisa `info.description`, `servers`, `security` y las respuestas comunes de todas las operaciones.

Si al leer el YAML encuentras otra discrepancia con el código, corrígela también y sepárala en el informe. Si no está claro cuál de los dos es correcto, no lo cambies y plantéalo al usuario.

### 4. Valida el YAML

- Ejecuta `npx --no-install redocly lint docs/openapi.yaml`. Debe terminar sin errores.
- Son avisos esperados en este proyecto y no hay que corregirlos: `info-license`, `no-server-example.com` y `operation-4xx-response` en `GET /health`. Cualquier otro aviso o error nuevo, arréglalo.
- Relee el cambio con `git diff docs/openapi.yaml` y comprueba que cada ruta del código tiene su operación y que no sobra ninguna.

### 5. Genera el HTML

- Ejecuta `bash .opencode/skills/update-openapi-doc/scripts/build_docs.sh` desde la raíz del proyecto. Valida el YAML con `redocly lint`, genera `docs/openapi.html` y falla sin regenerarlo si el YAML tiene errores de validación.
- Si no has cambiado el YAML, no lo generes, salvo que el usuario lo pida o que `docs/openapi.html` no exista.

### 6. Informa al usuario

- Qué cambio del código afecta al contrato y qué has tocado en el YAML: rutas, esquemas, parámetros y respuestas.
- El resultado de `redocly lint` y del script, con la ruta del HTML generado.
- Cualquier comportamiento del código que te parezca un error, y la documentación que haya quedado desactualizada fuera del alcance de esta skill, como `README.md`.

## Convenciones de `docs/openapi.yaml`

- OpenAPI `3.0.3`. Descripciones, resúmenes y ejemplos en español; los nombres de campos, tal y como aparecen en el JSON.
- `operationId` único, en `snake_case` y formado por verbo y recurso: `list_vendehumos`, `create_vendehumo`, `replace_vendehumo`.
- Un tag por recurso, declarado en la lista raíz `tags` con su descripción y presente en cada una de sus operaciones.
- Lo que se repite va en `components` y se referencia con `$ref`: parámetros (`Page`, `VendehumoId`), respuestas (`BadRequest`, `NotFound`, `InternalServerError`) y esquemas (`Vendehumo`, `ErrorResponse`). Los nombres de los componentes van en `PascalCase`.
- Los parámetros de ruta se declaran a nivel de path (`/vendehumos/{id}`) y se comparten entre sus operaciones.
- Cada operación declara solo los códigos de estado que de verdad puede devolver, ordenados de menor a mayor y con su `description`. Toda respuesta con cuerpo declara su `schema`; añade además un `example` con una respuesta real tomada de los tests o, si la respuesta varía según el error, `examples` nombrados como en `BadRequest`.
- Las descripciones de varias líneas usan el bloque `|` y los códigos de respuesta se escriben entre comillas simples: `'200'`.
- `info.version` coincide con `version` de `package.json`, y `servers[0].url`, con el puerto por defecto de `src/server.ts`.
