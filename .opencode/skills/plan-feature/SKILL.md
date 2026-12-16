---
name: plan-feature
description: busca y lee una issue del repositorio con GitHub CLI (`gh`), analiza la petición y genera un plan accionable que se publica como comentario de esa issue, con las tareas separadas por aplicación para poder implementarlas en paralelo. Usala cuando tengas que generar un plan para la implementación de una nueva funcionalidad o el arreglo de un bug.
---

# Planificar una tarea

Esta skill convierte una issue de GitHub en un plan revisable antes de escribir código. No implementa nada: investiga, decide, documenta y publica el plan como comentario de la issue.

## Cuándo usarla

- El usuario pide planificar una feature, una mejora, un refactor o el arreglo de un bug.
- Pide un plan, una propuesta de implementación o dividir un trabajo en tareas.
- Hay que entender el impacto de un cambio antes de tocar código.

## Reglas

- No modifiques código de producción. Los únicos cambios que haces son el plan en `plans/` y el comentario de la issue, siempre a través de `gh`.
- Trabaja sobre una issue real del repositorio: búscala y léela con `gh`. No planifiques sobre lo que el usuario recuerde o pegue de ella: la fuente de verdad es GitHub.
- Si `gh` no está instalado, no hay sesión (`gh auth status`) o el repo no tiene remoto de GitHub, para y avísalo. Sin issue no hay plan publicable.
- Escribe el plan en español, aunque la petición llegue en otro idioma.
- Respeta `AGENTS.md` y las convenciones del proyecto: capas de cada dominio, ESM con imports `.js`, rol `manager`, tests de Vitest junto al código y documentación en español.
- No inventes archivos, endpoints ni comportamientos: compruébalos leyendo el repositorio.
- Si faltan datos bloqueantes, pregunta antes de escribir. No conviertas la planificación en un interrogatorio: decide lo que puedas y anótalo en «Decisiones del agente».

## Flujo

### 1. Localiza la issue

- Extrae el objetivo, el tipo (`feature`, `bug`, `refactor`, `docs` o `chore`) y el resultado esperado.
- Busca el número de issue en el texto, en una URL (`https://github.com/<owner>/<repo>/issues/<n>`) o en el contexto de la conversación. Si el usuario pega la issue completa, aun así léela desde GitHub para tener el cuerpo y los comentarios actuales.
- Si no hay número, busca candidatas:

  ```sh
  gh issue list --search "<palabras clave> in:title,body" --state open \
    --json number,title,labels,url --limit 20
  ```

  Añade `--label "proyecto:<app>"` si el usuario concreta la aplicación (`api`, `web-admin`, `web-empleados`, `web-clientes`). Comprueba los nombres reales con `gh label list` antes de usarlos.
- Si hay una sola candidata clara, úsala. Si hay varias o ninguna, pregunta con la tool `question`, ofreciendo las candidatas como opciones o pidiendo el número. No planifiques sin issue salvo que el usuario lo pida expresamente; en ese caso avísale de que no podrás publicar el plan en GitHub.
- Comprueba el estado con `gh issue view <n> --json state`; si está cerrada, pregunta antes de seguir.

### 2. Lee la issue completa

- Carga la issue con cuerpo y comentarios:

  ```sh
  gh issue view <n> --json number,title,body,labels,state,author,url,comments
  ```

- Lee el cuerpo entero y todos los comentarios, no solo el título.
- Usa las etiquetas `proyecto:*` como pista principal de las aplicaciones afectadas y confírmalo leyendo el código.
- Busca un plan previo: un comentario que contenga el marcador `<!-- plan-feature:plan -->`. Si existe, no publiques otro sin preguntar: ofrece actualizar ese comentario o crear uno nuevo.
- Si el cuerpo incluye criterios de aceptación, pasos de reproducción o decisiones ya acordadas, respétalos; el plan no los sustituye.

### 3. Explora el proyecto antes de planificar

