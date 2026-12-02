import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DashboardSummaryDto, RecentActivityDto, RecentLeadDto } from '../../../core/models/dashboard.models';
import {
  getActivityLabel,
  getLeadStatusBadgeClass,
  getLeadStatusLabel,
  LeadDto,
  LeadStatus,
  RecentCommentDto,
} from '../../../core/models/leads.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { LeadsService } from '../../../core/services/leads.service';
import {
  avatarColor,
  buildPipeline,
  failedSections,
  failedSectionsMessage,
  formatRelative,
  initials,
  kpiValue,
} from '../dashboard-widgets';

const SECTION_LABELS: Record<string, string> = {
  summary: 'lead totals',
  leads: 'my leads',
  activity: 'activity',
  notes: 'notes',
  followUps: 'follow-ups',
};

/**
 * Employee dashboard. The API scopes every query to leads assigned to the signed-in employee
 * (server-side), so all figures here are "my" figures. No placeholder content is rendered.
 */
@Component({
  selector: 'app-employee-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-slate-900">My Dashboard</h1>
          <p class="text-xs text-slate-500">
            Welcome back, {{ auth.currentUser()?.fullName }} &middot; {{ today | date: 'EEEE, MMM d, y' }}
          </p>
        </div>
        <button
          (click)="loadData()"
          [disabled]="isLoading()"
          class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50"
        >
          {{ isLoading() ? 'Refreshing…' : 'Refresh' }}
        </button>
      </div>

      @if (errorMessage()) {
        <div class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">{{ errorMessage() }}</div>
      }

      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        @for (kpi of kpis(); track kpi.label) {
          <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div class="truncate text-[10px] font-medium text-slate-500">{{ kpi.label }}</div>
            <div class="text-lg font-extrabold leading-tight tracking-tight text-slate-900">{{ kpi.value }}</div>
            <div class="mt-0.5 truncate text-[10px] text-slate-400">{{ kpi.hint }}</div>
          </div>
        }
      </div>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- My leads -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-6">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">My Assigned Leads</h2>
            <a routerLink="/leads" class="text-[11px] font-semibold text-blue-600 hover:underline">View all</a>
          </div>
          @if (myLeads().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ isLoading() ? 'Loading…' : failed().has('leads') ? 'Your leads could not be loaded.' : 'No leads are assigned to you yet.' }}</p>
          } @else {
            <table class="mt-2 w-full text-left text-[11px]">
              <thead class="text-slate-400">
                <tr>
                  <th class="py-1 font-medium">Customer</th>
                  <th class="py-1 font-medium">Status</th>
                  <th class="py-1 font-medium">Last message</th>
                  <th class="py-1 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                @for (lead of myLeads(); track lead.leadId) {
                  <tr class="border-t border-slate-50">
                    <td class="py-1.5">
                      <div class="flex items-center gap-2">
                        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white" [ngClass]="avatarColor(lead.customerName)">
                          {{ initials(lead.customerName) }}
                        </span>
                        <div class="min-w-0">
                          <div class="max-w-[140px] truncate font-semibold text-slate-900">{{ lead.customerName }}</div>
                          <div class="text-[10px] text-slate-400">{{ lead.phoneNumber || 'No phone' }}</div>
                        </div>
                      </div>
                    </td>
                    <td><span class="rounded-full border px-2 py-0.5 text-[10px] font-semibold" [ngClass]="statusBadge(lead.status)">{{ statusLabel(lead.status) }}</span></td>
                    <td class="max-w-[140px] truncate text-slate-500">{{ lead.lastMessage || '—' }}</td>
                    <td class="text-slate-500">{{ relative(lead.createdAt) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <!-- My pipeline -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">My Pipeline</h2>
            <a routerLink="/kanban" class="text-[11px] font-semibold text-blue-600 hover:underline">Open Kanban</a>
          </div>
          <div class="mt-3 space-y-2.5">
            @for (row of pipeline(); track row.status) {
              <div>
                <div class="flex justify-between text-[11px]">
                  <span class="font-medium text-slate-600">{{ row.label }}</span>
                  <span class="font-bold text-slate-800">{{ row.count }}</span>
                </div>
                <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div class="h-full rounded-full" [ngClass]="row.barClass" [style.width.%]="row.percent"></div>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Follow-up queue: my leads currently in Follow-up -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Follow-up Queue</h2>
            <span class="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700">{{ summary()?.followUpCount ?? 0 }}</span>
          </div>
          @if (followUps().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ failed().has('followUps') ? 'Follow-ups could not be loaded.' : 'Nothing waiting for follow-up.' }}</p>
          } @else {
            <ul class="mt-2 divide-y divide-slate-50">
              @for (lead of followUps(); track lead.id) {
                <li class="py-2 text-[11px]">
                  <div class="flex justify-between gap-2">
                    <span class="truncate font-semibold text-slate-900">{{ lead.customerName }}</span>
                    <span class="shrink-0 text-[10px] text-slate-400">{{ relative(lead.lastMessageAt || lead.updatedAt || lead.createdAt) }}</span>
                  </div>
                  <p class="truncate text-slate-500">{{ lead.lastMessage || lead.phoneNumber || 'No messages yet' }}</p>
                </li>
              }
            </ul>
          }
        </div>

        <!-- Activity -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-5">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Recent Activity on My Leads</h2>
            <a routerLink="/activities" class="text-[11px] font-semibold text-blue-600 hover:underline">View all</a>
          </div>
          @if (recentActivities().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ failed().has('activity') ? 'Activity could not be loaded.' : 'No activity yet.' }}</p>
          } @else {
            <ul class="mt-2 space-y-2">
              @for (act of recentActivities(); track act.activityId) {
                <li class="text-[11px]">
                  <div class="flex justify-between gap-2">
                    <span class="font-semibold text-slate-800">{{ activityLabel(act.actionType) }}</span>
                    <span class="shrink-0 text-[10px] text-slate-400">{{ relative(act.createdAt) }}</span>
                  </div>
                  <div class="truncate text-[10px] text-slate-500">
                    {{ act.leadCustomerName }} &middot; {{ act.actorUserName || 'System' }}
                    @if (act.newValue) { &middot; {{ act.newValue }} }
                  </div>
                </li>
              }
            </ul>
          }
        </div>

        <!-- Notes -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Notes on My Leads</h2>
            <a routerLink="/comments" class="text-[11px] font-semibold text-blue-600 hover:underline">View all</a>
          </div>
          @if (recentNotes().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ failed().has('notes') ? 'Notes could not be loaded.' : 'No notes yet.' }}</p>
          } @else {
            <ul class="mt-2 space-y-2.5">
              @for (note of recentNotes(); track note.commentId) {
                <li class="text-[11px]">
                  <div class="flex justify-between gap-2">
                    <span class="font-semibold text-slate-800">{{ note.authorUserName }}</span>
                    <span class="shrink-0 text-[10px] text-slate-400">{{ relative(note.createdAt) }}</span>
                  </div>
                  <div class="text-[10px] text-blue-600">{{ note.leadCustomerName }}</div>
                  <p class="line-clamp-2 text-slate-600">{{ note.body }}</p>
                </li>
              }
            </ul>
          }
        </div>

        <!-- Quick actions (only things an Employee is allowed to do) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <h2 class="border-b border-slate-100 pb-2 text-xs font-bold text-slate-900">Quick Actions</h2>
          <div class="mt-3 flex flex-col gap-2">
            <button (click)="navigate('/leads')" class="rounded-lg bg-blue-600 px-3 py-2 text-left text-xs font-semibold text-white hover:bg-blue-700">+ Add Lead</button>
            <button (click)="navigate('/comments')" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50">Add Note</button>
            <button (click)="navigate('/kanban')" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50">Move Lead on Kanban</button>
            <button (click)="navigate('/leads')" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50">View My Leads</button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class EmployeeDashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly leadsService = inject(LeadsService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly today = new Date();
  readonly summary = signal<DashboardSummaryDto | null>(null);
  readonly myLeads = signal<RecentLeadDto[]>([]);
  readonly recentActivities = signal<RecentActivityDto[]>([]);
  readonly recentNotes = signal<RecentCommentDto[]>([]);
  readonly followUps = signal<LeadDto[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** Sections whose last load failed; each keeps showing its previous data. */
  readonly failed = signal<ReadonlySet<string>>(new Set());

  readonly kpis = computed(() => {
    const s = this.summary();
    return [
      { label: 'My Leads', value: kpiValue(!!s, s?.totalLeads), hint: `${s?.leadsCreatedThisWeek ?? 0} new this week` },
      { label: 'New', value: kpiValue(!!s, s?.newCount), hint: `${s?.leadsCreatedToday ?? 0} today` },
      { label: 'Follow-up', value: kpiValue(!!s, s?.followUpCount), hint: 'Waiting on me' },
      { label: 'Contacted', value: kpiValue(!!s, s?.contactedCount), hint: 'In progress' },
      { label: 'Converted', value: kpiValue(!!s, s?.convertedCount), hint: `${s?.conversionRate ?? 0}% conversion` },
      { label: 'WhatsApp Messages', value: kpiValue(!!s, s?.totalMessages), hint: 'On my leads' },
    ];
  });

  readonly pipeline = computed(() => {
    const s = this.summary();
    return buildPipeline({
      [LeadStatus.New]: s?.newCount,
      [LeadStatus.Interested]: s?.interestedCount,
      [LeadStatus.Contacted]: s?.contactedCount,
      [LeadStatus.FollowUp]: s?.followUpCount,
      [LeadStatus.Converted]: s?.convertedCount,
      [LeadStatus.NotInterested]: s?.notInterestedCount,
    });
  });

  readonly initials = initials;
  readonly avatarColor = avatarColor;

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      // Each section loads on its own: one failing endpoint must not blank the whole dashboard.
      const [sum, leads, acts, notes, followUps] = await Promise.allSettled([
        this.dashboardService.getSummary(true),
        this.dashboardService.getRecentLeads(8, true),
        this.dashboardService.getRecentActivities(8),
        this.leadsService.getRecentComments(4),
        this.leadsService.getLeads({ status: LeadStatus.FollowUp, pageNumber: 1, pageSize: 5, sortBy: 'lastMessageAt', sortDescending: true }),
      ]);
      if (sum.status === 'fulfilled') this.summary.set(sum.value);
      if (leads.status === 'fulfilled') this.myLeads.set(leads.value);
      if (acts.status === 'fulfilled') this.recentActivities.set(acts.value);
      if (notes.status === 'fulfilled') this.recentNotes.set(notes.value);
      if (followUps.status === 'fulfilled') this.followUps.set(followUps.value.items);

      const failed = failedSections({ summary: sum, leads, activity: acts, notes, followUps });
      this.failed.set(failed);
      this.errorMessage.set(failedSectionsMessage(failed, SECTION_LABELS));
    } finally {
      this.isLoading.set(false);
    }
  }

  statusLabel(status: unknown): string {
    return getLeadStatusLabel(status);
  }

  statusBadge(status: unknown): string {
    return getLeadStatusBadgeClass(status);
  }

  activityLabel(type: unknown): string {
    return getActivityLabel(type);
  }

  relative(iso: string | null | undefined): string {
    return formatRelative(iso);
  }

  navigate(path: string): void {
    void this.router.navigateByUrl(path);
  }
}
