---
name: implement-plan
description: implementa un plan existente de `plans/` con TDD estricto (test, rojo, código, verde y refactor), en una rama creada desde `development` y con un commit en verde al cerrar cada ciclo. Usala cuando el usuario pida implementar o ejecutar un plan. Si no indica cuál, pídeselo antes de empezar.
---

# Implementar un plan

Esta skill ejecuta un plan ya escrito, tarea a tarea y en orden, con TDD estricto. No rediseña el plan ni decide el alcance: si algo no cuadra con el código o con otra tarea, pregunta en lugar de improvisar.

## Cuándo usarla

- El usuario pide implementar, ejecutar o llevar a cabo un plan.
- Hay un plan en `plans/`, normalmente creado con `plan-feature`, y toca escribir el código.

## Reglas

- No empieces sin plan. Si el usuario no te lo indica, pídeselo con la tool `question` y no crees ramas ni toques código hasta que te lo dé.
- TDD estricto: no escribas código de producción salvo para pasar un test que falla.
- Haz un commit por cada ciclo de TDD cerrado, con sus tests y su código, y siempre con la suite en verde. La tarea de tests y la implementación que cubre no se commitean por separado.
- No marques ninguna tarea ni ningún criterio de aceptación sin haberlo verificado. Del plan solo cambias esas casillas.
- No preguntes al usuario por los mensajes de los commits: los redactas tú siguiendo el comando `commit`.
- No hagas `push`, `merge` ni abras una pull request salvo que el usuario lo pida.
- Respeta `AGENTS.md` y las convenciones del proyecto: capas, Express 3, `snake_case`, sin `;`, tests en `tests/` y documentación en español.

## Flujo

### 1. Identifica el plan

- El plan puede llegar como una ruta (`plans/20261210-000-login-registro-usuarios.md`), como un nombre o número de issue, o como el plan que se acaba de crear en la conversación. Localiza el archivo en `plans/` y léelo entero antes de seguir.
- Si el usuario no indica ningún plan, pregunta cuál quiere implementar con la tool `question`, ofreciendo como opciones los archivos de `plans/`, y espera su respuesta. No elijas por él, aunque solo haya un plan. Si lo que te llega es una petición de funcionalidad y no un plan, pide el plan en lugar de improvisarlo.
- Si la ruta no existe, o el nombre coincide con varios planes, pregunta en lugar de decidir.
- Si el usuario indica varios planes, pregunta por cuál empieza: cada plan se implementa en su propia rama.
- Si el plan ya tiene todas las tareas y todos los criterios de aceptación marcados, avisa al usuario y no crees ninguna rama.

### 2. Crea la rama

- La rama se llama como el archivo del plan, sin la fecha del principio ni la extensión: `plans/20261210-000-login-registro-usuarios.md` da `000-login-registro-usuarios`. Si el archivo no lleva fecha, usa el nombre completo.

  ```sh
  basename plans/<archivo>.md .md | sed -E 's/^[0-9]{8}-//'
  ```

- Si ya existe una rama con ese nombre, cámbiate a ella con `git checkout <rama>`: es una implementación interrumpida y se retoma desde la primera tarea sin marcar.
- Si no existe, comprueba si hay rama `development` antes de crear nada:

  ```sh
  git branch --list development
  git branch -r --list '*/development'
  ```

  - Si existe en local, crea la rama del plan desde ella: `git checkout -b <rama> development`.
  - Si solo existe en el remoto, créala desde esa: `git checkout -b <rama> origin/development`.
  - Si no existe, crea primero `development` desde `main` o `master`, la que exista, y después la rama del plan desde `development`:

    ```sh
    git checkout -b development main
    git checkout -b <rama> development
    ```

- Si no existe ni `main` ni `master`, o existen las dos, para y pregunta al usuario.
- Cambia de rama sin perder ni sobrescribir cambios que no sean tuyos. Si `git status` muestra cambios sin confirmar que puedan chocar con el cambio de rama, pregunta antes de usar `stash`, `reset` o `checkout --`.
- Comprueba con `git branch --show-current` que estás en la rama del plan.

### 3. Comprueba el punto de partida

- Si el plan ya tiene tareas marcadas, empieza por la primera que esté sin marcar.
- Si al retomar el plan hay cambios sin confirmar en los archivos de esa tarea, son de un ciclo que se interrumpió antes de su commit. Ejecuta sus tests: si están en rojo, sigue desde el paso 3 del ciclo; si están en verde, desde el paso 4.
- En cualquier otro caso, ejecuta los comandos de verificación del plan antes de tocar nada. Si ya hay errores o tests rojos, no los arregles por tu cuenta: muéstralos al usuario y pregunta si sigue.

### 4. Ejecuta las tareas una a una

Recorre las tareas del plan en orden, sin saltarte ninguna y sin adelantar código de las que vengan después. No empieces un ciclo nuevo sin haber terminado y commiteado el anterior.

