---
name: plan-feature
description: analiza una petición de feature, bug... y crea un plan accionable. Usala cuando tengas que generar un plan para la implementación de una nueva funcionalidad o el arreglo de un bug.
---

# Planificar una tarea

Esta skill convierte una petición en un plan revisable antes de escribir código. No implementa nada: solo investiga, decide y documenta.

## Cuándo usarla

- El usuario pide planificar una feature, una mejora, un refactor o el arreglo de un bug.
- Pide un plan, una propuesta de implementación o dividir un trabajo en tareas.
- Hay que entender el impacto de un cambio antes de tocar código.

## Reglas

- No modifiques código de producción. El único archivo que creas o actualizas es el plan.
- Escribe el plan en español, aunque la petición llegue en otro idioma.
- Respeta `AGENTS.md` y las convenciones del proyecto: capas, Express 3, `snake_case`, sin `;`, tests en `tests/` y documentación en español.
- No inventes archivos, endpoints ni comportamientos: compruébalos leyendo el repositorio.
- Si faltan datos bloqueantes, pregunta antes de escribir. No conviertas la planificación en un interrogatorio: decide lo que puedas y anótalo en «Decisiones del agente».

## Flujo

### 1. Analiza la petición

- Extrae el objetivo, el tipo (`feature`, `bug`, `refactor`, `docs` o `chore`) y el resultado esperado.
- Identifica el número de issue si aparece en el texto, en una URL o en el contexto de la conversación.
- Si el usuario pega un issue completo, léelo entero antes de decidir el alcance.

### 2. Explora el proyecto antes de planificar

- Lee `AGENTS.md`, `README.md`, `package.json` y la estructura de `src/` y `tests/`.
- Localiza con `glob`, `grep` y `read` los archivos que habrá que tocar. No planifiques sobre suposiciones.
- Revisa los tests existentes del área afectada para seguir su estilo y saber qué cubrir.
- Lee la documentación específica que indique `AGENTS.md`. Si la tarea afecta a paginación, lee `docs/api/api-pagination.md`.
- Identifica los comandos de verificación aplicables (`npm run typecheck`, `npm run typecheck:test`, `npm test`).

### 3. Resuelve solo las dudas bloqueantes

- Usa la tool `question` únicamente si sin la respuesta no puedes definir el alcance, los criterios o una decisión irreversible (por ejemplo, un número de issue, un cambio incompatible o un comportamiento ambiguo).
- Todo lo demás decídelo con criterio y regístralo en «Decisiones del agente».

### 4. Calcula el nombre del archivo

- Crea la carpeta si no existe: `mkdir -p plans`.
- Formato: `plans/<yyyyMMdd>-<num_issue>-<breve_descripcion>.md`.
- `yyyyMMdd`: fecha local del sistema con `date +%Y%m%d`. No la deduzcas de la conversación.
- `num_issue`: número entero sin `#`. Si no hay issue, usa `000`.
- `breve_descripcion`: de 3 a 6 palabras, minúsculas, kebab-case, sin acentos, sin signos y sin artículos innecesarios.
- Ejemplo: `plans/20261210-42-agregar-paginacion-vendehumos.md`.
- Si el archivo ya existe, no lo sobrescribas sin confirmar. Si es el mismo trabajo, actualízalo. Si es otro, pide un número de issue o una descripción distinta.

### 5. Rellena la plantilla

- Lee `assets/template.md` y copia su estructura exacta. No añadas, quites ni reordenes secciones.
- Sustituye todos los marcadores `<...>`. No dejes placeholders ni secciones vacías.
- `Estado` empieza siempre en `borrador`.
- `Estimación` es la suma de las tareas.
- Si el usuario no indica prioridad, dedúcela y anótalo en «Decisiones del agente».
- Si no hay decisiones o dudas, escribe `Ninguna.` en esa sección en lugar de dejar la tabla vacía.

### 6. Entrega el plan

- Indica la ruta del archivo creado.
- Resume en 3-5 líneas el objetivo, el número de tareas, la estimación y las dudas abiertas.
- Pregunta si quiere resolver las dudas o aprobar el plan.
- Avisa en el canal `curso-oc2` de Slack con la tool `slack_post_message` (`channel_id: C0CQTTDL5K7`) de que el plan ya se puede revisar. Incluye la ruta del archivo, el objetivo en una línea y las dudas abiertas, si las hay.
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
- Comandos de verificación concretos.

No repitas el objetivo ni adelantes la implementación.

### Tareas

- Cada tarea debe durar entre 5 y 10 minutos. Si algo lleva más, divídelo.
- Empieza con un verbo en infinitivo: «Añadir», «Extraer», «Cubrir», «Actualizar».
- Incluye la ruta exacta del archivo que se toca.
- Ordena las tareas en formato TDD, porque `implement-plan` las ejecuta con TDD estricto: cada tarea que añade o cambia comportamiento va precedida de una tarea de tests que la cubre. La tarea de tests describe los casos concretos y nombra el archivo de test; no la fusiones con la implementación.
- Dentro de ese orden, respeta las dependencias entre capas: tipos o modelo, repositorio, servicio, controlador y ruta.
- Elige cada test para que pueda pasar con el código de su tarea y el de las anteriores, nunca con el de tareas posteriores. Por eso un repositorio o un servicio se prueba de forma directa, y los tests de API van con la tarea que conecta las rutas.
- Coloca las tareas sin test propio donde las necesiten las demás: las dependencias y la infraestructura de tests (helpers, configuración de Vitest), antes del primer test que las use; la documentación y la verificación final, al final.
- No incluyas tareas de investigación ya realizada. El plan empieza cuando ya se sabe qué hacer.
- Lo normal son entre 5 y 20 tareas. Si salen más de 30, el alcance es demasiado grande: propón dividirlo en varios planes.

### Criterios de aceptación

- Deben ser verificables, no impresiones: «`npm test` pasa», «`GET /vendehumos?page=2` devuelve 5 elementos», «`npm run typecheck` termina sin errores».
- Incluye al menos la verificación de tipos, los tests y el comportamiento observable.
- Si cambia el contrato de la API, añade un criterio sobre la documentación en `docs/`.

### Decisiones del agente

Lista las decisiones autónomas: nombres, estructura de archivos, valores por defecto, alcance recortado o prioridad asumida. Para cada una, indica el motivo. No repitas aquí lo que ya está en el alcance.

### Dudas abiertas

Incluye solo preguntas reales que cambien el plan o bloqueen la implementación, con contexto suficiente para responder. Deja la columna «Respuesta del usuario» vacía para que la complete. Si no hay dudas, escribe `Ninguna.`
