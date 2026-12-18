#!/usr/bin/env bash
#
# Genera la documentación HTML de la API a partir de docs/openapi.yaml.
#
# Uso, desde cualquier directorio:
#   bash .opencode/skills/update-openapi-doc/scripts/build_docs.sh
#
# Requiere @redocly/cli, instalado como dependencia de desarrollo (npm install).
# El HTML generado (docs/openapi.html) es un artefacto derivado del YAML: no se
# edita a mano y está ignorado en .gitignore.

set -euo pipefail

# La raíz del repositorio está cuatro niveles por encima de este script:
# <raíz>/.opencode/skills/update-openapi-doc/scripts/
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"

cd "$repo_root"

spec="docs/openapi.yaml"
output="docs/openapi.html"
redocly="node_modules/.bin/redocly"

if [[ ! -f "$spec" ]]; then
  echo "Error: no existe $spec" >&2
  exit 1
fi

if [[ ! -x "$redocly" ]]; then
  echo "Error: falta @redocly/cli. Ejecuta npm install en la raíz del proyecto." >&2
  exit 1
fi

# Evita que Redocly envíe telemetría, tanto al validar y generar el HTML como al
# abrirlo después en el navegador.
export REDOCLY_TELEMETRY=off

trap 'echo "Error: no se ha generado $output. Corrige los errores anteriores y vuelve a ejecutar el script." >&2' ERR

# build-docs no falla con un YAML inválido (una referencia rota se renderiza igual),
# así que se valida antes con las reglas recomendadas de Redocly. Los avisos no
# impiden generar el HTML; los errores, sí.
"$redocly" lint "$spec"

# --inlineBundle incrusta Redoc en el HTML para que se pueda abrir sin conexión.
"$redocly" build-docs "$spec" --inlineBundle --output "$output"

if [[ ! -s "$output" ]]; then
  echo "Error: $output está vacío" >&2
  exit 1
fi

echo "Documentación generada en $output"
