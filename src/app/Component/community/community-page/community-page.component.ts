import { Component, OnInit } from '@angular/core';
import { CommunityService, Post } from '../../../service/community.service';
import { SessionService } from '../../../service/session.service';
import { I18nService } from '../../../service/i18n.service';

@Component({
  selector: 'app-community-page',
  templateUrl: './community-page.component.html'
})
export class CommunityPageComponent implements OnInit {
  topics = ['', 'routes', 'destinations', 'advice', 'general'];
  types = ['', 'story', 'tip', 'discussion'];
  filter = { topic: '', type: '', q: '', sort: 'recent', page: 1 };
  posts: Post[] = [];
  total = 0;
  limit = 10;
  loading = true;
  popular: Post[] = [];

  composing = false;
  draft: any = { type: 'story', topic: 'general', routeTag: '', title: '', body: '', images: [] as string[] };
  error = '';
  posting = false;

  constructor(private svc: CommunityService, public session: SessionService, private i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
    this.svc.popular().subscribe((p) => (this.popular = p));
  }

  load(): void {
    this.loading = true;
    this.svc.list(this.filter).subscribe({
      next: (r) => { this.posts = r.items; this.total = r.total; this.limit = r.limit; this.loading = false; },
      error: () => (this.loading = false)
    });
  }
  setTopic(t: string): void { this.filter.topic = t; this.filter.page = 1; this.load(); }
  apply(): void { this.filter.page = 1; this.load(); }
  get pages(): number { return Math.max(1, Math.ceil(this.total / this.limit)); }
  go(p: number): void { this.filter.page = p; this.load(); }
  trackById(_: number, p: Post): string { return p._id; }
  onRemoved(id: string): void { this.posts = this.posts.filter((p) => p._id !== id); this.total--; }

  onFiles(ev: Event): void {
    const files = Array.from((ev.target as HTMLInputElement).files || []);
    for (const f of files) {
      if (this.draft.images.length >= 4) break;
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type) || f.size > 600 * 1024) {
        this.error = this.i18n.t('community.imageLimit');
        continue;
      }
      const r = new FileReader();
      r.onload = () => this.draft.images.push(r.result as string);
      r.readAsDataURL(f);
    }
  }
  removeImage(i: number): void { this.draft.images.splice(i, 1); }

  publish(): void {
    this.error = '';
    if (this.draft.title.trim().length < 3 || this.draft.body.trim().length < 10) {
      this.error = this.i18n.t('err.post_too_short');
      return;
    }
    this.posting = true;
    this.svc.create(this.draft).subscribe({
      next: (p) => {
        this.posts.unshift(p); this.total++;
        this.draft = { type: 'story', topic: 'general', routeTag: '', title: '', body: '', images: [] };
        this.composing = false; this.posting = false;
      },
      error: (e) => { this.error = this.i18n.err(e); this.posting = false; }
    });
  }
}
