import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type Theme = 'light' | 'dark';
const KEY = 'tedbus.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private _theme$ = new BehaviorSubject<Theme>('light');
  theme$ = this._theme$.asObservable();
  /** Called by PreferencesService when the theme changes so it can be saved to the profile. */
  onUserChange: ((t: Theme) => void) | null = null;

  get theme(): Theme {
    return this._theme$.value;
  }

  /** Saved choice -> otherwise light (default fallback). */
  init(): void {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    this.apply(saved === 'dark' ? 'dark' : 'light');
  }

  /** Instant switch: toggles a class on <html>, no reload. */
  apply(theme: Theme): void {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
    try { localStorage.setItem(KEY, theme); } catch {}
    this._theme$.next(theme);
  }

  toggle(): void {
    const next: Theme = this.theme === 'dark' ? 'light' : 'dark';
    this.apply(next);
    this.onUserChange?.(next);
  }
}
