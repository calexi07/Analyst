#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const ROOT_NAME: &str = "Fișa de tranzacționare";
const TRASH: &str = "_Cos";
const SHEET_FILE: &str = "fisa.json";

fn err<E: ToString>(e: E) -> String {
    e.to_string()
}

/// Documents\Fișa de tranzacționare (created on first use).
fn root() -> Result<PathBuf, String> {
    let docs = dirs::document_dir()
        .or_else(dirs::home_dir)
        .ok_or("Nu găsesc folderul Documente")?;
    let r = docs.join(ROOT_NAME);
    retry(|| fs::create_dir_all(&r)).map_err(|e| ctx("Nu pot crea folderul", &r, e))?;
    Ok(r)
}

/// Keep only characters that are safe in a folder or file name.
fn safe(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_' || *c == '.')
        .collect::<String>()
        .trim_matches('.')
        .to_string()
}

/// Resolve a path relative to the data root and refuse anything outside it.
fn resolve(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let rel_path = Path::new(rel);
    if rel_path.is_absolute()
        || rel_path
            .components()
            .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return Err("cale invalidă".into());
    }
    Ok(root.join(rel_path))
}

fn rel_of(root: &Path, p: &Path) -> String {
    p.strip_prefix(root)
        .unwrap_or(p)
        .to_string_lossy()
        .replace('\\', "/")
}

/// Windows: antivirus / OneDrive / indexer can hold a just-written file for a moment,
/// which makes rename fail with "Access is denied". Retry a few times before giving up.
fn retry<T>(mut f: impl FnMut() -> std::io::Result<T>) -> std::io::Result<T> {
    let mut last = None;
    for i in 0..15 {
        match f() {
            Ok(v) => return Ok(v),
            Err(e) => {
                last = Some(e);
                std::thread::sleep(std::time::Duration::from_millis(40 + 30 * i));
            }
        }
    }
    Err(last.unwrap())
}

fn ctx(op: &str, p: &Path, e: std::io::Error) -> String {
    format!("{} „{}”: {}", op, p.display(), e)
}

fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let tmp = path.with_extension("tmp");
    retry(|| fs::write(&tmp, bytes)).map_err(|e| ctx("Nu pot scrie", &tmp, e))?;
    match retry(|| fs::rename(&tmp, path)) {
        Ok(()) => Ok(()),
        Err(_) => {
            // Fallback: write the file in place, then drop the temp copy.
            retry(|| fs::write(path, bytes)).map_err(|e| ctx("Nu pot scrie", path, e))?;
            let _ = fs::remove_file(&tmp);
            Ok(())
        }
    }
}

fn remove_empty_parents(root: &Path, mut p: PathBuf) {
    while p != root && p.starts_with(root) {
        let empty = fs::read_dir(&p).map(|mut d| d.next().is_none()).unwrap_or(false);
        if !empty || fs::remove_dir(&p).is_err() {
            break;
        }
        if !p.pop() {
            break;
        }
    }
}

#[tauri::command]
fn data_root() -> Result<String, String> {
    Ok(root()?.to_string_lossy().to_string())
}

/// Walk <PAIR>/<YYYY-MM>/<ID>/fisa.json and return every sheet with its folder in `_dir`.
#[tauri::command]
fn list_sheets() -> Result<Vec<Value>, String> {
    let r = root()?;
    let mut out = Vec::new();
    for pair in fs::read_dir(&r).map_err(err)?.flatten() {
        let name = pair.file_name().to_string_lossy().to_string();
        if name.starts_with('_') || !pair.path().is_dir() {
            continue;
        }
        for month in fs::read_dir(pair.path()).map_err(err)?.flatten() {
            if !month.path().is_dir() {
                continue;
            }
            for sheet in fs::read_dir(month.path()).map_err(err)?.flatten() {
                let file = sheet.path().join(SHEET_FILE);
                let Ok(txt) = fs::read_to_string(&file) else { continue };
                let Ok(mut v) = serde_json::from_str::<Value>(&txt) else { continue };
                if let Some(o) = v.as_object_mut() {
                    o.insert("_dir".into(), json!(rel_of(&r, &sheet.path())));
                    out.push(v);
                }
            }
        }
    }
    Ok(out)
}

