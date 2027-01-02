#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod vault;
use base64::{engine::general_purpose::STANDARD, Engine};
use std::{
    collections::VecDeque,
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
};
use tauri::{AppHandle, Manager};
type Reply<T> = Result<T, String>;
const LIMIT: u64 = 192 * 1024 * 1024;
static PENDING: AtomicBool = AtomicBool::new(false);
static REQUESTS: Mutex<VecDeque<PathBuf>> = Mutex::new(VecDeque::new());

fn receive(args: impl Iterator<Item = String>, cwd: &Path) {
    for file in args.skip(1).take(16) {
        let p = cwd.join(file);
        if p.extension()
            .and_then(|v| v.to_str())
            .is_some_and(|s| s.eq_ignore_ascii_case("sillage"))
            && p.is_file()
        {
            REQUESTS.lock().unwrap().push_back(p);
        }
    }
}
fn msg(e: impl ToString) -> String {
    e.to_string()
}
fn data(app: &AppHandle) -> Reply<PathBuf> {
    let root = app.path().app_local_data_dir().map_err(msg)?;
    fs::create_dir_all(&root).map_err(msg)?;
    Ok(root)
}
fn root(app: &AppHandle) -> Reply<PathBuf> {
    let d = data(app)?;
    let config = d.join("dossier.json");
    if config.try_exists().map_err(msg)? {
        let base: PathBuf = serde_json::from_slice(&fs::read(config).map_err(msg)?).map_err(msg)?;
        if !base.is_dir() {
            return Err(
                "Dossier de travail indisponible. Rebranchez le support ou choisissez un dossier."
                    .into(),
            );
        }
        return Ok(base.join("Sillage"));
    }
    Ok(d.join("Bibliotheque"))
}
#[tauri::command]
fn pending(value: bool) {
    PENDING.store(value, Ordering::SeqCst);
}
#[tauri::command]
async fn directory(app: AppHandle, choose: bool) -> Reply<String> {
    if choose {
        if let Some(p) = rfd::FileDialog::new()
            .set_title("Dossier de travail pour les prochaines sauvegardes")
            .pick_folder()
        {
            vault::atomic(
                &data(&app)?.join("dossier.json"),
                &serde_json::to_vec(&p).map_err(msg)?,
            )
            .map_err(msg)?;
        }
    }
    Ok(root(&app)?.display().to_string())
}
#[tauri::command]
fn available_space(app: AppHandle) -> Reply<u64> {
    let path = root(&app)?;
    let dir = if path.exists() {
        &path
    } else {
        path.parent().ok_or("Dossier indisponible")?
    };
    fs2::available_space(dir).map_err(msg)
}

#[tauri::command]
fn release_page(tag: String) -> Reply<()> {
    let mut url = "https://github.com/pandazor/Senchas/releases".to_string();
    if !tag.is_empty() {
        if tag.len() > 64
            || !tag.starts_with('v')
            || !tag
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || c == b'.' || c == b'-')
        {
            return Err("Version inconnue".into());
        }
        url.push_str("/tag/");
        url.push_str(&tag);
    }
    #[cfg(target_os = "windows")]
    let command = (
        "rundll32.exe",
        vec!["url.dll,FileProtocolHandler", &url[..]],
    );
    #[cfg(not(target_os = "windows"))]
    let command = ("xdg-open", vec![&url[..]]);
    std::process::Command::new(command.0)
        .args(command.1)
        .spawn()
        .map_err(msg)?;
    Ok(())
}

