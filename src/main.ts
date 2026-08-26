import "./styles.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  characters,
  getCharacter,
  renderCharacter,
  isCharacterId,
  type CharacterId,
  type CompanionState,
} from "./characters";
import { loadPreferences, savePreferences, type Preferences } from "./preferences";

const app = document.querySelector<HTMLElement>("#app")!;

const isTauri = "__TAURI_INTERNALS__" in window;
const requestedView = new URLSearchParams(window.location.search).get("view");
const currentLabel = isTauri ? getCurrentWindow().label : requestedView ?? "settings";

interface AuthStatus {
  authenticated: boolean;
  email: string | null;
}

interface BalanceSnapshot {
  balance: number;
  today_cost: number;
  fetched_at: string;
  email: string;
}

type LoginOutcome =
  | { kind: "authenticated"; email: string; balance: number }
  | { kind: "requires_two_factor"; user_email_masked: string };

type SettingsAuthState = "checking" | "signed_out" | "submitting" | "two_factor" | "signed_in";

const DEMO_SNAPSHOT: BalanceSnapshot = {
  balance: 48.62,
  today_cost: 1.38,
  fetched_at: "",
  email: "",
};

if (currentLabel === "pet") {
  renderPet();
} else {
  renderSettings();
}

function renderPet(): void {
  document.body.dataset.view = "pet";
  let preferences = loadPreferences();
  let state: CompanionState = "idle";
  let snapshot = { ...DEMO_SNAPSHOT };
  let hasLiveData = false;
  let bubbleOpen = true;

  const update = () => {
    const character = getCharacter(preferences.characterId);
    const isLow = snapshot.balance <= preferences.lowBalanceThreshold;
    const visibleState = state === "idle" && isLow ? "low_balance" : state;
    app.innerHTML = `
      <section class="pet-shell" style="--pet-scale:${preferences.scale}; --accent:${character.palette[0]}; --accent-deep:${character.palette[1]}">
        <div class="speech-bubble${bubbleOpen ? " speech-bubble--open" : ""}" aria-hidden="${!bubbleOpen}">
          <div class="speech-bubble__heading">
            <span class="status-dot status-dot--${visibleState}"></span>
            <span>${hasLiveData ? character.lines[visibleState] : state === "offline" ? "登录测试账户后显示余额。" : "正在读取本地演示余额。"}</span>
          </div>
          <div class="balance-row">
            <span class="balance-label">演示余额</span>
            <strong class="balance-value">${hasLiveData ? `$${snapshot.balance.toFixed(2)}` : "--"}</strong>
          </div>
          <div class="usage-row"><span>今日已用</span><strong>${hasLiveData ? `$${snapshot.today_cost.toFixed(2)}` : "--"}</strong></div>
          <div class="bubble-actions">
            <button class="icon-button" type="button" data-action="refresh" aria-label="立即刷新" title="立即刷新">↻</button>
            <button class="icon-button" type="button" data-action="settings" aria-label="打开设置" title="打开设置">⚙</button>
          </div>
        </div>
        <button class="pet-character pet-character--${visibleState}" type="button" data-action="character" aria-label="${character.name}，点击查看余额" title="拖动角色移动，点击查看余额">
          ${renderCharacter(character)}
        </button>
        <span class="character-nameplate">${character.name}</span>
      </section>`;

    app.querySelector<HTMLElement>("[data-action='character']")?.addEventListener("click", () => {
      bubbleOpen = !bubbleOpen;
      update();
    });
    app.querySelector<HTMLElement>("[data-action='character']")?.addEventListener("pointerdown", async (event) => {
      if (!isTauri || event.button !== 0) return;
      try {
        await getCurrentWindow().startDragging();
      } catch {
        // Keep click interaction available if native dragging is unavailable.
      }
    });
    app.querySelector<HTMLElement>("[data-action='refresh']")?.addEventListener("click", () => {
      void refreshBalance(true);
    });
    app.querySelector<HTMLElement>("[data-action='settings']")?.addEventListener("click", () => {
      void invokeSafe("open_settings");
    });
  };

  const refreshBalance = async (showHappyState = false) => {
    state = "refreshing";
    update();
    try {
      const nextSnapshot = await invokeRequired<BalanceSnapshot>("refresh_balance");
      snapshot = nextSnapshot;
      hasLiveData = true;
      state = snapshot.balance <= preferences.lowBalanceThreshold ? "low_balance" : showHappyState ? "happy" : "idle";
      update();
      if (showHappyState && state === "happy") {
        await delay(1100);
        state = "idle";
        update();
      }
    } catch {
      state = "offline";
      update();
    }
  };

  window.addEventListener("storage", (event) => {
    preferences = loadPreferences();
    update();
    if (event.key === "cloudborne:auth-event") void refreshBalance();
  });
  window.addEventListener("cloudborne:preferences", (event) => {
    preferences = (event as CustomEvent<Preferences>).detail;
    update();
  });

  const initialize = async () => {
    try {
      const requested = await invokeRequired<string | null>("startup_character");
      if (isCharacterId(requested) && requested !== preferences.characterId) {
        preferences = { ...preferences, characterId: requested };
        savePreferences(preferences);
      }
    } catch {
      // Browser preview and older builds do not expose the startup command.
    }
    update();
    void refreshBalance();
  };
  void initialize();

  if (isTauri) {
    void listen<string>("character-argument", (event) => {
      if (!isCharacterId(event.payload)) return;
      preferences = { ...preferences, characterId: event.payload };
      savePreferences(preferences);
      update();
    });
  }
}

