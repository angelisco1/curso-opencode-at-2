---
name: implement-plan
description: implementa con TDD estricto el plan publicado como comentario de una issue de GitHub. Lee la issue con `gh`, trabaja siempre en git worktrees (uno por agente cuando el plan se reparte por aplicación, más uno de integración) y deja la pull request lista para revisión. Usala cuando el usuario pida implementar o ejecutar un plan.
---

# Implementar un plan

Esta skill ejecuta el plan que está publicado como comentario de una issue, tarea a tarea y en orden, con TDD estricto. No rediseña el plan ni decide el alcance: si algo no cuadra con el código o con otra tarea, pregunta en lugar de improvisar.

## Cuándo usarla

- El usuario pide implementar, ejecutar o llevar a cabo un plan.
- Hay una issue con un plan publicado por `plan-feature` y toca escribir el código.

## Reglas

- **No empieces sin plan.** El plan vive en un comentario de la issue, no en tu memoria ni en la conversación. Si la issue no tiene el comentario del plan, no puedes implementar: avisa al usuario y para. No improvises un plan ni lo saques de `plans/` sin comprobar la issue.
- Trabaja **siempre en git worktrees**. No implementes en el checkout principal ni cambies sus ramas.
- TDD estricto: no escribas código de producción salvo para pasar un test que falla.
- Haz un commit por cada ciclo de TDD cerrado, con sus tests y su código, y siempre con la suite en verde. La tarea de tests y la implementación que cubre no se commitean por separado.
- No marques ninguna tarea ni ningún criterio de aceptación sin haberlo verificado.
- En modo paralelo, los subagentes no editan `plans/` ni marcan casillas: solo el agente integrador actualiza el plan, después de integrar y verificar.
- Los subagentes no comparten worktree. Cada uno toca solo los archivos de su grupo y no borra, mueve ni reinicia worktrees ajenos.
- No preguntes al usuario por los mensajes de los commits: los redactas tú siguiendo `.opencode/commands/commit.md`.
- Sí haces `push` de la rama del plan y abres la pull request: forman parte del flujo. No haces `merge`, no cierras la PR y no tocas ramas ajenas.
- Respeta `AGENTS.md` y las convenciones del proyecto: capas de cada dominio, ESM con imports `.js`, rol `manager`, tests de Vitest junto al código y documentación en español.

## Flujo

### 1. Localiza la issue y lee el plan

- El número de issue puede llegar en el texto, en una URL (`/issues/<n>`), en el nombre de una rama o en el contexto. Si no lo tienes, pregunta con la tool `question`; puedes ofrecer como opciones las issues abiertas:

  ```sh
  gh issue list --state open --json number,title,labels,url --limit 30
  ```

- Lee la issue completa, con cuerpo y comentarios:

  ```sh
  gh issue view <n> --json number,title,body,state,labels,comments,url,author
  ```

- Busca entre los comentarios el que contiene el marcador `<!-- plan-feature:plan -->`. Es el plan.
  - Si no hay ningún comentario con el marcador, **para y avisa**: «La issue #<n> no tiene plan publicado; ejecuta `plan-feature` o pide que se publique el plan». No crees worktrees ni toques código.
  - Si hay varios, usa el más reciente y avisa de que hay versiones anteriores.
  - Si la issue está cerrada, pregunta antes de seguir.
- El plan se materializa en `plans/<yyyyMMdd>-<n>-<slug>.md` dentro del worktree de integración, en el paso 3. Usa `date +%Y%m%d` y saca el `slug` del título de la issue (minúsculas, kebab-case, sin acentos). El comentario de la issue es la fuente de verdad: si ya existe un archivo para esa issue con otro contenido, actualízalo desde el comentario y avísalo.
- Si el plan ya tiene todas las tareas y todos los criterios marcados, avisa al usuario y no crees nada.
- Si el plan trae dudas abiertas sin respuesta, pregunta antes de empezar por la tarea afectada.

### 2. Decide el modo de ejecución

