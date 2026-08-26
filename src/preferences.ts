import { isCharacterId, type CharacterId } from "./characters";

export interface Preferences {
  characterId: CharacterId;
  scale: number;
  alwaysOnTop: boolean;
  soundEnabled: boolean;
  lowBalanceThreshold: number;
}

const STORAGE_KEY = "cloudborne-companion:preferences:v1";

export const defaultPreferences: Preferences = {
  characterId: "gpt",
  scale: 1,
  alwaysOnTop: true,
  soundEnabled: false,
  lowBalanceThreshold: 10,
};

export function loadPreferences(): Preferences {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Preferences>;
    return {
      characterId: isCharacterId(stored.characterId) ? stored.characterId : defaultPreferences.characterId,
      scale: clamp(Number(stored.scale ?? defaultPreferences.scale), 0.75, 1.3),
      alwaysOnTop: stored.alwaysOnTop ?? defaultPreferences.alwaysOnTop,
      soundEnabled: stored.soundEnabled ?? defaultPreferences.soundEnabled,
      lowBalanceThreshold: clamp(
        Number(stored.lowBalanceThreshold ?? defaultPreferences.lowBalanceThreshold),
        0,
        9999,
      ),
    };
  } catch {
    return { ...defaultPreferences };
  }
}

export function savePreferences(preferences: Preferences): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  window.dispatchEvent(new CustomEvent("cloudborne:preferences", { detail: preferences }));
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
