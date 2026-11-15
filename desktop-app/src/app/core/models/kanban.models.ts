import { LeadSource, LeadStatus } from './leads.models';

export interface StatusCountDto {
  status: LeadStatus;
  count: number;
}

export interface KanbanSummaryDto {
  statusCounts: StatusCountDto[];
  totalCount: number;
}

export interface KanbanCardDto {
  id: string;
  customerName: string;
  phoneNumber?: string;
  status: LeadStatus;
  source: LeadSource;
  assignedToUserId?: string;
  assignedToUserName?: string;
  lastMessage?: string;
  lastMessageAt?: string;
  commentCount: number;
  version: number;
  createdAt: string;
}

export interface KanbanFilterParams {
  search?: string;
  assignedToUserId?: string;
  dateFrom?: string;
  dateTo?: string;
  pageNumber?: number;
  pageSize?: number;
}

