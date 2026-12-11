import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Comment, CommunityService, Post } from '../../../service/community.service';
import { SessionService } from '../../../service/session.service';
import { I18nService } from '../../../service/i18n.service';

@Component({
  selector: 'app-post-card',
  templateUrl: './post-card.component.html'
})
export class PostCardComponent {
  @Input() post!: Post;
  @Input() expanded = false; // detail page: comments open by default
  @Output() removed = new EventEmitter<string>();
  showComments = false;
  comments: Comment[] = [];
  loadedComments = false;
  newComment = '';
  shareOpen = false;
  msg = '';

  constructor(private svc: CommunityService, public session: SessionService, private i18n: I18nService) {}

  ngOnInit(): void {
    if (this.expanded) { this.toggleComments(true); }
  }

  get link(): string { return `${location.origin}/community/post/${this.post._id}`; }
  get shareText(): string { return this.post.title; }

  private note(m: string): void { this.msg = m; setTimeout(() => (this.msg = ''), 3000); }

  like(): void {
    if (!this.session.isVerified) { this.note(this.i18n.t('community.verifyToInteract')); return; }
    this.svc.like(this.post._id).subscribe({
      next: (r) => { this.post.likes = r.likes; this.post.liked = r.liked; },
      error: (e) => this.note(this.i18n.err(e))
    });
  }
  toggleComments(force?: boolean): void {
    this.showComments = force ?? !this.showComments;
    if (this.showComments && !this.loadedComments) {
      this.svc.get(this.post._id).subscribe((p) => { this.comments = p.comments || []; this.loadedComments = true; });
    }
  }
  addComment(): void {
    if (!this.newComment.trim()) return;
    this.svc.comment(this.post._id, this.newComment).subscribe({
      next: (c) => { this.comments.push(c); this.post.commentCount++; this.newComment = ''; },
      error: (e) => this.note(this.i18n.err(e))
    });
  }
  deleteComment(c: Comment): void {
    this.svc.deleteComment(this.post._id, c._id).subscribe(() => {
      this.comments = this.comments.filter((x) => x._id !== c._id);
      this.post.commentCount--;
    });
  }
  reportPost(): void {
    const reason = window.prompt(this.i18n.t('community.reportReason'));
    if (reason === null) return;
    this.svc.report(this.post._id, reason).subscribe({
      next: (r) => { this.note(this.i18n.t('community.reported')); if (r.hidden) this.removed.emit(this.post._id); },
      error: (e) => this.note(this.i18n.err(e))
    });
  }
  reportComment(c: Comment): void {
    const reason = window.prompt(this.i18n.t('community.reportReason'));
    if (reason === null) return;
    this.svc.reportComment(this.post._id, c._id, reason).subscribe({
      next: (r) => { this.note(this.i18n.t('community.reported')); if (r.hidden) this.comments = this.comments.filter((x) => x._id !== c._id); },
      error: (e) => this.note(this.i18n.err(e))
    });
  }
  delete(): void {
    if (!window.confirm(this.i18n.t('community.confirmDelete'))) return;
    this.svc.remove(this.post._id).subscribe(() => this.removed.emit(this.post._id));
  }

  /* ---- social sharing; ?ref=share lets us see traffic coming back to the platform ---- */
  private shareUrl(): string { return encodeURIComponent(this.link + '?ref=share'); }
  shareTo(net: 'x' | 'facebook' | 'whatsapp' | 'linkedin'): void {
    const t = encodeURIComponent(this.shareText);
    const u = this.shareUrl();
    const map = {
      x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      whatsapp: `https://wa.me/?text=${t}%20${u}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`
    };
    window.open(map[net], '_blank', 'noopener,noreferrer');
    this.shareOpen = false;
  }
  async nativeShare(): Promise<void> {
    try {
      await (navigator as any).share({ title: this.post.title, text: this.shareText, url: this.link + '?ref=share' });
    } catch { /* user cancelled */ }
    this.shareOpen = false;
  }
  get canNativeShare(): boolean { return !!(navigator as any).share; }
  async copy(): Promise<void> {
    try { await navigator.clipboard.writeText(this.link + '?ref=share'); this.note(this.i18n.t('community.linkCopied')); } catch {}
    this.shareOpen = false;
  }
}
