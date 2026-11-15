import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  DashboardSummaryDto,
  EmployeePerformanceDto,
  RecentActivityDto,
  RecentLeadDto,
} from '../../../core/models/dashboard.models';
import { ExportScope, LEAD_STATUS_CONFIG, LeadStatus } from '../../../core/models/leads.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { LeadsService } from '../../../core/services/leads.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Title & Time Filter -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Company Admin Dashboard</h1>
          <p class="text-xs text-slate-500">Overview of leads, team activity, and business performance</p>
        </div>
        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs">
            <svg class="h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>Last 30 Days</span>
            <svg class="h-3 w-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
          <button (click)="loadData()" [disabled]="isLoading()" class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
            &#x21bb; Refresh
          </button>
        </div>
      </div>

      <!-- 7 KPI Cards Grid: Total Leads + 6 V1 Status Stages -->
      <div class="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:grid-cols-7">
        <!-- Total Leads -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Total Leads</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-slate-900">{{ summary()?.totalLeads ?? 0 }}</div>
          <div class="mt-1 text-[11px] font-medium text-emerald-600">&uarr; +12% <span class="text-slate-400 font-normal">prior</span></div>
        </div>

        <!-- New -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">New</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-sky-950">{{ summary()?.newCount ?? 0 }}</div>
          <div class="mt-1 text-[11px] font-medium text-emerald-600">&uarr; +18%</div>
        </div>

        <!-- Interested -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Interested</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-indigo-950">{{ summary()?.interestedCount ?? 0 }}</div>
          <div class="mt-1 text-[11px] font-medium text-emerald-600">&uarr; +9%</div>
        </div>

        <!-- Contacted -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Contacted</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-amber-950">{{ summary()?.contactedCount ?? 0 }}</div>
          <div class="mt-1 text-[11px] font-medium text-emerald-600">&uarr; +14%</div>
        </div>

        <!-- Follow-up -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Follow-up</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-purple-950">{{ summary()?.followUpCount ?? 0 }}</div>
          <div class="mt-1 text-[11px] font-medium text-rose-600">&bull; {{ summary()?.followUpCount ?? 0 }} active</div>
        </div>

        <!-- Converted -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Converted</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-emerald-950">{{ summary()?.convertedCount ?? 0 }}</div>
          <div class="mt-1 text-[11px] font-medium text-emerald-600">&uarr; +22%</div>
        </div>

        <!-- Not Interested -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">Not Interested</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-slate-900">{{ summary()?.notInterestedCount ?? 0 }}</div>
          <div class="mt-1 text-[11px] font-medium text-slate-400">closed</div>
        </div>
      </div>

      <!-- Row 2: Recent Leads, Kanban Preview, Latest Messages -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Recent Leads (5 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">Recent Leads</h2>
            </div>
            <a routerLink="/leads" class="text-xs font-semibold text-blue-600 hover:text-blue-800">View All Leads &rarr;</a>
          </div>

          <div class="mt-3 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-[11px] font-semibold text-slate-400 uppercase">
                  <th class="pb-2">Lead Name</th>
                  <th class="pb-2">Status</th>
                  <th class="pb-2">Assigned</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (lead of recentLeads(); track lead.leadId) {
                  <tr class="hover:bg-slate-50/70 transition-colors">
                    <td class="py-2.5">
                      <div class="font-medium text-slate-900">{{ lead.customerName }}</div>
                      <div class="text-[11px] text-slate-400 font-mono">{{ lead.phoneNumber || 'WhatsApp Enquirer' }}</div>
                    </td>
                    <td class="py-2.5">
                      <span class="inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold" [ngClass]="getStatusBadgeClass(lead.status)">
                        {{ getStatusLabel(lead.status) }}
                      </span>
                    </td>
                    <td class="py-2.5 text-slate-600 text-[11px]">
                      {{ lead.assignedToUserName || 'Unassigned' }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3" class="py-6 text-center text-xs text-slate-400">No leads recorded yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Kanban Preview (4 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">Kanban Preview</h2>
            </div>
            <a routerLink="/kanban" class="text-xs font-semibold text-blue-600 hover:text-blue-800">Open Board &rarr;</a>
          </div>

          <div class="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
            <div class="rounded-lg bg-sky-50/80 p-2.5 border border-sky-100">
              <span class="text-[10px] font-bold text-sky-700 uppercase">New</span>
              <div class="text-lg font-bold text-sky-900">{{ summary()?.newCount ?? 0 }}</div>
            </div>
            <div class="rounded-lg bg-indigo-50/80 p-2.5 border border-indigo-100">
              <span class="text-[10px] font-bold text-indigo-700 uppercase">Interested</span>
              <div class="text-lg font-bold text-indigo-900">{{ summary()?.interestedCount ?? 0 }}</div>
            </div>
            <div class="rounded-lg bg-amber-50/80 p-2.5 border border-amber-100">
              <span class="text-[10px] font-bold text-amber-700 uppercase">Contacted</span>
              <div class="text-lg font-bold text-amber-900">{{ summary()?.contactedCount ?? 0 }}</div>
            </div>
            <div class="rounded-lg bg-purple-50/80 p-2.5 border border-purple-100">
              <span class="text-[10px] font-bold text-purple-700 uppercase">Follow-up</span>
              <div class="text-lg font-bold text-purple-900">{{ summary()?.followUpCount ?? 0 }}</div>
            </div>
          </div>

          <div class="mt-4">
            <a routerLink="/kanban" class="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors">
              <span>View Full 6-Stage Pipeline</span>
              <span>&rarr;</span>
            </a>
          </div>
        </div>

        <!-- Latest Messages / WhatsApp preview (3 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">WhatsApp Messages</h2>
            </div>
            <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Active</span>
          </div>

          <div class="mt-3 space-y-2.5">
            @for (lead of messageLeads(); track lead.leadId) {
              <div class="flex items-start gap-2.5 rounded-lg border border-slate-100 p-2 hover:bg-slate-50">
                <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">
                  WA
                </div>
                <div class="min-w-0 flex-1 text-xs">
                  <div class="font-semibold text-slate-800 truncate">{{ lead.customerName }}</div>
                  <div class="text-[11px] text-slate-500 truncate">{{ lead.lastMessage || 'Customer inquiry' }}</div>
                </div>
              </div>
            } @empty {
              <div class="py-6 text-center text-xs text-slate-400">
                <span>No active customer messages yet.</span>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Row 3: Activity Timeline, Employee Performance, Quick Actions -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Activity Timeline (4 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-4">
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
                <div class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 font-bold text-[9px]">
                  &bull;
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-slate-800">
                    <span class="font-semibold text-slate-900">{{ act.actorUserName || 'System' }}</span>
                    {{ act.oldValue ? 'moved lead' : 'logged action on' }}
                    <span class="font-semibold text-slate-900">{{ act.leadCustomerName }}</span>
                  </div>
                  <div class="text-[10px] text-slate-400">{{ formatTime(act.createdAt) }}</div>
                </div>
              </div>
            } @empty {
              <div class="py-6 text-center text-xs text-slate-400">No recent team activities.</div>
            }
          </div>
        </div>

        <!-- Employee Performance Table (5 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">Employee Performance</h2>
            </div>
            <a routerLink="/employees" class="text-xs font-semibold text-blue-600 hover:text-blue-800">View Team &rarr;</a>
          </div>

          <div class="mt-3 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-[11px] font-semibold text-slate-400 uppercase">
                  <th class="pb-2">Employee</th>
                  <th class="pb-2 text-center">Leads</th>
                  <th class="pb-2 text-center">Converted</th>
                  <th class="pb-2 text-right">Conv. Rate</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (emp of employeePerformance(); track emp.userId) {
                  <tr class="hover:bg-slate-50/70 transition-colors">
                    <td class="py-2.5">
                      <div class="font-medium text-slate-900">{{ emp.fullName }}</div>
                      <div class="text-[10px] text-slate-400">{{ emp.role }}</div>
                    </td>
                    <td class="py-2.5 text-center font-medium text-slate-800">{{ emp.leadsCount }}</td>
                    <td class="py-2.5 text-center font-medium text-emerald-700">{{ emp.convertedCount }}</td>
                    <td class="py-2.5 text-right">
                      <span class="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {{ emp.conversionRate }}%
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="py-6 text-center text-xs text-slate-400">No employee stats recorded yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Quick Actions (3 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-3">
          <div class="flex items-center gap-2 pb-3 border-b border-slate-100">
            <svg class="h-4 w-4 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <h2 class="text-sm font-bold text-slate-900">Quick Actions</h2>
          </div>

          <div class="mt-4 space-y-2.5">
            <a routerLink="/leads" class="flex items-center justify-between rounded-lg bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700">
              <span>+ Add Lead</span>
              <span>&rarr;</span>
            </a>
            <a routerLink="/employees" class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span>+ Add Employee</span>
              <span>&rarr;</span>
            </a>
            <button (click)="exportExcel()" class="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span class="flex items-center gap-1.5">
                <span class="text-emerald-600 font-bold">&#x25A3;</span> Export Excel
              </span>
              <span>&rarr;</span>
            </button>
            <a routerLink="/settings/whatsapp" class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span class="flex items-center gap-1.5">
                <span class="text-emerald-600 font-bold">&#x2706;</span> Configure WhatsApp
              </span>
              <span>&rarr;</span>
            </a>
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

  readonly summary = signal<DashboardSummaryDto | null>(null);
  readonly recentLeads = signal<RecentLeadDto[]>([]);
  readonly recentActivities = signal<RecentActivityDto[]>([]);
  readonly employeePerformance = signal<EmployeePerformanceDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [sum, leads, activities, perf] = await Promise.all([
        this.dashboardService.getSummary(false),
        this.dashboardService.getRecentLeads(6, false),
        this.dashboardService.getRecentActivities(8),
        this.dashboardService.getEmployeePerformance(),
      ]);
      this.summary.set(sum);
      this.recentLeads.set(leads);
      this.recentActivities.set(activities);
      this.employeePerformance.set(perf);
    } catch (err) {
      console.error('Failed to load company admin dashboard data:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  messageLeads(): RecentLeadDto[] {
    return this.recentLeads().filter((l) => Boolean(l.lastMessage)).slice(0, 3);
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

  formatTime(isoDate: string): string {
    try {
      const date = new Date(isoDate);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  async exportExcel(): Promise<void> {
    try {
      const blob = await this.leadsService.exportLeads({ scope: ExportScope.All });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leads_export_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
    }
  }
}
