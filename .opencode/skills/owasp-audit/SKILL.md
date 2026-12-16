---
name: owasp-audit
description: audita el proyecto API en busca de vulnerabilidades del OWASP Top 10, reparte las categorías entre dos subagentes y genera el informe consolidado `owasp10.md` con la plantilla incluida. Úsala cuando se pida revisar vulnerabilidades de seguridad de la API, una auditoría OWASP Top 10 o revisar los cambios pendientes en busca de riesgos.
---

# Auditoría OWASP Top 10 de la API

Esta skill guía una auditoría de seguridad de solo lectura sobre el proyecto API del monorepo Resttek, con reparto de categorías OWASP entre dos subagentes y consolidación de hallazgos en `owasp10.md`.

## Cuándo usarla

- Se pide auditar la API o `packages/api` contra el OWASP Top 10.
- Se pide revisar vulnerabilidades de seguridad de unos cambios concretos o pendientes.
- Se quiere regenerar o actualizar el informe `owasp10.md`.

## Reglas

- Solo lectura sobre el código: no modifiques código de producción, tests, configuración ni documentación. El único archivo que puedes crear o actualizar es `owasp10.md` en la raíz del repositorio.
- No inventes vulnerabilidades, archivos, líneas ni comportamiento: cada hallazgo debe estar respaldado por evidencia concreta en el código (idealmente `ruta:línea`).
- Si una categoría OWASP no tiene hallazgos confirmados, dilo explícitamente en su sección y explica brevemente qué se verificó. No dejes la sección vacía.
- Distingue vulnerabilidades reales de observaciones o defensas en profundidad; clasifica cada hallazgo con severidad `Crítica`, `Alta`, `Media`, `Baja` o `Informativa`.
- Deduplica hallazgos que aparezcan en varias categorías: asigna un único ID `V-NN` y asígnale la categoría principal, con referencias cruzadas en el texto si aplica.
- Escribe el informe en español. Las citas de código y nombres de campos se conservan tal cual aparecen en el fuente.
- No hagas commits, `push` ni `merge`.
- Puedes ejecutar `npm audit --workspace=@resttek/api --omit=dev` y `npm audit --workspace=@resttek/api` para revisar dependencias, sin instalar paquetes nuevos.

## Flujo

### 1. Recoge el contexto del repositorio y de los cambios

- Lee `AGENTS.md` y la documentación relevante de `docs/` para entender la arquitectura y el dominio.
- Obtén el contexto de cambios con `git status --short`, `git diff`, `git diff --staged` y `git log --oneline -5`. Si el agente ya recibió estos datos inyectados con bloques `!`git ...``, reutilízalos; si están vacíos o sin expandir, ejecuta los comandos.
- Identifica el alcance exacto: por defecto `packages/api`. Si el usuario concreta rutas o ficheros, limita la revisión a ellos sin dejar de comprobar las implicaciones de seguridad globales.
- Prioriza los cambios pendientes, pero revisa también el estado completo de la API para no perder vulnerabilidades preexistentes relacionadas.

### 2. Reparte las categorías entre dos subagentes

Lanza dos subagentes `general` en paralelo con el siguiente reparto (también puedes usar `explore` si solo se pide lectura y el entorno no permite `general`):

| Subagente | Categorías OWASP Top 10 (2021) |
|---|---|
| A | A01 Broken Access Control, A02 Cryptographic Failures, A03 Injection, A07 Identification and Authentication Failures |
| B | A04 Insecure Design, A05 Security Misconfiguration, A06 Vulnerable and Outdated Components, A08 Software and Data Integrity Failures, A09 Security Logging and Monitoring Failures, A10 Server-Side Request Forgery (SSRF) |

Instrucciones que debes dar a cada subagente:

- Inspección de **solo lectura** (no modificar archivos) sobre `packages/api`.
- Revisar rutas, middlewares, controladores, servicios, repositorios, modelos, configuración, scripts y dependencias (`package.json`, lockfile; `npm audit` si procede).
- Para cada hallazgo: título, categoría OWASP, severidad (`Crítica`, `Alta`, `Media`, `Baja`, `Informativa`), evidencia con `ruta:línea` y fragmento de código, impacto y remediación concreta.
- Distinguir hallazgos confirmados de observaciones menores y de categorías sin hallazgo. No inventar.
- Devolver el informe completo en español con IDs propuestas del tipo `F-NN` o `G-NN` (se renormalizarán después).

### 3. Verifica y consolida

- Espera a que ambos subagentes terminen.
- Lee los ficheros citados para confirmar las evidencias más graves y comprobar que las líneas y rutas son correctas.
- Detecta solapamientos entre ambos informes (por ejemplo, el mismo secreto JWT o el mismo fallo de autorización en dos categorías) y fusiónalos en un único hallazgo.
- Numera los hallazgos consolidados como `V-01`, `V-02`, etc., agrupados por categoría OWASP y ordenados por severidad dentro de cada categoría.
- Calcula el resumen por severidad y comprueba que los totales cuadran con la tabla y con las secciones.

### 4. Redacta `owasp10.md`

- Lee `assets/owasp10.template.md` y copia su estructura exacta, sin añadir, quitar ni reordenar secciones.
- Sustituye todos los marcadores `<...>` por contenido real. No dejes placeholders.
- Incluye en cada sección de categoría todos los hallazgos que le correspondan con subsecciones `**Evidencia**`, `**Impacto**` y `**Remediación**`.
- Si una categoría no tiene hallazgos, escribe `Sin hallazgos explotables confirmados.` y un breve resumen de lo verificado y recomendaciones preventivas si aportan valor.
- Incluye al final los controles positivos observados y la prioridad recomendada de corrección (ordenada de mayor a menor riesgo).
- Escribe el archivo en la raíz del repositorio como `owasp10.md`.

### 5. Verificación final

- Comprueba con `git diff --stat` o `git status --short` que solo se ha creado/modificado `owasp10.md`.
- Revisa que no queden marcadores `<...>` ni secciones vacías.
- Comprueba que las rutas y líneas citadas existen y que la tabla resumen coincide con el detalle.
- Informa al usuario en español: severidades contadas, hallazgos más graves, prioridades y ruta del informe.
