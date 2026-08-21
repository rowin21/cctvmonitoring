mod mediamtx;
mod db;
mod discovery;
mod stream_map;
mod scanner;
mod nvr;

use std::sync::Arc;
use tokio::sync::Mutex;
use tauri::{State, Manager};

// Tauri Commands for Database and Scanning Operations
#[tauri::command]
async fn discover_cameras() -> Result<Vec<discovery::DiscoveredDevice>, String> {
    discovery::discover_local_cameras().await
}

#[tauri::command]
async fn map_camera_stream(stream_id: String, rtsp_url: String) -> Result<String, String> {
    stream_map::map_stream(&stream_id, &rtsp_url).await
}

#[tauri::command]
async fn scan_subnet(
    cidr: String,
    ports: Vec<u16>,
    concurrency: usize,
    timeout_ms: u64,
) -> Result<Vec<scanner::ScanResult>, String> {
    scanner::scan_cidr(&cidr, ports, concurrency, timeout_ms).await
}

#[tauri::command]
async fn import_nvr_channels(
    ip: String,
    brand: String,
    port: u16,
    user: String,
    pass: String,
) -> Result<Vec<nvr::NvrChannel>, String> {
    nvr::connect_and_import_channels(&ip, &brand, port, &user, &pass).await
}

#[tauri::command]
fn add_branch(state: State<'_, db::DbState>, name: String) -> Result<i64, String> {
    let conn = state.conn.lock().unwrap();
    conn.execute("INSERT INTO branches (name) VALUES (?)", [name])
        .map_err(|e| e.to_string())?;
    Ok(conn.last_insert_rowid())
}

#[tauri::command]
fn get_branches(state: State<'_, db::DbState>) -> Result<Vec<String>, String> {
    let conn = state.conn.lock().unwrap();
    let mut stmt = conn.prepare("SELECT name FROM branches").map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    
    let mut branches = Vec::new();
    for name in rows {
        if let Ok(n) = name {
            branches.push(n);
        }
    }
    Ok(branches)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .manage(mediamtx::MediaMtxState {
            child: Arc::new(Mutex::new(None)),
        })
        .setup(|app| {
            // Start MediaMTX Sidecar
            if let Err(e) = mediamtx::init_mediamtx_sidecar(app.handle()) {
                eprintln!("Failed to initialize MediaMTX sidecar: {}", e);
            }
            // Initialize Database Connection
            match db::init_db(app.handle()) {
                Ok(conn) => {
                    app.manage(db::DbState { 
                        conn: std::sync::Mutex::new(conn) 
                    });
                }
                Err(e) => {
                    eprintln!("Failed to initialize SQLite Database: {}", e);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            discover_cameras,
            map_camera_stream,
            scan_subnet,
            import_nvr_channels,
            add_branch,
            get_branches
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
