import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, firstValueFrom, of, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ApiVersionInfo {
  readonly apiVersion: string;
  readonly minClientVersion: string;
  readonly serverTimeUtc: string;
  readonly environment: string;
}

export type ApiConnectionState = 'checking' | 'online' | 'offline';

@Injectable({ providedIn: 'root' })
export class ApiHealthService {
  private readonly http = inject(HttpClient);
  readonly apiBaseUrl = environment.apiBaseUrl;

  readonly connectionState = signal<ApiConnectionState>('checking');
  readonly versionInfo = signal<ApiVersionInfo | null>(null);

  async probeBackend(): Promise<ApiConnectionState> {
    this.connectionState.set('checking');
    try {
      const info = await firstValueFrom(
        this.http.get<ApiVersionInfo>(`${this.apiBaseUrl}/api/v1/version`).pipe(
          timeout(3000),
          catchError(() => of(null)),
        ),
      );

      if (info && info.apiVersion) {
        this.versionInfo.set(info);
        this.connectionState.set('online');
        return 'online';
      }

      this.connectionState.set('offline');
      return 'offline';
    } catch {
      this.connectionState.set('offline');
      return 'offline';
    }
  }
}

