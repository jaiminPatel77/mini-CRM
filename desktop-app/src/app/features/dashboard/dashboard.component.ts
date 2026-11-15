import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { DashboardSummaryDto, RecentActivityDto, RecentLeadDto } from '../../core/models/dashboard.models';
import {
  ActivityActionType,
  LEAD_STATUS_CONFIG,
  LeadDto,
  LeadSource,
  LeadStatus,
} from '../../core/models/leads.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';
import { LeadDetailDrawerComponent } from '../leads/lead-detail-drawer.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, LeadDetailDrawerComponent],
  template: `
    <div class="dashboard-page">
      <!-- Dashboard Header -->
      <div class="dashboard-header">
        <div class="header-title-group">
          <h1>Business Dashboard</h1>
          <p>Real-time overview of WhatsApp enquiries, lead pipeline, and team actions.</p>
        </div>
        <button class="refresh-btn" (click)="loadData()" [disabled]="isLoading()">
          <span>&#x21bb;</span>
          <span>{{ isLoading() ? 'Refreshing...' : 'Refresh' }}</span>
        </button>
      </div>

      @if (errorMessage()) {
        <div class="p-4 mb-4 text-sm text-red-700 bg-red-100 rounded-lg" role="alert">
          {{ errorMessage() }}
        </div>
      }

      <!-- Top KPI Cards Grid -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Total Leads</span>
          <span class="kpi-value">{{ summary()?.totalLeads ?? 0 }}</span>
          <span class="kpi-sub">
            {{ summary()?.leadsCreatedToday ?? 0 }} new today • {{ summary()?.leadsCreatedThisWeek ?? 0 }} this week
          </span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Conversion Rate</span>
          <span class="kpi-value text-emerald-600">{{ summary()?.conversionRate ?? 0 }}%</span>
          <span class="kpi-sub">{{ summary()?.convertedCount ?? 0 }} converted leads</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Total Inbound Messages</span>
          <span class="kpi-value text-sky-600">{{ summary()?.totalMessages ?? 0 }}</span>
          <span class="kpi-sub">WhatsApp business chats</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Unassigned Leads</span>
          <span class="kpi-value" [class.text-amber-600]="(summary()?.unassignedLeadsCount ?? 0) > 0">
            {{ summary()?.unassignedLeadsCount ?? 0 }}
          </span>
          <span class="kpi-sub">Needs employee assignment</span>
        </div>
      </div>

      <!-- 6-Status Breakdown Row -->
      <div class="status-grid">
        <div class="status-card border-new">
          <div class="status-card-header text-sky-700">New</div>
          <div class="status-card-count">{{ summary()?.newCount ?? 0 }}</div>
        </div>
        <div class="status-card border-interested">
          <div class="status-card-header text-indigo-700">Interested</div>
          <div class="status-card-count">{{ summary()?.interestedCount ?? 0 }}</div>
        </div>
        <div class="status-card border-contacted">
          <div class="status-card-header text-amber-700">Contacted</div>
          <div class="status-card-count">{{ summary()?.contactedCount ?? 0 }}</div>
        </div>
        <div class="status-card border-followup">
          <div class="status-card-header text-purple-700">Follow-up</div>
          <div class="status-card-count">{{ summary()?.followUpCount ?? 0 }}</div>
        </div>
        <div class="status-card border-converted">
          <div class="status-card-header text-emerald-700">Converted</div>
          <div class="status-card-count">{{ summary()?.convertedCount ?? 0 }}</div>
        </div>
        <div class="status-card border-notinterested">
          <div class="status-card-header text-slate-600">Not Interested</div>
          <div class="status-card-count">{{ summary()?.notInterestedCount ?? 0 }}</div>
        </div>
      </div>

      <!-- Two-Column Section: Recent Leads & Live Activity Feed -->
      <div class="dashboard-columns">
        <!-- Recent Leads List -->
        <div class="section-card">
          <div class="section-header">
            <h2>Recent Enquiries</h2>
            <a routerLink="/leads" class="text-xs font-semibold text-blue-600 hover:underline">View All &rarr;</a>
          </div>

          @if (recentLeads().length === 0) {
            <div class="empty-feed">No recent leads found.</div>
          } @else {
            <table class="recent-leads-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Assigned</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                @for (lead of recentLeads(); track lead.leadId) {
                  <tr class="lead-row" (click)="openLeadDrawer(lead.leadId)">
                    <td>
                      <div class="lead-name">{{ lead.customerName }}</div>
                      <div class="lead-phone">{{ lead.phoneNumber ?? 'No phone' }}</div>
                    </td>
                    <td>
                      <span class="badge" [ngClass]="getStatusConfig(lead.status).badgeClass">
                        {{ getStatusConfig(lead.status).label }}
                      </span>
                    </td>
                    <td>
                      <span class="text-slate-600 text-xs">{{ lead.assignedToUserName ?? 'Unassigned' }}</span>
                    </td>
                    <td>
                      <span class="text-slate-500 text-xs">{{ lead.createdAt | date: 'shortDate' }}</span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <!-- Live Activity Stream -->
        <div class="section-card">
          <div class="section-header">
            <h2>Live Team Activity</h2>
          </div>

          @if (recentActivities().length === 0) {
            <div class="empty-feed">No activity recorded yet.</div>
          } @else {
            <div class="activity-feed">
              @for (act of recentActivities(); track act.activityId) {
                <div class="activity-item">
                  <div class="activity-dot"></div>
                  <div class="activity-content">
                    <div class="activity-title">
                      <span class="activity-lead">{{ act.leadCustomerName }}</span>
                      — {{ getActionLabel(act.actionType) }}
                    </div>
                    <div class="activity-meta">
                      by <strong>{{ act.actorUserName ?? 'System' }}</strong> •
                      {{ act.createdAt | date: 'shortTime' }}
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>

      <!-- Lead Detail Drawer (Opens on clicking recent lead) -->
      @if (selectedLead()) {
        <app-lead-detail-drawer
          [lead]="selectedLead()!"
          (closed)="selectedLead.set(null)"
          (leadUpdated)="onLeadUpdated($event)"
        ></app-lead-detail-drawer>
      }
    </div>
  `,
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly dashboardService = inject(DashboardService);
  private readonly leadsService = inject(LeadsService);
  private readonly signalR = inject(SignalRService);

  readonly summary = signal<DashboardSummaryDto | null>(null);
  readonly recentLeads = signal<RecentLeadDto[]>([]);
  readonly recentActivities = signal<RecentActivityDto[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly selectedLead = signal<LeadDto | null>(null);

  private readonly subs: Subscription[] = [];

  ngOnInit(): void {
    void this.loadData();

    // Live SignalR listeners
    this.subs.push(
      this.signalR.leadCreated$.subscribe((lead) => {
        // Prepend to recent leads
        const current = this.recentLeads();
        const newRecent: RecentLeadDto = {
          leadId: lead.id,
          customerName: lead.customerName,
          phoneNumber: lead.phoneNumber,
          status: lead.status,
          source: lead.source,
          assignedToUserName: lead.assignedToUserName,
          lastMessage: lead.lastMessage,
          createdAt: lead.createdAt,
          lastMessageAt: lead.lastMessageAt,
        };
        this.recentLeads.set([newRecent, ...current.slice(0, 9)]);

        // Increment summary counts
        const s = this.summary();
        if (s) {
          this.summary.set({
            ...s,
            totalLeads: s.totalLeads + 1,
            newCount: s.newCount + 1,
            leadsCreatedToday: s.leadsCreatedToday + 1,
            leadsCreatedThisWeek: s.leadsCreatedThisWeek + 1,
          });
        }
      }),
    );

    this.subs.push(
      this.signalR.leadStatusChanged$.subscribe((evt) => {
        // Update recent lead status if present
        const current = this.recentLeads();
        const updated = current.map((l) => (l.leadId === evt.leadId ? { ...l, status: evt.newStatus } : l));
        this.recentLeads.set(updated);
        void this.loadSummary();
      }),
    );

    this.subs.push(
      this.signalR.leadActivityAdded$.subscribe((act) => {
        const current = this.recentActivities();
        const newAct: RecentActivityDto = {
          activityId: act.activityId,
          leadId: act.leadId,
          leadCustomerName: 'Lead ' + act.leadId.substring(0, 6),
          actionType: act.actionType,
          actorUserName: act.actorUserName,
          oldValue: act.oldValue,
          newValue: act.newValue,
          createdAt: act.createdAt,
        };
        this.recentActivities.set([newAct, ...current.slice(0, 14)]);
      }),
    );

    this.subs.push(
      this.signalR.reconnected$.subscribe(() => {
        void this.loadData();
      }),
    );
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const [sum, leads, acts] = await Promise.all([
        this.dashboardService.getSummary(),
        this.dashboardService.getRecentLeads(10),
        this.dashboardService.getRecentActivities(15),
      ]);
      this.summary.set(sum);
      this.recentLeads.set(leads);
      this.recentActivities.set(acts);
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'Failed to load dashboard metrics.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async loadSummary(): Promise<void> {
    try {
      const sum = await this.dashboardService.getSummary();
      this.summary.set(sum);
    } catch {
      // Keep existing summary if background reload fails
    }
  }

  async openLeadDrawer(leadId: string): Promise<void> {
    try {
      const lead = await this.leadsService.getLeadById(leadId);
      this.selectedLead.set(lead);
    } catch (err) {
      console.error('Failed to open lead drawer:', err);
    }
  }

  onLeadUpdated(updated: LeadDto): void {
    const current = this.recentLeads();
    this.recentLeads.set(
      current.map((l) =>
        l.leadId === updated.id
          ? {
              ...l,
              customerName: updated.customerName,
              phoneNumber: updated.phoneNumber,
              status: updated.status,
            }
          : l,
      ),
    );
  }

  getStatusConfig(status: LeadStatus) {
    return LEAD_STATUS_CONFIG[status] ?? LEAD_STATUS_CONFIG[LeadStatus.New];
  }

  getActionLabel(action: ActivityActionType): string {
    switch (action) {
      case ActivityActionType.LeadCreated:
        return 'Created Lead';
      case ActivityActionType.StatusChanged:
        return 'Changed Status';
      case ActivityActionType.LeadUpdated:
        return 'Updated Details';
      case ActivityActionType.Assigned:
        return 'Assigned Lead';
      case ActivityActionType.CommentAdded:
        return 'Added Note';
      case ActivityActionType.WhatsAppMessageReceived:
        return 'Received WhatsApp Message';
      case ActivityActionType.KanbanMoved:
        return 'Moved Kanban Card';
      default:
        return 'Logged Action';
    }
  }
}

