import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EmployeeDto, PasswordResetResult } from '../models/auth.models';
import { CompanyCapacityDto } from '../models/notification.models';
import { AuthService } from './auth.service';

export interface CreateEmployeeRequest {
  fullName: string;
  email: string;
  password: string;
  role: 'CompanyAdmin' | 'Employee' | string;
}

@Injectable({ providedIn: 'root' })
export class CompanyEmployeeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  async getEmployees(): Promise<EmployeeDto[]> {
    const list = await firstValueFrom(
      this.http.get<EmployeeDto[]>(`${this.auth.apiBaseUrl}/api/v1/company/employees`),
    );
    return list.map((e) => ({
      ...e,
      id: e.id || e.userId || '',
      role:
        e.role === 1 || e.role === '1' || e.role === 'Admin' || e.role === 'CompanyAdmin'
          ? 'CompanyAdmin'
          : 'Employee',
    }));
  }

  async createEmployee(request: CreateEmployeeRequest): Promise<EmployeeDto> {
    return firstValueFrom(
      this.http.post<EmployeeDto>(`${this.auth.apiBaseUrl}/api/v1/company/employees`, request),
    );
  }

  async toggleEmployeeStatus(id: string, isActive: boolean): Promise<EmployeeDto> {
    return firstValueFrom(
      this.http.patch<EmployeeDto>(`${this.auth.apiBaseUrl}/api/v1/company/employees/${id}/status`, {
        isActive,
      }),
    );
  }

  async resetPassword(id: string): Promise<PasswordResetResult> {
    return firstValueFrom(
      this.http.post<PasswordResetResult>(
        `${this.auth.apiBaseUrl}/api/v1/company/employees/${id}/reset-password`,
        null,
      ),
    );
  }

  async getCapacity(): Promise<CompanyCapacityDto> {
    return firstValueFrom(
      this.http.get<CompanyCapacityDto>(`${this.auth.apiBaseUrl}/api/v1/company/capacity`)
    );
  }
}

