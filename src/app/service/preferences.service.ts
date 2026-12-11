import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { url } from '../config';
import { I18nService } from './i18n.service';
import { SessionService } from './session.service';
import { Theme, ThemeService } from './theme.service';

/**
 * Keeps language + theme in sync between this browser (localStorage) and the user's
 * profile on the server, so the choice follows the user across sessions and devices.
 */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  constructor(
    private http: HttpClient,
    private i18n: I18nService,
    private theme: ThemeService,
    private session: SessionService
  ) {}

  init(): void {
    this.theme.init();
    this.i18n.init();
    this.i18n.onUserChange = (language) => this.save({ language });
    this.theme.onUserChange = (t: Theme) => this.save({ theme: t });
    if (this.session.isLoggedIn) this.pull();
  }

  /** Called right after Google sign-in. A brand-new account (all defaults) adopts what the visitor already picked. */
  onLogin(p: any): void {
    const isDefault = !p || (p.language === 'en' && p.theme === 'light');
    if (isDefault) this.save({ language: this.i18n.lang, theme: this.theme.theme });
    else this.applyServer(p);
  }

  /** Server profile wins after login so a new device picks up the saved choices. */
  pull(): void {
    this.http.get<any>(url + 'preferences').subscribe({
      next: (p) => this.applyServer(p),
      error: () => {},
    });
  }

  applyServer(p: any): void {
    if (!p) return;
    if (p.language) this.i18n.apply(p.language);
    if (p.theme) this.theme.apply(p.theme);
    this.session.update({ preferences: p });
  }

  save(patch: any): void {
    if (!this.session.isLoggedIn) return;
    this.http.put<any>(url + 'preferences', patch).subscribe({
      next: (p) => this.session.update({ preferences: p }),
      error: () => {},
    });
  }
}
