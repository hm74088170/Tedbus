import { Injectable, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Subject } from 'rxjs';
import { url } from '../config';
import { SessionService } from './session.service';

export interface ChannelStatus {
  name: 'email' | 'push';
  status: 'pending' | 'sent' | 'retrying' | 'failed' | 'skipped';
  attempts: number;
  lastError?: string;
  note?: string;
  sentAt?: string;
}
export interface AppNotification {
  _id: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  channels: ChannelStatus[];
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  unread$ = new BehaviorSubject<number>(0);
  incoming$ = new Subject<{ title: string; body: string }>();
  private es: EventSource | null = null;

  constructor(private http: HttpClient, private session: SessionService, private zone: NgZone) {}

  /** Opens the real-time (Server-Sent Events) push channel and asks the browser for permission. */
  connect(): void {
    if (!this.session.isLoggedIn || this.es) return;
    this.refreshCount();
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    this.es = new EventSource(`${url}notifications/stream?customerId=${this.session.customerId}`);
    this.es.addEventListener('notification', (ev: any) => {
      this.zone.run(() => {
        const n = JSON.parse(ev.data);
        this.unread$.next(this.unread$.value + 1);
        this.incoming$.next(n);
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(n.title, { body: n.body });
        }
      });
    });
  }

  disconnect(): void {
    this.es?.close();
    this.es = null;
  }

  refreshCount(): void {
    this.http.get<any>(`${url}notifications?limit=1`).subscribe({
      next: (r) => this.unread$.next(r.unread),
      error: () => {},
    });
  }

  list(page = 1, limit = 15) {
    return this.http.get<{ items: AppNotification[]; total: number; unread: number }>(`${url}notifications?page=${page}&limit=${limit}`);
  }
  markRead(id: string) {
    return this.http.post(`${url}notifications/${id}/read`, {});
  }
  markAllRead() {
    return this.http.post(`${url}notifications/read-all`, {});
  }
  retry(id: string) {
    return this.http.post<AppNotification>(`${url}notifications/${id}/retry`, {});
  }
  getPreferences() {
    return this.http.get<any>(`${url}preferences`);
  }
  updatePreferences(p: any) {
    return this.http.put<any>(`${url}preferences`, p);
  }
}
