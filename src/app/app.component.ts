import { Component } from '@angular/core';
import { PreferencesService } from './service/preferences.service';
import { NotificationService } from './service/notification.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'frontend';
  constructor(prefs: PreferencesService, notifications: NotificationService) {
    prefs.init();          // restore saved theme + language (local, then the user's profile)
    notifications.connect(); // real-time push channel for logged-in users
  }
}
