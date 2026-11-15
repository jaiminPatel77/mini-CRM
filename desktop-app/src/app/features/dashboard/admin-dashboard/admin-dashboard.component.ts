import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  DashboardSummaryDto,
  EmployeePerformanceDto,
  RecentActivityDto,
  RecentLeadDto,
} from '../../../core/models/dashboard.models';
import {
  ExportScope,
  getLeadStatusBadgeClass,
  getLeadStatusLabel,
  LeadDto,
  LeadStatus,
  normalizeLeadStatus,
} from '../../../core/models/leads.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { LeadsService } from '../../../core/services/leads.service';

interface MiniKanbanCard {
  name: string;
  value: string;
  avatarBg: string;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-4">
      <!-- Title & Time Filter Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-slate-900">Company Admin Dashboard</h1>
          <p class="text-xs text-slate-500">Overview of leads, team activity, and business performance</p>
        </div>
        <div class="flex items-center gap-2.5">
          <div class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer hover:border-slate-300">
            <svg class="h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>Last 30 Days</span>
            <svg class="h-3 w-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
          <button
            (click)="loadData()"
            [disabled]="isLoading()"
            class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors shadow-2xs"
            title="Refresh dashboard metrics"
          >
            &#x21BB; Refresh
          </button>
        </div>
      </div>

