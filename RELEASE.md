# Releasing Kanso

The release workflow builds x86-64 AppImage, Debian, and RPM packages on Ubuntu 22.04, x86-64 NSIS and MSI installers on Windows Server 2022, and separate Apple Silicon and Intel disk images for macOS 12 or later. Each release includes a SHA-256 manifest. Use the CI-built artifacts for releases. A build on a newer Linux distribution can require a newer glibc than the Ubuntu baseline. [Tauri AppImage guide](https://v2.tauri.app/distribute/appimage/)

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
APPIMAGE_EXTRACT_AND_RUN=1 pnpm tauri build --ci --bundles deb,appimage,rpm -- --locked
```

The output directories are `apps/desktop/src-tauri/target/release/bundle/deb/`, `apps/desktop/src-tauri/target/release/bundle/appimage/`, and `apps/desktop/src-tauri/target/release/bundle/rpm/`. Use a fresh Ubuntu VM for installer verification. The smoke command installs and removes the Debian package, then runs the AppImage against the same temporary SQLite profile.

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

### macOS

Tag builds require GitHub Actions repository secrets `APPLE_CERTIFICATE` and `APPLE_CERTIFICATE_PASSWORD` for the Developer ID Application certificate, plus `APPLE_ID`, `APPLE_PASSWORD` (an app-specific password), and `APPLE_TEAM_ID` for notarization. The native runners verify the architecture and signature of the app inside each disk image and validate the notarization ticket before publishing. Untagged validation uses ad-hoc signing. [Tauri macOS signing guide](https://v2.tauri.app/distribute/sign/macos/)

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

1. Configure the macOS secrets above and required reviewers on the `desktop-release` GitHub environment if you want an approval gate before public publication. Set the same version in `apps/desktop/package.json`, `apps/desktop/src-tauri/tauri.conf.json`, `apps/desktop/src-tauri/Cargo.toml`, and `packaging/arch/PKGBUILD`. Refresh `apps/desktop/src-tauri/Cargo.lock` with `cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml` and commit any affected lockfiles. Date the version in `CHANGELOG.md`.
2. Merge the release commit to `main`. Check that the installer workflow passes and use its artifacts for release-candidate testing.
3. Tag that commit and push the tag. Replace `v0.1.0` with the matching version.

   ```sh
   git tag -a v0.1.0 -m "Kanso 0.1.0"
   git push origin refs/tags/v0.1.0
   ```

4. Confirm all four installer jobs pass. The publish job checks the tag against the app version, stages seven installers and `SHA256SUMS.txt` on a draft, then publishes it as the latest stable release. Only this job receives release write access. A published release is never overwritten by a rerun.
5. Verify the public release and confirm the website lists its installers. The website refreshes its GitHub release cache every five minutes. Set the server-side `KANSO_RELEASES_TOKEN` deployment variable if the unauthenticated GitHub API rate limit is too low for your hosting environment.