#[tauri::command]
fn reveal_project(app: AppHandle, key: String) -> Reply<()> {
    let folder = vault::current(&root(&app)?, &key).map_err(msg)?;
    if !folder.is_dir() {
        return Err("Enregistrez le projet avant d’ouvrir son dossier.".into());
    }
    #[cfg(target_os = "windows")]
    let command = "explorer.exe";
    #[cfg(target_os = "macos")]
    let command = "open";
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let command = "xdg-open";
    std::process::Command::new(command)
        .arg(folder)
        .spawn()
        .map_err(msg)?;
    Ok(())
}
#[tauri::command]
async fn mirror(
    app: AppHandle,
    key: String,
    bytes: String,
    at: Option<u64>,
    obsolete: Vec<u64>,
    title: Option<String>,
    label: Option<String>,
) -> Reply<()> {
    let bin = STANDARD.decode(bytes).map_err(msg)?;
    if !bin.starts_with(b"PK\x03\x04") || bin.len() as u64 > LIMIT {
        return Err("Format ou taille du fichier incorrect.".into());
    }
    vault::mirror_named(
        &root(&app)?,
        &key,
        &bin,
        at,
        &obsolete,
        &title.unwrap_or_default(),
        &label.unwrap_or_default(),
    )
    .map_err(msg)
}
#[tauri::command]
async fn read_project(app: AppHandle, queued: bool) -> Reply<Option<String>> {
    let file = if queued {
        REQUESTS.lock().unwrap().pop_front()
    } else {
        let dir = root(&app).unwrap_or_default();
        rfd::FileDialog::new()
            .set_title("Importer une copie dans Sillage")
            .set_directory(dir)
            .add_filter("Projets Sillage", &["sillage", "json"])
            .pick_file()
    };
    let Some(path) = file else { return Ok(None) };
    let meta = path.metadata().map_err(msg)?;
    if !meta.is_file() || meta.len() > LIMIT {
        return Err("Fichier illisible ou supérieur à 192 Mio.".into());
    }
    let bytes = fs::read(path).map_err(msg)?;
    Ok(Some(STANDARD.encode(bytes)))
}
#[tauri::command]
async fn export_file(name: String, bytes: String) -> Reply<bool> {
    if name.contains(['/', '\\']) || name.len() > 512 {
        return Err("Nom de fichier invalide.".into());
    }
    let ext = name.rsplit('.').next().unwrap_or("");
    if ![
        "sillage", "json", "txt", "docx", "epub", "zip", "html", "md",
    ]
    .contains(&ext)
    {
        return Err("Extension inconnue".into());
    }
    let Some(mut file) = rfd::FileDialog::new()
        .set_file_name(&name)
        .add_filter(ext, &[ext])
        .save_file()
    else {
        return Ok(false);
    };
    if file.extension().is_none() {
        file.set_extension(ext);
    }
    if !file
        .extension()
        .is_some_and(|x| x.eq_ignore_ascii_case(ext))
    {
        return Err(format!("Utilisez l’extension .{ext}"));
    }
    if file.exists()
        && rfd::MessageDialog::new()
            .set_title("Remplacer le fichier existant ?")
            .set_description(file.display().to_string())
            .set_buttons(rfd::MessageButtons::YesNo)
            .show()
            != rfd::MessageDialogResult::Yes
    {
        return Ok(false);
    }
    vault::atomic(&file, &STANDARD.decode(bytes).map_err(msg)?).map_err(msg)?;
    Ok(true)
}
fn main() {
    receive(
        std::env::args(),
        &std::env::current_dir().unwrap_or_default(),
    );
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, dir| {
            receive(args.into_iter(), Path::new(&dir));
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            pending,
            mirror,
            reveal_project,
            directory,
            available_space,
            release_page,
            read_project,
            export_file
        ])
        .on_window_event(|_window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if PENDING.load(Ordering::SeqCst)
                    && rfd::MessageDialog::new()
                        .set_title("Quitter Sillage ?")
                        .set_description("La sauvegarde n’est pas terminée. Quitter malgré tout ?")
                        .set_buttons(rfd::MessageButtons::YesNo)
                        .show()
                        != rfd::MessageDialogResult::Yes
                {
                    api.prevent_close();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("Démarrage de Sillage");
}
