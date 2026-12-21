#!/usr/bin/env bash
# Local CI mirror for ZecHub/zechub-wiki
# Runs the same checks GitHub Actions runs on PRs.
#
# Usage (from repo root):
#   ./scripts/local-ci.sh              # all checks (uses your .env.local)
#   ./scripts/local-ci.sh lint         # just lint
#   ./scripts/local-ci.sh unit         # just unit tests
#   ./scripts/local-ci.sh playwright   # just playwright
#   ./scripts/local-ci.sh egress       # just egress
#   ./scripts/local-ci.sh build        # just build
#   ./scripts/local-ci.sh snapshot     # served-en snapshot check
#   ./scripts/local-ci.sh menu         # menu-label coverage
#
#   CI_ENV=1 ./scripts/local-ci.sh     # force the dummy CI env (matches Actions)
#   VERBOSE=1 ./scripts/local-ci.sh    # stream full live logs for every step
#
# Optional:
#   GITHUB_TOKEN=...   lifts content-API rate limit during build
#   SKIP_PLAYWRIGHT=1  skip the long playwright suite
#   SKIP_EGRESS=1      skip the egress check

set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BOLD='\033[1m'
NC='\033[0m'

fail=0
passed=()
failed=()
fail_logs=()

LOGDIR="$(mktemp -d)"

# Free port 3000 so the next step can bind it.
# Playwright's webServer and the egress yarn start both need :3000.
free_port() {
  local pids
  pids="$(lsof -ti :3000 2>/dev/null || true)"
  if [[ -n "$pids" ]]; then
    echo "Stopping leftover process on :3000 (pid $pids)"
    # shellcheck disable=SC2086
    kill $pids 2>/dev/null || true
    sleep 1
    pids="$(lsof -ti :3000 2>/dev/null || true)"
    if [[ -n "$pids" ]]; then
      # shellcheck disable=SC2086
      kill -9 $pids 2>/dev/null || true
    fi
  fi

  # Wait until the port is actually free (handles TIME_WAIT)
  local i
  for i in $(seq 1 10); do
    if ! lsof -ti :3000 >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.5
  done
  echo "Warning: port 3000 still busy after cleanup" >&2
}

# Kill next-server processes that belong to this repo (or anything on :3000)
cleanup_nodes() {
  free_port

  local pids pid cwd
  pids=$(pgrep -f "next-server" 2>/dev/null || true)
  for pid in $pids; do
    if [[ -d "/proc/$pid" ]]; then
      cwd=$(readlink -f "/proc/$pid/cwd" 2>/dev/null || true)
      if [[ "$cwd" == "$(pwd)"* ]]; then
        echo "Killing next-server pid $pid (cwd $cwd)"
        kill "$pid" 2>/dev/null || true
      fi
    fi
  done

  sleep 0.5
  free_port
}

trap 'cleanup_nodes; rm -rf "$LOGDIR"' EXIT

# Clear anything already running before we start
cleanup_nodes

# Only force the CI dummy env when explicitly requested.
# By default we leave the shell alone so Next.js uses .env.local
# (same as running yarn playwright test by hand).
if [[ "${CI_ENV:-}" == "1" ]]; then
  export NEXT_PUBLIC_SUPABASE_URL="${NEXT_PUBLIC_SUPABASE_URL:-https://dummy.supabase.co}"
  export NEXT_PUBLIC_SUPABASE_ANON_KEY="${NEXT_PUBLIC_SUPABASE_ANON_KEY:-dummy}"
  export SUPABASE_SERVICE_ROLE_KEY="${SUPABASE_SERVICE_ROLE_KEY:-dummy}"
  export OPENAI_API_KEY="${OPENAI_API_KEY:-}"
  export OWNER="${OWNER:-ZecHub}"
  export REPO="${REPO:-zechub}"
  export BRANCH="${BRANCH:-main}"
  echo "Using CI dummy env"
fi
export NEXT_TELEMETRY_DISABLED=1

run() {
  local name="$1"
  shift
  local logfile="$LOGDIR/$(echo "$name" | tr ' /()' '_').log"
  echo -e "\n${YELLOW}=== $name ===${NC}"

  if [[ "${VERBOSE:-}" == "1" ]]; then
    # stream everything live and still save it
    if "$@" 2>&1 | tee "$logfile"; then
      echo -e "${GREEN}✓ $name${NC}"
      passed+=("$name")
    else
      echo -e "${RED}✗ $name${NC}"
      failed+=("$name")
      fail_logs+=("$logfile")
      fail=1
    fi
  else
    # quiet mode (current behavior)
    if "$@" >"$logfile" 2>&1; then
      echo -e "${GREEN}✓ $name${NC}"
      passed+=("$name")
    else
      echo -e "${RED}✗ $name${NC}"
      echo "----- last 40 lines -----"
      tail -n 40 "$logfile" || true
      echo "-------------------------"
      failed+=("$name")
      fail_logs+=("$logfile")
      fail=1
    fi
  fi
}

