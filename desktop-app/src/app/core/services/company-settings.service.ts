import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';

export interface CompanyProfileDto {
  companyId: string;
  companyName: string;
  companyCode: string;
  status: string;
  createdAt: string;
  employeeCount: number;
  whatsAppAccountCount: number;
}

export interface UpdateCompanyProfileRequest {
  companyName: string;
}

@Injectable({ providedIn: 'root' })
export class CompanySettingsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  async getProfile(): Promise<CompanyProfileDto> {
    return firstValueFrom(
      this.http.get<CompanyProfileDto>(`${this.auth.apiBaseUrl}/api/v1/company/profile`),
    );
  }

  async updateProfile(request: UpdateCompanyProfileRequest): Promise<CompanyProfileDto> {
    return firstValueFrom(
      this.http.put<CompanyProfileDto>(`${this.auth.apiBaseUrl}/api/v1/company/profile`, request),
    );
  }
}

