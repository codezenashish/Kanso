# Releasing Kanso

The release workflow builds x86-64 packages on Ubuntu 22.04 and Windows Server 2022. It produces a Linux AppImage and Debian package, a Windows NSIS setup executable and MSI, and a SHA-256 manifest. Use the CI-built artifacts for releases. A build on a newer Linux distribution can require a newer glibc than the Ubuntu baseline. [Tauri AppImage guide](https://v2.tauri.app/distribute/appimage/)

## Build locally

Use Node.js 24 or 26, pnpm 12.23.0, a stable Rust toolchain compatible with the locked dependencies, and the [Tauri system prerequisites](https://v2.tauri.app/start/prerequisites/). The Rust manifest declares 1.94 as its minimum.

Run the checks from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --all -- --check
cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --locked --all-targets -- -D warnings
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml --locked --all-targets
```

### Linux x86-64

On Ubuntu 22.04, install the build and verification dependencies and then build both bundles.

```sh
sudo apt-get update
sudo apt-get install -y build-essential libwebkit2gtk-4.1-dev \
  libayatana-appindicator3-dev librsvg2-dev libssl-dev libxdo-dev patchelf \
  libfuse2 xdg-utils xvfb xauth sqlite3 dbus
APPIMAGE_EXTRACT_AND_RUN=1 pnpm tauri build --ci --bundles deb,appimage -- --locked
```

The output directories are `apps/desktop/src-tauri/target/release/bundle/deb/` and `apps/desktop/src-tauri/target/release/bundle/appimage/`. Use a fresh Ubuntu VM for installer verification. The smoke command installs and removes the Debian package, then runs the AppImage against the same temporary SQLite profile.

```sh
dbus-run-session -- xvfb-run -a bash .github/scripts/smoke-linux.sh --installer \
  "$PWD"/apps/desktop/src-tauri/target/release/bundle/deb/*.deb \
  "$PWD"/apps/desktop/src-tauri/target/release/bundle/appimage/*.AppImage
```

For normal use, make the AppImage executable and run it. On systems without FUSE, use `APPIMAGE_EXTRACT_AND_RUN=1`. Uninstall a Debian package with `sudo apt remove kanso`. Remove the AppImage file to uninstall that format. [Tauri Debian guide](https://v2.tauri.app/distribute/debian/)

If AppImageLauncher intercepts Tauri's packaging tools, set `APPIMAGELAUNCHER_DISABLE=1` for the build command. The first AppImage build may download its runtime from GitHub.

### Windows x86-64

Install Visual Studio Build Tools with Desktop development with C++, the Windows SDK, Rust's MSVC toolchain, and WebView2. Enable the Windows VBScript optional feature if WiX reports a `light.exe` failure. WiX builds the MSI on Windows. Tauri's default WebView2 bootstrapper may need internet access if the runtime is missing. [Tauri Windows installer guide](https://v2.tauri.app/distribute/windows-installer/)

```powershell
pnpm install --frozen-lockfile
pnpm tauri build --ci --bundles nsis,msi -- --locked
```

The output directories are `apps/desktop/src-tauri/target/release/bundle/nsis/` and `apps/desktop/src-tauri/target/release/bundle/msi/`. In a disposable Windows VM, install Python 3 for the SQLite checks, then run the smoke script from PowerShell 7 with the privileges needed for MSI installation. The script installs, launches and removes both formats in sequence.

```powershell
./.github/scripts/smoke-windows.ps1 -Bundle apps/desktop/src-tauri/target/release/bundle
```

Kanso has no configured Windows signing certificate. Record the signing status with the release and test the downloaded installers on a clean Windows machine so any SmartScreen prompts are visible during review. SHA-256 checksums verify file integrity. Authenticode signing separately verifies publisher identity. [Tauri Windows signing guide](https://v2.tauri.app/distribute/sign/windows/)

## Validate a release candidate

CI checks frontend and Rust code, then launches packaged builds with native WebViews. Linux checks that a workspace and notes are initialized, checks SQLite integrity, and reopens the same database with the AppImage after Debian removal. Windows checks that each installed app opens a window and reads a valid SQLite workspace, then verifies uninstall removes the executable and leaves the database intact. Rust integration tests cover workspace migrations, version history, attachments, and backup/restore.

On clean Linux and Windows VMs, run this user-facing check for each format before publishing.

1. Verify the downloaded SHA-256, install or run the package, and launch Kanso without a dev server.
2. Create a folder and Markdown note. Edit, rename and move the note, then save it with Ctrl+S. Relaunch offline and verify the content, parent folder, and open tab are restored.
3. Import a Markdown file, export it to a temporary directory, and compare the exported content. Attach a small image and reopen the note to verify the attachment loads.
4. Close and uninstall the app. Confirm the installed binary is gone and that the workspace remains. Reinstall and reopen it to confirm the note and attachment still work. For AppImage, delete the file and run a fresh download against the same profile.
5. Record OS versions, artifact checksums, and results in the release review.

Kanso stores `kanso.db` and managed attachments in local app data under `com.ashish.kanso`. On Linux the default directory is `${XDG_DATA_HOME:-$HOME/.local/share}/com.ashish.kanso`. On Windows it is `%LOCALAPPDATA%\com.ashish.kanso`. Keep the bundle identifier stable across releases so upgrades continue to find the existing workspace. The app uses bundled SQLite and Tauri's scoped workspace, attachment, and Markdown transfer commands.

## Publish on GitHub

1. Set the same version in `apps/desktop/package.json`, `apps/desktop/src-tauri/tauri.conf.json`, `apps/desktop/src-tauri/Cargo.toml`, and `packaging/arch/PKGBUILD`. Refresh `apps/desktop/src-tauri/Cargo.lock` with `cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml` and commit any affected lockfiles. Date the version in `CHANGELOG.md`.
2. Merge the release commit to `main`. Check that the installer workflow passes and use its artifacts for release-candidate testing.
3. Tag that commit and push the tag. Replace `v0.1.0` with the matching version.

   ```sh
   git tag -a v0.1.0 -m "Kanso 0.1.0"
   git push origin refs/tags/v0.1.0
   ```

4. Confirm both `Validate desktop installers` jobs pass. The release job checks the tag against the app version and attaches exactly one asset per package format plus `SHA256SUMS.txt` to a draft release. Only the release job receives write access. A rerun can replace assets on the draft, so repeat validation for any replaced installers. [GitHub Actions permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions)
5. In GitHub Releases, review the draft notes, supported platform baseline, signing status, test results, and all five assets. On Linux, run `sha256sum -c SHA256SUMS.txt` from the download directory. On Windows, compare `Get-FileHash -Algorithm SHA256` for each installer against the manifest. Publish the draft after review.
