import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { url } from '../config';

export interface Comment { _id: string; authorId: string; authorName: string; authorPicture?: string; text: string; createdAt: string; mine: boolean; }
export interface Post {
  _id: string; authorId: string; authorName: string; authorPicture?: string;
  type: 'story' | 'tip' | 'discussion'; topic: string; routeTag?: string;
  title: string; body: string; images: string[];
  likes: number; liked: boolean; commentCount: number; comments?: Comment[];
  score: number; highlighted: boolean; mine: boolean; createdAt: string; status?: string;
}

@Injectable({ providedIn: 'root' })
export class CommunityService {
  private api = url + 'community';
  constructor(private http: HttpClient) {}
  list(f: { topic?: string; type?: string; q?: string; sort?: string; page?: number }) {
    let params = new HttpParams();
    Object.entries(f).forEach(([k, v]) => { if (v) params = params.set(k, String(v)); });
    return this.http.get<{ items: Post[]; total: number; page: number; limit: number }>(`${this.api}/posts`, { params });
  }
  popular() { return this.http.get<Post[]>(`${this.api}/popular`); }
  get(id: string) { return this.http.get<Post>(`${this.api}/posts/${id}`); }
  create(p: any) { return this.http.post<Post>(`${this.api}/posts`, p); }
  remove(id: string) { return this.http.delete(`${this.api}/posts/${id}`); }
  like(id: string) { return this.http.post<{ likes: number; liked: boolean }>(`${this.api}/posts/${id}/like`, {}); }
  comment(id: string, text: string) { return this.http.post<Comment>(`${this.api}/posts/${id}/comments`, { text }); }
  deleteComment(id: string, cid: string) { return this.http.delete(`${this.api}/posts/${id}/comments/${cid}`); }
  report(id: string, reason: string) { return this.http.post<any>(`${this.api}/posts/${id}/report`, { reason }); }
  reportComment(id: string, cid: string, reason: string) { return this.http.post<any>(`${this.api}/posts/${id}/comments/${cid}/report`, { reason }); }
  activity(userId: string) { return this.http.get<any>(`${this.api}/users/${userId}/activity`); }
  moderationQueue() { return this.http.get<any[]>(`${url}moderation/posts`); }
  moderate(id: string, action: string, commentId?: string) { return this.http.post(`${url}moderation/posts/${id}`, { action, commentId }); }
}