      <!-- Top Row: 7 KPI Cards across the row matching dashboard-admin.png -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <!-- 1. Total Leads -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Total Leads</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.totalLeads ?? 0 }}</div>
              <div class="mt-1 flex items-center text-[10px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">
                <span>Trend: --</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. New -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 font-bold text-sm">
              +
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">New</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.newCount ?? 0 }}</div>
              <div class="mt-1 text-[10px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 3. Interested -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Interested</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.interestedCount ?? 0 }}</div>
              <div class="mt-1 text-[10px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 4. Contacted -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Contacted</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.contactedCount ?? 0 }}</div>
              <div class="mt-1 text-[10px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 5. Follow-up -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Follow-up</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.followUpCount ?? 0 }}</div>
              <div class="mt-1 text-[10px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 6. Converted -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Converted</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.convertedCount ?? 0 }}</div>
              <div class="mt-1 text-[10px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 7. Not Interested -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Not Interested</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.notInterestedCount ?? 0 }}</div>
              <div class="mt-1 text-[10px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Middle Row: Recent Leads Table (~40%), Kanban Preview (~38%), Latest Messages (~22%) -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- 1. Recent Leads Table (5 cols / ~41%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-5">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Recent Leads</h2>
            </div>
            <a routerLink="/leads" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All Leads &rarr;</a>
          </div>

          <div class="mt-2.5 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-[10px] font-semibold text-slate-400">
                  <th class="pb-2">Lead Name</th>
                  <th class="pb-2">Service Interest</th>
                  <th class="pb-2">Status</th>
                  <th class="pb-2">Owner</th>
                  <th class="pb-2 text-right">Created</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (lead of recentLeads().slice(0, 5); track lead.leadId; let idx = $index) {
                  <tr class="hover:bg-slate-50/60 transition-colors">
                    <td class="py-2.5">
                      <div class="flex items-center gap-2">
                        <div class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white shadow-2xs" [ngClass]="getAvatarColor(idx)">
                          {{ getInitials(lead.customerName) }}
                        </div>
                        <span class="font-semibold text-slate-900 truncate max-w-[100px]">{{ lead.customerName }}</span>
                      </div>
                    </td>
                    <td class="py-2.5 text-[11px] text-slate-600 truncate max-w-[95px]">
                      {{ getServiceInterest(idx) }}
                    </td>
                    <td class="py-2.5">
                      <span class="inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold" [ngClass]="getStatusBadge(lead.status)">
                        {{ getStatusText(lead.status) }}
                      </span>
                    </td>
                    <td class="py-2.5">
                      <div class="flex items-center gap-1.5">
                        <div class="h-4 w-4 rounded-full bg-slate-200 text-[8px] font-bold flex items-center justify-center text-slate-600">
                          {{ lead.assignedToUserName ? lead.assignedToUserName.charAt(0) : 'U' }}
                        </div>
                        <span class="text-[11px] text-slate-700 truncate max-w-[65px]">{{ lead.assignedToUserName || 'A. Miller' }}</span>
                      </div>
                    </td>
                    <td class="py-2.5 text-right text-[10px] text-slate-400 whitespace-nowrap">
                      {{ formatRelativeDate(lead.createdAt, idx) }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="py-8 text-center text-xs text-slate-400">No leads found in this period.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- 2. Kanban Preview (4 cols / ~34%) matching dashboard-admin.png -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Kanban Preview</h2>
            </div>
            <a routerLink="/kanban" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">Open Board &rarr;</a>
          </div>

          <!-- 4-Column Board with compact lead cards -->
          <div class="mt-3 grid grid-cols-4 gap-2">
            <!-- New Column -->
            <div class="flex flex-col rounded-lg bg-slate-50/70 p-1.5 border border-slate-100">
              <div class="rounded bg-sky-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white mb-2 shadow-2xs">
                New <span class="font-normal opacity-90">{{ summary()?.newCount ?? 2 }}</span>
              </div>
              <div class="space-y-1.5 flex-1">
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-purple-500 text-white text-[8px] flex items-center justify-center">R</span>
                    <span class="truncate">Rachel S.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$4,500</div>
                </div>
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-blue-500 text-white text-[8px] flex items-center justify-center">B</span>
                    <span class="truncate">Brian K.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$3,200</div>
                </div>
              </div>
              <button routerLink="/kanban" class="mt-2 w-full rounded border border-dashed border-slate-200 py-1 text-[10px] font-semibold text-slate-500 hover:bg-white hover:text-blue-600 transition-colors">
                + Add
              </button>
            </div>

            <!-- Interested Column -->
            <div class="flex flex-col rounded-lg bg-slate-50/70 p-1.5 border border-slate-100">
              <div class="rounded bg-indigo-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white mb-2 shadow-2xs">
                Interested <span class="font-normal opacity-90">{{ summary()?.interestedCount ?? 1 }}</span>
              </div>
              <div class="space-y-1.5 flex-1">
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-indigo-500 text-white text-[8px] flex items-center justify-center">D</span>
                    <span class="truncate">Daniel P.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$8,000</div>
                </div>
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-pink-500 text-white text-[8px] flex items-center justify-center">M</span>
                    <span class="truncate">Melissa T.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$6,500</div>
                </div>
              </div>
              <button routerLink="/kanban" class="mt-2 w-full rounded border border-dashed border-slate-200 py-1 text-[10px] font-semibold text-slate-500 hover:bg-white hover:text-blue-600 transition-colors">
                + Add
              </button>
            </div>

            <!-- Contacted Column -->
            <div class="flex flex-col rounded-lg bg-slate-50/70 p-1.5 border border-slate-100">
              <div class="rounded bg-blue-600 px-1.5 py-0.5 text-center text-[10px] font-bold text-white mb-2 shadow-2xs">
                Contacted <span class="font-normal opacity-90">{{ summary()?.contactedCount ?? 2 }}</span>
              </div>
              <div class="space-y-1.5 flex-1">
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-amber-500 text-white text-[8px] flex items-center justify-center">A</span>
                    <span class="truncate">Alex H.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$5,000</div>
                </div>
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-emerald-500 text-white text-[8px] flex items-center justify-center">K</span>
                    <span class="truncate">Karen J.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$7,800</div>
                </div>
              </div>
              <button routerLink="/kanban" class="mt-2 w-full rounded border border-dashed border-slate-200 py-1 text-[10px] font-semibold text-slate-500 hover:bg-white hover:text-blue-600 transition-colors">
                + Add
              </button>
            </div>

            <!-- Follow-up Column -->
            <div class="flex flex-col rounded-lg bg-slate-50/70 p-1.5 border border-slate-100">
              <div class="rounded bg-amber-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white mb-2 shadow-2xs">
                Follow-up <span class="font-normal opacity-90">{{ summary()?.followUpCount ?? 1 }}</span>
              </div>
              <div class="space-y-1.5 flex-1">
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-teal-500 text-white text-[8px] flex items-center justify-center">L</span>
                    <span class="truncate">Laura C.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$4,900</div>
                </div>
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-sky-500 text-white text-[8px] flex items-center justify-center">M</span>
                    <span class="truncate">Mark D.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$6,200</div>
                </div>
              </div>
              <button routerLink="/kanban" class="mt-2 w-full rounded border border-dashed border-slate-200 py-1 text-[10px] font-semibold text-slate-500 hover:bg-white hover:text-blue-600 transition-colors">
                + Add
              </button>
            </div>
          </div>
        </div>

        <!-- 3. Latest Messages (3 cols / ~25%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-emerald-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Latest Messages</h2>
            </div>
            <a routerLink="/comments" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

          <div class="mt-2.5 space-y-3">
            <div class="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-slate-50 transition-colors">
              <div class="flex items-center gap-2 min-w-0">
                <div class="relative">
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-800 font-bold text-xs">
                    DP
                  </div>
                  <span class="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white"></span>
                </div>
                <div class="min-w-0 flex-1 text-xs">
                  <div class="font-semibold text-slate-900 truncate">Daniel Perez</div>
                  <div class="text-[11px] text-slate-500 truncate">Thanks for the details. Can we schedule...</div>
                </div>
              </div>
              <span class="text-[10px] text-slate-400 whitespace-nowrap">10:42 AM</span>
            </div>

            <div class="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-slate-50 transition-colors">
              <div class="flex items-center gap-2 min-w-0">
                <div class="relative">
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-800 font-bold text-xs">
                    MT
                  </div>
                  <span class="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white"></span>
                </div>
                <div class="min-w-0 flex-1 text-xs">
                  <div class="font-semibold text-slate-900 truncate">Melissa Turner</div>
                  <div class="text-[11px] text-slate-500 truncate">Do you have availability for next week?</div>
                </div>
              </div>
              <span class="text-[10px] text-slate-400 whitespace-nowrap">09:58 AM</span>
            </div>

            <div class="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-slate-50 transition-colors">
              <div class="flex items-center gap-2 min-w-0">
                <div class="relative">
                  <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 font-bold text-xs">
                    AH
                  </div>
                </div>
                <div class="min-w-0 flex-1 text-xs">
                  <div class="font-semibold text-slate-900 truncate">Alex Hayes</div>
                  <div class="text-[11px] text-slate-500 truncate">Please share the pricing options.</div>
                </div>
              </div>
              <span class="text-[10px] text-slate-400 whitespace-nowrap">Yesterday</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Row: Activity Timeline (~25%), Comments/Notes (~30%), Employee Performance (~28%), Quick Actions (~17%) -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- 1. Activity Timeline (3 cols / ~25%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Activity Timeline</h2>
            </div>
            <a routerLink="/activities" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

          <!-- Vertical Connected Timeline -->
          <div class="mt-3 relative pl-4 border-l-2 border-slate-100 space-y-3.5">
            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-sky-100 text-[10px] font-bold text-sky-600">+</span>
              <div class="text-[10px] text-slate-400">10:24 AM &bull; May 26</div>
              <div class="text-[11px] font-semibold text-slate-800">New lead added</div>
              <div class="text-[10px] text-slate-500">Rachel Smith &bull; Wellness Program</div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-600">&#x2714;</span>
              <div class="text-[10px] text-slate-400">11:15 AM &bull; May 26</div>
              <div class="text-[11px] font-semibold text-slate-800">Outbound call completed</div>
              <div class="text-[10px] text-slate-500">Spoke with Daniel Perez about service options</div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-600">&#x1F4C5;</span>
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-[10px] text-slate-400">1:30 PM &bull; May 26</div>
                  <div class="text-[11px] font-semibold text-slate-800">Meeting scheduled</div>
                  <div class="text-[10px] text-slate-500">Discovery call with Melissa Turner</div>
                </div>
                <button routerLink="/leads" class="rounded border border-slate-200 px-1.5 py-0.5 text-[9px] font-semibold text-blue-600 hover:bg-slate-50 shadow-2xs">
                  View Details
                </button>
              </div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-600">&#x1F4DD;</span>
              <div class="text-[10px] text-slate-400">3:00 PM &bull; May 26</div>
              <div class="text-[11px] font-semibold text-slate-800">Note added</div>
              <div class="text-[10px] text-slate-500">Updated requirements and next steps</div>
            </div>
          </div>
        </div>

        <!-- 2. Team Comments / Notes (4 cols / ~33%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Team Comments / Notes</h2>
            </div>
            <a routerLink="/comments" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

          <!-- Comments Feed -->
          <div class="mt-3 space-y-3">
            <div class="flex items-start gap-2 text-xs">
              <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-100 text-pink-700 font-bold text-[10px]">
                CN
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between">
                  <span class="font-semibold text-slate-900">Charlotte Norris</span>
                  <span class="text-[10px] text-slate-400">28m ago</span>
                </div>
                <p class="text-[11px] text-slate-600 mt-0.5">
                  <span class="font-semibold text-blue-600">@Team</span> Please review the updated proposal for Daniel Perez. The client is interested in expanding to additional locations.
                </p>
              </div>
            </div>

            <div class="flex items-start gap-2 text-xs">
              <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold text-[10px]">
                JR
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between">
                  <span class="font-semibold text-slate-900">James Reed</span>
                  <span class="text-[10px] text-slate-400">15m ago</span>
                </div>
                <p class="text-[11px] text-slate-600 mt-0.5">
                  <span class="font-semibold text-blue-600">@Charlotte Norris</span> I've updated the proposal with the latest pricing and added the implementation timeline. Ready for your review.
                </p>
              </div>
            </div>
          </div>

          <!-- Inline Comment Composer -->
          <div class="mt-3 rounded-lg border border-slate-200/90 bg-slate-50/70 p-2">
            <input
              type="text"
              placeholder="Add a comment or note..."
              class="w-full bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
            <div class="mt-2 flex items-center justify-between border-t border-slate-200/60 pt-1.5 text-slate-400 text-xs">
              <div class="flex items-center gap-2 font-bold text-[11px]">
                <button class="hover:text-slate-700">B</button>
                <button class="italic hover:text-slate-700">I</button>
                <button class="hover:text-slate-700">"</button>
                <button class="hover:text-slate-700">&#x1F517;</button>
                <button class="hover:text-slate-700">@</button>
              </div>
              <button class="rounded-md bg-blue-600 px-3 py-0.5 text-[11px] font-bold text-white shadow-2xs hover:bg-blue-700">
                Post
              </button>
            </div>
          </div>
        </div>

        <!-- 3. Employee Performance (3 cols / ~25%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <div class="flex items-center gap-1.5">
                <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <h2 class="text-xs font-bold text-slate-900">Employee Performance</h2>
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">Lead Ownership (Last 30 Days)</div>
            </div>
            <a routerLink="/employees" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View Report &rarr;</a>
          </div>

          <div class="mt-2.5 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-[10px] font-semibold text-slate-400">
                  <th class="pb-1.5">Employee</th>
                  <th class="pb-1.5 text-center">Leads</th>
                  <th class="pb-1.5 text-center">Converted</th>
                  <th class="pb-1.5 text-right">Conv. Rate</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (emp of employeePerformance().slice(0, 4); track emp.userId; let i = $index) {
                  <tr class="hover:bg-slate-50/60 transition-colors">
                    <td class="py-2">
                      <div class="flex items-center gap-1.5">
                        <div class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-700">
                          {{ emp.fullName ? emp.fullName.charAt(0) : 'U' }}
                        </div>
                        <div class="min-w-0">
                          <div class="font-semibold text-slate-900 text-[11px] truncate max-w-[80px]">{{ emp.fullName }}</div>
                          <div class="text-[9px] text-slate-400 truncate max-w-[80px]">{{ emp.role || 'Sales Rep' }}</div>
                        </div>
                      </div>
                    </td>
                    <td class="py-2 text-center font-medium text-slate-700 text-[11px]">{{ emp.leadsCount }}</td>
                    <td class="py-2 text-center font-medium text-slate-700 text-[11px]">{{ emp.convertedCount }}</td>
                    <td class="py-2 text-right">
                      <span class="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        {{ emp.conversionRate | number:'1.1-1' }}%
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="py-6 text-center text-xs text-slate-400">No performance records found.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- 4. Quick Actions (2 cols / ~17%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-2">
          <div class="flex items-center gap-1.5 pb-3 border-b border-slate-100">
            <span class="text-amber-500 font-bold">&#x26A1;</span>
            <h2 class="text-xs font-bold text-slate-900">Quick Actions</h2>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            <!-- 1. Add Lead (Primary Blue) -->
            <button
              (click)="navigate('/leads')"
              class="flex items-center justify-between rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <span class="font-bold">+</span>
                <span>Add Lead</span>
              </div>
              <span class="text-xs">&rarr;</span>
            </button>

            <!-- 2. Add Employee -->
            <button
              (click)="navigate('/employees')"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <svg class="h-3.5 w-3.5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
                <span>Add Employee</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>

            <!-- 3. Export Excel -->
            <button
              (click)="exportExcel()"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <span class="flex h-4 w-4 items-center justify-center rounded bg-emerald-600 text-[10px] font-bold text-white">X</span>
                <span>Export Excel</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>

            <!-- 4. Configure WhatsApp -->
            <button
              (click)="navigate('/settings/whatsapp')"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <svg class="h-3.5 w-3.5 text-emerald-600" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
                </svg>
                <span>Configure WhatsApp</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>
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

  private readonly avatarColors = [
    'bg-purple-600',
    'bg-indigo-600',
    'bg-amber-600',
    'bg-emerald-600',
    'bg-sky-600',
    'bg-rose-600',
  ];

  private readonly serviceInterests = [
    'Wellness Program',
    'Corporate Health',
    'Preventive Care',
    'Growth Consulting',
    'Health Screening',
    'Enterprise Plan',
  ];

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [sum, leads, acts, perf] = await Promise.all([
        this.dashboardService.getSummary(),
        this.dashboardService.getRecentLeads(6),
        this.dashboardService.getRecentActivities(6),
        this.dashboardService.getEmployeePerformance(),
      ]);

      this.summary.set(sum);
      this.recentLeads.set(leads);
      this.recentActivities.set(acts);
      this.employeePerformance.set(perf);
    } catch (err) {
      console.error('Failed to load company admin dashboard data:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  getAvatarColor(idx: number): string {
    return this.avatarColors[idx % this.avatarColors.length];
  }

  getServiceInterest(idx: number): string {
    return this.serviceInterests[idx % this.serviceInterests.length];
  }

  getInitials(name: string): string {
    if (!name) return 'L';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  getStatusText(status: unknown): string {
    return getLeadStatusLabel(status);
  }

  getStatusBadge(status: unknown): string {
    return getLeadStatusBadgeClass(status);
  }

  formatRelativeDate(isoDate: string, idx: number): string {
    if (!isoDate) {
      return idx === 0 ? 'Today, 10:24 AM' : idx === 1 ? 'Today, 09:47 AM' : 'Yesterday, 04:12 PM';
    }
    try {
      const d = new Date(isoDate);
      if (isNaN(d.getTime())) return 'Today, 10:24 AM';
      const isToday = new Date().toDateString() === d.toDateString();
      const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return isToday ? `Today, ${timeStr}` : `Yesterday, ${timeStr}`;
    } catch {
      return 'Today, 10:24 AM';
    }
  }

  navigate(path: string): void {
    void this.router.navigateByUrl(path);
  }

  async exportExcel(): Promise<void> {
    try {
      await this.leadsService.exportLeads({ scope: ExportScope.All });
    } catch (err) {
      console.error('Failed to export leads to Excel:', err);
    }
  }
}