do_lint() {
  run "Lint (yarn lint)" yarn lint
}

do_unit() {
  run "Unit tests (npx jest src/lib --ci)" npx jest src/lib --ci
}

do_build() {
  run "Build (yarn build)" yarn build
}

do_playwright() {
  cleanup_nodes
  sleep 2
  run "Playwright (yarn playwright test)" yarn playwright test --retries=1
}

do_egress() {
  cleanup_nodes
  local pid
  echo "Starting server for egress check..."
  yarn start >"$LOGDIR/egress-server.log" 2>&1 &
  pid=$!
  # shellcheck disable=SC2064
  trap "kill $pid 2>/dev/null || true; cleanup_nodes; rm -rf \"$LOGDIR\"" EXIT

  local up=""
  for i in $(seq 1 60); do
    if curl -sSf -o /dev/null "http://localhost:3000"; then
      up=1
      echo "server up"
      break
    fi
    # Bail early if the server process already died
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "server process exited before becoming ready"
      tail -n 20 "$LOGDIR/egress-server.log" || true
      return 1
    fi
    sleep 1
  done
  if [[ -z "$up" ]]; then
    echo "server did not start within 60s"
    tail -n 20 "$LOGDIR/egress-server.log" || true
    kill "$pid" 2>/dev/null || true
    return 1
  fi

  # EGRESS_BASE_URL tells playwright.config.ts not to start its own webServer.
  export EGRESS_BASE_URL="${EGRESS_BASE_URL:-http://localhost:3000}"
  run "Egress (yarn playwright test e2e/egress.spec.ts)" yarn playwright test e2e/egress.spec.ts

  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  cleanup_nodes
  trap 'cleanup_nodes; rm -rf "$LOGDIR"' EXIT
}

do_snapshot() {
  run "Served-EN snapshot" npx tsx scripts/gen-served-en-snapshot.mjs --check
}

do_menu() {
  run "Menu labels" yarn tsx scripts/check-menu-labels.mjs
}

# --- main ---
target="${1:-all}"

case "$target" in
  lint)       do_lint ;;
  unit)       do_unit ;;
  build)      do_build ;;
  playwright) do_playwright ;;
  egress)     do_egress ;;
  snapshot)   do_snapshot ;;
  menu)       do_menu ;;
  all)
    do_lint
    do_unit
    do_build
    [[ -z "${SKIP_PLAYWRIGHT:-}" ]] && do_playwright
    [[ -z "${SKIP_EGRESS:-}" ]] && do_egress
    do_snapshot
    do_menu
    ;;
  *)
    echo "Unknown target: $target"
    echo "Usage: $0 [lint|unit|build|playwright|egress|snapshot|menu|all]"
    exit 1
    ;;
esac

echo
echo -e "${BOLD}==============================${NC}"
echo -e "${BOLD}SUMMARY${NC}"
echo -e "${BOLD}==============================${NC}"

if [[ ${#passed[@]} -gt 0 ]]; then
  echo -e "${GREEN}Passed (${#passed[@]}):${NC}"
  for p in "${passed[@]}"; do
    echo "  ✓ $p"
  done
fi

if [[ ${#failed[@]} -gt 0 ]]; then
  echo -e "${RED}Failed (${#failed[@]}):${NC}"
  for f in "${failed[@]}"; do
    echo "  ✗ $f"
  done

  echo
  echo -e "${BOLD}========== ERROR DETAILS (copy from here) ==========${NC}"
  for i in "${!failed[@]}"; do
    echo
    echo -e "${RED}----- ${failed[$i]} -----${NC}"
    if grep -q -E 'Error:|FAIL |failed|✗|error Command failed|stale' "${fail_logs[$i]}" 2>/dev/null; then
      awk '
        /Error:|FAIL |failed|error Command failed|stale/ { found=1 }
        found { print }
      ' "${fail_logs[$i]}" | head -n 80
    else
      tail -n 60 "${fail_logs[$i]}"
    fi
  done
  echo -e "${BOLD}========== END ERROR DETAILS ==========${NC}"
fi

echo -e "${BOLD}==============================${NC}"

exit "$fail"