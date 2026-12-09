#!/usr/bin/env bash
# Trusted criteria validate candidate Git blobs as data; no candidate executable is run.
set -eu
echo '=== YAML Syntax Validation (BL-028) ==='
SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)

if [ -n "${GATE_PR_HEAD_SHA:-}" ]; then
  YAML_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/isms-formal-yaml-XXXXXX")
  node "$SCRIPT_DIR/prepare-formal-gate-data.cjs" --yaml "$YAML_ROOT"
else
  YAML_ROOT=.
fi

# Input paths/configuration come from this trusted script. Never load head .yamllint config.
FILE_LIST=$(mktemp "${TMPDIR:-/tmp}/isms-formal-yaml-files-XXXXXX")
trap 'rm -f -- "$FILE_LIST"' EXIT
find "$YAML_ROOT/.github" "$YAML_ROOT/governance" -type f \( -name '*.yml' -o -name '*.yaml' \) -print0 > "$FILE_LIST"
if [ ! -s "$FILE_LIST" ]; then
  echo 'No YAML inputs found.'
  exit 0
fi
YAMLLINT_BIN=$(command -v yamllint 2>/dev/null || true)
YAMLLINT_VERSION=
if [ -n "$YAMLLINT_BIN" ]; then
  YAMLLINT_VERSION=$("$YAMLLINT_BIN" --version 2>/dev/null) || YAMLLINT_VERSION=
  YAMLLINT_VERSION=${YAMLLINT_VERSION%$'\r'}
fi
if [ "$YAMLLINT_VERSION" != 'yamllint 1.38.0' ]; then
  TOOLS_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/isms-formal-yaml-tools-XXXXXX")
  python3 -m venv "$TOOLS_ROOT"
  TOOLS_PYTHON="$TOOLS_ROOT/bin/python"
  [ -x "$TOOLS_PYTHON" ] || TOOLS_PYTHON="$TOOLS_ROOT/Scripts/python.exe"
  "$TOOLS_PYTHON" -m pip install --quiet --disable-pip-version-check yamllint==1.38.0
  YAMLLINT_BIN="$TOOLS_ROOT/bin/yamllint"
  [ -x "$YAMLLINT_BIN" ] || YAMLLINT_BIN="$TOOLS_ROOT/Scripts/yamllint.exe"
fi
YAMLLINT_VERSION=$("$YAMLLINT_BIN" --version)
YAMLLINT_VERSION=${YAMLLINT_VERSION%$'\r'}
if [ "$YAMLLINT_VERSION" != 'yamllint 1.38.0' ]; then
  echo 'Pinned yamllint version could not be verified.'
  exit 1
fi
ERRORS=0
while IFS= read -r -d '' file; do
  if [[ "$file" == *'/workflows/'* ]]; then
    CONFIG='{extends: relaxed, rules: {line-length: {max: 120}}}'
  else
    CONFIG=relaxed
  fi
  # The process status is authoritative, including tool/configuration failures.
  if "$YAMLLINT_BIN" --strict -d "$CONFIG" "$file"; then
    echo 'YAML input passed.'
  else
    ERRORS=$((ERRORS + 1))
  fi
done < "$FILE_LIST"
if [ "$ERRORS" -ne 0 ]; then
  echo "YAML validation failed for $ERRORS input(s)."
  exit 1
fi
echo 'YAML validation passed.'
