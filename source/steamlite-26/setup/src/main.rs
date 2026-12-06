#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
// SteamLite Setup: a modern window around the real installer. The installer itself (the NSIS one that also does the uninstaller, shortcuts and the
// update-in-place rules) is packed inside this program and run silently; this window only shows how it is going.
// Started with /S (the in-app update and the SteamLite Updater do this) it shows no window at all and just passes everything on.
use serde_json::{json, Value};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;

static PAYLOAD: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/payload.exe"));
const EXPECTED: u64 = {
    // the size SteamLite takes once installed (set when the setup is built), used to turn "bytes written so far" into a percentage
    let b = env!("SETUP_EXPECTED").as_bytes();
    let mut n = 0u64; let mut i = 0;
    while i < b.len() { n = n * 10 + (b[i] - b'0') as u64; i += 1; }
    n
};
const LABEL: &str = env!("SETUP_LABEL");
const NO_WINDOW: u32 = 0x0800_0000;
const UNINSTALL: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\SteamLite";

fn reg_value(root: &str, name: &str) -> Option<String> {
    let out = Command::new("reg").args(["query", &format!(r"{root}\{UNINSTALL}"), "/v", name]).creation_flags(NO_WINDOW).output().ok()?;
    if !out.status.success() { return None; }
    let text = String::from_utf8_lossy(&out.stdout).to_string();
    let line = text.lines().find(|l| l.contains("REG_SZ"))?;
    let v = line.split("REG_SZ").nth(1)?.trim().trim_matches('"').to_string();
    if v.is_empty() { None } else { Some(v) }
}
// an earlier SteamLite: (folder, installed for all users)
fn existing() -> Option<(String, bool)> {
    if std::env::var("SETUP_TEST_INNER").is_ok() {
        return std::env::var("SETUP_TEST_EXISTING").ok().filter(|s| !s.is_empty()).map(|s| (s, false));
    }
    if let Some(d) = reg_value("HKLM", "InstallLocation") { if Path::new(&d).exists() { return Some((d, true)); } }
    if let Some(d) = reg_value("HKCU", "InstallLocation") { if Path::new(&d).exists() { return Some((d, false)); } }
    None
}
// is the SteamLite in this folder a beta? (its core/package.json says channel: beta)
fn beta_installed(dir: &str) -> bool {
    std::fs::read_to_string(Path::new(dir).join("core").join("package.json")).ok()
        .and_then(|t| serde_json::from_str::<Value>(&t).ok())
        .map(|v| v.get("channel").and_then(|c| c.as_str()) == Some("beta"))
        .unwrap_or(false)
}
fn default_dir() -> String {
    let base = std::env::var("SETUP_TEST_BASE").or_else(|_| std::env::var("LOCALAPPDATA")).unwrap_or_default();
    PathBuf::from(base).join("Programs").join("SteamLite").to_string_lossy().to_string()
}
fn dir_size(p: &Path) -> u64 {
    let mut n = 0;
    if let Ok(rd) = std::fs::read_dir(p) {
        for e in rd.flatten() {
            if let Ok(m) = e.metadata() { n += if m.is_dir() { dir_size(&e.path()) } else { m.len() }; }
        }
    }
    n
}

// starts the real installer; `args` are passed on as they are
fn start_installer(args: &str) -> Result<(Child, Option<PathBuf>), String> {
    if let Ok(test) = std::env::var("SETUP_TEST_INNER") {
        let c = Command::new("cmd.exe").raw_arg(format!("/d /c {test} {args}")).creation_flags(NO_WINDOW).spawn().map_err(|e| e.to_string())?;
        return Ok((c, None));
    }
    if PAYLOAD.is_empty() { return Err("This setup was built without the installer inside it.".into()); }
    let tmp = std::env::temp_dir().join(format!("SteamLiteSetup-{}", std::process::id()));
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let exe = tmp.join("SteamLite-installer.exe");
    std::fs::write(&exe, PAYLOAD).map_err(|e| e.to_string())?;
    // A normal install is for the current user and needs no administrator rights, so the installer is simply started. Only an older install for all users
    // (in Program Files) needs permission to be replaced: Windows asks for it then, and only then.
    let c = if args.to_lowercase().contains("/allusers") {
        let q = |s: &str| s.replace('\'', "''");
        let script = format!("$p = Start-Process -FilePath '{}' -ArgumentList '{}' -Verb RunAs -Wait -PassThru; exit $p.ExitCode", q(&exe.to_string_lossy()), q(args));
        Command::new("powershell.exe").args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &script]).creation_flags(NO_WINDOW).spawn()
    } else {
        Command::new(&exe).raw_arg(args).creation_flags(NO_WINDOW).spawn()
    }.map_err(|e| e.to_string())?;
    Ok((c, Some(tmp)))
}

