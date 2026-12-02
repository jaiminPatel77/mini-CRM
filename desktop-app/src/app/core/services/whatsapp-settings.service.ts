import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';

export interface WhatsAppAccountDto {
  whatsAppAccountId: string;
  companyId: string;
  phoneNumberId: string;
  wabaId: string;
  displayName: string;
  displayPhoneNumber: string;
  status: string | number;
  createdAt: string;
  /** True when an access token is stored (encrypted) so outbound replies can be sent from this number. */
  hasAccessToken?: boolean;
}

export interface UpdateWhatsAppAccountRequest {
  displayName?: string;
  /** New token; empty string removes the stored token. Omit to keep the current one. */
  accessToken?: string;
  status?: 'Active' | 'Suspended';
}

export interface RegisterWhatsAppAccountRequest {
  phoneNumberId: string;
  wabaId: string;
  displayName: string;
  displayPhoneNumber: string;
  accessToken?: string;
}

@Injectable({ providedIn: 'root' })
export class WhatsAppSettingsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  async getAccounts(): Promise<WhatsAppAccountDto[]> {
    return firstValueFrom(
      this.http.get<WhatsAppAccountDto[]>(`${this.auth.apiBaseUrl}/api/v1/whatsapp/accounts`),
    );
  }

  get webhookUrl(): string {
    return `${this.auth.apiBaseUrl}/api/v1/webhooks/whatsapp`;
  }

  async updateAccount(accountId: string, request: UpdateWhatsAppAccountRequest): Promise<WhatsAppAccountDto> {
    return firstValueFrom(
      this.http.patch<WhatsAppAccountDto>(`${this.auth.apiBaseUrl}/api/v1/whatsapp/accounts/${accountId}`, request),
    );
  }

  async registerAccount(request: RegisterWhatsAppAccountRequest): Promise<WhatsAppAccountDto> {
    return firstValueFrom(
      this.http.post<WhatsAppAccountDto>(`${this.auth.apiBaseUrl}/api/v1/whatsapp/accounts`, request),
    );
  }
}