- Lee `AGENTS.md`, `README.md`, `package.json` y la estructura de `packages/` y `docs/`.
- Localiza con `glob`, `grep` y `read` los archivos que habrá que tocar. No planifiques sobre suposiciones.
- Revisa los tests existentes del área afectada para seguir su estilo y saber qué cubrir.
- Lee la documentación específica que indique `AGENTS.md`: `docs/arquitectura/`, `docs/dominio/` y `docs/openapi.yaml` si cambia el contrato.
- Identifica los comandos de verificación aplicables por aplicación: `npm test` (API), `npm run build -w @resttek/<paquete>` (frontends), `npm run test:e2e` si hay Playwright y `npm run format:check`.

### 4. Resuelve solo las dudas bloqueantes

- Usa la tool `question` únicamente si sin la respuesta no puedes definir el alcance, los criterios o una decisión irreversible (por ejemplo, un número de issue, un cambio incompatible o un comportamiento ambiguo).
- Todo lo demás decídelo con criterio y regístralo en «Decisiones del agente».

### 5. Calcula el nombre del archivo

- Crea la carpeta si no existe: `mkdir -p plans`.
- Formato: `plans/<yyyyMMdd>-<num_issue>-<breve_descripcion>.md`.
- `yyyyMMdd`: fecha local del sistema con `date +%Y%m%d`. No la deduzcas de la conversación.
- `num_issue`: número entero sin `#`.
- `breve_descripcion`: de 3 a 6 palabras, minúsculas, kebab-case, sin acentos, sin signos y sin artículos innecesarios, sacada del título de la issue.
- Ejemplo: `plans/20261215-9-packs-productos.md`.
- Si el archivo ya existe, no lo sobrescribas sin confirmar. Si es el mismo trabajo, actualízalo. Si es otro, pide un número de issue o una descripción distinta.

### 6. Rellena la plantilla

- Lee `assets/template.md` y copia su estructura exacta. No añadas, quites ni reordenes secciones.
- Conserva la primera línea `<!-- plan-feature:plan -->`: es el marcador con el que `implement-plan` encontrará el plan dentro de los comentarios de la issue.
- Sustituye todos los marcadores `<...>`. No dejes placeholders ni secciones vacías.
- `Estado` empieza siempre en `borrador`.
- `Estimación` es la suma de las tareas.
- Si el usuario no indica prioridad, dedúcela y anótalo en «Decisiones del agente».
- Si no hay decisiones o dudas, escribe `Ninguna.` en esa sección en lugar de dejar la tabla vacía.
- Reparte las tareas por aplicación (ver «Reparto por aplicación» y «Tareas»): si el plan afecta a más de una, cada grupo tiene que poder implementarse en paralelo por un agente distinto.

### 7. Publica el plan como comentario de la issue

- Publica siempre el archivo completo, sin recortarlo:

  ```sh
  gh issue comment <n> --body-file plans/<archivo>.md
  ```

- La única excepción es el caso aprobado por el usuario de planificar sin issue: entonces deja el plan solo en `plans/`, dilo en la entrega y no inventes un número de issue.

- Guarda la URL del comentario que imprime el comando: la necesitas para el resumen y para el aviso de Slack.
- Si ya había un plan y el usuario eligió actualizarlo en vez de crear otro, edita ese mismo comentario:

  ```sh
  id=$(gh api repos/{owner}/{repo}/issues/<n>/comments \
    --jq '.[] | select(.body | contains("<!-- plan-feature:plan -->")) | .id' | tail -1)
  gh api --method PATCH repos/{owner}/{repo}/issues/comments/"$id" \
    -F body=@plans/<archivo>.md
  ```

- Verifica con `gh issue view <n> --comments` que el comentario está, conserva el marcador y se renderiza bien.
- Si el comentario supera el límite de GitHub (unos 65 000 caracteres) o `gh` devuelve un error, el plan no está entregado: avisa al usuario y recorta el alcance o el detalle del plan.

### 8. Entrega el plan

- Indica la ruta del archivo, la URL del comentario de la issue y el número de issue.
- Resume en 3-5 líneas el objetivo, el número de tareas, el reparto por aplicación y las dudas abiertas.
- Pregunta si quiere resolver las dudas o aprobar el plan.
- Avisa en el canal `curso-oc2` de Slack con la tool `slack_post_message` (`channel_id: C0CQTTDL5K7`) de que el plan ya se puede revisar. Incluye el número de issue, la URL del comentario, el objetivo en una línea y las dudas abiertas, si las hay.
- No empieces a implementar hasta que el usuario lo apruebe.

