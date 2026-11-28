# Releasing Kanso

The installer workflow runs on pull requests and pushes to **main**. It builds and smoke-tests Debian and AppImage packages on Linux and the NSIS and MSI installers on Windows. Download successful builds from the workflow’s artifacts when testing a release candidate.

## Verification before publishing

- Run the checks in the README and confirm the app launches with a fresh profile on Arch Linux.
- On Windows x64, install and launch each installer. Check minimize, maximize, close, and relaunch. Create a folder and a note, edit and move the note, and verify persistence after reopening offline. Test import/export and uninstall for each installer. Record the actual Windows version and results.
- Check the Git diff and reachable history for credentials, private workspace data, and generated artifacts. Configure GitHub private vulnerability reporting and check that the reporting link is available.
- Set the same version in **package.json**, **src-tauri/tauri.conf.json**, **src-tauri/Cargo.toml**, and **packaging/arch/PKGBUILD**. Refresh affected lockfiles and update the changelog.

## GitHub Releases

Push the version tag on the verified release commit, for example **v0.1.0**. After both runner jobs pass, the workflow checks the version and attaches installers and SHA-256 checksums to a draft GitHub Release. Review the draft, confirm the actual Windows test results, and publish it. Keep binaries in release assets.

The project currently has no Windows signing configuration. Record the signing status when publishing and verify installation behavior on a clean Windows machine.
