mod backend;
mod mock_backend;

use backend::{AuthStatus, BalanceSnapshot, CompanionBackend, LoginOutcome, LoginRequest, TwoFactorRequest};
use mock_backend::MockBackend;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, RunEvent, State, WebviewWindow, WindowEvent,
};

#[derive(Clone, Copy)]
enum CharacterId {
    Gpt,
    Claude,
    Gemini,
    Deepseek,
    Grok,
}

impl CharacterId {
    fn as_str(self) -> &'static str {
        match self {
            Self::Gpt => "gpt",
            Self::Claude => "claude",
            Self::Gemini => "gemini",
            Self::Deepseek => "deepseek",
            Self::Grok => "grok",
        }
    }
}

fn character_from_args(args: &[String]) -> Option<CharacterId> {
    args.iter()
        .find_map(|arg| arg.strip_prefix("--character=").map(parse_character_id))
}

fn parse_character_id(value: &str) -> CharacterId {
    match value {
        "gpt" => CharacterId::Gpt,
        "claude" => CharacterId::Claude,
        "gemini" => CharacterId::Gemini,
        "deepseek" => CharacterId::Deepseek,
        "grok" => CharacterId::Grok,
        // Invalid values never reach the frontend or a filesystem path. The
        // documented default keeps a malformed install command recoverable.
        _ => CharacterId::Gpt,
    }
}

struct AppState {
    backend: MockBackend,
    launch_character: Option<CharacterId>,
}

fn reveal_window(window: &WebviewWindow) {
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
}

#[tauri::command]
fn open_settings(app: AppHandle) {
    if let Some(window) = app.get_webview_window("settings") {
        reveal_window(&window);
    }
}

#[tauri::command]
fn show_pet(app: AppHandle) {
    if let Some(window) = app.get_webview_window("pet") {
        reveal_window(&window);
    }
}

#[tauri::command]
fn startup_character(state: State<'_, AppState>) -> Option<String> {
    state
        .launch_character
        .map(CharacterId::as_str)
        .map(str::to_string)
}

fn forward_character_argument(app: &AppHandle, args: &[String]) {
    if let Some(character) = character_from_args(args) {
        let _ = app.emit("character-argument", character.as_str());
    }
    if let Some(window) = app.get_webview_window("pet") {
        reveal_window(&window);
    }
}

#[cfg(test)]
mod tests {
    use super::{character_from_args, parse_character_id, CharacterId};

    #[test]
    fn accepts_only_the_documented_character_ids() {
        for (value, expected) in [
            ("gpt", CharacterId::Gpt),
            ("claude", CharacterId::Claude),
            ("gemini", CharacterId::Gemini),
            ("deepseek", CharacterId::Deepseek),
            ("grok", CharacterId::Grok),
        ] {
            assert_eq!(parse_character_id(value).as_str(), expected.as_str());
        }
    }

    #[test]
    fn invalid_character_falls_back_without_becoming_configuration() {
        assert_eq!(parse_character_id("../../settings.json").as_str(), "gpt");
        assert_eq!(
            character_from_args(&["companion".into(), "--character=not-a-character".into()])
                .expect("invalid values still resolve to the safe default")
                .as_str(),
            "gpt"
        );
    }

    #[test]
    fn ignores_unrelated_arguments_and_uses_the_first_character_argument() {
        let args = vec![
            "companion".to_string(),
            "--verbose".to_string(),
            "--character=claude".to_string(),
            "--character=grok".to_string(),
        ];
        assert_eq!(character_from_args(&args).unwrap().as_str(), "claude");
        assert!(
            character_from_args(&["companion".to_string(), "--character".to_string()]).is_none()
        );
    }
}

#[tauri::command]
fn set_pet_always_on_top(app: AppHandle, enabled: bool) -> Result<(), String> {
    app.get_webview_window("pet")
        .ok_or_else(|| "pet window is unavailable".to_string())?
        .set_always_on_top(enabled)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn auth_status(state: tauri::State<'_, AppState>) -> Result<AuthStatus, String> {
    state.backend.auth_status()
}

#[tauri::command]
fn login(
    state: tauri::State<'_, AppState>,
    request: LoginRequest,
) -> Result<LoginOutcome, String> {
    state.backend.login(request)
}

#[tauri::command]
fn login_two_factor(
    state: tauri::State<'_, AppState>,
    request: TwoFactorRequest,
) -> Result<LoginOutcome, String> {
    state.backend.login_two_factor(request)
}

#[tauri::command]
fn refresh_balance(state: tauri::State<'_, AppState>) -> Result<BalanceSnapshot, String> {
    state.backend.refresh_balance()
}

#[tauri::command]
fn logout(state: tauri::State<'_, AppState>) -> Result<(), String> {
    state.backend.logout()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let launch_character = character_from_args(&std::env::args().collect::<Vec<_>>());
    let state = AppState {
        backend: MockBackend::new(),
        launch_character,
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            forward_character_argument(app, &args);
        }))
        .manage(state)
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "显示桌宠", true, None::<&str>)?;
            let settings = MenuItem::with_id(app, "settings", "设置", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &settings, &quit])?;

            TrayIconBuilder::new()
                .icon(
                    app.default_window_icon()
                        .cloned()
                        .expect("default app icon is missing"),
                )
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_pet(app.clone()),
                    "settings" => open_settings(app.clone()),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_pet(tray.app_handle().clone());
                    }
                })
                .build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            open_settings,
            show_pet,
            startup_character,
            set_pet_always_on_top,
            auth_status,
            login,
            login_two_factor,
            refresh_balance,
            logout
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::WindowEvent {
                label,
                event: WindowEvent::CloseRequested { api, .. },
                ..
            } = event
            {
                if label == "settings" {
                    api.prevent_close();
                    if let Some(window) = app.get_webview_window("settings") {
                        let _ = window.hide();
                    }
                }
            }
        });
}
