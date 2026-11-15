import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KanbanCardDto, KanbanFilterParams, KanbanSummaryDto } from '../models/kanban.models';
import { LeadStatus, PaginatedResult } from '../models/leads.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class KanbanService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private get baseUrl(): string {
    return `${this.auth.apiBaseUrl}/api/v1/kanban`;
  }

  async getSummary(filter: KanbanFilterParams): Promise<KanbanSummaryDto> {
    let params = new HttpParams();

    if (filter.search) {
      params = params.set('search', filter.search.trim());
    }
    if (filter.assignedToUserId) {
      params = params.set('assignedToUserId', filter.assignedToUserId);
    }
    if (filter.dateFrom) {
      params = params.set('dateFrom', filter.dateFrom);
    }
    if (filter.dateTo) {
      params = params.set('dateTo', filter.dateTo);
    }

    return firstValueFrom(this.http.get<KanbanSummaryDto>(`${this.baseUrl}/summary`, { params }));
  }

  async getCards(status: LeadStatus, filter: KanbanFilterParams): Promise<PaginatedResult<KanbanCardDto>> {
    let params = new HttpParams().set('status', status.toString());

    if (filter.search) {
      params = params.set('search', filter.search.trim());
    }
    if (filter.assignedToUserId) {
      params = params.set('assignedToUserId', filter.assignedToUserId);
    }
    if (filter.dateFrom) {
      params = params.set('dateFrom', filter.dateFrom);
    }
    if (filter.dateTo) {
      params = params.set('dateTo', filter.dateTo);
    }
    if (filter.pageNumber) {
      params = params.set('pageNumber', filter.pageNumber.toString());
    }
    if (filter.pageSize) {
      params = params.set('pageSize', filter.pageSize.toString());
    }

    return firstValueFrom(this.http.get<PaginatedResult<KanbanCardDto>>(`${this.baseUrl}/cards`, { params }));
  }
}

