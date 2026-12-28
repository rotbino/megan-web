'use client';

/**
 * هوک تم آیمچ — حالت نمایش (روشن/تیره/تک‌رنگ) را از localStorage می‌خواند و
 * با هر تغییر، همان لحظه کل سایت (توکن‌های CSS روی <html>) را به‌روز می‌کند.
 * پالت در اسکریپت بوت پیاده‌سازی شده (window.__aimchTheme) — اینجا فقط UI است.
 *
 * (۲۸-۱۲ برندبوک v8) رنگ برند ثابت «قرمز دیواری» است — از دست کاربر و
 * ادمین خارج شد؛ این هوک فقط حالت نمایش را مدیریت می‌کند.
 */

import { useCallback, useSyncExternalStore } from 'react';
import {
  type ThemeMode,
  type ThemeState,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  readTheme,
  writeTheme,
} from '@/lib/theme';

/** اسنپ‌شات سرور — همیشه روشن؛ با html suppressHydrationWarning پوشش دارد */
const SERVER_SNAPSHOT: ThemeState = { mode: 'light' };

/** کش اسنپ‌شات — getSnapshot باید تا وقتی localStorage تغییر نکرده مرجع پایدار برگرداند */
let cached: ThemeState | null = null;
let cachedRaw: string | null = null;

function getSnapshot(): ThemeState {
  const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (cached === null || cachedRaw !== raw) {
    cached = readTheme();
    cachedRaw = raw;
  }
  return cached;
}

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

export function useTheme() {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);

  const setMode = useCallback((mode: ThemeMode) => writeTheme({ mode }), []);

  return { mode: state.mode, setMode };
}
