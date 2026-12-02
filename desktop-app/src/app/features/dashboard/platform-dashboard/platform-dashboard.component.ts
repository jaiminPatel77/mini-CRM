import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompanyDto } from '../../../core/models/auth.models';
import { PlatformDashboardSummaryDto } from '../../../core/models/dashboard.models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { PlatformService } from '../../../core/services/platform.service';
import { avatarColor, failedSections, failedSectionsMessage, formatRelative, initials } from '../dashboard-widgets';

const SECTION_LABELS: Record<string, string> = { summary: 'platform metrics', companies: 'companies' };

/**
 * Platform Owner dashboard: platform-wide metrics from /platform/dashboard/summary and the tenant list
 * from /platform/companies (via PlatformService, which uses the configured API base URL + auth header).
 * WhatsApp sync health and alerts are computed server-side from the webhook inbox.
 */
@Component({
  selector: 'app-platform-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-slate-900">Platform Owner Dashboard</h1>
          <p class="text-xs text-slate-500">All tenants &middot; {{ today | date: 'EEEE, MMM d, y' }}</p>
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

      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        @for (kpi of kpis(); track kpi.label) {
          <div class="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div class="truncate text-[10px] font-medium text-slate-500">{{ kpi.label }}</div>
            <div class="text-lg font-extrabold leading-tight tracking-tight" [ngClass]="kpi.tone ?? 'text-slate-900'">{{ kpi.value }}</div>
            <div class="mt-0.5 truncate text-[10px] text-slate-400">{{ kpi.hint }}</div>
          </div>
        }
      </div>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- Companies -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-7">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-xs font-bold text-slate-900">Companies Overview</h2>
            <a routerLink="/platform" class="text-[11px] font-semibold text-blue-600 hover:underline">Manage companies</a>
          </div>
          @if (companies().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">{{ isLoading() ? 'Loading…' : 'No companies provisioned yet.' }}</p>
          } @else {
            <table class="mt-2 w-full text-left text-[11px]">
              <thead class="text-slate-400">
                <tr>
                  <th class="py-1 font-medium">Company</th>
                  <th class="py-1 font-medium">Admin</th>
                  <th class="py-1 text-right font-medium">Active users</th>
                  <th class="py-1 font-medium">Status</th>
                  <th class="py-1 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                @for (c of companies().slice(0, 8); track c.companyId) {
                  <tr class="border-t border-slate-50">
                    <td class="py-1.5">
                      <div class="flex items-center gap-2">
                        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[9px] font-bold text-white" [ngClass]="avatarColor(c.name)">{{ initials(c.name) }}</span>
                        <div class="min-w-0">
                          <div class="max-w-[150px] truncate font-semibold text-slate-900">{{ c.name }}</div>
                          <div class="text-[10px] text-slate-400">{{ c.companyCode }}</div>
                        </div>
                      </div>
                    </td>
                    <td class="max-w-[150px] truncate text-slate-600">{{ c.adminEmail || '—' }}</td>
                    <td class="text-right text-slate-700">{{ c.employeeCount ?? 0 }}</td>
                    <td>
                      <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" [ngClass]="c.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'">
                        {{ c.isActive ? 'Active' : 'Suspended' }}
                      </span>
                    </td>
                    <td class="text-slate-500">{{ relative(c.createdAtUtc) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <!-- Tenant status -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-2">
          <h2 class="border-b border-slate-100 pb-2 text-xs font-bold text-slate-900">Tenant Status</h2>
          <dl class="mt-3 space-y-2 text-[11px]">
            <div class="flex justify-between"><dt class="text-slate-500">Active</dt><dd class="font-bold text-slate-900">{{ summary()?.activeCompanies ?? 0 }}</dd></div>
            <div class="flex justify-between"><dt class="text-slate-500">Suspended</dt><dd class="font-bold text-slate-900">{{ suspendedCount() }}</dd></div>
            <div class="flex justify-between"><dt class="text-slate-500">New (7 days)</dt><dd class="font-bold text-slate-900">{{ summary()?.recentProvisioningCount ?? 0 }}</dd></div>
            <div class="flex justify-between"><dt class="text-slate-500">Active users</dt><dd class="font-bold text-slate-900">{{ summary()?.totalUsers ?? 0 }}</dd></div>
          </dl>
        </div>

        <!-- WhatsApp integration health -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-3">
          <h2 class="border-b border-slate-100 pb-2 text-xs font-bold text-slate-900">WhatsApp Integration</h2>
          <dl class="mt-3 space-y-2 text-[11px]">
            <div class="flex justify-between"><dt class="text-slate-500">Connected numbers</dt><dd class="font-bold text-slate-900">{{ summary()?.activeWhatsAppAccounts ?? 0 }}</dd></div>
            <div class="flex justify-between">
              <dt class="text-slate-500">Webhook routing (7 days)</dt>
              <dd class="font-bold" [ngClass]="(summary()?.syncHealthPercentage ?? 100) < 95 ? 'text-rose-600' : 'text-emerald-600'">{{ (summary()?.syncHealthPercentage ?? 100) | number: '1.0-1' }}%</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-500">Failed / stuck payloads</dt>
              <dd class="font-bold" [ngClass]="(summary()?.systemAlertsCount ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-600'">{{ summary()?.systemAlertsCount ?? 0 }}</dd>
            </div>
          </dl>
          <p class="mt-3 text-[10px] leading-relaxed text-slate-400">
            Routing = webhook payloads matched to a registered, active number. Failed payloads usually mean a
            PhoneNumberId that is not registered (or is suspended) in any company.
          </p>
        </div>

        <!-- Recently provisioned -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-7">
          <h2 class="border-b border-slate-100 pb-2 text-xs font-bold text-slate-900">Recently Provisioned</h2>
          @if (recentCompanies().length === 0) {
            <p class="py-6 text-center text-xs text-slate-400">No companies yet.</p>
          } @else {
            <ul class="mt-2 divide-y divide-slate-50">
              @for (c of recentCompanies(); track c.companyId) {
                <li class="flex items-center justify-between py-2 text-[11px]">
                  <span class="font-semibold text-slate-800">{{ c.name }} <span class="font-normal text-slate-400">({{ c.companyCode }})</span></span>
                  <span class="text-slate-500">{{ c.createdAtUtc | date: 'MMM d, y, h:mm a' }}</span>
                </li>
              }
            </ul>
          }
        </div>

        <!-- Quick actions -->
        <div class="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-5">
          <h2 class="border-b border-slate-100 pb-2 text-xs font-bold text-slate-900">Quick Actions</h2>
          <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <a routerLink="/platform" class="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">+ Provision Company</a>
            <a routerLink="/platform/announcements" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Send Announcement</a>
            <a routerLink="/platform" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">User Limits</a>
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

  readonly today = new Date();
  readonly summary = signal<PlatformDashboardSummaryDto | null>(null);
  readonly companies = signal<CompanyDto[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly kpis = computed(() => {
    const s = this.summary();
    const alerts = s?.systemAlertsCount ?? 0;
    return [
      { label: 'Total Companies', value: s?.totalCompanies ?? 0, hint: `${s?.recentProvisioningCount ?? 0} in last 7 days` },
      { label: 'Active Companies', value: s?.activeCompanies ?? 0, hint: `${this.suspendedCount()} suspended` },
      { label: 'Active Users', value: s?.totalUsers ?? 0, hint: 'All tenants' },
      { label: 'Total Leads', value: s?.totalLeadsAcrossPlatform ?? 0, hint: 'All tenants' },
      { label: 'WhatsApp Numbers', value: s?.activeWhatsAppAccounts ?? 0, hint: 'Active' },
      { label: 'Webhook Routing', value: `${(s?.syncHealthPercentage ?? 100).toFixed(1)}%`, hint: 'Last 7 days' },
      { label: 'New Companies', value: s?.recentProvisioningCount ?? 0, hint: 'Last 7 days' },
      { label: 'Integration Alerts', value: alerts, hint: alerts === 0 ? 'No failed payloads' : 'Failed / stuck webhooks', tone: alerts > 0 ? 'text-rose-600' : undefined },
    ] as { label: string; value: string | number; hint: string; tone?: string }[];
  });

  readonly suspendedCount = computed(() => {
    const s = this.summary();
    return s ? Math.max(0, s.totalCompanies - s.activeCompanies) : 0;
  });

  readonly recentCompanies = computed(() =>
    [...this.companies()]
      .sort((a, b) => new Date(b.createdAtUtc ?? 0).getTime() - new Date(a.createdAtUtc ?? 0).getTime())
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
      // Metrics and the company list load independently so one failure never blanks the other.
      const [sum, companies] = await Promise.allSettled([
        this.dashboardService.getPlatformSummary(),
        this.platformService.getCompanies(),
      ]);
      if (sum.status === 'fulfilled') this.summary.set(sum.value);
      if (companies.status === 'fulfilled') this.companies.set(companies.value);
      this.errorMessage.set(failedSectionsMessage(failedSections({ summary: sum, companies }), SECTION_LABELS));
    } finally {
      this.isLoading.set(false);
    }
  }

  relative(iso: string | null | undefined): string {
    return formatRelative(iso);
  }
}
