import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  DashboardSummaryDto,
  EmployeePerformanceDto,
  RecentActivityDto,
  RecentLeadDto,
} from '../../../core/models/dashboard.models';
import {
  ExportScope,
  getActivityLabel,
  getLeadStatusBadgeClass,
  getLeadStatusLabel,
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
  leads: 'recent leads',
  activity: 'activity timeline',
  team: 'team performance',
  notes: 'team notes',
};

/**
 * Company Admin dashboard. Every number, name and date shown here comes from the API:
 * /dashboard/summary, /dashboard/recent-leads, /dashboard/recent-activities,
 * /dashboard/employee-performance and /comments/recent.
 */
@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-4">
      <!-- Header -->
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-slate-900">Company Admin Dashboard</h1>
          <p class="text-xs text-slate-500">
            {{ auth.currentUser()?.companyName }} &middot; {{ today | date: 'EEEE, MMM d, y' }}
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

      <!-- KPI row -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        @for (kpi of kpis(); track kpi.label) {
          <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div class="truncate text-[10px] font-medium text-slate-500">{{ kpi.label }}</div>
            <div class="text-lg font-extrabold leading-tight tracking-tight text-slate-900">{{ kpi.value }}</div>
            <div class="mt-0.5 truncate text-[10px] text-slate-400">{{ kpi.hint }}</div>
          </div>
        }
      </div>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- Recent leads -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-6">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Recent Leads</h2>
            <a routerLink="/leads" class="text-[11px] font-semibold text-blue-600 hover:underline">View all</a>
          </div>
          @if (recentLeads().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ isLoading() ? 'Loading…' : failed().has('leads') ? 'Recent leads could not be loaded.' : 'No leads yet. Add one or connect WhatsApp.' }}</p>
          } @else {
            <table class="mt-2 w-full text-left text-[11px]">
              <thead class="text-slate-400">
                <tr>
                  <th class="py-1 font-medium">Customer</th>
                  <th class="py-1 font-medium">Status</th>
                  <th class="py-1 font-medium">Assigned</th>
                  <th class="py-1 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                @for (lead of recentLeads(); track lead.leadId) {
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
                    <td class="max-w-[110px] truncate text-slate-600">{{ lead.assignedToUserName || 'Unassigned' }}</td>
                    <td class="text-slate-500">{{ relative(lead.createdAt) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <!-- Pipeline -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Pipeline</h2>
            <a routerLink="/kanban" class="text-[11px] font-semibold text-blue-600 hover:underline">Open Kanban</a>
          </div>
          <div class="mt-3 space-y-2.5">
            @for (row of pipeline(); track row.status) {
              <div>
                <div class="flex justify-between text-[11px]">
                  <span class="font-medium text-slate-600">{{ row.label }}</span>
                  <span class="font-bold text-slate-800">{{ row.count }} <span class="font-normal text-slate-400">({{ row.percent }}%)</span></span>
                </div>
                <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div class="h-full rounded-full" [ngClass]="row.barClass" [style.width.%]="row.percent"></div>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Latest WhatsApp messages (from leads' last message) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Latest Messages</h2>
          </div>
          @if (latestMessages().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ failed().has('leads') ? 'Messages could not be loaded.' : 'No customer messages yet.' }}</p>
          } @else {
            <ul class="mt-2 divide-y divide-slate-50">
              @for (lead of latestMessages(); track lead.leadId) {
                <li class="py-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="truncate text-[11px] font-semibold text-slate-900">{{ lead.customerName }}</span>
                    <span class="shrink-0 text-[10px] text-slate-400">{{ relative(lead.lastMessageAt) }}</span>
                  </div>
                  <p class="truncate text-[11px] text-slate-500">{{ lead.lastMessage }}</p>
                </li>
              }
            </ul>
          }
        </div>

        <!-- Activity timeline -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Activity Timeline</h2>
            <a routerLink="/activities" class="text-[11px] font-semibold text-blue-600 hover:underline">View all</a>
          </div>
          @if (recentActivities().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ failed().has('activity') ? 'Activity could not be loaded.' : 'No activity recorded yet.' }}</p>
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

        <!-- Team notes -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Team Notes</h2>
            <a routerLink="/comments" class="text-[11px] font-semibold text-blue-600 hover:underline">View all</a>
          </div>
          @if (recentNotes().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ failed().has('notes') ? 'Notes could not be loaded.' : 'No internal notes yet.' }}</p>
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

        <!-- Employee performance -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Team Performance</h2>
            <a routerLink="/employees" class="text-[11px] font-semibold text-blue-600 hover:underline">Manage</a>
          </div>
          @if (employeePerformance().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ failed().has('team') ? 'Team performance could not be loaded.' : 'No active team members.' }}</p>
          } @else {
            <table class="mt-2 w-full text-left text-[11px]">
              <thead class="text-slate-400">
                <tr><th class="py-1 font-medium">Member</th><th class="py-1 text-right font-medium">Leads</th><th class="py-1 text-right font-medium">Won</th></tr>
              </thead>
              <tbody>
                @for (emp of employeePerformance(); track emp.userId) {
                  <tr class="border-t border-slate-50">
                    <td class="max-w-[110px] truncate py-1.5 font-medium text-slate-800">{{ emp.fullName }}</td>
                    <td class="text-right text-slate-700">{{ emp.leadsCount }}</td>
                    <td class="text-right text-slate-700">{{ emp.convertedCount }} <span class="text-slate-400">({{ emp.conversionRate }}%)</span></td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <!-- Quick actions -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-2">
          <h2 class="border-b border-slate-100 pb-2 text-xs font-bold text-slate-900">Quick Actions</h2>
          <div class="mt-3 flex flex-col gap-2">
            <button (click)="navigate('/leads')" class="rounded-lg bg-blue-600 px-3 py-2 text-left text-xs font-semibold text-white hover:bg-blue-700">+ Add Lead</button>
            <button (click)="navigate('/employees')" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50">Add Employee</button>
            <button (click)="exportExcel()" [disabled]="isExporting()" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              {{ isExporting() ? 'Exporting…' : 'Export Excel' }}
            </button>
            <button (click)="navigate('/settings/whatsapp')" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50">Configure WhatsApp</button>
            @if (exportMessage()) {
              <p class="text-[10px] text-slate-500">{{ exportMessage() }}</p>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class CompanyAdminDashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly leadsService = inject(LeadsService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly today = new Date();
  readonly summary = signal<DashboardSummaryDto | null>(null);
  readonly recentLeads = signal<RecentLeadDto[]>([]);
  readonly recentActivities = signal<RecentActivityDto[]>([]);
  readonly employeePerformance = signal<EmployeePerformanceDto[]>([]);
  readonly recentNotes = signal<RecentCommentDto[]>([]);
  readonly isLoading = signal(false);
  readonly isExporting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** Sections whose last load failed; each keeps showing its previous data. */
  readonly failed = signal<ReadonlySet<string>>(new Set());
  readonly exportMessage = signal<string | null>(null);

  readonly kpis = computed(() => {
    const s = this.summary();
    return [
      { label: 'Total Leads', value: kpiValue(!!s, s?.totalLeads), hint: `${s?.leadsCreatedThisWeek ?? 0} this week` },
      { label: 'New', value: kpiValue(!!s, s?.newCount), hint: `${s?.leadsCreatedToday ?? 0} today` },
      { label: 'Interested', value: kpiValue(!!s, s?.interestedCount), hint: 'In pipeline' },
      { label: 'Contacted', value: kpiValue(!!s, s?.contactedCount), hint: 'In pipeline' },
      { label: 'Follow-up', value: kpiValue(!!s, s?.followUpCount), hint: 'Needs action' },
      { label: 'Converted', value: kpiValue(!!s, s?.convertedCount), hint: `${s?.conversionRate ?? 0}% conversion` },
      { label: 'Unassigned', value: kpiValue(!!s, s?.unassignedLeadsCount), hint: 'Awaiting owner' },
      { label: 'WhatsApp Messages', value: kpiValue(!!s, s?.totalMessages), hint: 'All conversations' },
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

  readonly latestMessages = computed(() =>
    this.recentLeads()
      .filter((l) => l.lastMessage && l.lastMessageAt)
      .sort((a, b) => new Date(b.lastMessageAt!).getTime() - new Date(a.lastMessageAt!).getTime())
      .slice(0, 5),
  );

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
      const [sum, leads, acts, perf, notes] = await Promise.allSettled([
        this.dashboardService.getSummary(),
        this.dashboardService.getRecentLeads(8),
        this.dashboardService.getRecentActivities(8),
        this.dashboardService.getEmployeePerformance(),
        this.leadsService.getRecentComments(4),
      ]);
      if (sum.status === 'fulfilled') this.summary.set(sum.value);
      if (leads.status === 'fulfilled') this.recentLeads.set(leads.value);
      if (acts.status === 'fulfilled') this.recentActivities.set(acts.value);
      if (perf.status === 'fulfilled') this.employeePerformance.set(perf.value);
      if (notes.status === 'fulfilled') this.recentNotes.set(notes.value);

      const failed = failedSections({ summary: sum, leads, activity: acts, team: perf, notes });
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

  async exportExcel(): Promise<void> {
    this.isExporting.set(true);
    this.exportMessage.set(null);
    try {
      const saved = await this.leadsService.exportAndSave({ scope: ExportScope.All });
      this.exportMessage.set(saved ? 'Export saved.' : 'Export cancelled.');
    } catch {
      this.exportMessage.set('Export failed. Please try again.');
    } finally {
      this.isExporting.set(false);
    }
  }
}
