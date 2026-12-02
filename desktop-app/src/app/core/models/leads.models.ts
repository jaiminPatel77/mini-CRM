export enum LeadStatus {
  New = 1,
  Interested = 2,
  Contacted = 3,
  FollowUp = 4,
  Converted = 5,
  NotInterested = 6,
}

export const LEAD_STATUS_CONFIG: Record<
  LeadStatus,
  { label: string; badgeClass: string; borderClass: string; bgClass: string; dotClass: string }
> = {
  [LeadStatus.New]: {
    label: 'New',
    badgeClass: 'bg-sky-100 text-sky-700 border-sky-200',
    borderClass: 'border-sky-500',
    bgClass: 'bg-sky-50',
    dotClass: 'bg-sky-500',
  },
  [LeadStatus.Interested]: {
    label: 'Interested',
    badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    borderClass: 'border-indigo-500',
    bgClass: 'bg-indigo-50',
    dotClass: 'bg-indigo-500',
  },
  [LeadStatus.Contacted]: {
    label: 'Contacted',
    badgeClass: 'bg-amber-100 text-amber-700 border-amber-200',
    borderClass: 'border-amber-500',
    bgClass: 'bg-amber-50',
    dotClass: 'bg-amber-500',
  },
  [LeadStatus.FollowUp]: {
    label: 'Follow-up',
    badgeClass: 'bg-purple-100 text-purple-700 border-purple-200',
    borderClass: 'border-purple-500',
    bgClass: 'bg-purple-50',
    dotClass: 'bg-purple-500',
  },
  [LeadStatus.Converted]: {
    label: 'Converted',
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    borderClass: 'border-emerald-500',
    bgClass: 'bg-emerald-50',
    dotClass: 'bg-emerald-500',
  },
  [LeadStatus.NotInterested]: {
    label: 'Not Interested',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    borderClass: 'border-slate-400',
    bgClass: 'bg-slate-50',
    dotClass: 'bg-slate-400',
  },
};

export function normalizeLeadStatus(status: unknown): LeadStatus {
  if (typeof status === 'string') {
    const s = status.trim().toLowerCase();
    if (s === 'new') return LeadStatus.New;
    if (s === 'interested') return LeadStatus.Interested;
    if (s === 'contacted') return LeadStatus.Contacted;
    if (s === 'followup' || s === 'follow_up' || s === 'inreview' || s === 'in_review') return LeadStatus.FollowUp;
    if (s === 'converted' || s === 'won') return LeadStatus.Converted;
    if (s === 'notinterested' || s === 'not_interested' || s === 'lost') return LeadStatus.NotInterested;
  }
  const n = Number(status);
  if (!isNaN(n) && n >= 1 && n <= 6) {
    return n as LeadStatus;
  }
  return LeadStatus.New;
}

export function getLeadStatusLabel(status: unknown): string {
  const normalized = normalizeLeadStatus(status);
  return LEAD_STATUS_CONFIG[normalized]?.label ?? 'New';
}

export function getLeadStatusBadgeClass(status: unknown): string {
  const normalized = normalizeLeadStatus(status);
  return LEAD_STATUS_CONFIG[normalized]?.badgeClass ?? 'bg-sky-100 text-sky-700 border-sky-200';
}

export enum LeadSource {
  Manual = 1,
  WhatsApp = 2,
  Import = 3,
}

export enum ActivityActionType {
  LeadCreated = 1,
  LeadUpdated = 2,
  StatusChanged = 3,
  Assigned = 4,
  CommentAdded = 5,
  WhatsAppMessageReceived = 6,
  KanbanMoved = 7,
  WhatsAppMessageSent = 8,
}

export enum MessageDirection {
  Inbound = 1,
  Outbound = 2,
}

/**
 * REST responses serialize enums as names ("LeadCreated", "Outbound") while SignalR payloads use numbers.
 * Normalize both shapes before comparing against the numeric enums.
 */
