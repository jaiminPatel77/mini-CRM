import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';
import { AuthResponseDto, UserDto } from '../models/auth.models';
import { ElectronBridgeService } from './electron-bridge.service';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly bridge = inject(ElectronBridgeService);

  readonly apiBaseUrl = environment.apiBaseUrl;

  readonly currentUser = signal<UserDto | null>(null);
  readonly accessToken = signal<string | null>(null);
  readonly isInitialized = signal<boolean>(false);

  readonly isAuthenticated = computed(() => Boolean(this.accessToken()));
  readonly isPlatformOwner = computed(() => Boolean(this.currentUser()?.isPlatformOwner || this.currentUser()?.role === 'PlatformOwner'));
  readonly isCompanyAdmin = computed(() => this.currentUser()?.role === 'CompanyAdmin' || this.currentUser()?.role === 'Admin');
  readonly isEmployee = computed(() => this.currentUser()?.role === 'Employee');

  /**
   * Refresh tokens are single-use (rotated on every refresh, and replaying a rotated token revokes
   * ALL of the user's sessions server-side). Concurrent 401s therefore must share ONE refresh call.
   */
  private refreshInFlight: Promise<string | null> | null = null;
  private initInFlight: Promise<boolean> | null = null;

  initSession(): Promise<boolean> {
    if (!this.initInFlight) {
      this.initInFlight = this.doInitSession().finally(() => {
        this.initInFlight = null;
      });
    }
    return this.initInFlight;
  }

  private async doInitSession(): Promise<boolean> {
    try {
      const stored = await this.bridge.loadSession();
      if (!stored?.refreshToken) {
        this.isInitialized.set(true);
        return false;
      }

      const refreshed = await this.singleFlightRefresh(stored.refreshToken);
      this.isInitialized.set(true);
      return Boolean(refreshed);
    } catch {
      await this.bridge.clearSession();
      this.isInitialized.set(true);
      return false;
    }
  }

  async login(email: string, password: string): Promise<UserDto> {
    const response = await firstValueFrom(
      this.http.post<AuthResponseDto>(`${this.apiBaseUrl}/api/v1/auth/login`, {
        email,
        password,
      }),
    );

    const isOwner = Boolean(response.user.isPlatformOwner || response.user.role === 'PlatformOwner');
    const normalizedUser: UserDto = {
      ...response.user,
      id: response.user.id || response.user.userId || '',
      userId: response.user.userId || response.user.id || '',
      isPlatformOwner: isOwner,
    };

    this.accessToken.set(response.accessToken);
    this.currentUser.set(normalizedUser);

    await this.bridge.saveSession({
      refreshToken: response.refreshToken,
      user: normalizedUser,
    });

    return normalizedUser;
  }

  refresh(): Promise<string | null> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = (async () => {
      const stored = await this.bridge.loadSession();
      if (!stored?.refreshToken) {
        await this.clearLocalSession();
        return null;
      }
      return this.refreshWithToken(stored.refreshToken);
    })().finally(() => {
      this.refreshInFlight = null;
    });

    return this.refreshInFlight;
  }

  private singleFlightRefresh(token: string): Promise<string | null> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.refreshWithToken(token).finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  private async refreshWithToken(token: string): Promise<string | null> {
    try {
      const response = await firstValueFrom(
        this.http
          .post<AuthResponseDto>(`${this.apiBaseUrl}/api/v1/auth/refresh`, {
            refreshToken: token,
          })
          .pipe(catchError(() => of(null))),
      );

      if (!response) {
        await this.clearLocalSession();
        return null;
      }

      const isOwner = Boolean(response.user.isPlatformOwner || response.user.role === 'PlatformOwner');
      const normalizedUser: UserDto = {
        ...response.user,
        id: response.user.id || response.user.userId || '',
        userId: response.user.userId || response.user.id || '',
        isPlatformOwner: isOwner,
      };

      this.accessToken.set(response.accessToken);
      this.currentUser.set(normalizedUser);

      await this.bridge.saveSession({
        refreshToken: response.refreshToken,
        user: normalizedUser,
      });

      return response.accessToken;
    } catch {
      await this.clearLocalSession();
      return null;
    }
  }

  async logout(): Promise<void> {
    try {
      const stored = await this.bridge.loadSession();
      if (stored?.refreshToken) {
        await firstValueFrom(
          this.http
            .post(`${this.apiBaseUrl}/api/v1/auth/logout`, {
              refreshToken: stored.refreshToken,
            })
            .pipe(catchError(() => of(null))),
        );
      }
    } finally {
      await this.clearLocalSession();
      void this.router.navigate(['/login']);
    }
  }

  private async clearLocalSession(): Promise<void> {
    this.accessToken.set(null);
    this.currentUser.set(null);
    await this.bridge.clearSession();
  }
}

