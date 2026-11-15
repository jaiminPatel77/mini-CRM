export interface LeadStatusChangedNotification {
  leadId: string;
  oldStatus: number;
  newStatus: number;
  version: number;
  updatedByUserName?: string;
  source: string;
  changedAtUtc: string;
}

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type AnnouncementPriority = 'Standard' | 'Important' | 'Urgent';
export type AnnouncementAudience = 'AdminOnly' | 'EmployeeOnly' | 'Both';
export type AnnouncementTargetScope = 'AllCompanies' | 'SelectedCompanies';
export type AnnouncementStatus = 'Draft' | 'Published' | 'Revoked' | 'Expired';

export interface CreateAnnouncementRequest {
  title: string;
  body: string;
  priority?: AnnouncementPriority;
  audience?: AnnouncementAudience;
  targetScope?: AnnouncementTargetScope;
  targetCompanyIds?: string[];
  expiresAt?: string;
}

export interface AnnouncementDto {
  announcementId: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  audience: AnnouncementAudience;
  targetScope: AnnouncementTargetScope;
  createdByUserId: string;
  publishedAt?: string;
  expiresAt?: string;
  status: AnnouncementStatus;
  targetCompanyCount: number;
  totalDeliveredCount: number;
  totalReadCount: number;
  createdAt: string;
}

export interface NotificationDto {
  notificationId: string;
  announcementId: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  isRead: boolean;
  readAtUtc?: string;
  createdAt: string;
}

export interface AnnouncementPreviewDto {
  targetCompanyCount: number;
  estimatedRecipientCount: number;
}

export interface CompanyCapacityDto {
  activeAdmins: number;
  maxAdmins?: number;
  activeEmployees: number;
  maxEmployees?: number;
  canAddAdmin: boolean;
  canAddEmployee: boolean;
}

export interface CompanyUserLimitsDto {
  companyId: string;
  maxAdmins?: number;
  maxEmployees?: number;
  updatedAt: string;
}

export interface UpdateCompanyUserLimitsRequest {
  maxAdmins?: number;
  maxEmployees?: number;
}