function renderSettings(): void {
  document.body.dataset.view = "settings";
  let preferences = loadPreferences();
  let authState: SettingsAuthState = "checking";
  let authEmail = "";
  let authError = "";
  let maskedEmail = "";
  let liveSnapshot: BalanceSnapshot | null = null;

  const update = () => {
    const selected = getCharacter(preferences.characterId);
    const isSignedIn = authState === "signed_in";
    const connectionLabel = authState === "checking"
      ? "检查登录状态"
      : isSignedIn
        ? "已连接"
        : authState === "submitting"
          ? "正在连接"
          : "未登录";
    const previewBalance = liveSnapshot?.balance ?? DEMO_SNAPSHOT.balance;
    app.innerHTML = `
      <div class="settings-shell">
        <header class="settings-header">
          <div class="brand-lockup">
            <span class="cloud-mark" aria-hidden="true"><i></i><i></i><i></i></span>
            <div><h1>Cloudborne Companion</h1><p>桌面余额助手</p></div>
          </div>
          <div class="connection-pill connection-pill--${isSignedIn ? "connected" : authState === "checking" || authState === "submitting" ? "pending" : "offline"}"><span></span>${connectionLabel}</div>
        </header>

        <section class="settings-section account-section" aria-labelledby="account-heading">
          <div class="section-heading"><div><p class="eyebrow">LOCAL MOCK ACCOUNT</p><h2 id="account-heading">${isSignedIn ? "测试账户已连接" : "登录测试账户"}</h2></div></div>
          ${renderAccountPanel(authState, authEmail, maskedEmail, authError, liveSnapshot)}
        </section>

        <section class="settings-section character-section" aria-labelledby="character-heading">
          <div class="section-heading"><div><p class="eyebrow">CHARACTER</p><h2 id="character-heading">选择你的桌面伙伴</h2></div></div>
          <div class="character-grid">
            ${characters.map((character) => `
              <button class="character-card${character.id === selected.id ? " character-card--selected" : ""}" type="button" data-character="${character.id}" aria-pressed="${character.id === selected.id}">
                <span class="character-card__art" style="--accent:${character.palette[0]}; --accent-deep:${character.palette[1]}">${renderCharacter(character, true)}</span>
                <span class="character-card__meta"><strong>${character.name}</strong><small>${character.theme}</small></span>
                <span class="selection-check" aria-hidden="true">✓</span>
              </button>`).join("")}
          </div>
          ${selected.assetStatus !== "release-eligible" ? `<p class="asset-notice">当前角色素材尚未登记为可公开分发资源。</p>` : ""}
        </section>

        <section class="settings-section preview-section" aria-labelledby="preview-heading">
          <div class="preview-stage" style="--accent:${selected.palette[0]}; --accent-deep:${selected.palette[1]}">
            <div class="mini-bubble"><span>${selected.lines.idle}</span><strong>$${previewBalance.toFixed(2)}</strong></div>
            <div class="preview-character">${renderCharacter(selected)}</div>
          </div>
          <div class="preview-copy">
            <p class="eyebrow">${selected.theme.toUpperCase()}</p>
            <h2 id="preview-heading">${selected.name}</h2>
            <p>${selected.tagline}</p>
            <div class="palette-row" aria-label="角色配色">${selected.palette.map((color) => `<span style="--swatch:${color}"></span>`).join("")}</div>
          </div>
        </section>

        <section class="settings-section controls-section" aria-labelledby="settings-heading">
          <div class="section-heading"><div><p class="eyebrow">PREFERENCES</p><h2 id="settings-heading">桌宠设置</h2></div></div>
          <div class="control-row">
            <div><label for="scale">角色大小</label><output for="scale">${Math.round(preferences.scale * 100)}%</output></div>
            <input id="scale" type="range" min="0.75" max="1.3" step="0.05" value="${preferences.scale}" />
          </div>
          <div class="toggle-row"><span>始终置顶</span><button class="toggle${preferences.alwaysOnTop ? " toggle--on" : ""}" type="button" data-toggle="alwaysOnTop" role="switch" aria-checked="${preferences.alwaysOnTop}"><i></i></button></div>
          <div class="toggle-row"><span>角色音效</span><button class="toggle${preferences.soundEnabled ? " toggle--on" : ""}" type="button" data-toggle="soundEnabled" role="switch" aria-checked="${preferences.soundEnabled}"><i></i></button></div>
          <div class="threshold-row"><label for="threshold">低余额提醒</label><div><span>$</span><input id="threshold" type="number" min="0" max="9999" step="1" value="${preferences.lowBalanceThreshold}" /></div></div>
        </section>

        <footer class="settings-footer">
          <span>v0.1.0 · 本地 Mock 模式</span>
          <div><button class="secondary-button" type="button" data-action="show-pet">显示桌宠</button><button class="primary-button" type="button" data-action="save">保存设置</button></div>
        </footer>
      </div>`;

    bindAccountActions();
    app.querySelectorAll<HTMLButtonElement>("[data-character]").forEach((button) => {
      button.addEventListener("click", () => {
        preferences.characterId = button.dataset.character as CharacterId;
        savePreferences(preferences);
        update();
      });
    });
    app.querySelector<HTMLInputElement>("#scale")?.addEventListener("input", (event) => {
      preferences.scale = Number((event.currentTarget as HTMLInputElement).value);
      savePreferences(preferences);
      const output = app.querySelector<HTMLOutputElement>("output[for='scale']");
      if (output) output.value = `${Math.round(preferences.scale * 100)}%`;
    });
    app.querySelector<HTMLInputElement>("#threshold")?.addEventListener("change", (event) => {
      preferences.lowBalanceThreshold = Number((event.currentTarget as HTMLInputElement).value);
      savePreferences(preferences);
    });
    app.querySelectorAll<HTMLButtonElement>("[data-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.toggle as "alwaysOnTop" | "soundEnabled";
        preferences[key] = !preferences[key];
        savePreferences(preferences);
        if (key === "alwaysOnTop") void invokeSafe("set_pet_always_on_top", { enabled: preferences.alwaysOnTop });
        update();
      });
    });
    app.querySelector<HTMLButtonElement>("[data-action='show-pet']")?.addEventListener("click", () => void invokeSafe("show_pet"));
    app.querySelector<HTMLButtonElement>("[data-action='save']")?.addEventListener("click", async (event) => {
      savePreferences(preferences);
      const button = event.currentTarget as HTMLButtonElement;
      button.textContent = "已保存";
      await delay(900);
      button.textContent = "保存设置";
    });
  };

  const bindAccountActions = () => {
    app.querySelector<HTMLFormElement>("[data-form='login']")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget as HTMLFormElement;
      const formData = new FormData(form);
      const email = String(formData.get("email") ?? "").trim();
      const passwordInput = form.elements.namedItem("password") as HTMLInputElement;
      authError = "";
      authState = "submitting";
      update();
      try {
        const password = passwordInput.value;
        passwordInput.value = "";
        const outcome = await invokeRequired<LoginOutcome>("login", { request: { email, password } });
        if (outcome.kind === "requires_two_factor") {
          maskedEmail = outcome.user_email_masked;
          authState = "two_factor";
          update();
          return;
        }
        authEmail = outcome.email;
        authState = "signed_in";
        liveSnapshot = await invokeRequired<BalanceSnapshot>("refresh_balance");
        broadcastAuthChange();
        update();
      } catch (error) {
        passwordInput.value = "";
        authError = errorMessage(error);
        authState = "signed_out";
        update();
      }
    });

    app.querySelector<HTMLFormElement>("[data-form='two-factor']")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget as HTMLFormElement;
      const code = String(new FormData(form).get("code") ?? "").trim();
      authError = "";
      authState = "submitting";
      update();
      try {
        const outcome = await invokeRequired<LoginOutcome>("login_two_factor", { request: { temp_token: "", totp_code: code } });
        if (outcome.kind !== "authenticated") throw new Error("双重验证未完成，请重新登录。");
        authEmail = outcome.email;
        authState = "signed_in";
        liveSnapshot = await invokeRequired<BalanceSnapshot>("refresh_balance");
        broadcastAuthChange();
        update();
      } catch (error) {
        authError = errorMessage(error);
        authState = "two_factor";
        update();
      }
    });

    app.querySelector<HTMLButtonElement>("[data-action='cancel-2fa']")?.addEventListener("click", () => {
      authError = "";
      maskedEmail = "";
      authState = "signed_out";
      update();
    });
    app.querySelector<HTMLButtonElement>("[data-action='refresh-account']")?.addEventListener("click", async () => {
      authError = "";
      authState = "submitting";
      update();
      try {
        liveSnapshot = await invokeRequired<BalanceSnapshot>("refresh_balance");
        authEmail = liveSnapshot.email;
        authState = "signed_in";
        update();
      } catch (error) {
        authError = errorMessage(error);
        authState = "signed_out";
        update();
      }
    });
    app.querySelector<HTMLButtonElement>("[data-action='logout']")?.addEventListener("click", async () => {
      authError = "";
      authState = "submitting";
      update();
      try {
        await invokeRequired<void>("logout");
        authEmail = "";
        liveSnapshot = null;
        authState = "signed_out";
        broadcastAuthChange();
      } catch (error) {
        authError = errorMessage(error);
        authState = "signed_in";
      }
      update();
    });
  };

  const initializeAuth = async () => {
    update();
    try {
      const status = await invokeRequired<AuthStatus>("auth_status");
      if (!status.authenticated) {
        authState = "signed_out";
        update();
        return;
      }
      liveSnapshot = await invokeRequired<BalanceSnapshot>("refresh_balance");
      authEmail = liveSnapshot.email || status.email || "";
      authState = "signed_in";
    } catch (error) {
      authError = errorMessage(error);
      authState = "signed_out";
    }
    update();
  };

  void initializeAuth();
}

