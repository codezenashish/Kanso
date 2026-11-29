param([Parameter(Mandatory)][string]$Bundle)
$ErrorActionPreference = 'Stop'
Get-Command python | Out-Null

$msi = (Get-Item "$Bundle/msi/*.msi").FullName
$setup = (Get-Item "$Bundle/nsis/*.exe").FullName
$machineApp = Join-Path $env:ProgramFiles 'Kanso/kanso.exe'
$userInstall = Join-Path $env:LOCALAPPDATA 'Kanso'
$userApp = Join-Path $userInstall 'kanso.exe'
$database = Join-Path $env:LOCALAPPDATA 'com.ashish.kanso/kanso.db'
$workspaceQuery = @'
import sqlite3
import sys
from pathlib import Path

try:
    with sqlite3.connect(Path(sys.argv[1]).resolve().as_uri() + "?mode=ro", uri=True) as db:
        row = db.execute(
            "SELECT id, revision FROM workspaces WHERE EXISTS (SELECT 1 FROM notes)"
        ).fetchone()
        if row and db.execute("PRAGMA quick_check").fetchone() == ("ok",):
            print(f"{row[0]}:{row[1]}")
except sqlite3.Error:
    pass
'@

if ((Test-Path $machineApp) -or (Test-Path $userApp) -or (Test-Path $database)) {
  throw 'Run the installer smoke test in a VM without an existing Kanso installation or profile'
}

function Invoke-Installer($Path, $Arguments, $SuccessCodes = @(0)) {
  $process = Start-Process $Path -ArgumentList $Arguments -Wait -PassThru
  if ($process.ExitCode -notin $SuccessCodes) {
    throw "$Path returned $($process.ExitCode)"
  }
}

function Get-Workspace {
  if (Test-Path -LiteralPath $database) {
    & python -c $workspaceQuery $database
  }
}

function Test-InstalledWindow($Path) {
  if (!(Test-Path -LiteralPath $Path)) { throw "Installed executable missing at $Path" }
  $process = Start-Process $Path -PassThru
  try {
    for ($i = 0; $i -lt 60; $i++) {
      $process.Refresh()
      if ($process.HasExited) { throw 'Kanso exited during startup' }
      if ($process.MainWindowHandle -ne 0 -and (Get-Workspace)) { return }
      Start-Sleep -Milliseconds 500
    }
    throw 'Kanso did not open a window and initialize SQLite'
  } finally {
    if (!$process.HasExited) {
      $null = $process.CloseMainWindow()
      if (!$process.WaitForExit(10000)) { $process.Kill(); throw 'Kanso window failed to close' }
    }
  }
}

Invoke-Installer msiexec "/i `"$msi`" /qn /norestart" @(0, 3010)
Test-InstalledWindow $machineApp
$workspace = Get-Workspace
$databaseHash = (Get-FileHash -LiteralPath $database).Hash
Invoke-Installer msiexec "/x `"$msi`" /qn /norestart" @(0, 3010)
if (Test-Path -LiteralPath $machineApp) { throw 'MSI uninstall left the application installed' }
if ((Get-FileHash -LiteralPath $database).Hash -ne $databaseHash) { throw 'MSI uninstall changed the workspace' }

Invoke-Installer $setup '/S'
Test-InstalledWindow $userApp
if ((Get-Workspace) -ne $workspace) { throw 'NSIS install did not reopen the existing workspace' }
$uninstaller = Join-Path $userInstall 'uninstall.exe'
$dbHashBeforeUninstall = (Get-FileHash -LiteralPath $database).Hash
Invoke-Installer $uninstaller '/S'
# NSIS can run the uninstall operation in a child after the launcher returns.
for ($i = 0; $i -lt 30 -and (Test-Path -LiteralPath $userApp); $i++) {
  Start-Sleep -Milliseconds 500
}
if (Test-Path -LiteralPath $userApp) { throw 'NSIS uninstall left the application installed' }
if ((Get-FileHash -LiteralPath $database).Hash -ne $dbHashBeforeUninstall) { throw 'NSIS uninstall changed the workspace' }