1. **Test.** Escribe primero los tests que describan el comportamiento que se va a implementar. Si la tarea en la que estás consiste en escribir tests, son los que pide. Si consiste en implementar y no tiene delante una tarea de tests que la cubra, escríbelos tú en el archivo de test que indique el plan o, si no lo indica, junto a los tests existentes de esa capa.
2. **Rojo.** Ejecuta esos tests y comprueba que fallan porque falta el comportamiento que se va a implementar, no por un error de los propios tests. Si pasan sin que hayas tocado código de producción, el comportamiento ya existe: no escribas código, revisa que cubren lo que pide la tarea y salta a los pasos 5 y 6.
3. **Verde.** Escribe el código mínimo para que pasen y vuelve a ejecutarlos. Ejecuta después la suite completa y los chequeos de tipos (`npm test`, `npm run typecheck` y `npm run typecheck:test` en este proyecto): todo tiene que estar en verde, incluidos los tests que ya existían.
4. **Refactor.** Si hay algo que mejorar (duplicación, nombres, estructura), refactóralo ahora sin cambiar el comportamiento y vuelve a ejecutar los tests.
5. **Marca.** Cambia a `- [x]` en el plan las tareas que formen el ciclo.
6. **Commit.** Añade con `git add` solo los archivos del ciclo (tests, código y el plan) y haz un único commit con esas tareas ya marcadas. Redacta el mensaje según `.opencode/commands/commit.md`, o siguiendo Conventional Commits y el estilo de `git log --oneline` si ese comando no existe, pero omite el paso en el que pide confirmación con `question`. Si un hook rechaza el commit, corrige la causa en lugar de saltártelo con `--no-verify`.

Un ciclo abarca una o dos tareas del plan, según cómo esté escrito:

- **Una tarea de tests seguida de la tarea de implementación que cubre.** Es lo normal en un plan escrito con `plan-feature`. Forman un único ciclo: la tarea de tests aporta los pasos 1 y 2 y la de implementación los pasos 3 y 4, sin marcar ni hacer commit en medio. Al terminar se marcan las dos y entra todo en el mismo commit.
- **Una tarea de implementación sin una tarea de tests delante.** Es un ciclo por sí sola, con los tests que escribes en el paso 1.
- **Una tarea de tests cuya implementación ya está hecha.** Es un ciclo por sí sola. Si los tests pasan a la primera, no hay fase roja: marca la tarea y haz el commit. Si fallan, la implementación tiene un defecto: corrígelo en el paso 3 y haz el commit con la corrección.
- **Una tarea sin test propio.** Instalar dependencias, escribir documentación, cambiar configuración o solo verificar no añaden comportamiento que un test pueda comprobar. Haz lo que indique la tarea, compruébalo con los comandos de verificación del plan y, si es documentación, releyendo lo que pide, y sigue con los pasos 5 y 6. No inventes tests triviales para forzar el ciclo. Al informar, di qué tareas han entrado en este caso.
- **Una tarea que solo define tipos.** El test puede ser una comprobación de tipos que use esos tipos; el rojo y el verde se comprueban con `npm run typecheck:test`.

Durante el ciclo:

- Si no consigues pasar a verde, o la tarea resulta incorrecta, inviable o contradictoria, para y pregunta al usuario. No te saltes la tarea ni la marques.
- Si la tarea depende de una duda abierta del plan que sigue sin respuesta, pregunta al usuario antes de implementarla.
- Nunca edites, borres o desactives un test para que pase, y no dejes `.skip` ni `.only` en la suite.

### 5. Verifica los criterios de aceptación

- Cuando no queden tareas sin marcar, recorre los criterios de aceptación del plan en orden.
- Comprueba cada uno de forma real: ejecuta el comando, lanza la petición o lee el archivo que indique. Que la tarea esté hecha no significa que el criterio se cumpla.
- Si se cumple, cambia su `- [ ]` por `- [x]`.
- Si no se cumple, hay un defecto: corrígelo con el mismo ciclo (un test que lo reproduzca en rojo, la corrección en verde) y vuelve a comprobarlo antes de marcarlo.
- Si no puedes verificar un criterio ni corregirlo, déjalo sin marcar, explica el motivo y pregunta al usuario.
- Al terminar, haz un commit con el plan actualizado y las correcciones que haya habido.

### 6. Informa al usuario

- Indica la rama y el plan, las tareas con su commit y el estado de cada criterio de aceptación.
- Menciona lo que haya quedado pendiente o fuera del ciclo normal, como las tareas sin test propio.
- Avisa en el canal `curso-oc2` de Slack con la tool `slack_post_message` (`channel_id: C0CQTTDL5K7`). El mensaje tiene que ser breve e incluir la rama, el plan y un resumen de lo implementado: número de tareas cerradas, qué se ha hecho y qué ha quedado pendiente, si hay algo.
- Envía el aviso una sola vez, al terminar la implementación completa. Si está todo marcado y no has tenido que tocar código, no lo envíes.
- Si el envío falla, no bloquees la entrega: informa al usuario de que no se pudo avisar en Slack y sigue.
