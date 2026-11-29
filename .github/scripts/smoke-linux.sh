#!/usr/bin/env bash
set -euo pipefail

scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
export XDG_DATA_HOME="$scratch/data"
export XDG_CONFIG_HOME="$scratch/config"
export XDG_CACHE_HOME="$scratch/cache"
database="$XDG_DATA_HOME/com.ashish.kanso/kanso.db"

read_workspace() {
  sqlite3 -readonly -cmd '.timeout 1000' "$database" \
    "SELECT id || ':' || revision FROM workspaces WHERE (SELECT count(*) FROM notes) > 0;"
}

workspace_is_open() {
  local session=$1 process descriptor
  while read -r process; do
    for descriptor in /proc/"$process"/fd/*; do
      if [[ "$descriptor" -ef "$database" ]]; then return 0; fi
    done
  done < <(ps -s "$session" -o pid=)
  return 1
}

launch() (
  local label=$1 pid attempt
  shift
  echo "Launching $label"
  setsid "$@" >"$scratch/kanso.log" 2>&1 &
  pid=$!
  trap 'kill -- "-$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
  for ((attempt = 0; attempt < 120; attempt++)); do
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    if [[ -s "$database" ]] && workspace_is_open "$pid" && [[ -n "$(read_workspace 2>/dev/null)" ]]; then
      return 0
    fi
    sleep 0.5
  done
  cat "$scratch/kanso.log" >&2
  echo "$label did not open a valid SQLite workspace" >&2
  if [[ -s "$database" ]]; then read_workspace >&2 || true; fi
  return 1
)

case "$1" in
  --installer)
    deb=$2
    appimage=$3
    package=$(dpkg-deb --field "$deb" Package)
    if [[ -e /usr/bin/kanso ]]; then
      echo 'Run the installer smoke test in a VM without an existing Kanso installation.' >&2
      exit 1
    fi
    sudo apt-get install -y "$deb"
    launch 'Debian package' /usr/bin/kanso
    before=$(read_workspace)
    sudo apt-get remove -y "$package"
    test ! -e /usr/bin/kanso
    test "$(read_workspace)" = "$before"

    # Launch the other bundle against the same profile to check installer interoperability.
    launch AppImage env APPIMAGE_EXTRACT_AND_RUN=1 "$appimage"
    ;;
  --launch)
    shift
    launch 'Kanso' "$@"
    before=$(read_workspace)
    launch 'Kanso relaunch' "$@"
    ;;
  *)
    echo 'Usage: smoke-linux.sh --installer DEB APPIMAGE | --launch COMMAND [ARGS...]' >&2
    exit 2
    ;;
esac

test "$(read_workspace)" = "$before"
test "$(sqlite3 -readonly "$database" 'PRAGMA integrity_check;')" = ok
echo 'Kanso launched and reopened a valid SQLite workspace.'
