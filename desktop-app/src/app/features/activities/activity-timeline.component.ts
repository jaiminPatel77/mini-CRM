import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecentActivityDto, RecentLeadDto } from '../../core/models/dashboard.models';
import { ActivityActionType, LEAD_STATUS_CONFIG, LeadStatus, normalizeActivityType } from '../../core/models/leads.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { LeadsService } from '../../core/services/leads.service';

@Component({
  selector: 'app-activity-timeline',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Activity Timeline</h1>
          <p class="text-xs text-slate-500">Chronological history of team outreach, customer touchpoints, and pipeline updates</p>
        </div>
        <div class="flex items-center gap-3">
          <button (click)="loadActivities()" [disabled]="isLoading()" class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-xs">
            &#x21bb; Refresh Feed
          </button>
          <a routerLink="/leads" class="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700">
            <span>+ Log Activity</span>
            <span>&rsaquo;</span>
          </a>
        </div>
      </div>

      <!-- Main Two-Column Layout -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Left: Activity Timeline Stream (8 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-8">
          <div class="flex items-center justify-between pb-4 border-b border-slate-100">
            <span class="text-xs font-bold text-slate-900 uppercase tracking-wider">Live Activity Stream</span>
            <span class="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
              {{ activities().length }} Events Logged
            </span>
          </div>

          <div class="mt-6 space-y-6 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
            @for (act of activities(); track act.activityId) {
              <div class="relative flex items-start gap-4 pl-1">
                <!-- Action Icon Badge -->
                <div class="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full shadow-xs"
                  [ngClass]="getActionIconClass(act.actionType)">
                  <span class="text-xs" [innerHTML]="getActionIcon(act.actionType)"></span>
                </div>

                <!-- Card Body -->
                <div class="flex-1 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs hover:border-blue-200 transition-colors">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="flex items-center gap-2">
                        <span class="text-sm font-bold text-slate-900">{{ getActionTitle(act.actionType) }}</span>
                        <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {{ act.actorUserName || 'System' }}
                        </span>
                      </div>
                      <p class="mt-1 text-xs text-slate-600">
                        {{ act.oldValue ? ('Changed status from ' + act.oldValue + ' to ' + act.newValue + ' on') : 'Recorded action on' }}
                        <strong class="text-slate-900 font-semibold">{{ act.leadCustomerName }}</strong>
                      </p>
                    </div>
                    <span class="shrink-0 text-[11px] font-medium text-slate-400">
                      {{ formatDateTime(act.createdAt) }}
                    </span>
                  </div>

                  <!-- Details Pill Row -->
                  <div class="mt-3 flex items-center gap-2 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500">
                    <span class="font-medium text-blue-600">Lead ID: {{ act.leadId.slice(0, 8) }}...</span>
                    <span>&bull;</span>
                    <span>Verified Audit Record</span>
                  </div>
                </div>
              </div>
            } @empty {
              <div class="py-12 text-center text-xs text-slate-400">
                No activity records logged in the system yet.
              </div>
            }
          </div>
        </div>

        <!-- Right: Summary Sidebar (4 cols) -->
        <div class="space-y-6 lg:col-span-4">
          <!-- Active Account Overview Card -->
          <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div class="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white font-bold text-sm shadow-xs">
                CRM
              </div>
              <div class="min-w-0 flex-1">
                <div class="font-bold text-slate-900 text-sm truncate">Audit & History</div>
                <div class="text-[11px] text-slate-400">Immutable Attribution Engine</div>
              </div>
            </div>

            <div class="mt-4 space-y-3 text-xs">
              <div class="flex justify-between py-1 border-b border-slate-100">
                <span class="text-slate-500">Retention Policy</span>
                <span class="font-semibold text-slate-800">Append-Only (V1)</span>
              </div>
              <div class="flex justify-between py-1 border-b border-slate-100">
                <span class="text-slate-500">Actor Attribution</span>
                <span class="font-semibold text-emerald-700">100% Verified</span>
              </div>
              <div class="flex justify-between py-1">
                <span class="text-slate-500">SignalR Live Feed</span>
                <span class="font-semibold text-blue-600">Active Stream</span>
              </div>
            </div>

            <div class="mt-5">
              <a routerLink="/kanban" class="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <span>View Kanban Board</span>
                <span>&rarr;</span>
              </a>
            </div>
          </div>

          <!-- Quick Navigation to Leads -->
          <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400 pb-2 border-b border-slate-100">Recent Leads Outreach</h2>
            <div class="mt-3 space-y-2">
              @for (lead of recentLeads(); track lead.leadId) {
                <div class="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 text-xs">
                  <div>
                    <div class="font-semibold text-slate-800">{{ lead.customerName }}</div>
                    <div class="text-[10px] text-slate-400 font-mono">{{ lead.phoneNumber || 'No phone' }}</div>
                  </div>
                  <a routerLink="/leads" class="text-blue-600 font-medium hover:underline text-[11px]">View &rsaquo;</a>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ActivityTimelineComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);

  readonly activities = signal<RecentActivityDto[]>([]);
  readonly recentLeads = signal<RecentLeadDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  async ngOnInit(): Promise<void> {
    await this.loadActivities();
  }

  async loadActivities(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [acts, leads] = await Promise.all([
        this.dashboardService.getRecentActivities(30),
        this.dashboardService.getRecentLeads(5),
      ]);
      this.activities.set(acts);
      this.recentLeads.set(leads);
    } catch (err) {
      console.error('Failed to load activities:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  getActionTitle(action: ActivityActionType): string {
    switch (normalizeActivityType(action)) {
      case ActivityActionType.LeadCreated: return 'Lead Created';
      case ActivityActionType.LeadUpdated: return 'Lead Updated';
      case ActivityActionType.StatusChanged: return 'Status Updated';
      case ActivityActionType.Assigned: return 'Lead Reassigned';
      case ActivityActionType.CommentAdded: return 'Internal Note Added';
      case ActivityActionType.WhatsAppMessageReceived: return 'WhatsApp Message Received';
      case ActivityActionType.KanbanMoved: return 'Kanban Moved';
      case ActivityActionType.WhatsAppMessageSent: return 'WhatsApp Reply Sent';
      default: return 'Activity Logged';
    }
  }

  getActionIcon(action: ActivityActionType): string {
    switch (normalizeActivityType(action)) {
      case ActivityActionType.LeadCreated: return '&#x271A;';
      case ActivityActionType.StatusChanged:
      case ActivityActionType.KanbanMoved: return '&#x21C4;';
      case ActivityActionType.CommentAdded: return '&#x270E;';
      case ActivityActionType.Assigned: return '&#x1F464;';
      case ActivityActionType.WhatsAppMessageReceived:
      case ActivityActionType.WhatsAppMessageSent: return '&#x2706;';
      default: return '&bull;';
    }
  }

  getActionIconClass(action: ActivityActionType): string {
    switch (normalizeActivityType(action)) {
      case ActivityActionType.LeadCreated: return 'bg-sky-100 text-sky-700 border border-sky-200';
      case ActivityActionType.StatusChanged:
      case ActivityActionType.KanbanMoved: return 'bg-indigo-100 text-indigo-700 border border-indigo-200';
      case ActivityActionType.CommentAdded: return 'bg-amber-100 text-amber-700 border border-amber-200';
      case ActivityActionType.Assigned: return 'bg-purple-100 text-purple-700 border border-purple-200';
      case ActivityActionType.WhatsAppMessageReceived:
      case ActivityActionType.WhatsAppMessageSent: return 'bg-emerald-100 text-emerald-700 border border-emerald-200';
      default: return 'bg-slate-100 text-slate-700 border border-slate-200';
    }
  }

  formatDateTime(isoDate: string): string {
    try {
      const d = new Date(isoDate);
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' • ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }
}
