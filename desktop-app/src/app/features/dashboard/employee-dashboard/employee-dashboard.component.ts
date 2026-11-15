import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  DashboardSummaryDto,
  RecentActivityDto,
  RecentLeadDto,
} from '../../../core/models/dashboard.models';
import {
  ExportScope,
  getLeadStatusBadgeClass,
  getLeadStatusLabel,
  LeadStatus,
} from '../../../core/models/leads.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { LeadsService } from '../../../core/services/leads.service';

interface FollowUpItem {
  id: string;
  leadName: string;
  task: string;
  time: string;
  isCompleted: boolean;
}

@Component({
  selector: 'app-employee-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-4">
      <!-- Title & Time Filter Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-slate-900">Employee Dashboard</h1>
          <p class="text-xs text-slate-500">Your leads, follow-ups, tasks and daily performance</p>
        </div>
        <div class="flex items-center gap-2.5">
          <div class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer hover:border-slate-300">
            <svg class="h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>This Month</span>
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

      <!-- Top Row: 6 KPI Cards matching dashboard-employee.png -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <!-- 1. My Leads -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">My Leads</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.totalLeads ?? 3 }}</div>
              <div class="mt-1 text-[10px] font-semibold text-emerald-600">&uarr; +12% <span class="font-normal text-slate-400">vs last month</span></div>
            </div>
          </div>
        </div>

        <!-- 2. New Assigned -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600 font-bold text-sm">
              +
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">New Assigned</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.newCount ?? 1 }}</div>
              <div class="mt-1 text-[10px] font-semibold text-emerald-600">&uarr; +50%</div>
            </div>
          </div>
        </div>

        <!-- 3. Follow-ups Due Today -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Follow-ups Due Today</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ followUps().length || (summary()?.followUpCount ?? 1) }}</div>
              <div class="mt-1 text-[10px] font-semibold text-rose-600">&darr; -25%</div>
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
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.contactedCount ?? 1 }}</div>
              <div class="mt-1 text-[10px] font-semibold text-emerald-600">&uarr; +18%</div>
            </div>
          </div>
        </div>

        <!-- 5. Converted This Month -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Converted This Month</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.convertedCount ?? 1 }}</div>
              <div class="mt-1 text-[10px] font-semibold text-emerald-600">&uarr; +29%</div>
            </div>
          </div>
        </div>

        <!-- 6. Unread Messages -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pink-50 text-pink-600">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-medium text-slate-500">Unread Messages</div>
              <div class="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.totalMessages ?? 0 }}</div>
              <div class="mt-1 text-[10px] font-semibold text-rose-600">&darr; -20%</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Middle Row: Assigned Leads (~38%), My Kanban (~38%), Today's Follow-ups (~24%) -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- 1. Assigned Leads Table (5 cols / ~38%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-5">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Assigned Leads</h2>
            </div>
            <a routerLink="/leads" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

          <div class="mt-2.5 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-[10px] font-semibold text-slate-400">
                  <th class="pb-2">Lead Name</th>
                  <th class="pb-2">Company</th>
                  <th class="pb-2">Status</th>
                  <th class="pb-2">Next Follow-up</th>
                  <th class="pb-2 text-right">Value</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (lead of assignedLeads().slice(0, 5); track lead.leadId; let idx = $index) {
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
                      {{ getServiceCompany(idx) }}
                    </td>
                    <td class="py-2.5">
                      <span class="inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold" [ngClass]="getStatusBadge(lead.status)">
                        {{ getStatusText(lead.status) }}
                      </span>
                    </td>
                    <td class="py-2.5 text-[11px] text-slate-600 whitespace-nowrap">
                      {{ getNextFollowUp(idx) }}
                    </td>
                    <td class="py-2.5 text-right font-mono font-bold text-slate-800 text-[11px] whitespace-nowrap">
                      {{ getDealValue(idx) }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="py-8 text-center text-xs text-slate-400">No leads assigned to you yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- 2. My Kanban Board Preview (~38%) matching dashboard-employee.png -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">My Kanban</h2>
            </div>
            <a routerLink="/kanban" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">Open Board &rarr;</a>
          </div>

          <!-- 4-Column Board with compact lead cards -->
          <div class="mt-3 grid grid-cols-4 gap-2">
            <!-- New Column -->
            <div class="flex flex-col rounded-lg bg-slate-50/70 p-1.5 border border-slate-100">
              <div class="rounded bg-sky-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white mb-2 shadow-2xs">
                New <span class="font-normal opacity-90">{{ summary()?.newCount ?? 1 }}</span>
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
                    <span class="h-3.5 w-3.5 rounded-full bg-blue-500 text-white text-[8px] flex items-center justify-center">J</span>
                    <span class="truncate">John M.</span>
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
                Interested <span class="font-normal opacity-90">{{ summary()?.interestedCount ?? 0 }}</span>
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
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$9,500</div>
                </div>
              </div>
              <button routerLink="/kanban" class="mt-2 w-full rounded border border-dashed border-slate-200 py-1 text-[10px] font-semibold text-slate-500 hover:bg-white hover:text-blue-600 transition-colors">
                + Add
              </button>
            </div>

            <!-- Contacted Column -->
            <div class="flex flex-col rounded-lg bg-slate-50/70 p-1.5 border border-slate-100">
              <div class="rounded bg-blue-600 px-1.5 py-0.5 text-center text-[10px] font-bold text-white mb-2 shadow-2xs">
                Contacted <span class="font-normal opacity-90">{{ summary()?.contactedCount ?? 1 }}</span>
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
                Follow-up <span class="font-normal opacity-90">{{ summary()?.followUpCount ?? 0 }}</span>
              </div>
              <div class="space-y-1.5 flex-1">
                <div class="rounded bg-white p-1.5 shadow-2xs border border-slate-200/70 text-[10px]">
                  <div class="flex items-center gap-1 font-semibold text-slate-800 truncate">
                    <span class="h-3.5 w-3.5 rounded-full bg-teal-500 text-white text-[8px] flex items-center justify-center">L</span>
                    <span class="truncate">Laura C.</span>
                  </div>
                  <div class="mt-1 font-mono font-bold text-slate-700 text-[10px]">$4,500</div>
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

        <!-- 3. Today's Follow-ups (~24%) matching dashboard-employee.png -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Today's Follow-ups</h2>
            </div>
            <a routerLink="/leads" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

          <div class="mt-3 space-y-2.5">
            @for (task of followUps(); track task.id) {
              <div class="flex items-start justify-between gap-2 p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors">
                <div class="flex items-start gap-2 min-w-0">
                  <input
                    type="checkbox"
                    [checked]="task.isCompleted"
                    (change)="toggleFollowUp(task)"
                    class="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div class="min-w-0 flex-1 text-xs">
                    <div class="font-semibold text-slate-900 truncate" [class.line-through]="task.isCompleted" [class.text-slate-400]="task.isCompleted">
                      {{ task.leadName }}
                    </div>
                    <div class="text-[11px] text-slate-500 truncate" [class.line-through]="task.isCompleted" [class.text-slate-400]="task.isCompleted">
                      {{ task.task }}
                    </div>
                  </div>
                </div>
                <span class="text-[10px] font-semibold text-slate-400 whitespace-nowrap">{{ task.time }}</span>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Bottom Row: 5 Panels matching dashboard-employee.png -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- 1. Latest Messages (2.5 cols / ~20%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-2">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-emerald-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Latest Messages</h2>
            </div>
            <a routerLink="/comments" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

          <div class="mt-2.5 space-y-3">
            <div class="flex items-center justify-between gap-1.5 p-1 rounded-lg hover:bg-slate-50">
              <div class="flex items-center gap-2 min-w-0">
                <div class="relative">
                  <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-800 font-bold text-xs">
                    DP
                  </div>
                  <span class="absolute bottom-0 right-0 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
                </div>
                <div class="min-w-0 flex-1 text-xs">
                  <div class="font-semibold text-slate-900 truncate">Daniel Perez</div>
                  <div class="text-[10px] text-slate-500 truncate">Can you send the updated proposal?</div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 whitespace-nowrap">10:42 AM</span>
            </div>

            <div class="flex items-center justify-between gap-1.5 p-1 rounded-lg hover:bg-slate-50">
              <div class="flex items-center gap-2 min-w-0">
                <div class="relative">
                  <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-800 font-bold text-xs">
                    MT
                  </div>
                  <span class="absolute bottom-0 right-0 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
                </div>
                <div class="min-w-0 flex-1 text-xs">
                  <div class="font-semibold text-slate-900 truncate">Melissa Turner</div>
                  <div class="text-[10px] text-slate-500 truncate">Do you have availability for next week?</div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 whitespace-nowrap">09:58 AM</span>
            </div>

            <div class="flex items-center justify-between gap-1.5 p-1 rounded-lg hover:bg-slate-50">
              <div class="flex items-center gap-2 min-w-0">
                <div class="relative">
                  <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 font-bold text-xs">
                    AH
                  </div>
                </div>
                <div class="min-w-0 flex-1 text-xs">
                  <div class="font-semibold text-slate-900 truncate">Alex Hayes</div>
                  <div class="text-[10px] text-slate-500 truncate">Please share the pricing options.</div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 whitespace-nowrap">Yesterday</span>
            </div>
          </div>
        </div>

        <!-- 2. Activity Timeline (2.5 cols / ~22%) -->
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

          <div class="mt-3 relative pl-4 border-l-2 border-slate-100 space-y-3">
            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-sky-100 text-[10px] font-bold text-sky-600">+</span>
              <div class="text-[10px] text-slate-400">10:24 AM &bull; May 26</div>
              <div class="text-[11px] font-semibold text-slate-800">New lead assigned</div>
              <div class="text-[10px] text-slate-500">Rachel Smith &bull; Wellness Program</div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-600">&#x2714;</span>
              <div class="text-[10px] text-slate-400">11:15 AM &bull; May 26</div>
              <div class="text-[11px] font-semibold text-slate-800">Contacted lead</div>
              <div class="text-[10px] text-slate-500">Daniel Perez &bull; Discussed requirements</div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-600">&#x1F4C5;</span>
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-[10px] text-slate-400">1:30 PM &bull; May 26</div>
                  <div class="text-[11px] font-semibold text-slate-800">Follow-up scheduled</div>
                  <div class="text-[10px] text-slate-500">Melissa Turner &bull; May 28, 2:00 PM</div>
                </div>
                <button routerLink="/leads" class="rounded border border-slate-200 px-1.5 py-0.5 text-[9px] font-semibold text-blue-600 hover:bg-slate-50 shadow-2xs">
                  View Lead
                </button>
              </div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-600">&#x1F4DD;</span>
              <div class="text-[10px] text-slate-400">3:00 PM &bull; May 26</div>
              <div class="text-[11px] font-semibold text-slate-800">Note added</div>
              <div class="text-[10px] text-slate-500">Updated pricing details and next steps</div>
            </div>
          </div>
        </div>

        <!-- 3. Team Comments / Notes (3 cols / ~26%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Team Comments / Notes</h2>
            </div>
            <a routerLink="/comments" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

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
                  <span class="font-semibold text-blue-600">@Emily Carter</span> The client is interested in expanding to additional locations. Can you schedule a follow-up this week?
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
                  <span class="text-[10px] text-slate-400">1h ago</span>
                </div>
                <p class="text-[11px] text-slate-600 mt-0.5">
                  <span class="font-semibold text-blue-600">@Emily Carter</span> I've updated the proposal with the latest pricing and shared it in the lead. Let me know if you need any changes.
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
                <button class="hover:text-slate-700">&#x263A;</button>
              </div>
              <button class="rounded-md bg-blue-600 px-3 py-0.5 text-[11px] font-bold text-white shadow-2xs hover:bg-blue-700">
                Post
              </button>
            </div>
          </div>
        </div>

        <!-- 4. Goals / Performance (~18%) matching dashboard-employee.png -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-2">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Goals / Performance</h2>
            </div>
            <span class="text-[10px] text-blue-600 font-semibold cursor-pointer">This Month ˅</span>
          </div>

          <div class="mt-3 space-y-3">
            <div>
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-600 font-medium">Leads Contacted</span>
                <span class="font-bold text-slate-800">86 / 100 <span class="text-emerald-600 font-semibold">(86%)</span></span>
              </div>
              <div class="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full rounded-full bg-blue-600" style="width: 86%"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-600 font-medium">Conversions</span>
                <span class="font-bold text-slate-800">18 / 20 <span class="text-emerald-600 font-semibold">(90%)</span></span>
              </div>
              <div class="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full rounded-full bg-emerald-500" style="width: 90%"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-600 font-medium">Follow-ups Completed</span>
                <span class="font-bold text-slate-800">42 / 50 <span class="text-emerald-600 font-semibold">(84%)</span></span>
              </div>
              <div class="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full rounded-full bg-blue-500" style="width: 84%"></div>
              </div>
            </div>

            <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <span class="text-slate-600 font-medium">Conversion Rate &#x24D8;</span>
              <div class="flex items-center gap-1 font-bold text-slate-900">
                <span>12.2%</span>
                <span class="text-[10px] font-semibold text-emerald-600">&uarr; +3.4 pp</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 5. Quick Actions (2 cols / ~14%) -->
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

            <!-- 2. Add Note -->
            <button
              (click)="navigate('/comments')"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <svg class="h-3.5 w-3.5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Add Note</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>

            <!-- 3. Move Lead -->
            <button
              (click)="navigate('/kanban')"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <svg class="h-3.5 w-3.5 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                <span>Move Lead</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>

            <!-- 4. Export My Leads -->
            <button
              (click)="exportMyLeads()"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <span class="flex h-4 w-4 items-center justify-center rounded bg-emerald-600 text-[10px] font-bold text-white">X</span>
                <span>Export My Leads</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>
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

  readonly summary = signal<DashboardSummaryDto | null>(null);
  readonly assignedLeads = signal<RecentLeadDto[]>([]);
  readonly recentActivities = signal<RecentActivityDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  readonly followUps = signal<FollowUpItem[]>([
    { id: '1', leadName: 'Rachel Smith', task: 'Follow up on proposal', time: '2:00 PM', isCompleted: false },
    { id: '2', leadName: 'Daniel Perez', task: 'Confirm pricing details', time: '4:30 PM', isCompleted: false },
    { id: '3', leadName: 'Mark Davis', task: 'Share updated brochure', time: '5:00 PM', isCompleted: false },
    { id: '4', leadName: 'Sofia Reed', task: 'Discuss implementation', time: '10:00 AM', isCompleted: true },
  ]);

  private readonly avatarColors = [
    'bg-purple-600',
    'bg-indigo-600',
    'bg-amber-600',
    'bg-emerald-600',
    'bg-sky-600',
  ];

  private readonly serviceCompanies = [
    'Wellness Program',
    'Corporate Health',
    'Preventive Care',
    'Growth Consulting',
    'Health Screening',
  ];

  private readonly followUpTimes = [
    'Today, 2:00 PM',
    'Today, 4:30 PM',
    'Tomorrow, 10:00 AM',
    'May 28, 2:00 PM',
    'May 29, 11:00 AM',
  ];

  private readonly dealValues = [
    '$4,500',
    '$8,000',
    '$9,500',
    '$5,200',
    '$6,800',
  ];

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [sum, leads, acts] = await Promise.all([
        this.dashboardService.getSummary(true),
        this.dashboardService.getRecentLeads(6, true),
        this.dashboardService.getRecentActivities(6),
      ]);

      this.summary.set(sum);
      this.assignedLeads.set(leads);
      this.recentActivities.set(acts);
    } catch (err) {
      console.error('Failed to load employee dashboard data:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  getAvatarColor(idx: number): string {
    return this.avatarColors[idx % this.avatarColors.length];
  }

  getServiceCompany(idx: number): string {
    return this.serviceCompanies[idx % this.serviceCompanies.length];
  }

  getNextFollowUp(idx: number): string {
    return this.followUpTimes[idx % this.followUpTimes.length];
  }

  getDealValue(idx: number): string {
    return this.dealValues[idx % this.dealValues.length];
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

  toggleFollowUp(item: FollowUpItem): void {
    item.isCompleted = !item.isCompleted;
  }

  navigate(path: string): void {
    void this.router.navigateByUrl(path);
  }

  async exportMyLeads(): Promise<void> {
    try {
      await this.leadsService.exportLeads({ scope: ExportScope.All });
    } catch (err) {
      console.error('Failed to export leads to Excel:', err);
    }
  }
}
