import { Component, Input, OnInit } from '@angular/core';
import { ReviewService } from '../../../service/review.service';
import { I18nService } from '../../../service/i18n.service';

/** "Rate this journey" box on a booking in My Trips. Only appears once the journey is completed. */
@Component({
  selector: 'app-review-form',
  templateUrl: './review-form.component.html'
})
export class ReviewFormComponent implements OnInit {
  @Input() booking: any;
  state: 'loading' | 'eligible' | 'blocked' | 'done' = 'loading';
  reason = '';
  minChars = 20;
  existing: any = null;
  editing = false;
  rating = 0;
  text = '';
  error = '';
  stars = [1, 2, 3, 4, 5];
  constructor(private reviews: ReviewService, private i18n: I18nService) {}

  ngOnInit(): void {
    this.reviews.eligibility(this.booking._id).subscribe({
      next: (r) => {
        if (r.eligible) { this.state = 'eligible'; this.minChars = r.minChars; }
        else if (r.reason === 'already_reviewed') { this.state = 'done'; this.existing = r.review; }
        else { this.state = 'blocked'; this.reason = r.reason; }
      },
      error: () => (this.state = 'blocked')
    });
  }

  get canEdit(): boolean {
    return !!this.existing && new Date(this.existing.editableUntil).getTime() > Date.now();
  }
  startEdit(): void {
    this.editing = true; this.rating = this.existing.rating; this.text = this.existing.text; this.error = '';
  }
  get remaining(): number { return Math.max(0, this.minChars - this.text.trim().length); }

  submit(): void {
    this.error = '';
    if (!this.rating) { this.error = this.i18n.t('err.rating_1_to_5'); return; }
    if (this.remaining > 0) { this.error = this.i18n.t('err.review_too_short', { min: this.minChars }); return; }
    const call = this.editing
      ? this.reviews.update(this.existing._id, this.rating, this.text)
      : this.reviews.create(this.booking._id, this.rating, this.text);
    call.subscribe({
      next: (r) => { this.existing = r; this.state = 'done'; this.editing = false; },
      error: (e) => (this.error = this.i18n.err(e))
    });
  }
}
