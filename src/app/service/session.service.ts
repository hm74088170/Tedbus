import { Injectable } from '@angular/core';

/** Reads the logged-in customer that the navbar stores in sessionStorage after Google sign-in. */
@Injectable({ providedIn: 'root' })
export class SessionService {
  get user(): any | null {
    try {
      const raw = sessionStorage.getItem('Loggedinuser');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  get customerId(): string | null {
    return this.user?._id ?? null;
  }
  get isLoggedIn(): boolean {
    return !!this.customerId;
  }
  /** Mirrors the server's rule: legacy accounts without the flag count as verified. */
  get isVerified(): boolean {
    return this.isLoggedIn && this.user?.verified !== false;
  }
  update(patch: any): void {
    const u = this.user;
    if (u) sessionStorage.setItem('Loggedinuser', JSON.stringify({ ...u, ...patch }));
  }
}
