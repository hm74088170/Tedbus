import { Component, OnInit } from '@angular/core';
import { CommunityService } from '../../../service/community.service';
import { ReviewService } from '../../../service/review.service';
import { SessionService } from '../../../service/session.service';
import { I18nService } from '../../../service/i18n.service';

/** Moderator console: reported / hidden posts, comments and reviews. */
@Component({
  selector: 'app-moderation',
  templateUrl: './moderation.component.html'
})
export class ModerationComponent implements OnInit {
  posts: any[] = [];
  reviews: any[] = [];
  forbidden = false;
  msg = '';
  constructor(private community: CommunityService, private reviewSvc: ReviewService, public session: SessionService, private i18n: I18nService) {}

  ngOnInit(): void { this.load(); }
  load(): void {
    this.community.moderationQueue().subscribe({
      next: (p) => (this.posts = p),
      error: () => (this.forbidden = true)
    });
    this.reviewSvc.moderationQueue().subscribe({ next: (r) => (this.reviews = r), error: () => {} });
  }
  actPost(p: any, action: string, commentId?: string): void {
    this.community.moderate(p._id, action, commentId).subscribe({ next: () => this.load(), error: (e) => (this.msg = this.i18n.err(e)) });
  }
  actReview(r: any, action: string): void {
    this.reviewSvc.moderate(r._id, action).subscribe({ next: () => this.load(), error: (e) => (this.msg = this.i18n.err(e)) });
  }
}
