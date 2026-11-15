import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DashboardSummaryDto, RecentActivityDto, RecentLeadDto } from '../models/dashboard.models';

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:5000/api/v1/dashboard';

  getSummary(): Promise<DashboardSummaryDto> {
    return firstValueFrom(this.http.get<DashboardSummaryDto>(`${this.baseUrl}/summary`));
  }

  getRecentLeads(limit: number = 10): Promise<RecentLeadDto[]> {
    return firstValueFrom(this.http.get<RecentLeadDto[]>(`${this.baseUrl}/recent-leads?limit=${limit}`));
  }

  getRecentActivities(limit: number = 15): Promise<RecentActivityDto[]> {
    return firstValueFrom(this.http.get<RecentActivityDto[]>(`${this.baseUrl}/recent-activities?limit=${limit}`));
  }
}

