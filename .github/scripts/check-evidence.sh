#!/usr/bin/env bash
# Narrative evidence is advisory. Only authenticated exact-head attestations may
# satisfy governance assurance; this helper never waives executable validation.
set -euo pipefail
printf '%s\n' 'Narrative evidence cannot replace execution.' 'skip_execution=false'
