import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DashboardSummaryDto, RecentActivityDto, RecentLeadDto } from '../../../core/models/dashboard.models';
import { LEAD_STATUS_CONFIG, LeadStatus } from '../../../core/models/leads.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';

@Component({
  selector: 'app-employee-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Top Title and Filter -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Employee Dashboard</h1>
          <p class="text-xs text-slate-500">Your leads, follow-ups, tasks and daily performance</p>
        </div>
        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs">
            <svg class="h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>This Month</span>
            <svg class="h-3 w-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
          <button (click)="loadData()" [disabled]="isLoading()" class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
            &#x21bb; Refresh
          </button>
        </div>
      </div>

      <!-- 6 KPI Cards Grid -->
      <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <!-- My Leads -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">My Leads</span>
            <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-2xl font-bold tracking-tight text-slate-900">{{ summary()?.totalLeads ?? 0 }}</div>
          <div class="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
            <span>&uarr; +12%</span>
            <span class="text-slate-400 font-normal">vs last month</span>
          </div>
        </div>

        <!-- New Assigned -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">New Assigned</span>
            <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-2xl font-bold tracking-tight text-slate-900">{{ summary()?.newCount ?? 0 }}</div>
          <div class="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
            <span>&uarr; +50%</span>
            <span class="text-slate-400 font-normal">pace</span>
          </div>
        </div>

        <!-- Follow-ups Due Today -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Follow-ups Due Today</span>
            <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-2xl font-bold tracking-tight text-slate-900">{{ summary()?.followUpCount ?? 0 }}</div>
          <div class="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-600">
            <span>&bull; {{ summary()?.followUpCount ?? 0 }} scheduled</span>
          </div>
        </div>

        <!-- Contacted -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Contacted</span>
            <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-2xl font-bold tracking-tight text-slate-900">{{ summary()?.contactedCount ?? 0 }}</div>
          <div class="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
            <span>&uarr; +18%</span>
            <span class="text-slate-400 font-normal">active outreach</span>
          </div>
        </div>

        <!-- Converted This Month -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Converted</span>
            <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-2xl font-bold tracking-tight text-slate-900">{{ summary()?.convertedCount ?? 0 }}</div>
          <div class="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
            <span>&uarr; {{ summary()?.conversionRate ?? 0 }}% rate</span>
          </div>
        </div>

        <!-- Unread Messages -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Unread Messages</span>
            <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-2xl font-bold tracking-tight text-slate-900">{{ summary()?.totalMessages ?? 0 }}</div>
          <div class="mt-1 flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <span>WhatsApp chats</span>
          </div>
        </div>
      </div>

      <!-- Row 2: Assigned Leads, My Kanban Preview, Today's Follow-ups -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Assigned Leads Table (5 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">Assigned Leads</h2>
            </div>
            <a routerLink="/leads" class="text-xs font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

          <div class="mt-3 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-[11px] font-semibold text-slate-400 uppercase">
                  <th class="pb-2">Lead Name</th>
                  <th class="pb-2">Status</th>
                  <th class="pb-2">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (lead of recentLeads(); track lead.leadId) {
                  <tr class="hover:bg-slate-50/70 transition-colors">
                    <td class="py-2.5">
                      <div class="font-medium text-slate-900">{{ lead.customerName }}</div>
                      <div class="text-[11px] text-slate-400 font-mono">{{ lead.phoneNumber || 'No phone' }}</div>
                    </td>
                    <td class="py-2.5">
                      <span class="inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold" [ngClass]="getStatusBadgeClass(lead.status)">
                        {{ getStatusLabel(lead.status) }}
                      </span>
                    </td>
                    <td class="py-2.5">
                      <a routerLink="/leads" class="text-xs font-medium text-blue-600 hover:underline">Open</a>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3" class="py-6 text-center text-xs text-slate-400">No leads assigned yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- My Kanban Preview (4 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">My Kanban</h2>
            </div>
            <a routerLink="/kanban" class="text-xs font-semibold text-blue-600 hover:text-blue-800">Open Board &rarr;</a>
          </div>

          <div class="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
            <div class="rounded-lg bg-sky-50/80 p-2 border border-sky-100">
              <span class="text-[10px] font-bold text-sky-700 uppercase">New</span>
              <div class="text-lg font-bold text-sky-900">{{ summary()?.newCount ?? 0 }}</div>
            </div>
            <div class="rounded-lg bg-indigo-50/80 p-2 border border-indigo-100">
              <span class="text-[10px] font-bold text-indigo-700 uppercase">Interested</span>
              <div class="text-lg font-bold text-indigo-900">{{ summary()?.interestedCount ?? 0 }}</div>
            </div>
            <div class="rounded-lg bg-amber-50/80 p-2 border border-amber-100">
              <span class="text-[10px] font-bold text-amber-700 uppercase">Contacted</span>
              <div class="text-lg font-bold text-amber-900">{{ summary()?.contactedCount ?? 0 }}</div>
            </div>
            <div class="rounded-lg bg-purple-50/80 p-2 border border-purple-100">
              <span class="text-[10px] font-bold text-purple-700 uppercase">Follow-up</span>
              <div class="text-lg font-bold text-purple-900">{{ summary()?.followUpCount ?? 0 }}</div>
            </div>
          </div>

          <div class="mt-4">
            <a routerLink="/kanban" class="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-xs font-medium text-slate-600 hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-600">
              <span>+ Drag & Move on Board</span>
            </a>
          </div>
        </div>

        <!-- Today's Follow-ups Checklist (3 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">Today's Follow-ups</h2>
            </div>
            <a routerLink="/leads" class="text-xs font-semibold text-blue-600 hover:text-blue-800">View All</a>
          </div>

          <div class="mt-3 space-y-2.5">
            @for (lead of followUpLeads(); track lead.leadId) {
              <div class="flex items-start gap-2.5 rounded-lg border border-slate-100 p-2.5 hover:bg-slate-50">
                <input type="checkbox" class="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                <div class="min-w-0 flex-1 text-xs">
                  <div class="font-semibold text-slate-800 truncate">{{ lead.customerName }}</div>
                  <div class="text-[11px] text-slate-500 truncate">{{ lead.lastMessage || 'Pending contact follow-up' }}</div>
                </div>
                <span class="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">Due</span>
              </div>
            } @empty {
              <div class="py-6 text-center text-xs text-slate-400">
                <span>&#10003; All follow-ups completed today!</span>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Row 3: Activity Timeline, Comments, Quick Actions -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Activity Timeline (6 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-6">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">Activity Timeline</h2>
            </div>
            <span class="text-xs text-slate-400">Live Team Feed</span>
          </div>

          <div class="mt-4 space-y-3">
            @for (act of recentActivities(); track act.activityId) {
              <div class="flex items-start gap-3 text-xs">
                <div class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 font-bold text-[10px]">
                  &bull;
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-slate-800 font-medium">
                    <span class="font-semibold text-slate-900">{{ act.actorUserName || 'System' }}</span>
                    {{ act.oldValue ? 'updated status on' : 'performed action on' }}
                    <span class="font-semibold text-slate-900">{{ act.leadCustomerName }}</span>
                  </div>
                  <div class="text-[11px] text-slate-400">{{ formatTime(act.createdAt) }}</div>
                </div>
              </div>
            } @empty {
              <div class="py-6 text-center text-xs text-slate-400">No recent team activities.</div>
            }
          </div>
        </div>

        <!-- Quick Actions & Conversion Goals (6 cols) -->
        <div class="space-y-6 lg:col-span-6">
          <!-- Quick Actions -->
          <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div class="flex items-center gap-2 pb-3 border-b border-slate-100">
              <svg class="h-4 w-4 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">Quick Actions</h2>
            </div>

            <div class="mt-4 grid grid-cols-2 gap-3">
              <a routerLink="/leads" class="flex items-center justify-between rounded-lg bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700">
                <span>+ Add Lead</span>
                <span>&rarr;</span>
              </a>
              <a routerLink="/kanban" class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <span>Move Leads</span>
                <span>&rarr;</span>
              </a>
              <a routerLink="/leads" class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <span>Search Pipeline</span>
                <span>&rarr;</span>
              </a>
              <button (click)="navigateToExport()" class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <span>Export Leads</span>
                <span>&rarr;</span>
              </button>
            </div>
          </div>

          <!-- Goals & Conversion Performance -->
          <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 class="text-sm font-bold text-slate-900">Performance & Conversion</h2>
              <span class="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                {{ summary()?.conversionRate ?? 0 }}% Conversion Rate
              </span>
            </div>

            <div class="mt-4 space-y-3 text-xs">
              <div>
                <div class="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Contacted Leads</span>
                  <span>{{ summary()?.contactedCount ?? 0 }} / {{ summary()?.totalLeads ?? 0 }}</span>
                </div>
                <div class="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div class="h-full bg-blue-600 rounded-full" [style.width.%]="getProgress(summary()?.contactedCount, summary()?.totalLeads)"></div>
                </div>
              </div>

              <div>
                <div class="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Converted Leads</span>
                  <span>{{ summary()?.convertedCount ?? 0 }} / {{ summary()?.totalLeads ?? 0 }}</span>
                </div>
                <div class="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div class="h-full bg-emerald-500 rounded-full" [style.width.%]="getProgress(summary()?.convertedCount, summary()?.totalLeads)"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class EmployeeDashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly summary = signal<DashboardSummaryDto | null>(null);
  readonly recentLeads = signal<RecentLeadDto[]>([]);
  readonly recentActivities = signal<RecentActivityDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [sum, leads, activities] = await Promise.all([
        this.dashboardService.getSummary(true),
        this.dashboardService.getRecentLeads(6, true),
        this.dashboardService.getRecentActivities(8),
      ]);
      this.summary.set(sum);
      this.recentLeads.set(leads);
      this.recentActivities.set(activities);
    } catch (err) {
      console.error('Failed to load employee dashboard data:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  followUpLeads(): RecentLeadDto[] {
    return this.recentLeads().filter((l) => l.status === LeadStatus.FollowUp);
  }

  getStatusLabel(status: LeadStatus): string {
    return LEAD_STATUS_CONFIG[status]?.label ?? 'Unknown';
  }

  getStatusBadgeClass(status: LeadStatus): string {
    switch (status) {
      case LeadStatus.New:
        return 'bg-sky-100 text-sky-700';
      case LeadStatus.Interested:
        return 'bg-indigo-100 text-indigo-700';
      case LeadStatus.Contacted:
        return 'bg-amber-100 text-amber-700';
      case LeadStatus.FollowUp:
        return 'bg-purple-100 text-purple-700';
      case LeadStatus.Converted:
        return 'bg-emerald-100 text-emerald-700';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  }

  getProgress(count: number | undefined, total: number | undefined): number {
    if (!count || !total || total === 0) return 0;
    return Math.min(100, Math.round((count / total) * 100));
  }

  formatTime(isoDate: string): string {
    try {
      const date = new Date(isoDate);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  navigateToExport(): void {
    void this.router.navigate(['/leads']);
  }
}