#[tauri::command]
fn info() -> Value {
    let ex = existing();
    json!({ "label": LABEL, "installedBeta": ex.as_ref().map(|e| beta_installed(&e.0)).unwrap_or(false), "existing": ex.as_ref().map(|e| e.0.clone()), "allUsers": ex.as_ref().map(|e| e.1).unwrap_or(false), "dir": ex.as_ref().map(|e| e.0.clone()).unwrap_or_else(default_dir) })
}

#[tauri::command]
async fn choose_dir(app: AppHandle) -> Option<String> {
    app.dialog().file().set_title("Where should SteamLite go?").blocking_pick_folder().map(|p| p.to_string())
}

#[tauri::command]
fn install(app: AppHandle, dir: String) {
    std::thread::spawn(move || {
        let ex = existing();
        let all = ex.as_ref().map(|e| e.1).unwrap_or(false);
        let watch = PathBuf::from(ex.as_ref().map(|e| e.0.clone()).unwrap_or_else(|| dir.clone()));
        // an earlier install is updated where it is (the installer decides that itself); a new one goes to the chosen folder
        let mut args = format!("{} /S", if all { "/ALLUSERS" } else { "/CURRENTUSER" });
        if ex.is_none() { args.push_str(&format!(" /D={dir}")); }
        let base = dir_size(&watch);
        let (mut child, tmp) = match start_installer(&args) {
            Ok(c) => c,
            Err(e) => { let _ = app.emit("done", json!({ "ok": false, "error": e })); return; }
        };
        let t0 = Instant::now();
        let code = loop {
            if let Ok(Some(s)) = child.try_wait() { break s.code().unwrap_or(-1); }
            let grown = dir_size(&watch).saturating_sub(base) as f64 / EXPECTED as f64;
            let timed = 1.0 - (-(t0.elapsed().as_secs_f64()) / 9.0).exp();   // keeps moving when files are replaced instead of added
            let p = grown.max(timed * 0.85).min(0.96);
            let _ = app.emit("progress", json!({ "pct": p }));
            std::thread::sleep(Duration::from_millis(180));
        };
        // (for an older install for all users the installer was started with permission and waited for above, so there is nothing more to wait for)
        if let Some(t) = tmp { let _ = std::fs::remove_dir_all(t); }
        let final_dir = existing().map(|e| e.0).unwrap_or(dir);
        let ok = code == 0;
        let _ = app.emit("done", json!({ "ok": ok, "dir": final_dir, "error": if ok { Value::Null } else { json!(format!("The installer stopped (code {code}).")) } }));
    });
}

// the newest versions GitHub knows about: the two manifests the in-app update check reads too (curl.exe comes with Windows)
fn curl_text(url: &str) -> Option<String> {
    let o = Command::new("curl.exe").args(["-s", "-L", "--max-time", "8", "-A", "SteamLite-Setup", url]).creation_flags(NO_WINDOW).output().ok()?;
    if !o.status.success() { return None; }
    Some(String::from_utf8_lossy(&o.stdout).to_string())
}
#[tauri::command]
async fn latest() -> Value {
    let mut out = vec![];
    for f in ["version-beta.json", "version.json"] {
        if let Some(t) = curl_text(&format!("https://raw.githubusercontent.com/imnotfisy/SteamLite/refs/heads/main/{f}")) {
            if let Ok(v) = serde_json::from_str::<Value>(t.trim_start_matches('﻿')) { out.push(v); }
        }
    }
    json!(out)
}

