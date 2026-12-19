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
  readonly mustChangePassword = computed(() => Boolean(this.currentUser()?.mustChangePassword));
  /** The sign-in before this one, shown once after login so the user can spot someone else's. */
  readonly lastSignIn = signal<{ at: string; ip: string | null } | null>(null);
  readonly isEmployee = computed(() => this.currentUser()?.role === 'Employee');

  /**
   * Refresh tokens are single-use (rotated on every refresh, and replaying a rotated token revokes
   * ALL of the user's sessions server-side). Concurrent 401s therefore must share ONE refresh call.
   */
  private refreshInFlight: Promise<string | null> | null = null;
  private initInFlight: Promise<boolean> | null = null;
  private passwordChangeInFlight: Promise<void> | null = null;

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

    const user = await this.applySession(response);
    this.lastSignIn.set(user.lastSignInAt ? { at: user.lastSignInAt, ip: user.lastSignInIp ?? null } : null);
    return user;
  }

  /**
   * Changes the password and swaps in the new session the server returns. The server ends every earlier
   * session, this one included, so other requests must not spend the old refresh token meanwhile:
   * refresh() waits for `passwordChangeInFlight`.
   */
  changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const change = (async () => {
      await this.refreshInFlight;
      const response = await firstValueFrom(
        this.http.post<AuthResponseDto>(`${this.apiBaseUrl}/api/v1/auth/change-password`, {
          currentPassword,
          newPassword,
        }),
      );
      await this.applySession(response);
    })();

    const settled: Promise<void> = change
      .catch(() => undefined)
      .then(() => {
        if (this.passwordChangeInFlight === settled) this.passwordChangeInFlight = null;
      });
    this.passwordChangeInFlight = settled;
    return change;
  }

  private async applySession(response: AuthResponseDto): Promise<UserDto> {
    const user: UserDto = {
      ...response.user,
      id: response.user.id || response.user.userId || '',
      userId: response.user.userId || response.user.id || '',
      isPlatformOwner: Boolean(response.user.isPlatformOwner || response.user.role === 'PlatformOwner'),
    };

    this.accessToken.set(response.accessToken);
    this.currentUser.set(user);
    await this.bridge.saveSession({ refreshToken: response.refreshToken, user });
    return user;
  }

  /** @param forPasswordChange set by the change-password request itself, which must not wait for itself. */
  async refresh(forPasswordChange = false): Promise<string | null> {
    if (this.passwordChangeInFlight && !forPasswordChange) {
      const before = this.accessToken();
      await this.passwordChangeInFlight;
      const after = this.accessToken();
      if (after && after !== before) return after;
    }
    return this.startRefresh();
  }

  private startRefresh(): Promise<string | null> {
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

      await this.applySession(response);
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
    this.lastSignIn.set(null);
    await this.bridge.clearSession();
  }
}

