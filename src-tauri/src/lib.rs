use base64::Engine;
use reqwest::Method;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Runtime,
};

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

#[derive(Serialize)]
struct WebDavResponse {
    status: u16,
    body: String,
}

/// 通过桌面端发送 WebDAV 请求，避免 WebView 的跨域限制。
/// 账号和授权码只在本次请求中随 Basic Auth 发送，不写入日志。
#[tauri::command]
async fn webdav_request(
    url: String,
    method: String,
    username: String,
    password: String,
    body: Option<String>,
    headers: Option<HashMap<String, String>>,
) -> Result<WebDavResponse, String> {
    let parsed = reqwest::Url::parse(&url).map_err(|e| format!("服务器地址格式不正确：{e}"))?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err("WebDAV 地址仅支持 http 或 https".to_string());
    }
    let method_upper = method.to_uppercase();
    let verb = match method_upper.as_str() {
        "GET" | "PUT" | "DELETE" | "MKCOL" | "PROPFIND" => Method::from_bytes(method_upper.as_bytes())
            .map_err(|e| format!("不支持的请求方法：{e}"))?,
        _ => return Err(format!("不支持的 WebDAV 请求方法：{method_upper}")),
    };
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(45))
        .connect_timeout(Duration::from_secs(12))
        .build()
        .map_err(|e| format!("初始化网络客户端失败：{e}"))?;
    let user = username.trim();
    let mut request = client.request(verb, parsed);
    if !user.is_empty() || !password.is_empty() {
        let pwd = if password.is_empty() {
            None
        } else {
            Some(password.as_str())
        };
        request = request.basic_auth(user, pwd);
    }
    if let Some(extra) = headers {
        for (key, value) in extra {
            if let (Ok(name), Ok(val)) = (
                reqwest::header::HeaderName::from_bytes(key.as_bytes()),
                reqwest::header::HeaderValue::from_str(&value),
            ) {
                request = request.header(name, val);
            }
        }
    }
    if let Some(text) = body {
        request = request.body(text);
    }
    let response = request.send().await.map_err(|e| {
        if e.is_timeout() {
            "连接 WebDAV 服务器超时，请检查服务器地址与网络".to_string()
        } else {
            format!("无法连接 WebDAV 服务器：{e}")
        }
    })?;
    let status = response.status().as_u16();
    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("读取 WebDAV 响应失败：{e}"))?;
    Ok(WebDavResponse {
        status,
        body: String::from_utf8_lossy(&bytes).into_owned(),
    })
}

fn show_main_window<R: Runtime>(app: &AppHandle<R>) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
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
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "tray-show", "显示主窗口", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "tray-quit", "退出 Wiki Studio", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;
            let mut tray = TrayIconBuilder::with_id("wiki-studio-tray")
                .tooltip("Wiki Studio")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "tray-show" => show_main_window(app),
                    "tray-quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_text_file,
            write_text_file,
            write_binary_file,
            get_startup_file,
            webdav_request
        ])
        .run(tauri::generate_context!())
        .expect("Wiki Studio 启动失败");
}
