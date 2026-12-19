import { Injectable, computed, signal } from '@angular/core';

export type BiTheme = 'dark' | 'light';
const THEME_KEY = 'sginic_bi_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly _theme = signal<BiTheme>(this.loadInitial());
  private readonly _tvMode = signal<boolean>(false);

  readonly theme = this._theme.asReadonly();
  readonly isDark = computed(() => this._theme() === 'dark');
  readonly tvMode = this._tvMode.asReadonly();

  constructor() {
    this.applyTheme(this._theme());
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && this._tvMode()) {
        this.setTvMode(false);
      }
    });
  }

  toggle(): void {
    const next: BiTheme = this._theme() === 'dark' ? 'light' : 'dark';
    this._theme.set(next);
    localStorage.setItem(THEME_KEY, next);
    this.applyTheme(next);
  }

  toggleTvMode(): void {
    this.setTvMode(!this._tvMode());
  }

  setTvMode(enabled: boolean): void {
    this._tvMode.set(enabled);
    document.documentElement.setAttribute('data-tv', enabled ? 'true' : 'false');
    if (enabled) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  private applyTheme(mode: BiTheme): void {
    const html = document.documentElement;
    html.setAttribute('data-theme', mode);
    html.classList.toggle('dark', mode === 'dark');
  }

  private loadInitial(): BiTheme {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  }
}
