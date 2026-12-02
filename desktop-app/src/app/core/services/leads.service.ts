import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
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
  RecentCommentDto,
  UpdateLeadAssigneeRequest,
  UpdateLeadRequest,
  UpdateLeadStatusRequest,
} from '../models/leads.models';
import { AuthService } from './auth.service';
import { ElectronBridgeService } from './electron-bridge.service';

/** How many recent leads the older-server fallback for the team-notes feed looks at. */
const RECENT_COMMENTS_FALLBACK_LEADS = 20;

@Injectable({ providedIn: 'root' })
export class LeadsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly bridge = inject(ElectronBridgeService);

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

  async sendWhatsAppMessage(leadId: string, body: string): Promise<MessageDto> {
    return firstValueFrom(this.http.post<MessageDto>(`${this.baseUrl}/${leadId}/messages`, { body }));
  }

  async getRecentComments(limit = 50): Promise<RecentCommentDto[]> {
    const params = new HttpParams().set('limit', limit.toString());
    try {
      return await firstValueFrom(
        this.http.get<RecentCommentDto[]>(`${this.auth.apiBaseUrl}/api/v1/comments/recent`, { params }),
      );
    } catch (err) {
      // API builds before the company-wide feed endpoint answer 404: rebuild the feed from the
      // per-lead comments endpoint so the desktop app keeps working against an older server.
      if (err instanceof HttpErrorResponse && err.status === 404) {
        return this.getRecentCommentsFromLeads(limit);
      }
      throw err;
    }
  }

  /** Compatibility path: newest comments across the most recently created leads the user can see. */
  private async getRecentCommentsFromLeads(limit: number): Promise<RecentCommentDto[]> {
    const page = await this.getLeads({
      pageNumber: 1,
      pageSize: RECENT_COMMENTS_FALLBACK_LEADS,
      sortBy: 'createdAt',
      sortDescending: true,
    });
    const perLead = await Promise.all(
      page.items.map(async (lead) => {
        const comments = await this.getComments(lead.id, limit);
        return comments.map<RecentCommentDto>((c) => ({ ...c, leadCustomerName: lead.customerName }));
      }),
    );
    return perLead
      .flat()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async exportLeads(request: ExportLeadsRequest): Promise<Blob> {
    return firstValueFrom(
      this.http.post(`${this.baseUrl}/export`, request, {
        responseType: 'blob',
      }),
    );
  }

  /**
   * Exports leads and hands the workbook to the user: native Save dialog in Electron, browser download otherwise.
   * Returns false when the user cancelled the Save dialog. Throws on API failure (e.g. 403 for Employees).
   */
  async exportAndSave(request: ExportLeadsRequest): Promise<boolean> {
    const blob = await this.exportLeads(request);
    const fileName = `leads_export_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.xlsx`;

    if (this.bridge.isElectron) {
      const result = await this.bridge.saveExcel(fileName, await blob.arrayBuffer());
      if (!result.success && !result.canceled) {
        throw new Error('The export file could not be saved.');
      }
      return result.success;
    }

    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    window.URL.revokeObjectURL(url);
    return true;
  }
}

