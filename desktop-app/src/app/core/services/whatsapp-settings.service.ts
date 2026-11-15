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

  async registerAccount(request: RegisterWhatsAppAccountRequest): Promise<WhatsAppAccountDto> {
    return firstValueFrom(
      this.http.post<WhatsAppAccountDto>(`${this.auth.apiBaseUrl}/api/v1/whatsapp/accounts`, request),
    );
  }
}

