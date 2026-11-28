export const DEFAULT_PREFERENCES = Object.freeze({ theme: 'system', animations: true, sounds: false });

export function normalizePreferences(value = {}) {
  return {
    theme: ['system', 'light', 'dark'].includes(value.theme) ? value.theme : DEFAULT_PREFERENCES.theme,
    animations: value.animations !== false,
    sounds: value.sounds === true,
  };
}

export function applyPreferences(target, value) {
  const preferences = normalizePreferences(value);
  target.dataset.theme = preferences.theme;
  target.dataset.animations = preferences.animations ? 'on' : 'off';
  return preferences;
}