function renderAccountPanel(
  state: SettingsAuthState,
  email: string,
  maskedEmail: string,
  error: string,
  snapshot: BalanceSnapshot | null,
): string {
  if (state === "checking") {
    return `<div class="account-loading" role="status"><span class="account-spinner"></span><strong>正在读取系统凭据库</strong></div>`;
  }

  if (state === "signed_in") {
    return `
      <div class="account-connected">
        <div class="account-identity"><span class="account-avatar">${escapeHtml(email.slice(0, 1).toUpperCase() || "C")}</span><div><strong>${escapeHtml(email)}</strong><small>登录状态保存在系统凭据库</small></div></div>
        <div class="account-metrics"><div><span>当前余额</span><strong>${snapshot ? `$${snapshot.balance.toFixed(2)}` : "--"}</strong></div><div><span>今日已用</span><strong>${snapshot ? `$${snapshot.today_cost.toFixed(2)}` : "--"}</strong></div></div>
        <div class="account-actions"><button class="secondary-button" type="button" data-action="refresh-account">刷新余额</button><button class="text-button" type="button" data-action="logout">退出登录</button></div>
      </div>${error ? `<p class="form-error" role="alert">${escapeHtml(error)}</p>` : ""}`;
  }

  if (state === "two_factor") {
    return `
      <form class="account-form account-form--two-factor" data-form="two-factor">
        <label class="field-label" for="totp-code">双重验证码${maskedEmail ? ` · ${escapeHtml(maskedEmail)}` : ""}</label>
        <div class="two-factor-row"><input id="totp-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" required autofocus /><button class="primary-button" type="submit">完成登录</button></div>
        ${error ? `<p class="form-error" role="alert">${escapeHtml(error)}</p>` : ""}
        <button class="text-button" type="button" data-action="cancel-2fa">返回邮箱登录</button>
      </form>`;
  }

  return `
    <form class="account-form" data-form="login">
      <div class="account-fields">
        <label class="field-label" for="cloudborne-email">测试邮箱<input id="cloudborne-email" name="email" type="email" autocomplete="username" maxlength="254" required /></label>
        <label class="field-label" for="cloudborne-password">测试密码<input id="cloudborne-password" name="password" type="password" autocomplete="current-password" maxlength="4096" required /></label>
      </div>
      ${error ? `<p class="form-error" role="alert">${escapeHtml(error)}</p>` : ""}
      <div class="account-submit"><span>本地演示不会发送或保存密码。</span><button class="primary-button" type="submit" ${state === "submitting" ? "disabled" : ""}>${state === "submitting" ? "正在登录…" : "登录测试账户"}</button></div>
    </form>`;
}

async function invokeSafe(command: string, args?: Record<string, unknown>): Promise<void> {
  if (!isTauri) return;
  try {
    await invoke(command, args);
  } catch (error) {
    console.error(`Command ${command} failed`, error);
  }
}

async function invokeRequired<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri) {
    if (command === "auth_status") return { authenticated: false, email: null } as T;
    throw new Error("此操作需要在 Cloudborne Companion 桌面应用中完成。");
  }
  return invoke<T>(command, args);
}

function errorMessage(error: unknown): string {
  if (typeof error === "string" && error.trim()) return error;
  if (error instanceof Error && error.message.trim()) return error.message;
  return "操作未完成，请稍后再试。";
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[character]!);
}

function broadcastAuthChange(): void {
  localStorage.setItem("cloudborne:auth-event", String(Date.now()));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