- Mira la sección «Reparto por aplicación». Si hay varios grupos independientes y el usuario ha pedido explícitamente varios subagentes, implementa en paralelo.
- Si hay varios grupos independientes pero el usuario no ha dicho nada, propón el reparto en paralelo con la tool `question` (opción recomendada) o en secuencia con un solo agente.
- Si solo hay un grupo, o los grupos dependen unos de otros, implementa en secuencia con un único worktree.
- Deja claro el reparto antes de crear nada: grupo, aplicación, worktree, rama y agente.

### 3. Crea los worktrees

La rama del plan se llama como el archivo, sin la fecha ni la extensión: `plans/20261215-9-packs-productos.md` da `9-packs-productos`.

1. Comprueba si existe `development`:

   ```sh
   git branch --list development
   git branch -r --list '*/development'
   ```

   - Si existe en local, la rama del plan sale de `development`.
   - Si solo existe en el remoto, sale de `origin/development` (haz `git fetch origin` antes).
   - Si no existe, créala sin cambiar de rama con `git branch development main` (o `master`, la que exista) y después la rama del plan desde `development`. Si no hay ninguna o hay las dos, para y pregunta.

2. Crea el **worktree de integración**, que es donde se juntará todo, se verificará y se abrirá la PR:

   ```js
   tools.opencode.worktree_create({ name: 'plan-<n>-<slug>' })
   ```

   Devuelve la ruta absoluta del worktree. Si esa tool no está disponible, usa `git worktree add <ruta-hermana> -b <rama> development`. Si la rama del plan ya existe, no crees una nueva: es una implementación interrumpida, añade el worktree sobre esa rama y retoma desde la primera tarea sin marcar. Comprueba con `git branch --show-current` que el worktree está en la rama del plan y no en `development`.

3. Guarda el plan en `plans/<yyyyMMdd>-<n>-<slug>.md` dentro del worktree de integración y haz un primer commit solo con ese archivo (`docs(plan): publica el plan de la issue #<n>`). Así los agentes reciben el plan en su rama.

4. Si hay trabajo común (grupo `Común`, `web-shared`, configuración de la raíz), impleméntalo **primero** en el worktree de integración con sus ciclos de TDD y sus commits. Los demás grupos salen de ese punto.

5. En modo paralelo, crea **un worktree por grupo** desde el último commit de la rama de integración, con su propia rama:

   ```js
   tools.opencode.worktree_create({ name: 'plan-<n>-<slug>-<grupo>' })
   ```

   La rama de cada agente es `<rama-del-plan>-<grupo>` (por ejemplo, `9-packs-productos-a`). Si la tool crea otra rama por defecto, renómbrala dentro del worktree antes de empezar. En modo secuencial no crees worktrees extra: usa solo el de integración.

6. Instala dependencias en cada worktree antes de ejecutar nada (`npm install` en la raíz del worktree). Los worktrees nuevos no traen `node_modules` ni `packages/api/resttek.db`; si los tests o el E2E lo necesitan, ejecuta `npm run seed` dentro del worktree.

7. No ejecutes varios servidores de desarrollo a la vez sobre los mismos puertos. Para E2E, párate los demás y ejecuta un worktree cada vez.

### 4. Ejecuta las tareas una a una

Recorre las tareas del plan en orden, sin saltarte ninguna y sin adelantar código de las que vengan después. No empieces un ciclo nuevo sin haber terminado y commiteado el anterior. En modo paralelo, cada agente recorre solo su grupo.

1. **Test.** Escribe primero los tests que describan el comportamiento de la tarea. Si la tarea consiste en escribir tests, son los que pide. Si consiste en implementar y no tiene delante una tarea de tests que la cubra, escríbelos tú en el archivo de test que indique el plan o, si no lo indica, junto a los tests existentes de esa capa.
2. **Rojo.** Ejecuta esos tests y comprueba que fallan porque falta el comportamiento, no por un error de los propios tests. Si pasan sin tocar código de producción, el comportamiento ya existe: revisa que cubren lo que pide la tarea y salta a los pasos 5 y 6.
3. **Verde.** Escribe el código mínimo para que pasen. Ejecuta después la verificación del grupo y la suite completa aplicable: `npm test` y `npm run build -w @resttek/<paquete>` para cada aplicación tocada. Todo tiene que estar en verde, incluidos los tests que ya existían.
4. **Refactor.** Si hay algo que mejorar (duplicación, nombres, estructura), refactóralo ahora sin cambiar el comportamiento y vuelve a ejecutar los tests.
5. **Marca.** Cambia a `- [x]` en el plan las tareas que formen el ciclo. En modo paralelo no lo hace el subagente: lo hace el integrador tras el merge, en el paso 5 del flujo.
6. **Commit.** Añade con `git add` solo los archivos del ciclo (tests, código y, si toca, el plan) y haz un único commit con esas tareas ya marcadas. Redacta el mensaje según `.opencode/commands/commit.md`, omitiendo la confirmación con `question`. Si un hook rechaza el commit, corrige la causa en lugar de saltártelo con `--no-verify`.

