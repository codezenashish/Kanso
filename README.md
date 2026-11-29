# Kanso

Kanso is a local-first desktop Markdown workspace for notes and technical writing. Notes, folders, tabs, tags, links, attachments, and version snapshots live on your device. Writing and local search work without an account or network connection. External links and remote images require network access.

![Kanso workspace with the note explorer, Markdown source editor, and note details rail](docs/screenshots/workspace.png)

## Features

- Write in a visual editor or edit Markdown source. Use tables, code blocks, LaTeX, Mermaid, callouts, footnotes, and wiki links.
- Organize notes in folders, pin tabs, tag and star notes, work from templates, and recover notes from Trash.
- Search across the workspace, browse outlines and backlinks, and explore links in a local knowledge graph.
- Import and export Markdown, manage local attachments, restore note versions, and export portable backups.

Kanso uses React, TypeScript, Vite, Tailwind CSS, Hugeicons, CodeMirror, and Tiptap in the frontend. Tauri 2 and Rust provide native integration. SQLx manages SQLite with write-ahead logging, foreign keys, and versioned migrations.

## Install

### Arch Linux (x86-64)

On an up-to-date Arch system, install the build dependencies and use the included makepkg recipe.

~~~bash
sudo pacman -S --needed base-devel git nodejs pnpm rustup gtk3 webkit2gtk-4.1 libayatana-appindicator librsvg xdg-utils
rustup default stable
git clone https://github.com/codezenashish/Kanso.git
cd Kanso/packaging/arch
makepkg -si
kanso
~~~

Use an existing compatible Rust toolchain if you have one. Building from source requires network access to download dependencies.

### Debian package and AppImage (x86-64)

Download a `.deb` or `.AppImage` from [GitHub Releases](https://github.com/codezenashish/Kanso/releases). Install the Debian package with `sudo apt install ./<download>.deb`. For the AppImage, make the download executable and run it. See the [release guide](RELEASE.md) for the supported build baseline and FUSE fallback.

### Windows (x86-64)

The installer workflow targets Windows x64. Windows installation and runtime compatibility are pending verification. When a verified release is published, download one installer from [GitHub Releases](https://github.com/codezenashish/Kanso/releases). In PowerShell, run one of the following with the downloaded filename.

~~~powershell
Start-Process ".\<downloaded-installer>.exe" -Wait
msiexec.exe /i ".\<downloaded-installer>.msi"
~~~

Windows uses Microsoft Edge WebView2. If it is missing, the installer may need internet access to download the runtime. For development and bundling, install the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows), including MSVC C++ build tools and the Rust MSVC toolchain.

## Develop and build

Use Node.js 24 or 26, pnpm 12.23.0, Rust 1.94 or newer, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your host.

Run these commands from the repository root. The desktop package lives in `apps/desktop` with its own Vite and TypeScript configuration and Tauri crate. The root pnpm workspace owns the lockfile, and Turborepo runs frontend tasks. Root `pnpm tauri` forwards directly to the desktop package.

Use `pnpm --filter @kanso/desktop dev` for the desktop frontend and `pnpm tauri dev` for the native desktop app. Both use the same Vite port, so stop one before starting the other. Root `pnpm dev` starts both the desktop frontend and the mobile Metro server.

The workspace packages are available through `@kanso/*` imports. `core` owns note and workspace logic, `editor` owns Markdown conversion and text operations, and `database` owns workspace serialization and legacy data parsing. `types`, `utils`, and `config` provide shared data contracts, utilities, and configuration. The desktop app owns the Tauri storage adapters, SQLite backend, and UI.

~~~bash
pnpm install --frozen-lockfile
pnpm tauri dev
pnpm typecheck
pnpm lint
pnpm test
cargo fmt --manifest-path apps/desktop/src-tauri/Cargo.toml --all -- --check
cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --locked --all-targets -- -D warnings
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml --locked --all-targets
pnpm --filter @kanso/desktop build
pnpm tauri build --no-bundle -- --locked
~~~

To build Windows installers, run **pnpm tauri build --bundles nsis,msi -- --locked** on Windows. Tauri writes installers under **apps/desktop/src-tauri/target/release/bundle/**. The Vite preview serves the frontend for inspection. SQLite and file dialogs require a native desktop process.

### Mobile

After installing workspace dependencies, run `pnpm --filter @kanso/mobile dev` to start Expo. Run `pnpm --filter @kanso/mobile build` to export Android and iOS bundles. For a local native build, use `pnpm --filter @kanso/mobile android` with the Android SDK or `pnpm --filter @kanso/mobile ios` on macOS with Xcode. Expo generates the native projects from [the mobile app config](apps/mobile/app.json).

Mobile routes live in `apps/mobile/src/app`, with screens and feature code under `apps/mobile/src/features`. The app links the shared workspace packages through pnpm. Expo SQLite and FileSystem are available for future mobile persistence, and React Native WebView is the host for the future TipTap editor.

## Data and backups

Kanso keeps **kanso.db** and managed attachments under the OS local app-data directory for **com.ashish.kanso**. Settings live in the desktop webview’s local storage. Use **Settings → Files & Attachments** to back up notes, attachments, and version history, or export Markdown for readable copies. Recovery JSON from the workspace header contains notes and metadata.

See the [release verification process](RELEASE.md), [contribution guide](CONTRIBUTING.md), [security policy](SECURITY.md), and [MIT license](LICENSE).
