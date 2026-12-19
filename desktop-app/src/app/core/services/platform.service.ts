import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CompanyAdminDto, CompanyDto, PasswordResetResult } from '../models/auth.models';
import { CompanyUserLimitsDto, UpdateCompanyUserLimitsRequest } from '../models/notification.models';
import { AuthService } from './auth.service';

export interface ProvisionCompanyRequest {
  name: string;
  adminFullName: string;
  adminEmail: string;
  adminPassword: string;
  companyCode?: string;
  maxAdmins?: number;
  maxEmployees?: number;
}

@Injectable({ providedIn: 'root' })
export class PlatformService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  async getCompanies(): Promise<CompanyDto[]> {
    const list = await firstValueFrom(
      this.http.get<any[]>(`${this.auth.apiBaseUrl}/api/v1/platform/companies`),
    );
    return list.map((c) => ({
      id: c.companyId || c.id,
      companyId: c.companyId || c.id,
      name: c.companyName || c.name,
      companyCode: c.companyCode,
      status: c.status,
      isActive: c.status === 'Active' || c.status === 1 || c.isActive === true,
      employeeCount: c.employeeCount,
      createdAtUtc: c.createdAt || c.createdAtUtc,
      adminEmail: c.adminEmail ?? undefined,
    }));
  }

  async provisionCompany(request: ProvisionCompanyRequest): Promise<CompanyDto> {
    const code =
      request.companyCode ||
      request.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase() ||
      'COMPANY';

    const payload = {
      companyName: request.name,
      companyCode: code,
      adminFullName: request.adminFullName,
      adminEmail: request.adminEmail,
      adminPassword: request.adminPassword,
      maxAdmins: request.maxAdmins,
      maxEmployees: request.maxEmployees,
    };

    const res = await firstValueFrom(
      this.http.post<any>(`${this.auth.apiBaseUrl}/api/v1/platform/companies`, payload),
    );
    return {
      id: res.companyId || res.id,
      companyId: res.companyId || res.id,
      name: res.companyName || res.name || request.name,
      isActive: res.status === 'Active' || res.status === 1 || res.isActive === true,
      createdAtUtc: res.createdAt || res.createdAtUtc,
    };
  }

  async getUserLimits(companyId: string): Promise<CompanyUserLimitsDto> {
    return firstValueFrom(
      this.http.get<CompanyUserLimitsDto>(
        `${this.auth.apiBaseUrl}/api/v1/platform/companies/${companyId}/user-limits`
      )
    );
  }

  async updateUserLimits(
    companyId: string,
    req: UpdateCompanyUserLimitsRequest
  ): Promise<CompanyUserLimitsDto> {
    return firstValueFrom(
      this.http.put<CompanyUserLimitsDto>(
        `${this.auth.apiBaseUrl}/api/v1/platform/companies/${companyId}/user-limits`,
        req
      )
    );
  }

  async getCompanyAdmins(companyId: string): Promise<CompanyAdminDto[]> {
    return firstValueFrom(
      this.http.get<CompanyAdminDto[]>(`${this.auth.apiBaseUrl}/api/v1/platform/companies/${companyId}/admins`),
    );
  }

  async resetCompanyAdminPassword(companyId: string, userId: string): Promise<PasswordResetResult> {
    return firstValueFrom(
      this.http.post<PasswordResetResult>(
        `${this.auth.apiBaseUrl}/api/v1/platform/companies/${companyId}/admins/${userId}/reset-password`,
        null,
      ),
    );
  }

  async toggleCompanyStatus(id: string, isActive: boolean): Promise<any> {
    return firstValueFrom(
      this.http.patch(`${this.auth.apiBaseUrl}/api/v1/platform/companies/${id}/status`, {
        status: isActive ? 1 : 2,
      }),
    );
  }
}
