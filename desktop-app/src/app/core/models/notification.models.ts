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

