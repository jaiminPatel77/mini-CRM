import { ActivityActionType, LeadSource, LeadStatus } from './leads.models';

export interface DashboardSummaryDto {
  totalLeads: number;
  newCount: number;
  interestedCount: number;
  contactedCount: number;
  followUpCount: number;
  convertedCount: number;
  notInterestedCount: number;
  conversionRate: number;
  totalMessages: number;
  unassignedLeadsCount: number;
  leadsCreatedToday: number;
  leadsCreatedThisWeek: number;
}

export interface RecentLeadDto {
  leadId: string;
  customerName: string;
  phoneNumber?: string;
  status: LeadStatus;
  source: LeadSource;
  assignedToUserName?: string;
  lastMessage?: string;
  createdAt: string;
  lastMessageAt?: string;
}

export interface RecentActivityDto {
  activityId: string;
  leadId: string;
  leadCustomerName: string;
  actionType: ActivityActionType;
  actorUserName?: string;
  oldValue?: string;
  newValue?: string;
  createdAt: string;
}

export interface EmployeePerformanceDto {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  leadsCount: number;
  convertedCount: number;
  conversionRate: number;
}

export interface PlatformDashboardSummaryDto {
  totalCompanies: number;
  activeCompanies: number;
  totalUsers: number;
  totalLeadsAcrossPlatform: number;
  activeWhatsAppAccounts: number;
  syncHealthPercentage: number;
  recentProvisioningCount: number;
  systemAlertsCount: number;
}


