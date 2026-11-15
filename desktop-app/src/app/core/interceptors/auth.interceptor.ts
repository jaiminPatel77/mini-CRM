import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.accessToken();
  const user = authService.currentUser();

  let modifiedReq = req;

  if (req.url.startsWith(authService.apiBaseUrl)) {
    let headers = req.headers;
    if (token && !headers.has('Authorization')) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    if (user?.companyId && !headers.has('X-Company-Id')) {
      headers = headers.set('X-Company-Id', user.companyId);
    }
    modifiedReq = req.clone({ headers });
  }

  return next(modifiedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthEndpoint =
        req.url.includes('/api/v1/auth/login') ||
        req.url.includes('/api/v1/auth/refresh') ||
        req.url.includes('/api/v1/auth/logout');

      if (error.status === 401 && !isAuthEndpoint && token) {
        return from(authService.refresh()).pipe(
          switchMap((newToken) => {
            if (newToken) {
              const retryReq = req.clone({
                headers: req.headers.set('Authorization', `Bearer ${newToken}`),
              });
              return next(retryReq);
            }
            void authService.logout();
            return throwError(() => error);
          }),
        );
      }

      return throwError(() => error);
    }),
  );
};

