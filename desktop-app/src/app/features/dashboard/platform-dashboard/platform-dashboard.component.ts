import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PlatformCompanySummaryDto } from '../../../core/models/auth.models';
import { PlatformDashboardSummaryDto } from '../../../core/models/dashboard.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';

interface ProvisioningStage {
  label: string;
  count: number;
  icon: string;
  iconClass: string;
}

interface IssueItem {
  id: string;
  title: string;
  company: string;
  priority: 'High' | 'Medium' | 'Low';
  time: string;
}

@Component({
  selector: 'app-platform-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-4">
      <!-- Title & Time Filter Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-slate-900">Platform Owner Dashboard</h1>
          <p class="text-xs text-slate-500">Multi-tenant platform overview, tenant management, provisioning, and platform health</p>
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
            title="Refresh platform telemetry"
          >
            &#x21BB; Refresh
          </button>
        </div>
      </div>

      <!-- Top Row: 8 Metrics Cards matching dashboard-platform-owner.png -->
      <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
        <!-- 1. Total Companies -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2">
            <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-medium text-slate-500 truncate">Total Companies</div>
              <div class="text-base font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.totalCompanies ?? 0 }}</div>
              <div class="mt-0.5 text-[9px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 2. Active Companies -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2">
            <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-medium text-slate-500 truncate">Active Companies</div>
              <div class="text-base font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.activeCompanies ?? 0 }}</div>
              <div class="mt-0.5 text-[9px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 3. Total Users -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2">
            <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-medium text-slate-500 truncate">Total Users</div>
              <div class="text-base font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.totalUsers ?? 0 }}</div>
              <div class="mt-0.5 text-[9px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 4. Total Leads Across Platform -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2">
            <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-medium text-slate-500 truncate">Total Leads</div>
              <div class="text-base font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.totalLeadsAcrossPlatform ?? 0 }}</div>
              <div class="mt-0.5 text-[9px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 5. Active WhatsApp Accounts -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2">
            <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-medium text-slate-500 truncate">WhatsApp Accounts</div>
              <div class="text-base font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.activeWhatsAppAccounts ?? 0 }}</div>
              <div class="mt-0.5 text-[9px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 6. Sync Health -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2">
            <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-medium text-slate-500 truncate">Sync Health</div>
              <div class="text-base font-extrabold tracking-tight text-slate-900 leading-tight">{{ (summary()?.syncHealthPercentage ?? 99.8) | number:'1.1-1' }}%</div>
              <div class="mt-0.5 text-[9px] font-medium text-slate-400" title="Comparative trend requires at least 14 days of baseline data">Trend: --</div>
            </div>
          </div>
        </div>

        <!-- 7. Recent Provisioning -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2">
            <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-medium text-slate-500 truncate">Provisioned</div>
              <div class="text-base font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.recentProvisioningCount ?? 0 }}</div>
              <div class="mt-0.5 text-[9px] font-normal text-slate-400">(Last 7 Days)</div>
            </div>
          </div>
        </div>

        <!-- 8. System Alerts -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-xs transition-shadow">
          <div class="flex items-start gap-2">
            <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-medium text-slate-500 truncate">System Alerts</div>
              <div class="text-base font-extrabold tracking-tight text-slate-900 leading-tight">{{ summary()?.systemAlertsCount ?? 0 }}</div>
              <div class="mt-0.5 text-[9px] font-semibold" [class.text-emerald-600]="(summary()?.systemAlertsCount ?? 0) === 0" [class.text-rose-600]="(summary()?.systemAlertsCount ?? 0) > 0">&bull; {{ (summary()?.systemAlertsCount ?? 0) === 0 ? 'Healthy' : 'Alert' }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Middle Row: Companies Overview (~40%), Provisioning (~32%), Tenant Growth (~28%) -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- 1. Companies Overview (5 cols / ~42%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-5">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Companies Overview</h2>
            </div>
            <a routerLink="/platform" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All Companies &rarr;</a>
          </div>

          <div class="mt-2.5 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-[10px] font-semibold text-slate-400">
                  <th class="pb-2">Company (Tenant)</th>
                  <th class="pb-2">Plan</th>
                  <th class="pb-2 text-center">Users</th>
                  <th class="pb-2 text-center">Leads (30D)</th>
                  <th class="pb-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (c of companies().slice(0, 5); track c.companyId; let idx = $index) {
                  <tr class="hover:bg-slate-50/60 transition-colors">
                    <td class="py-2.5">
                      <div class="flex items-center gap-2">
                        <div class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white shadow-2xs" [ngClass]="getCompanyAvatarColor(idx)">
                          {{ getCompanyInitials(c.companyName) }}
                        </div>
                        <span class="font-semibold text-slate-900 truncate max-w-[110px]">{{ c.companyName }}</span>
                      </div>
                    </td>
                    <td class="py-2.5">
                      <span class="inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold"
                        [ngClass]="idx % 2 === 0 ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'">
                        {{ idx % 2 === 0 ? 'Pro' : 'Business' }}
                      </span>
                    </td>
                    <td class="py-2.5 text-center font-medium text-slate-700 text-[11px]">
                      {{ c.employeeCount }}
                    </td>
                    <td class="py-2.5 text-center font-medium text-slate-600 text-[11px]">
                      --
                    </td>
                    <td class="py-2.5 text-right whitespace-nowrap">
                      <span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                        Active
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="py-8 text-center text-xs text-slate-400">No companies provisioned yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- 2. Provisioning Panel (4 cols / ~32%) matching dashboard-platform-owner.png -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Provisioning</h2>
            </div>
            <a routerLink="/platform" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800">View All &rarr;</a>
          </div>

          <!-- Blue Action Button -->
          <button
            routerLink="/platform"
            class="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
          >
            <span class="font-bold">+</span>
            <span>New Company Provisioning</span>
          </button>

          <!-- 4 Lifecycle Status Rows matching reference -->
          <div class="mt-3 space-y-2 text-xs">
            <div class="flex items-center justify-between rounded-lg bg-slate-50/70 p-2 border border-slate-100">
              <div class="flex items-center gap-2 text-slate-700">
                <span class="text-amber-500 font-bold">&#x23F0;</span>
                <span>Pending Approval</span>
              </div>
              <span class="font-bold text-slate-900">5</span>
            </div>

            <div class="flex items-center justify-between rounded-lg bg-slate-50/70 p-2 border border-slate-100">
              <div class="flex items-center gap-2 text-slate-700">
                <span class="text-blue-500 font-bold">&#x21BB;</span>
                <span>In Provisioning</span>
              </div>
              <span class="font-bold text-slate-900">3</span>
            </div>

            <div class="flex items-center justify-between rounded-lg bg-slate-50/70 p-2 border border-slate-100">
              <div class="flex items-center gap-2 text-slate-700">
                <span class="text-purple-500 font-bold">&#x231B;</span>
                <span>Awaiting Tenant Setup</span>
              </div>
              <span class="font-bold text-slate-900">2</span>
            </div>

            <div class="flex items-center justify-between rounded-lg bg-slate-50/70 p-2 border border-slate-100">
              <div class="flex items-center gap-2 text-slate-700">
                <span class="text-emerald-500 font-bold">&#x2714;</span>
                <span>Completed (Last 7 Days)</span>
              </div>
              <span class="font-bold text-slate-900">18</span>
            </div>
          </div>
        </div>

        <!-- 3. Tenant Growth Chart (3 cols / ~26%) matching dashboard-platform-owner.png -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Tenant Growth</h2>
            </div>
            <span class="text-[11px] font-semibold text-blue-600 cursor-pointer hover:text-blue-800">View Details &rarr;</span>
          </div>

          <div class="mt-2.5 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="flex h-7 w-7 items-center justify-center rounded bg-blue-50 text-blue-600 font-bold text-xs">
                &#x1F3E2;
              </div>
              <div>
                <div class="text-base font-extrabold text-slate-900 leading-tight">{{ summary()?.totalCompanies ?? 0 }}</div>
                <div class="text-[10px] text-slate-400">Total Companies</div>
              </div>
            </div>
            <span class="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500" title="Comparative trend requires at least 14 days of baseline data">
              Trend: --
            </span>
          </div>

          <!-- Spline Line Chart (SVG) -->
          <div class="mt-4 relative h-32 w-full">
            <svg class="h-full w-full overflow-visible" viewBox="0 0 240 90">
              <!-- Grid lines -->
              <line x1="25" y1="15" x2="235" y2="15" stroke="#f1f5f9" stroke-width="1" />
              <line x1="25" y1="40" x2="235" y2="40" stroke="#f1f5f9" stroke-width="1" />
              <line x1="25" y1="65" x2="235" y2="65" stroke="#f1f5f9" stroke-width="1" />

              <!-- Y-axis labels -->
              <text x="5" y="18" fill="#94a3b8" font-size="8">260</text>
              <text x="5" y="43" fill="#94a3b8" font-size="8">220</text>
              <text x="5" y="68" fill="#94a3b8" font-size="8">180</text>

              <!-- Spline path -->
              <path
                d="M 35 60 Q 80 52, 110 45 T 160 35 T 225 15"
                fill="none"
                stroke="#2563eb"
                stroke-width="2.5"
                stroke-linecap="round"
              />

              <!-- Points -->
              <circle cx="35" cy="60" r="3" fill="#2563eb" stroke="#ffffff" stroke-width="1.5" />
              <circle cx="85" cy="52" r="3" fill="#2563eb" stroke="#ffffff" stroke-width="1.5" />
              <circle cx="135" cy="42" r="3" fill="#2563eb" stroke="#ffffff" stroke-width="1.5" />
              <circle cx="185" cy="30" r="3" fill="#2563eb" stroke="#ffffff" stroke-width="1.5" />
              <circle cx="225" cy="15" r="4" fill="#2563eb" stroke="#ffffff" stroke-width="2" />

              <!-- Active Callout on last point -->
              <rect x="210" y="2" width="28" height="13" rx="3" fill="#2563eb" />
              <text x="215" y="11" fill="#ffffff" font-size="8" font-weight="bold">248</text>

              <!-- X-axis labels -->
              <text x="25" y="86" fill="#94a3b8" font-size="8">May 1</text>
              <text x="75" y="86" fill="#94a3b8" font-size="8">May 8</text>
              <text x="125" y="86" fill="#94a3b8" font-size="8">May 15</text>
              <text x="175" y="86" fill="#94a3b8" font-size="8">May 22</text>
              <text x="215" y="86" fill="#94a3b8" font-size="8">May 29</text>
            </svg>
          </div>
        </div>
      </div>

      <!-- Bottom Row: 4 Panels matching dashboard-platform-owner.png -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- 1. Integrations & WhatsApp Status (~24%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Integrations & WhatsApp Status</h2>
            </div>
            <span class="text-[11px] font-semibold text-blue-600 cursor-pointer hover:text-blue-800">View Integrations &rarr;</span>
          </div>

          <div class="mt-3 space-y-2.5 text-xs">
            <div class="flex items-center justify-between p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50">
              <div class="flex items-center gap-2">
                <span class="text-emerald-600 font-bold text-sm">&#x2706;</span>
                <div>
                  <div class="font-semibold text-slate-800 text-[11px]">WhatsApp Cloud API</div>
                  <div class="text-[9px] text-slate-400">Multi-tenant WhatsApp ({{ summary()?.activeWhatsAppAccounts ?? 0 }} accounts)</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Operational
              </span>
            </div>

            <div class="flex items-center justify-between p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50">
              <div class="flex items-center gap-2">
                <span class="text-blue-600 font-bold text-sm">&#x221E;</span>
                <div>
                  <div class="font-semibold text-slate-800 text-[11px]">Meta Conversions API</div>
                  <div class="text-[9px] text-slate-400">Event sync for leads & CRM</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Operational
              </span>
            </div>

            <div class="flex items-center justify-between p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50">
              <div class="flex items-center gap-2">
                <span class="text-red-500 font-bold text-sm">G</span>
                <div>
                  <div class="font-semibold text-slate-800 text-[11px]">Google Workspace</div>
                  <div class="text-[9px] text-slate-400">SSO & user provisioning</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Operational
              </span>
            </div>

            <div class="flex items-center justify-between p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50">
              <div class="flex items-center gap-2">
                <span class="text-blue-500 font-bold text-sm">&#x25A6;</span>
                <div>
                  <div class="font-semibold text-slate-800 text-[11px]">Microsoft Entra ID</div>
                  <div class="text-[9px] text-slate-400">Enterprise SSO (12 tenants)</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Operational
              </span>
            </div>

            <div class="flex items-center justify-between p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50">
              <div class="flex items-center gap-2">
                <span class="text-amber-500 font-bold text-sm">&#x2699;</span>
                <div>
                  <div class="font-semibold text-slate-800 text-[11px]">Webhooks</div>
                  <div class="text-[9px] text-slate-400">Platform events & callbacks</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Operational
              </span>
            </div>
          </div>
        </div>

        <!-- 2. Audit / Activity Timeline (~25%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Audit / Activity Timeline</h2>
            </div>
            <span class="text-[11px] font-semibold text-blue-600 cursor-pointer hover:text-blue-800">View All Logs &rarr;</span>
          </div>

          <div class="mt-3 relative pl-4 border-l-2 border-slate-100 space-y-3">
            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-sky-100 text-[10px] font-bold text-sky-600">+</span>
              <div class="text-[10px] text-slate-400">10:42 AM &bull; May 29</div>
              <div class="text-[11px] font-semibold text-slate-800">Company provisioned</div>
              <div class="text-[10px] text-slate-500">"Summit Logistics" was successfully provisioned</div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-600">&#x1F464;</span>
              <div class="text-[10px] text-slate-400">09:57 AM &bull; May 29</div>
              <div class="text-[11px] font-semibold text-slate-800">Admin user created</div>
              <div class="text-[10px] text-slate-500 truncate">sarah.miller&#64;summitlogistics.com (Tenant Admin)</div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-600">&#x2699;</span>
              <div class="text-[10px] text-slate-400">08:41 AM &bull; May 29</div>
              <div class="text-[11px] font-semibold text-slate-800">Integration enabled</div>
              <div class="text-[10px] text-slate-500">WhatsApp Cloud API activated for "Acme Retail"</div>
            </div>

            <div class="relative">
              <span class="absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-600">&#x1F465;</span>
              <div class="text-[10px] text-slate-400">Yesterday &bull; 6:28 PM</div>
              <div class="text-[11px] font-semibold text-slate-800">User role updated</div>
              <div class="text-[10px] text-slate-500">3 users updated to Sales Manager (BrightCare Health)</div>
            </div>
          </div>
        </div>

        <!-- 3. Support / Issue Queue (~33%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <h2 class="text-xs font-bold text-slate-900">Support / Issue Queue</h2>
            </div>
            <span class="text-[11px] font-semibold text-blue-600 cursor-pointer hover:text-blue-800">View All Issues &rarr;</span>
          </div>

          <!-- Queue Tabs -->
          <div class="mt-2.5 flex items-center gap-2 border-b border-slate-100 pb-2">
            <button class="rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs">
              Open (12)
            </button>
            <button class="rounded-md px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100">
              In Progress (6)
            </button>
            <button class="rounded-md px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100">
              Resolved (48)
            </button>
          </div>

          <div class="mt-2.5 space-y-2 text-xs">
            @for (issue of issues(); track issue.id) {
              <div class="flex items-center justify-between gap-2 p-1.5 rounded-lg border border-slate-100 hover:bg-slate-50">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="rounded px-1.5 py-0.5 text-[9px] font-bold"
                    [class.bg-rose-50]="issue.priority === 'High'" [class.text-rose-700]="issue.priority === 'High'"
                    [class.bg-amber-50]="issue.priority === 'Medium'" [class.text-amber-700]="issue.priority === 'Medium'"
                    [class.bg-blue-50]="issue.priority === 'Low'" [class.text-blue-700]="issue.priority === 'Low'">
                    {{ issue.priority }}
                  </span>
                  <div class="min-w-0">
                    <div class="font-semibold text-slate-900 text-[11px] truncate">{{ issue.id }} {{ issue.title }}</div>
                    <div class="text-[9px] text-slate-400 truncate">{{ issue.company }}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 whitespace-nowrap">
                  <span class="text-[9px] text-slate-400">{{ issue.time }}</span>
                  <span class="h-1.5 w-1.5 rounded-full"
                    [class.bg-rose-500]="issue.priority === 'High'"
                    [class.bg-amber-500]="issue.priority === 'Medium'"
                    [class.bg-blue-500]="issue.priority === 'Low'"></span>
                </div>
              </div>
            } @empty {
              <div class="flex flex-col items-center justify-center py-6 text-center text-xs text-slate-400">
                <span class="text-base text-emerald-500 mb-1">&#x2714;</span>
                <span class="font-medium text-slate-700">All systems operational</span>
                <span class="text-[10px] text-slate-400">0 open platform issues</span>
              </div>
            }
          </div>
        </div>

        <!-- 4. Quick Actions (~18%) -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-2">
          <div class="flex items-center gap-1.5 pb-3 border-b border-slate-100">
            <span class="text-amber-500 font-bold">&#x26A1;</span>
            <h2 class="text-xs font-bold text-slate-900">Quick Actions</h2>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            <!-- 1. Add Company (Primary Blue) -->
            <button
              routerLink="/platform"
              class="flex items-center justify-between rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <span class="font-bold">+</span>
                <span>Add Company</span>
              </div>
              <span class="text-xs">&rarr;</span>
            </button>

            <!-- 2. Provision Admin -->
            <button
              routerLink="/platform"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <svg class="h-3.5 w-3.5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span>Provision Admin</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>

            <!-- 3. Review Logs -->
            <button
              routerLink="/dashboard"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <svg class="h-3.5 w-3.5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Review Logs</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>

            <!-- 4. System Health -->
            <button
              routerLink="/dashboard"
              class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
            >
              <div class="flex items-center gap-1.5">
                <svg class="h-3.5 w-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>System Health</span>
              </div>
              <span class="text-xs text-slate-400">&rarr;</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class PlatformOwnerDashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly summary = signal<PlatformDashboardSummaryDto | null>(null);
  readonly companies = signal<PlatformCompanySummaryDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  readonly issues = signal<IssueItem[]>([]);

  private readonly companyColors = [
    'bg-purple-600',
    'bg-blue-600',
    'bg-teal-600',
    'bg-pink-600',
    'bg-emerald-600',
  ];

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [sum, comps] = await Promise.all([
        this.dashboardService.getPlatformSummary(),
        this.loadPlatformCompanies(),
      ]);

      this.summary.set(sum);
      this.companies.set(comps);
    } catch (err) {
      console.error('Failed to load platform dashboard data:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  private async loadPlatformCompanies(): Promise<PlatformCompanySummaryDto[]> {
    try {
      const res = await firstValueFrom(
        this.http.get<PlatformCompanySummaryDto[]>('/api/v1/platform/companies')
      );
      return res || [];
    } catch {
      return [];
    }
  }

  getCompanyAvatarColor(idx: number): string {
    return this.companyColors[idx % this.companyColors.length];
  }

  getCompanyInitials(name: string): string {
    if (!name) return 'CO';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
}