## Cómo rellenar cada sección

### Objetivo

Explica qué se consigue y por qué, no cómo. Dos o tres frases.

### Alcance

- `Incluye`: cambios y comportamientos que entran en este plan.
- `No incluye`: lo que se descarta a propósito para evitar ambigüedad.

### Contexto

Describe el estado actual del código y lo necesario para empezar. Incluye:

- Archivos implicados con su rol.
- Referencias a documentación, tests o código existente.
- Comandos de verificación concretos, por aplicación.

No repitas el objetivo ni adelantes la implementación.

### Reparto por aplicación

- Una fila por grupo de tareas. Cada grupo corresponde a una aplicación (`packages/api`, `packages/web-admin`, `packages/web-empleados`, `packages/web-clientes`) o a trabajo común (raíz del repo, `packages/web-shared`, documentación, Playwright).
- `Tareas`: rango de números o títulos cortos de las tareas del grupo.
- `Depende de`: grupos que tienen que estar integrados antes de empezar; `—` si no depende de nadie.
- `Verificación`: el comando que valida ese grupo, no la suite completa.
- `Paralelizable`: `sí` solo si el grupo no comparte archivos con otros y no depende de ellos.
- Si el plan afecta a una sola aplicación, deja una única fila y márcala como `sí`.
- Lo común (`web-shared`, `package.json` de la raíz, estilos compartidos, configuración de Playwright) va en un grupo propio que se ejecuta primero y del que dependen los demás. No repartas un mismo archivo entre dos grupos.

### Tareas

- Cada tarea debe durar entre 5 y 10 minutos. Si algo lleva más, divídelo.
- Empieza con un verbo en infinitivo: «Añadir», «Extraer», «Cubrir», «Actualizar».
- Incluye la ruta exacta del archivo que se toca.
- Agrupa las tareas bajo un título `### Grupo <letra> — <Aplicación> (<ruta>)`, en el mismo orden que la tabla de reparto.
- Un grupo no puede tocar archivos de otro: si dos aplicaciones necesitan el mismo archivo, ese cambio sube al grupo común.
- Ordena las tareas de cada grupo en formato TDD, porque `implement-plan` las ejecuta con TDD estricto: cada tarea que añade o cambia comportamiento va precedida de una tarea de tests que la cubre. La tarea de tests describe los casos concretos y nombra el archivo de test; no la fusiones con la implementación.
- Dentro de ese orden, respeta las dependencias entre capas: tipos o modelo, repositorio, servicio, controlador y ruta.
- Elige cada test para que pueda pasar con el código de su tarea y el de las anteriores, nunca con el de tareas posteriores. Por eso un repositorio o un servicio se prueba de forma directa, y los tests de API van con la tarea que conecta las rutas.
- Coloca las tareas sin test propio donde las necesiten las demás: las dependencias y la infraestructura de tests (helpers, configuración de Vitest), antes del primer test que las use; la documentación y la verificación final, al final del grupo común.
- No incluyas tareas de investigación ya realizada. El plan empieza cuando ya se sabe qué hacer.
- Lo normal son entre 5 y 20 tareas. Si salen más de 30, el alcance es demasiado grande: propón dividirlo en varias issues y planes.

### Criterios de aceptación

- Deben ser verificables, no impresiones: «`npm test` pasa», «`GET /api/v1/restaurants/rest-1/dishes` devuelve los platos del seed», «`npm run build -w @resttek/web-admin` termina sin errores».
- Incluye al menos la verificación de tipos o build de cada aplicación tocada, los tests y el comportamiento observable.
- Si cambia el contrato de la API, añade un criterio sobre `docs/openapi.yaml` y la documentación regenerada.

### Decisiones del agente

Lista las decisiones autónomas: nombres, estructura de archivos, valores por defecto, alcance recortado, reparto por aplicación o prioridad asumida. Para cada una, indica el motivo. No repitas aquí lo que ya está en el alcance.

### Dudas abiertas

Incluye solo preguntas reales que cambien el plan o bloqueen la implementación, con contexto suficiente para responder. Deja la columna «Respuesta del usuario» vacía para que la complete. Si no hay dudas, escribe `Ninguna.`
