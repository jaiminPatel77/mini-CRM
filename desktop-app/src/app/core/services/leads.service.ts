import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  CommentDto,
  CreateCommentRequest,
  CreateLeadRequest,
  ExportLeadsRequest,
  LeadActivityDto,
  LeadDto,
  LeadFilterParams,
  MessageDto,
  PaginatedResult,
  UpdateLeadAssigneeRequest,
  UpdateLeadRequest,
  UpdateLeadStatusRequest,
} from '../models/leads.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class LeadsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private get baseUrl(): string {
    return `${this.auth.apiBaseUrl}/api/v1/leads`;
  }

  async getLeads(filter: LeadFilterParams): Promise<PaginatedResult<LeadDto>> {
    let params = new HttpParams();

    if (filter.search) {
      params = params.set('search', filter.search.trim());
    }
    if (filter.status !== undefined && filter.status !== null) {
      params = params.set('status', filter.status.toString());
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
    if (filter.sortBy) {
      params = params.set('sortBy', filter.sortBy);
    }
    if (filter.sortDescending !== undefined) {
      params = params.set('sortDescending', filter.sortDescending.toString());
    }

    return firstValueFrom(this.http.get<PaginatedResult<LeadDto>>(this.baseUrl, { params }));
  }

  async getLeadById(id: string): Promise<LeadDto> {
    return firstValueFrom(this.http.get<LeadDto>(`${this.baseUrl}/${id}`));
  }

  async createLead(request: CreateLeadRequest): Promise<LeadDto> {
    return firstValueFrom(this.http.post<LeadDto>(this.baseUrl, request));
  }

  async updateLead(id: string, request: UpdateLeadRequest): Promise<LeadDto> {
    return firstValueFrom(this.http.patch<LeadDto>(`${this.baseUrl}/${id}`, request));
  }

  async updateLeadAssignee(id: string, request: UpdateLeadAssigneeRequest): Promise<LeadDto> {
    return firstValueFrom(this.http.patch<LeadDto>(`${this.baseUrl}/${id}/assignee`, request));
  }

  async updateLeadStatus(id: string, request: UpdateLeadStatusRequest): Promise<LeadDto> {
    return firstValueFrom(this.http.patch<LeadDto>(`${this.baseUrl}/${id}/status`, request));
  }

  async getLeadActivities(id: string, limit = 50): Promise<LeadActivityDto[]> {
    const params = new HttpParams().set('limit', limit.toString());
    return firstValueFrom(this.http.get<LeadActivityDto[]>(`${this.baseUrl}/${id}/activities`, { params }));
  }

  async getLeadMessages(id: string, limit = 50): Promise<MessageDto[]> {
    const params = new HttpParams().set('limit', limit.toString());
    return firstValueFrom(this.http.get<MessageDto[]>(`${this.baseUrl}/${id}/messages`, { params }));
  }

  async getComments(leadId: string, limit = 50): Promise<CommentDto[]> {
    const params = new HttpParams().set('limit', limit.toString());
    return firstValueFrom(this.http.get<CommentDto[]>(`${this.baseUrl}/${leadId}/comments`, { params }));
  }

  async addComment(leadId: string, body: string): Promise<CommentDto> {
    return firstValueFrom(this.http.post<CommentDto>(`${this.baseUrl}/${leadId}/comments`, { body }));
  }

  async exportLeads(request: ExportLeadsRequest): Promise<Blob> {
    return firstValueFrom(
      this.http.post(`${this.baseUrl}/export`, request, {
        responseType: 'blob',
      }),
    );
  }
}