Un ciclo abarca una o dos tareas del plan, según cómo esté escrito:

- **Una tarea de tests seguida de la tarea de implementación que cubre.** Es un único ciclo: al terminar se marcan las dos y entra todo en el mismo commit.
- **Una tarea de implementación sin una tarea de tests delante.** Es un ciclo por sí sola, con los tests que escribes en el paso 1.
- **Una tarea de tests cuya implementación ya está hecha.** Es un ciclo por sí sola. Si los tests pasan a la primera, no hay fase roja: marca la tarea y haz el commit. Si fallan, corrige la implementación en el paso 3.
- **Una tarea sin test propio.** Dependencias, documentación, configuración o verificación no añaden comportamiento comprobable. Haz lo que indique la tarea, verifícalo con los comandos del plan y sigue con los pasos 5 y 6. No inventes tests triviales. Al informar, di qué tareas han entrado en este caso.
- **Una tarea que solo define tipos.** El test puede ser una comprobación de tipos que use esos tipos; el rojo y el verde se comprueban con el `build` o el chequeo de tipos del paquete.

Durante el ciclo:

- Si no consigues pasar a verde, o la tarea resulta incorrecta, inviable o contradictoria, para y pregunta al usuario. No te saltes la tarea ni la marques.
- Si la tarea depende de una duda abierta del plan que sigue sin respuesta, pregunta antes de implementarla.
- Nunca edites, borres o desactives un test para que pase, y no dejes `.skip` ni `.only` en la suite.

#### Ejecución con subagentes

Si el plan se reparte en paralelo:

- Lanza un subagente `general` por grupo con la tool `subagent`, en el mismo mensaje si son independientes. Cada prompt debe ser autosuficiente e incluir:
  - La ruta absoluta de su worktree y su rama, con la orden de trabajar **solo** ahí.
  - El texto completo de las tareas de su grupo, tal como está en el plan.
  - Los archivos que puede tocar y la prohibición de tocar los de otros grupos.
  - El comando de verificación de su grupo y la obligación de dejarlo en verde.
  - TDD estricto, un commit por ciclo, sin `push`, sin abrir PR y sin editar `plans/` ni las casillas.
  - Que al terminar informe de: rama, commits, tests ejecutados, resultado y bloqueos.
- Si necesitas que la sesión del subagente viva en el worktree, muévela con `tools.opencode.session_move({ sessionID, directory })`.
- No edites los archivos de un worktree de agente mientras trabaja. Si un subagente falla o se bloquea, pregúntale al usuario antes de reasignar su grupo.
- Los grupos que dependen de otro no arrancan hasta que el integrador haya hecho merge del primero.

### 5. Integra y verifica

- En el worktree de integración, integra cada rama de grupo en orden de dependencias:

  ```sh
  git merge --no-ff <rama-del-grupo>
  ```

