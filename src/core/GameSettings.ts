import { DEFAULT_KEY_BINDINGS, type KeyBindings } from '../player/PlayerInput';

export interface GameSettingsState {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  brightness: number; // 0.5 - 1.5
  quality: 'low' | 'medium' | 'high';
  showFps: boolean;
  cameraSensitivity: number; // 0.5 - 1.5
  keyBindings: KeyBindings;
}

export const DEFAULT_GAME_SETTINGS: GameSettingsState = {
  masterVolume: 0.8,
  musicVolume: 0.7,
  sfxVolume: 0.8,
  ambientVolume: 0.7,
  brightness: 1.0,
  quality: 'medium',
  showFps: false,
  cameraSensitivity: 1.0,
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
};

const KEY = 'angola-life-settings-v1';

export function loadGameSettings(): GameSettingsState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettingsState>;
    return { ...DEFAULT_GAME_SETTINGS, ...parsed, keyBindings: { ...DEFAULT_GAME_SETTINGS.keyBindings, ...(parsed.keyBindings ?? {}) } };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettingsState): void {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
}
