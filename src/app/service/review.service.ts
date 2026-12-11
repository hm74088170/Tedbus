import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { url } from '../config';

export interface Review {
  _id: string;
  customerName: string;
  customerId: string;
  rating: number;
  text: string;
  upvotes: number;
  upvoted: boolean;
  trusted: boolean;
  reported: boolean;
  mine: boolean;
  createdAt: string;
  editableUntil: string;
}
export interface ReviewSummary {
  average: number;
  count: number;
  distribution: Record<string, number>;
  reviews: Review[];
}

@Injectable({ providedIn: 'root' })
export class ReviewService {
  private api = url + 'reviews';
  constructor(private http: HttpClient) {}
  forBus(busId: string) { return this.http.get<ReviewSummary>(`${this.api}/bus/${busId}`); }
  eligibility(bookingId: string) { return this.http.get<any>(`${this.api}/eligibility/${bookingId}`); }
  create(bookingId: string, rating: number, text: string) { return this.http.post<Review>(this.api, { bookingId, rating, text }); }
  update(id: string, rating: number, text: string) { return this.http.put<Review>(`${this.api}/${id}`, { rating, text }); }
  upvote(id: string) { return this.http.post<{ upvotes: number; upvoted: boolean }>(`${this.api}/${id}/upvote`, {}); }
  report(id: string, reason: string) { return this.http.post<any>(`${this.api}/${id}/report`, { reason }); }
  moderationQueue() { return this.http.get<any[]>(`${url}moderation/reviews`); }
  moderate(id: string, action: string) { return this.http.post(`${url}moderation/reviews/${id}`, { action }); }
}
