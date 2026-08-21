use std::fs::File;
use std::io::Write;
use std::path::PathBuf;
use std::process::Stdio;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::CommandEvent;
use tempfile::tempdir;
use tokio::sync::Mutex;
use std::sync::Arc;

pub struct MediaMtxState {
    pub child: Arc<Mutex<Option<tauri_plugin_shell::process::CommandChild>>>,
}

pub fn init_mediamtx_sidecar(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    // Resolve app data directory path to store configuration
    let app_dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&app_dir)?;
    let config_path = app_dir.join("mediamtx.yml");
    
    // Zero disk storage config rules
    let config_content = "
paths:
  all:
    readUser:
    readPass:
    source: publisher

webrtc: yes
webrtcAddress: 127.0.0.1:8889

rtsp: yes
rtspAddress: 127.0.0.1:8554

api: yes
apiAddress: 127.0.0.1:9997

record: no

";

    let mut file = File::create(&config_path)?;
    file.write_all(config_content.as_bytes())?;

    // Spawn mediamtx sidecar via Tauri Shell plugin
    let sidecar_command = app.shell().sidecar("mediamtx")?
        .args([config_path.to_str().unwrap()]);

    let (mut rx, child) = sidecar_command.spawn()?;
    
    let child_state = app.state::<MediaMtxState>();
    let child_mutex = child_state.child.clone();
    
    tauri::async_runtime::spawn(async move {
        // Keep child process handle active
        let mut guard = child_mutex.lock().await;
        *guard = Some(child);
        drop(guard);

        // Subprocess monitoring / logs read
        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(line) => {
                    println!("[MediaMTX STDOUT] {}", String::from_utf8_lossy(&line));
                }
                CommandEvent::Stderr(line) => {
                    eprintln!("[MediaMTX STDERR] {}", String::from_utf8_lossy(&line));
                }
                CommandEvent::Terminated(payload) => {
                    println!("[MediaMTX] Child process terminated: {:?}", payload.code);
                    break;
                }
                _ => {}
            }
        }
    });

    Ok(())
}
