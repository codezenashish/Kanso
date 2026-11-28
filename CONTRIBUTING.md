# Contributing to Kanso

Use a GitHub issue to describe larger changes before starting work. For bugs, include the Kanso version, operating system, reproduction steps, and a small example made with synthetic notes. Report vulnerabilities through the [security policy](SECURITY.md).

1. Fork the repository, create a topic branch, and follow the [development setup](README.md#develop-and-build).
2. Keep the change focused. Include regression coverage for changes to parsing, persistence, migrations, or file operations.
3. Run the frontend and Rust checks in the README. Exercise affected native behavior on your platform and describe what you verified.
4. Open a pull request with the user-facing change and test results. Follow the [code of conduct](CODE_OF_CONDUCT.md).

Use additive SQLite migrations. Keep existing migrations intact and test upgrades with synthetic fixtures and a reopened database. Keep personal workspaces, application logs, credentials, and installer files out of commits. Contributions are distributed under the [MIT license](LICENSE).
