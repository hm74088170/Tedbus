import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { AppNotification, NotificationService } from '../../service/notification.service';
import { SessionService } from '../../service/session.service';
import { I18nService } from '../../service/i18n.service';

@Component({
  selector: 'app-notifications-page',
  templateUrl: './notifications-page.component.html'
})
export class NotificationsPageComponent implements OnInit, OnDestroy {
  tab: 'history' | 'prefs' = 'history';
  items: AppNotification[] = [];
  total = 0;
  page = 1;
  limit = 15;
  loading = true;
  prefs: any = { email: true, push: true, promotional: false };
  saved = false;
  pushPermission = 'Notification' in window ? Notification.permission : 'unsupported';
  private sub?: Subscription;

  constructor(
    private svc: NotificationService,
    public session: SessionService,
    private i18n: I18nService
  ) {}

  ngOnInit(): void {
    if (!this.session.isLoggedIn) { this.loading = false; return; }
    this.load();
    this.svc.getPreferences().subscribe((p) => (this.prefs = { ...this.prefs, ...(p.notifications || {}) }));
    // live-update the history while the page is open
    this.sub = this.svc.incoming$.subscribe(() => { this.page = 1; this.load(); });
  }
  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  load(): void {
    this.loading = true;
    this.svc.list(this.page, this.limit).subscribe({
      next: (r) => { this.items = r.items; this.total = r.total; this.svc.unread$.next(r.unread); this.loading = false; },
      error: () => (this.loading = false)
    });
  }
  get pages(): number { return Math.max(1, Math.ceil(this.total / this.limit)); }
  go(p: number): void { this.page = p; this.load(); }

  open(n: AppNotification): void {
    if (n.read) return;
    this.svc.markRead(n._id).subscribe(() => {
      n.read = true;
      this.svc.unread$.next(Math.max(0, this.svc.unread$.value - 1));
    });
  }
  markAll(): void {
    this.svc.markAllRead().subscribe(() => { this.items.forEach((n) => (n.read = true)); this.svc.unread$.next(0); });
  }
  retry(n: AppNotification): void {
    this.svc.retry(n._id).subscribe((u) => (n.channels = u.channels));
  }
  hasFailure(n: AppNotification): boolean {
    return n.channels.some((c) => c.status === 'failed' || c.status === 'retrying');
  }
  savePrefs(): void {
    this.svc.updatePreferences({ notifications: this.prefs }).subscribe(() => {
      this.saved = true;
      setTimeout(() => (this.saved = false), 2500);
    });
  }
  askPermission(): void {
    if ('Notification' in window) Notification.requestPermission().then((p) => (this.pushPermission = p));
  }
}
