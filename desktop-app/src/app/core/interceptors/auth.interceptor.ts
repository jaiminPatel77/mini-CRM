import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.accessToken();
  const isApiRequest = req.url.startsWith(authService.apiBaseUrl);

  let modifiedReq = req;

  // The tenant is derived server-side from the signed JWT company_id claim only;
  // no client-supplied tenant header is sent.
  if (isApiRequest && token && !req.headers.has('Authorization')) {
    modifiedReq = req.clone({ headers: req.headers.set('Authorization', `Bearer ${token}`) });
  }

  return next(modifiedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthEndpoint =
        req.url.includes('/api/v1/auth/login') ||
        req.url.includes('/api/v1/auth/refresh') ||
        req.url.includes('/api/v1/auth/logout');

      if (error.status === 401 && isApiRequest && !isAuthEndpoint && token) {
        // Another request may already have refreshed the session while this one was in flight:
        // retry with the newer token instead of spending (and replaying) the refresh token again.
        const latestToken = authService.accessToken();
        const tokenSource =
          latestToken && latestToken !== token
            ? Promise.resolve<string | null>(latestToken)
            : authService.refresh(req.url.includes('/api/v1/auth/change-password'));

        return from(tokenSource).pipe(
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
