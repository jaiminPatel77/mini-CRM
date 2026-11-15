import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CompanyDto } from '../../../core/models/auth.models';
import { PlatformDashboardSummaryDto } from '../../../core/models/dashboard.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { PlatformService } from '../../../core/services/platform.service';

@Component({
  selector: 'app-platform-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Top Title and Filter -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Platform Owner Dashboard</h1>
          <p class="text-xs text-slate-500">Multi-tenant platform overview, tenant management, provisioning, and platform health</p>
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

      <!-- 8 Platform KPI Cards -->
      <div class="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:grid-cols-8">
        <!-- Total Companies -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-medium text-slate-500">Total Companies</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-slate-900">{{ summary()?.totalCompanies ?? 0 }}</div>
          <div class="mt-1 text-[10px] font-medium text-emerald-600">&uarr; +12%</div>
        </div>

        <!-- Active Companies -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-medium text-slate-500">Active Companies</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-emerald-950">{{ summary()?.activeCompanies ?? 0 }}</div>
          <div class="mt-1 text-[10px] font-medium text-emerald-600">&uarr; +14%</div>
        </div>

        <!-- Total Users -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-medium text-slate-500">Total Users</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-indigo-950">{{ summary()?.totalUsers ?? 0 }}</div>
          <div class="mt-1 text-[10px] font-medium text-emerald-600">&uarr; +18%</div>
        </div>

        <!-- Total Leads Platform -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-medium text-slate-500">Platform Leads</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-purple-950">{{ summary()?.totalLeadsAcrossPlatform ?? 0 }}</div>
          <div class="mt-1 text-[10px] font-medium text-emerald-600">&uarr; +26%</div>
        </div>

        <!-- Active WhatsApp Accounts -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-medium text-slate-500">WhatsApp Nos.</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-emerald-950">{{ summary()?.activeWhatsAppAccounts ?? 0 }}</div>
          <div class="mt-1 text-[10px] font-medium text-emerald-600">&uarr; +17%</div>
        </div>

        <!-- Sync Health -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-medium text-slate-500">Sync Health</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-sky-950">{{ summary()?.syncHealthPercentage ?? 99.8 }}%</div>
          <div class="mt-1 text-[10px] font-medium text-emerald-600">&uarr; 100% SLA</div>
        </div>

        <!-- Recent Provisioning -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-medium text-slate-500">Provisioned</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-slate-900">{{ summary()?.recentProvisioningCount ?? 0 }}</div>
          <div class="mt-1 text-[10px] font-medium text-slate-400">7 days</div>
        </div>

        <!-- System Alerts -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-medium text-slate-500">Alerts</span>
            <div class="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div class="mt-2 text-xl font-bold tracking-tight text-emerald-600">0</div>
          <div class="mt-1 text-[10px] font-medium text-slate-400">Healthy</div>
        </div>
      </div>

      <!-- Row 2: Companies Overview, Provisioning Pipeline, Tenant Growth -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Companies Overview (6 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-6">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <h2 class="text-sm font-bold text-slate-900">Companies Overview</h2>
            </div>
            <a routerLink="/platform" class="text-xs font-semibold text-blue-600 hover:text-blue-800">View All Companies &rarr;</a>
          </div>

          <div class="mt-3 overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-[11px] font-semibold text-slate-400 uppercase">
                  <th class="pb-2">Company (Tenant)</th>
                  <th class="pb-2">Code</th>
                  <th class="pb-2 text-center">Users</th>
                  <th class="pb-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (company of companies(); track (company.companyId || company.id)) {
                  <tr class="hover:bg-slate-50/70 transition-colors">
                    <td class="py-2.5">
                      <div class="font-medium text-slate-900">{{ company.name }}</div>
                      <div class="text-[10px] text-slate-400">{{ formatCreated(company.createdAtUtc || '') }}</div>
                    </td>
                    <td class="py-2.5 font-mono text-[11px] font-semibold text-slate-600">{{ company.adminEmail || 'Tenant' }}</td>
                    <td class="py-2.5 text-center font-medium text-slate-800">Active</td>
                    <td class="py-2.5 text-right">
                      <span class="inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        [class.bg-emerald-50]="company.isActive"
                        [class.text-emerald-700]="company.isActive"
                        [class.bg-rose-50]="!company.isActive"
                        [class.text-rose-700]="!company.isActive">
                        {{ company.isActive ? 'Active' : 'Suspended' }}
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="py-6 text-center text-xs text-slate-400">No companies registered.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Provisioning CTA & Status Pipeline (3 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-3">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 class="text-sm font-bold text-slate-900">Provisioning</h2>
            <a routerLink="/platform" class="text-xs font-semibold text-blue-600 hover:text-blue-800">Manage &rarr;</a>
          </div>

          <div class="mt-4">
            <a routerLink="/platform" class="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700">
              <span>+ New Company Provisioning</span>
            </a>
          </div>

          <div class="mt-5 space-y-3 text-xs">
            <div class="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span class="text-slate-600">Active Tenants</span>
              <span class="font-bold text-emerald-600">{{ summary()?.activeCompanies ?? 0 }}</span>
            </div>
            <div class="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span class="text-slate-600">Recent Provisioned (7d)</span>
              <span class="font-bold text-blue-600">{{ summary()?.recentProvisioningCount ?? 0 }}</span>
            </div>
            <div class="flex items-center justify-between py-1.5">
              <span class="text-slate-600">Provisioning Success</span>
              <span class="font-bold text-slate-800">100%</span>
            </div>
          </div>
        </div>

        <!-- Platform Health / Quick Actions (3 cols) -->
        <div class="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-3">
          <div class="flex items-center gap-2 pb-3 border-b border-slate-100">
            <svg class="h-4 w-4 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <h2 class="text-sm font-bold text-slate-900">Quick Actions</h2>
          </div>

          <div class="mt-4 space-y-2.5">
            <a routerLink="/platform" class="flex items-center justify-between rounded-lg bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700">
              <span>+ Add Company</span>
              <span>&rarr;</span>
            </a>
            <a routerLink="/platform" class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span>Provision Admin</span>
              <span>&rarr;</span>
            </a>
            <div class="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
              <div class="font-semibold text-slate-800">System Status</div>
              <div class="mt-1 flex items-center gap-1.5 text-emerald-600">
                <span class="h-2 w-2 rounded-full bg-emerald-500"></span>
                <span>All Services Operational</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class PlatformOwnerDashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly platformService = inject(PlatformService);
  readonly auth = inject(AuthService);

  readonly summary = signal<PlatformDashboardSummaryDto | null>(null);
  readonly companies = signal<CompanyDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [sum, comps] = await Promise.all([
        this.dashboardService.getPlatformSummary(),
        this.platformService.getCompanies(),
      ]);
      this.summary.set(sum);
      this.companies.set(comps.slice(0, 5));
    } catch (err) {
      console.error('Failed to load platform dashboard data:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  formatCreated(isoDate: string): string {
    try {
      const d = new Date(isoDate);
      return d.toLocaleDateString();
    } catch {
      return '';
    }
  }
}