function normalizeEnum<T extends number>(value: unknown, enumObj: Record<string, string | number>): T | null {
  if (typeof value === 'number' && enumObj[value] !== undefined) {
    return value as T;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const asNumber = Number(trimmed);
    if (trimmed !== '' && !isNaN(asNumber) && enumObj[asNumber] !== undefined) {
      return asNumber as T;
    }
    const key = Object.keys(enumObj).find((k) => isNaN(Number(k)) && k.toLowerCase() === trimmed.toLowerCase());
    if (key) {
      return enumObj[key] as T;
    }
  }
  return null;
}

export function normalizeActivityType(value: unknown): ActivityActionType | null {
  return normalizeEnum<ActivityActionType>(value, ActivityActionType as unknown as Record<string, string | number>);
}

export function normalizeMessageDirection(value: unknown): MessageDirection | null {
  return normalizeEnum<MessageDirection>(value, MessageDirection as unknown as Record<string, string | number>);
}

const ACTIVITY_LABELS: Record<ActivityActionType, string> = {
  [ActivityActionType.LeadCreated]: 'Lead Created',
  [ActivityActionType.LeadUpdated]: 'Details Updated',
  [ActivityActionType.StatusChanged]: 'Status Changed',
  [ActivityActionType.Assigned]: 'Assignment Changed',
  [ActivityActionType.CommentAdded]: 'Internal Note Added',
  [ActivityActionType.WhatsAppMessageReceived]: 'WhatsApp Message Received',
  [ActivityActionType.KanbanMoved]: 'Moved on Kanban',
  [ActivityActionType.WhatsAppMessageSent]: 'WhatsApp Reply Sent',
};

export function getActivityLabel(value: unknown): string {
  const type = normalizeActivityType(value);
  return type ? ACTIVITY_LABELS[type] : 'Activity Logged';
}

export interface LeadDto {
  id: string;
  companyId: string;
  customerName: string;
  phoneNumber?: string;
  whatsAppUserId?: string;
  status: LeadStatus;
  source: LeadSource;
  assignedToUserId?: string;
  assignedToUserName?: string;
  firstMessage?: string;
  lastMessage?: string;
  lastMessageAt?: string;
  version: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateLeadRequest {
  customerName: string;
  phoneNumber?: string;
  source?: LeadSource;
  assignedToUserId?: string;
  firstMessage?: string;
}

export interface UpdateLeadRequest {
  customerName: string;
  phoneNumber?: string;
  assignedToUserId?: string;
  expectedVersion: number;
}

export interface UpdateLeadAssigneeRequest {
  assignedToUserId: string | null;
  expectedVersion: number;
}

export interface UpdateLeadStatusRequest {
  targetStatus: LeadStatus;
  expectedVersion: number;
  source?: string;
}

export interface LeadFilterParams {
  search?: string;
  status?: LeadStatus;
  assignedToUserId?: string;
  dateFrom?: string;
  dateTo?: string;
  pageNumber?: number;
  pageSize?: number;
  sortBy?: string;
  sortDescending?: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface LeadActivityDto {
  activityId: string;
  companyId: string;
  leadId: string;
  actorUserId?: string;
  actorUserName?: string;
  actionType: ActivityActionType;
  oldValue?: string;
  newValue?: string;
  metadataJson?: string;
  createdAt: string;
}

export interface MessageDto {
  messageId: string;
  companyId: string;
  leadId: string;
  whatsAppAccountId?: string;
  whatsAppMessageId?: string;
  messageContent: string;
  messageType: number;
  direction: number;
  mediaId?: string;
  receivedAt: string;
  createdAt: string;
}

export interface CommentDto {
  commentId: string;
  leadId: string;
  authorUserId: string;
  authorUserName: string;
  body: string;
  createdAt: string;
}

export interface CreateCommentRequest {
  body: string;
}

export enum ExportScope {
  All = 1,
  Filtered = 2,
  Selected = 3,
}

/** Company-wide notes feed entry (GET /api/v1/comments/recent). */
export interface RecentCommentDto {
  commentId: string;
  leadId: string;
  leadCustomerName: string;
  authorUserId: string;
  authorUserName: string;
  body: string;
  createdAt: string;
}

export interface ExportLeadsRequest {
  scope: ExportScope;
  selectedLeadIds?: string[];
  filter?: LeadFilterParams;
}