/// Save a sheet into <PAIR>/<YYYY-MM>/<ID>. If pair or month changed, the folder moves with its images.
#[tauri::command]
fn save_sheet(sheet: Value) -> Result<Value, String> {
    let r = root()?;
    let mut v = sheet;
    let o = v.as_object_mut().ok_or("fișă invalidă")?;
    let id = safe(o.get("id").and_then(|x| x.as_str()).ok_or("fișa nu are id")?);
    if id.is_empty() {
        return Err("id invalid".into());
    }
    let mut pair = safe(&o.get("pair").and_then(|x| x.as_str()).unwrap_or("").to_uppercase());
    if pair.is_empty() {
        pair = "FARA-PERECHE".into();
    }
    let date = o.get("date").and_then(|x| x.as_str()).unwrap_or("");
    let mut month = safe(&date.chars().take(7).collect::<String>());
    if month.len() != 7 {
        month = "fara-data".into();
    }
    let target = r.join(&pair).join(&month).join(&id);
    let old = match o.remove("_dir") {
        Some(Value::String(d)) if !d.is_empty() => Some(resolve(&r, &d)?),
        _ => None,
    };
    if let Some(old) = old {
        if old != target && old.exists() {
            if target.exists() {
                return Err(format!("Există deja un folder {}", rel_of(&r, &target)));
            }
            let parent = target.parent().unwrap();
            retry(|| fs::create_dir_all(parent)).map_err(|e| ctx("Nu pot crea folderul", parent, e))?;
            retry(|| fs::rename(&old, &target)).map_err(|e| ctx("Nu pot muta folderul", &old, e))?;
            if let Some(parent) = old.parent() {
                remove_empty_parents(&r, parent.to_path_buf());
            }
        }
    }
    retry(|| fs::create_dir_all(&target)).map_err(|e| ctx("Nu pot crea folderul", &target, e))?;
    let txt = serde_json::to_string_pretty(&v).map_err(err)?;
    write_atomic(&target.join(SHEET_FILE), txt.as_bytes())?;
    Ok(json!({ "_dir": rel_of(&r, &target) }))
}

/// Save a picture (base64, no data: prefix) into the sheet folder. Returns the file name.
#[tauri::command]
fn save_image(dir: String, name: String, ext: String, data: String) -> Result<String, String> {
    let r = root()?;
    let folder = resolve(&r, &dir)?;
    retry(|| fs::create_dir_all(&folder)).map_err(|e| ctx("Nu pot crea folderul", &folder, e))?;
    let ext = match safe(&ext.to_lowercase()).as_str() {
        "jpg" | "jpeg" => "jpg",
        "webp" => "webp",
        "gif" => "gif",
        _ => "png",
    };
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?.as_millis();
    let file = format!("{}-{}.{}", safe(&name), stamp, ext);
    let bytes = STANDARD.decode(data.as_bytes()).map_err(err)?;
    write_atomic(&folder.join(&file), &bytes)?;
    Ok(file)
}

#[tauri::command]
fn read_image(dir: String, file: String) -> Result<String, String> {
    let r = root()?;
    let path = resolve(&r, &dir)?.join(safe(&file));
    let bytes = fs::read(&path).map_err(err)?;
    let mime = match path.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        _ => "image/png",
    };
    Ok(format!("data:{};base64,{}", mime, STANDARD.encode(bytes)))
}

#[tauri::command]
fn delete_image(dir: String, file: String) -> Result<(), String> {
    let r = root()?;
    let path = resolve(&r, &dir)?.join(safe(&file));
    if path.is_file() {
        fs::remove_file(path).map_err(err)?;
    }
    Ok(())
}

/// Never deletes: moves the sheet folder into _Cos (the app's recycle folder).
#[tauri::command]
fn trash_sheet(dir: String) -> Result<String, String> {
    let r = root()?;
    let src = resolve(&r, &dir)?;
    if !src.is_dir() {
        return Err("folderul nu există".into());
    }
    let bin = r.join(TRASH);
    fs::create_dir_all(&bin).map_err(err)?;
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?.as_secs();
    let name = format!(
        "{}-{}",
        stamp,
        src.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default()
    );
    let dst = bin.join(name);
    retry(|| fs::rename(&src, &dst)).map_err(|e| ctx("Nu pot muta în coș", &src, e))?;
    if let Some(parent) = src.parent() {
        remove_empty_parents(&r, parent.to_path_buf());
    }
    Ok(rel_of(&r, &dst))
}

#[tauri::command]
fn open_folder(dir: Option<String>) -> Result<(), String> {
    let r = root()?;
    let path = match dir {
        Some(d) if !d.is_empty() => resolve(&r, &d)?,
        _ => r,
    };
    if !path.exists() {
        fs::create_dir_all(&path).map_err(err)?;
    }
    #[cfg(target_os = "windows")]
    let program = "explorer";
    #[cfg(target_os = "macos")]
    let program = "open";
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let program = "xdg-open";
    std::process::Command::new(program).arg(&path).spawn().map_err(err)?;
    Ok(())
}

/// Opens the system print dialog (choose "Microsoft Print to PDF" to export).
#[tauri::command]
fn print_page(window: tauri::WebviewWindow) -> Result<(), String> {
    window.print().map_err(err)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            data_root,
            list_sheets,
            save_sheet,
            save_image,
            read_image,
            delete_image,
            trash_sheet,
            open_folder,
            print_page
        ])
        .run(tauri::generate_context!())
        .expect("error while running the app");
}
