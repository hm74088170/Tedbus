import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { DEFAULT_LANG, LANGUAGES, TRANSLATIONS } from '../i18n/translations';

const KEY = 'tedbus.lang';

@Injectable({ providedIn: 'root' })
export class I18nService {
  languages = LANGUAGES;
  private _lang$ = new BehaviorSubject<string>(DEFAULT_LANG);
  lang$ = this._lang$.asObservable();
  /** Hook so PreferencesService can persist the choice to the user's profile. */
  onUserChange: ((l: string) => void) | null = null;

  get lang(): string {
    return this._lang$.value;
  }

  init(): void {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    this.apply(saved && TRANSLATIONS[saved] ? saved : this.browserLang());
  }

  private browserLang(): string {
    const b = (navigator.language || '').slice(0, 2);
    return TRANSLATIONS[b] ? b : DEFAULT_LANG;
  }

  /** Switch language instantly (the pipe is impure so every view re-renders, no reload). */
  apply(lang: string): void {
    if (!TRANSLATIONS[lang]) lang = DEFAULT_LANG;
    document.documentElement.lang = lang;
    try { localStorage.setItem(KEY, lang); } catch {}
    this._lang$.next(lang);
  }

  set(lang: string): void {
    this.apply(lang);
    this.onUserChange?.(this.lang);
  }

  /** current language -> default language -> the key itself */
  t(key: string, params?: Record<string, string | number>): string {
    let s = TRANSLATIONS[this.lang]?.[key] ?? TRANSLATIONS[DEFAULT_LANG]?.[key] ?? key;
    if (params) {
      s = s.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : ''));
    }
    return s;
  }

  /** Translate an API error code such as `review_too_short` (falls back to a generic message). */
  err(e: any): string {
    const code = e?.error?.error ?? e?.error ?? '';
    const key = 'err.' + code;
    const hit = TRANSLATIONS[this.lang]?.[key] ?? TRANSLATIONS[DEFAULT_LANG]?.[key];
    return hit ? this.t(key, e?.error?.min ? { min: e.error.min } : undefined) : this.t('err.generic');
  }
}