- Resuelve los conflictos en el integrador, nunca en la rama del subagente, salvo que el conflicto sea de su grupo; en ese caso devuélveselo con `subagent` usando su `sessionID`.
- Tras cada merge, ejecuta la verificación del grupo integrado. Al terminar todos, ejecuta la verificación completa: `npm test`, `npm run build -w @resttek/<paquete>` de cada aplicación tocada, `npm run test:e2e` si el plan lo pide y `npm run format:check` si el proyecto lo exige.
- Si algo falla, no abras la PR: localiza el grupo responsable, corrígelo con un ciclo de TDD (test en rojo, corrección en verde) o devuélvelo al subagente, y repite la verificación completa.
- Marca en `plans/` las tareas cerradas de cada grupo. Si los checkboxes de dos grupos chocan, resuélvelo a mano quedándote con los dos.
- Sincroniza el plan publicado con el estado real:

  ```sh
  id=$(gh api repos/{owner}/{repo}/issues/<n>/comments \
    --jq '.[] | select(.body | contains("<!-- plan-feature:plan -->")) | .id' | tail -1)
  gh api --method PATCH repos/{owner}/{repo}/issues/comments/"$id" \
    -F body=@plans/<archivo>.md
  ```

- Cuando las ramas de grupo estén integradas y verificadas, elimina sus worktrees con `tools.opencode.worktree_remove` (o `git worktree remove`). Si tienen cambios sin confirmar, pregunta antes de forzar. Conserva el worktree de integración hasta cerrar la PR.

### 6. Verifica los criterios de aceptación

- Cuando no queden tareas sin marcar, recorre los criterios de aceptación del plan en orden y compruébalos en el worktree de integración.
- Comprueba cada uno de forma real: ejecuta el comando, lanza la petición o lee el archivo. Que la tarea esté hecha no significa que el criterio se cumpla.
- Si se cumple, cambia su `- [ ]` por `- [x]` en `plans/`.
- Si no se cumple, hay un defecto: corrígelo con un ciclo completo (test que lo reproduce en rojo, corrección en verde) y vuelve a comprobarlo.
- Si no puedes verificar un criterio ni corregirlo, déjalo sin marcar, explica el motivo y pregunta al usuario.
- Vuelve a sincronizar el comentario del plan y haz un commit con el plan actualizado y las correcciones.

### 7. Publica y deja la PR lista para revisión

- Comprueba el estado del worktree de integración: sin cambios pendientes, en la rama del plan y con la suite en verde.
- Sube la rama:

  ```sh
  git push -u origin <rama-del-plan>
  ```

- Prepara el cuerpo de la PR en un archivo temporal (`/tmp/opencode/pr-<n>.md`) con:
  - Resumen de lo implementado.
  - Enlace a la issue y al comentario del plan.
  - Tabla de grupos por aplicación, con sus commits.
  - Verificación ejecutada y su resultado real.
  - `Closes #<n>` si están todas las tareas y criterios cerrados; `Refs #<n>` si queda algo pendiente.
- Abre la PR contra `development` (comprueba antes la rama base con `gh repo view --json defaultBranchRef`):

  ```sh
  gh pr create --base development --head <rama-del-plan> \
    --title "<tipo>(<ámbito>): <descripción>" \
    --body-file /tmp/opencode/pr-<n>.md
  ```

- La PR se abre **lista para revisión** (sin `--draft`) solo si todo está verificado. Si queda algún criterio, test o build en rojo, ábrela como borrador (`--draft`), deja claro qué falla y no la marques como lista.
- Comprueba el resultado con `gh pr view <rama-del-plan> --json url,isDraft,reviewRequests,mergeable` y, si se creó como borrador por error y ya está todo en verde, usa `gh pr ready <rama-del-plan>`.
- No hagas `merge`, no borres la rama remota y no cierres la issue: eso lo decide quien revise.

### 8. Informa al usuario

- Indica la issue y la URL del plan, la rama y la URL de la PR, el estado de cada grupo y de cada criterio de aceptación.
- Resume los commits por grupo y qué ha hecho cada agente en modo paralelo.
- Menciona lo que haya quedado pendiente o fuera del ciclo normal, como las tareas sin test propio o los criterios no verificables.
- Avisa en el canal `curso-oc2` de Slack con la tool `slack_post_message` (`channel_id: C0CQTTDL5K7`). Mensaje breve con la issue, rama, PR y un resumen: tareas cerradas, qué se ha hecho y qué queda pendiente.
- Envía el aviso una sola vez, al terminar. Si el envío falla, no bloquees la entrega: informa de que no se pudo avisar en Slack y sigue.
