import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DashboardSummaryDto,
  EmployeePerformanceDto,
  PlatformDashboardSummaryDto,
  RecentActivityDto,
  RecentLeadDto,
} from '../models/dashboard.models';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1/dashboard`;
  private readonly platformBaseUrl = `${environment.apiBaseUrl}/api/v1/platform`;

  getSummary(assignedOnly: boolean = false): Promise<DashboardSummaryDto> {
    // "Today" / "this week" are the user's local calendar days, not UTC days.
    const utcOffsetMinutes = -new Date().getTimezoneOffset();
    const url = `${this.baseUrl}/summary?assignedOnly=${assignedOnly}&utcOffsetMinutes=${utcOffsetMinutes}`;
    return firstValueFrom(this.http.get<DashboardSummaryDto>(url));
  }

  getRecentLeads(limit: number = 10, assignedOnly: boolean = false): Promise<RecentLeadDto[]> {
    const url = assignedOnly
      ? `${this.baseUrl}/recent-leads?limit=${limit}&assignedOnly=true`
      : `${this.baseUrl}/recent-leads?limit=${limit}`;
    return firstValueFrom(this.http.get<RecentLeadDto[]>(url));
  }

  getRecentActivities(limit: number = 15): Promise<RecentActivityDto[]> {
    return firstValueFrom(this.http.get<RecentActivityDto[]>(`${this.baseUrl}/recent-activities?limit=${limit}`));
  }

  getEmployeePerformance(): Promise<EmployeePerformanceDto[]> {
    return firstValueFrom(this.http.get<EmployeePerformanceDto[]>(`${this.baseUrl}/employee-performance`));
  }

  getPlatformSummary(): Promise<PlatformDashboardSummaryDto> {
    return firstValueFrom(this.http.get<PlatformDashboardSummaryDto>(`${this.platformBaseUrl}/dashboard/summary`));
  }
}

