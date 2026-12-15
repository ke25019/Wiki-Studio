use base64::Engine;
use std::fs;
use tauri::{Emitter, Manager};

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| format!("读取文件失败：{e}"))
}

#[tauri::command]
fn write_text_file(path: String, contents: String) -> Result<(), String> {
    if let Some(parent) = std::path::Path::new(&path).parent() {
        if !parent.as_os_str().is_empty() {
            let _ = fs::create_dir_all(parent);
        }
    }
    fs::write(&path, contents).map_err(|e| format!("写入文件失败：{e}"))
}

#[tauri::command]
fn write_binary_file(path: String, base64: String) -> Result<(), String> {
    let data = base64::engine::general_purpose::STANDARD
        .decode(base64.as_bytes())
        .map_err(|e| format!("文件内容解码失败：{e}"))?;
    if let Some(parent) = std::path::Path::new(&path).parent() {
        if !parent.as_os_str().is_empty() {
            let _ = fs::create_dir_all(parent);
        }
    }
    fs::write(&path, data).map_err(|e| format!("写入文件失败：{e}"))
}

fn is_project_arg(arg: &str) -> bool {
    arg.to_lowercase().ends_with(".wikistudio")
}

fn startup_file() -> Option<String> {
    std::env::args()
        .skip(1)
        .find(|a| !a.starts_with('-') && is_project_arg(a))
}

struct StartupFile(Option<String>);

#[tauri::command]
fn get_startup_file(state: tauri::State<'_, StartupFile>) -> Option<String> {
    state.0.clone()
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if let Some(file) = argv
                .iter()
                .skip(1)
                .find(|a| !a.starts_with('-') && is_project_arg(a))
            {
                let _ = app.emit("open-project-file", file.clone());
            }
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(StartupFile(startup_file()))
        .invoke_handler(tauri::generate_handler![
            read_text_file,
            write_text_file,
            write_binary_file,
            get_startup_file
        ])
        .run(tauri::generate_context!())
        .expect("Wiki Studio 启动失败");
}
