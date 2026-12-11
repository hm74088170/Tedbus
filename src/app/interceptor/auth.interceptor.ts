import { Injectable } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable } from 'rxjs';
import { url } from '../config';
import { SessionService } from '../service/session.service';

/** Adds the logged-in customer's id to every call to our own API. */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private session: SessionService) {}
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const id = this.session.customerId;
    if (id && req.url.startsWith(url)) {
      return next.handle(req.clone({ setHeaders: { 'x-customer-id': id } }));
    }
    return next.handle(req);
  }
}
