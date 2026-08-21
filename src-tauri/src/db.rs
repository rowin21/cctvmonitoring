use rusqlite::{Connection, Result};
use std::fs;
use std::path::PathBuf;
use tauri::AppHandle;
use tauri::Manager;

use std::sync::Mutex;

pub struct DbState {
    pub conn: Mutex<Connection>,
}

pub fn init_db(app: &AppHandle) -> Result<Connection, Box<dyn std::error::Error>> {
    // Resolve app data directory path to store database
    let app_dir = app.path().app_data_dir()?;
    fs::create_dir_all(&app_dir)?;
    let db_path = app_dir.join("cctv_monitor.db");

    let conn = Connection::open(db_path)?;

    // Create tables
    conn.execute(
        "CREATE TABLE IF NOT EXISTS branches (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS cameras (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            branch_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            rtsp_url TEXT NOT NULL,
            onvif_endpoint TEXT,
            credentials TEXT,
            FOREIGN KEY(branch_id) REFERENCES branches(id) ON DELETE CASCADE
        )",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS scan_ranges (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            branch_id INTEGER NOT NULL,
            cidr TEXT NOT NULL,
            ports TEXT NOT NULL,
            concurrency INTEGER DEFAULT 100,
            timeout INTEGER DEFAULT 1000,
            FOREIGN KEY(branch_id) REFERENCES branches(id) ON DELETE CASCADE
        )",
        [],
    )?;

    Ok(conn)
}
