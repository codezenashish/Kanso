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

launch() (
  setsid "$@" >"$scratch/kanso.log" 2>&1 &
  pid=$!
  trap 'kill -- "-$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
  for ((attempt = 0; attempt < 60; attempt++)); do
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    if [[ -s "$database" ]] && [[ -n "$(read_workspace 2>/dev/null)" ]]; then return 0; fi
    sleep 0.5
  done
  cat "$scratch/kanso.log" >&2
  echo "Kanso did not initialize its workspace" >&2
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
    launch /usr/bin/kanso
    before=$(read_workspace)
    sudo apt-get remove -y "$package"
    test ! -e /usr/bin/kanso
    test "$(read_workspace)" = "$before"

    # Launch the other bundle against the same profile to check installer interoperability.
    launch env APPIMAGE_EXTRACT_AND_RUN=1 "$appimage"
    ;;
  --launch)
    shift
    launch "$@"
    before=$(read_workspace)
    launch "$@"
    ;;
  *)
    echo 'Usage: smoke-linux.sh --installer DEB APPIMAGE | --launch COMMAND [ARGS...]' >&2
    exit 2
    ;;
esac

test "$(read_workspace)" = "$before"
test "$(sqlite3 -readonly "$database" 'PRAGMA integrity_check;')" = ok
echo 'Kanso launched and reopened a valid SQLite workspace.'