// downloads a newer setup from GitHub, opens it, and closes this one
#[tauri::command]
fn get_newer(app: AppHandle, url: String) {
    std::thread::spawn(move || {
        if !url.starts_with("https://github.com/imnotfisy/SteamLite/releases/download/") || !url.to_lowercase().ends_with(".exe") {
            let _ = app.emit("newer", json!({ "ok": false, "error": "That download address is not one SteamLite trusts." })); return;
        }
        let dest = std::env::temp_dir().join(format!("SteamLite-newer-{}.exe", std::process::id()));
        let _ = std::fs::remove_file(&dest);
        let Ok(mut c) = Command::new("curl.exe").args(["-s", "-L", "--fail", "-A", "SteamLite-Setup", "-o"]).arg(&dest).arg(&url).creation_flags(NO_WINDOW).spawn() else {
            let _ = app.emit("newer", json!({ "ok": false, "error": "Could not start the download." })); return;
        };
        let ok = loop {
            if let Ok(Some(s)) = c.try_wait() { break s.success(); }
            let got = std::fs::metadata(&dest).map(|m| m.len()).unwrap_or(0);
            let _ = app.emit("newer", json!({ "ok": true, "pct": (got as f64 / 29_000_000.0).min(0.99) }));
            std::thread::sleep(Duration::from_millis(150));
        };
        let size = std::fs::metadata(&dest).map(|m| m.len()).unwrap_or(0);
        let head_ok = std::fs::read(&dest).map(|b| b.starts_with(b"MZ")).unwrap_or(false);
        if !ok || size < 20_000_000 || !head_ok { let _ = std::fs::remove_file(&dest); let _ = app.emit("newer", json!({ "ok": false, "error": "The download did not work. Try again." })); return; }
        let _ = app.emit("newer", json!({ "ok": true, "pct": 1.0, "done": true }));
        std::thread::sleep(Duration::from_millis(700));
        let _ = Command::new(&dest).creation_flags(0x0000_0008 | 0x0000_0200).spawn();
        std::process::exit(0);
    });
}

#[tauri::command]
fn mode() -> String {
    if std::env::args().any(|a| a == "--stable") { "stable".into() }          // SteamLite's "Go back to stable" button started this
    else if std::env::args().any(|a| a == "--update") { "update".into() } else { "".into() }
}

#[tauri::command]
fn launch(dir: String) {
    let exe = Path::new(&dir).join("SteamLite.exe");
    if exe.exists() { let _ = Command::new(exe).current_dir(&dir).creation_flags(0x0000_0008 | 0x0000_0200).spawn(); }
}

fn browser_args() -> String {
    let mut a = vec!["--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,Translate".to_string(), "--disable-background-networking".to_string()];
    if let Ok(p) = std::env::var("SETUP_CDP") { a.push(format!("--remote-debugging-port={p}")); a.push("--remote-allow-origins=*".into()); }
    a.join(" ")
}

fn main() {
    // started by an update (not by a person): no window, same result
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.iter().any(|a| a.eq_ignore_ascii_case("/S")) {
        let line = args.join(" ");
        let code = match start_installer(&line) {
            Ok((mut c, tmp)) => { let r = c.wait().ok().and_then(|s| s.code()).unwrap_or(1); if let Some(t) = tmp { let _ = std::fs::remove_dir_all(t); } r }
            Err(_) => 1,
        };
        std::process::exit(code);
    }
    // no WebView2 on this PC (some fresh Windows installs): the plain installer window is used, it sets WebView2 up too
    if tauri::webview_version().is_err() {
        let code = match start_installer(&args.join(" ")) {
            Ok((mut c, tmp)) => { let r = c.wait().ok().and_then(|s| s.code()).unwrap_or(1); if let Some(t) = tmp { let _ = std::fs::remove_dir_all(t); } r }
            Err(_) => 1,
        };
        std::process::exit(code);
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![info, choose_dir, install, launch, latest, get_newer, mode])
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("SteamLite Setup")
                .inner_size(860.0, 560.0)
                .resizable(false).maximizable(false).decorations(false).transparent(true).shadow(false).center()
                .devtools(false)
                .additional_browser_args(&browser_args())
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("setup failed to start");
}
