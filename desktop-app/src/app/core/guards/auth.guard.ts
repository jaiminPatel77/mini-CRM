import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = async () => {
  const authService = inject(Router);
  const auth = inject(AuthService);

  if (!auth.isInitialized()) {
    await auth.initSession();
  }

  if (auth.isAuthenticated()) {
    return true;
  }

  return authService.createUrlTree(['/login']);
};

export const loginGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const auth = inject(AuthService);

  if (!auth.isInitialized()) {
    await auth.initSession();
  }

  if (auth.isAuthenticated()) {
    if (auth.isPlatformOwner()) {
      return router.createUrlTree(['/platform']);
    }
    return router.createUrlTree(['/dashboard']);
  }

  return true;
};

export const roleGuard = (allowedRoles: string[]): CanActivateFn => {
  return async () => {
    const router = inject(Router);
    const auth = inject(AuthService);

    if (!auth.isInitialized()) {
      await auth.initSession();
    }

    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }

    const user = auth.currentUser();
    if (!user) {
      return router.createUrlTree(['/login']);
    }

    if (allowedRoles.includes(user.role) || (allowedRoles.includes('PlatformOwner') && user.isPlatformOwner)) {
      return true;
    }

    // Role unauthorized: redirect to appropriate home
    if (user.isPlatformOwner) {
      return router.createUrlTree(['/platform']);
    }
    return router.createUrlTree(['/dashboard']);
  };
};

