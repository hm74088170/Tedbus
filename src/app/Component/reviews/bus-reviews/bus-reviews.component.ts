import { Component, Input, OnInit } from '@angular/core';
import { Review, ReviewService, ReviewSummary } from '../../../service/review.service';
import { SessionService } from '../../../service/session.service';
import { I18nService } from '../../../service/i18n.service';

/** Average rating + recent reviews for a bus route (shown on the bus details card). */
@Component({
  selector: 'app-bus-reviews',
  templateUrl: './bus-reviews.component.html'
})
export class BusReviewsComponent implements OnInit {
  @Input() busId = '';
  summary: ReviewSummary | null = null;
  loading = true;
  message = '';
  stars = [1, 2, 3, 4, 5];
  constructor(private reviews: ReviewService, public session: SessionService, private i18n: I18nService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.reviews.forBus(this.busId).subscribe({
      next: (s) => { this.summary = s; this.loading = false; },
      error: () => { this.loading = false; this.message = this.i18n.t('err.generic'); }
    });
  }
  pct(star: number): number {
    if (!this.summary?.count) return 0;
    return Math.round((this.summary.distribution[star] / this.summary.count) * 100);
  }
  upvote(r: Review): void {
    this.reviews.upvote(r._id).subscribe({
      next: (res) => { r.upvotes = res.upvotes; r.upvoted = res.upvoted; this.load(); },
      error: (e) => (this.message = this.i18n.err(e))
    });
  }
  report(r: Review): void {
    const reason = window.prompt(this.i18n.t('review.reportReason'));
    if (reason === null) return;
    this.reviews.report(r._id, reason).subscribe({
      next: (res) => { r.reported = true; this.message = this.i18n.t('review.reported'); if (res.hidden) this.load(); },
      error: (e) => (this.message = this.i18n.err(e))
    });
  }
}
