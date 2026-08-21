mod mediamtx;

use std::sync::Arc;
use tokio::sync::Mutex;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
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
            if let Err(e) = mediamtx::init_mediamtx_sidecar(app.handle()) {
                eprintln!("Failed to initialize MediaMTX sidecar: {}", e);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
