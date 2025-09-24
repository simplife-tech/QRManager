#![cfg_attr(
    all(not(debug_assertions), target_os = "macos"),
    windows_subsystem = "windows"
)]

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Serialize, Deserialize)]
struct QRItem {
    url: String,
    note: String,
}

#[tauri::command]
fn save_items(items: Vec<QRItem>) -> Result<(), String> {
    let config_path = get_config_path();
    let json = serde_json::to_string_pretty(&items).map_err(|e| e.to_string())?;
    fs::write(config_path, json).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_items() -> Result<Vec<QRItem>, String> {
    let path = get_config_path();
    if !path.exists() {
        return Ok(vec![]);
    }
    let items: Vec<QRItem> =
        serde_json::from_reader(fs::File::open(&path).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
    Ok(items)
}

fn get_config_path() -> PathBuf {
    // 获取用户配置目录
    let config_base = dirs::config_dir().expect("无法获取用户配置目录"); // macOS: ~/Library/Preferences, Windows: %APPDATA%, Linux: ~/.config

    // 在 config 下为你的 App 创建专用目录
    let app_dir = config_base.join("QRManager");
    fs::create_dir_all(&app_dir).expect("无法创建应用配置目录");

    // 配置文件完整路径
    app_dir.join("qr_manager.json")
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![save_items, load_items])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
