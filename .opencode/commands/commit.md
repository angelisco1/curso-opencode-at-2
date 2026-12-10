---
description: Crea un commit siguiendo la especificación de Conventional Commits
---

Crea un commit en este repositorio siguiendo la especificación de Conventional Commits.

Indicaciones del usuario (pueden venir vacías): $ARGUMENTS

## Contexto recogido antes de ejecutar el comando

Estado del repositorio:

!`git status --short`

Estilo de los mensajes recientes:

!`git log --oneline -10`

Cambios ya preparados (staging):

!`git diff --cached`

Cambios sin preparar (working tree):

!`git diff`

Si la salida anterior contiene `fatal: not a git repository` o similar, detente y avisa de que el directorio no es un repositorio git.

## Pasos

1. Usa el contexto de arriba para decidir qué cambios forman el commit. Descarta secretos (`.env`, claves, credenciales) y artefactos generados (`dist/`, `node_modules/`, `data/`).
2. Si hay cambios preparados, trabaja solo con ellos. Si no hay nada preparado, añade los archivos relevantes con `git add` y comprueba el resultado con `git diff --cached` antes de seguir.
3. Agrupa los cambios de forma lógica. Si el diff contiene cambios independientes, crea un commit por grupo, cada uno con su propio mensaje.
4. Redacta el mensaje con este formato:

   ```text
   <tipo>(<ámbito>): <descripción>
   ```

   ### Tipos permitidos

   | Tipo | Cuándo usarlo |
   | --- | --- |
   | `feat` | Nueva funcionalidad |
   | `fix` | Corrección de un bug |
   | `docs` | Solo documentación |
   | `style` | Formato, espacios, comas; sin cambio de comportamiento |
   | `refactor` | Reestructuración sin nueva funcionalidad ni corrección |
   | `perf` | Mejora de rendimiento |
   | `test` | Añadir o corregir pruebas |
   | `build` | Sistema de build, dependencias, `package.json`, `tsconfig` |
   | `ci` | Configuración de integración continua |
   | `chore` | Tareas auxiliares que no tocan `src/` ni `test/` |
   | `revert` | Revertir un commit anterior |

   ### Reglas de formato

   - El ámbito es opcional y va entre paréntesis en minúsculas: `feat(pagination): ...`, `fix(repositories): ...`.
   - La descripción va en imperativo, en minúsculas, sin punto final y con 72 caracteres como máximo: `feat(routes): agrega endpoint de listado de vendehumos`.
   - Mantén el idioma del historial reciente: usa español si los mensajes anteriores están en español.
   - Si el cambio rompe compatibilidad, añade `!` tras el tipo o ámbito (`feat(api)!: ...`) y un pie con `BREAKING CHANGE: <explicación>`.
   - Añade cuerpo solo si aporta contexto: una línea en blanco tras el asunto y líneas de 72 caracteres como máximo. Los pies van después de otra línea en blanco: `Refs: #123`, `Closes: #456`.
   - No añadas atribuciones de herramientas ni de IA (por ejemplo `Generated with ...`), salvo que el usuario lo pida.

5. Usa la tool `question` para mostrarle al usuario el mensaje del commit y preguntarle si le parece correcto. Si te indica que no, proponle un nuevo mensaje y le vuelves a preguntar. Cuando te diga que lo ve bien, entonces continuas con los siguientes pasos.

6. Crea el commit con un heredoc para conservar el formato:

   ```bash
   git commit -m "$(cat <<'EOF'
   <tipo>(<ámbito>): <descripción>

   <cuerpo opcional>

   <pies opcionales>
   EOF
   )"
   ```

   Si algún hook o configuración rechaza el commit, corrige la causa. No uses `--no-verify`, `--amend` ni `--force` sin que el usuario lo autorice.
7. Verifica el resultado con `git log -1 --stat` y muestra el mensaje final y los archivos incluidos.

No hagas `git push`: este comando solo crea el commit.
