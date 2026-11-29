pub(super) mod attachments;
pub(super) mod history;
#[cfg(test)]
mod integration_tests;
mod migrations;
mod workspace;

use serde::Serialize;
use sqlx::SqlitePool;
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions};
use std::fmt;
use std::path::PathBuf;
use std::time::Duration;
use tauri::async_runtime::Mutex;
use tauri::{AppHandle, Manager};

const WORKSPACE_ID: &str = "local";
#[derive(Default)]
pub(super) struct WorkspaceDatabase(Mutex<Option<SqlitePool>>);

#[derive(Debug)]
pub enum DatabaseError {
    AppDataDirectory(tauri::Error),
    DirectoryCreate(std::io::Error),
    Sqlite(sqlx::Error),
    Migration(sqlx::migrate::MigrateError),
    InvalidSnapshot(&'static str),
}

impl fmt::Display for DatabaseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::AppDataDirectory(error) => {
                write!(f, "Failed to resolve local app data directory: {error}")
            }
            Self::DirectoryCreate(error) => {
                write!(f, "Failed to create workspace data directory: {error}")
            }
            Self::Sqlite(error) => write!(f, "Workspace database error: {error}"),
            Self::Migration(error) => write!(f, "Workspace migration error: {error}"),
            Self::InvalidSnapshot(reason) => write!(f, "Invalid workspace snapshot: {reason}"),
        }
    }
}

impl std::error::Error for DatabaseError {}

impl From<sqlx::Error> for DatabaseError {
    fn from(error: sqlx::Error) -> Self {
        Self::Sqlite(error)
    }
}

impl From<sqlx::migrate::MigrateError> for DatabaseError {
    fn from(error: sqlx::migrate::MigrateError) -> Self {
        Self::Migration(error)
    }
}

impl Serialize for DatabaseError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

fn app_data_directory(app: &AppHandle) -> Result<PathBuf, DatabaseError> {
    app.path()
        .app_local_data_dir()
        .map_err(DatabaseError::AppDataDirectory)
}

async fn database(app: &AppHandle) -> Result<SqlitePool, DatabaseError> {
    let database = app.state::<WorkspaceDatabase>();
    // Keep initialization and migrations behind the same lock as pool publication.
    let mut cached_pool = database.0.lock().await;
    if let Some(pool) = cached_pool.as_ref() {
        return Ok(pool.clone());
    }

    let directory = app_data_directory(app)?;
    std::fs::create_dir_all(&directory).map_err(DatabaseError::DirectoryCreate)?;
    let options = SqliteConnectOptions::new()
        .filename(directory.join("kanso.db"))
        .create_if_missing(true)
        .foreign_keys(true)
        .journal_mode(SqliteJournalMode::Wal)
        .busy_timeout(Duration::from_secs(5));
    let pool = SqlitePoolOptions::new().connect_with(options).await?;
    migrations::WORKSPACE_MIGRATIONS.run(&pool).await?;
    *cached_pool = Some(pool.clone());
    Ok(pool)
}

#[tauri::command]
pub async fn load_workspace(app: AppHandle) -> Result<Option<serde_json::Value>, DatabaseError> {
    workspace::load(&database(&app).await?).await
}

#[tauri::command]
pub async fn save_workspace(
    app: AppHandle,
    revision: Option<i64>,
    snapshot: serde_json::Value,
    legacy_digest: Option<String>,
    history: Option<history::HistoryConfig>,
) -> Result<Option<i64>, DatabaseError> {
    workspace::save_with_history(
        &database(&app).await?,
        revision,
        snapshot,
        legacy_digest,
        history,
    )
    .await
}
