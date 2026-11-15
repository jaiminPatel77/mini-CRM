import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription } from 'rxjs';
import { ConnectionState } from '../../../core/models/notification.models';
import { ApiHealthService } from '../../../core/services/api-health.service';
import { AuthService } from '../../../core/services/auth.service';
import { ElectronBridgeService } from '../../../core/services/electron-bridge.service';
import { SignalRService } from '../../../core/services/signalr.service';

interface NavItem {
  readonly label: string;
  readonly route: string;
  readonly badge?: string;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900">
      <!-- Sidebar -->
      <aside
        class="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white"
        aria-label="Primary Navigation"
      >
        <!-- Brand Header -->
        <div class="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white shadow-xs"
            aria-hidden="true"
          >
            M
          </div>
          <div class="min-w-0">
            <div class="truncate text-sm font-semibold tracking-tight text-slate-900">
              {{ auth.currentUser()?.companyName ?? 'Mini CRM' }}
            </div>
            <div class="truncate text-[11px] text-slate-500">
              {{ auth.isPlatformOwner() ? 'Platform Admin Console' : 'Desktop Workspace' }}
            </div>
          </div>
        </div>

        <!-- Navigation Groups -->
        <nav class="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          <!-- Platform Navigation (Platform Owner only) -->
          @if (auth.isPlatformOwner()) {
            <div>
              <div class="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Platform Admin
              </div>
              <ul class="space-y-0.5">
                @for (item of platformNav; track item.route) {
                  <li>
                    <a
                      [routerLink]="item.route"
                      routerLinkActive="bg-blue-50 text-blue-700 font-medium"
                      class="flex items-center justify-between rounded-lg px-2.5 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <span>{{ item.label }}</span>
                    </a>
                  </li>
                }
              </ul>
            </div>
          }

          <!-- CRM Workspace (Tenant users) -->
          @if (!auth.isPlatformOwner()) {
            <div>
              <div class="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                CRM
              </div>
              <ul class="space-y-0.5">
                @for (item of workspaceNav; track item.route) {
                  <li>
                    <a
                      [routerLink]="item.route"
                      routerLinkActive="bg-blue-50 text-blue-700 font-medium"
                      class="flex items-center justify-between rounded-lg px-2.5 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <span>{{ item.label }}</span>
                    </a>
                  </li>
                }
              </ul>
            </div>
          }

          <!-- Company Admin (CompanyAdmin only) -->
          @if (auth.isCompanyAdmin()) {
            <div>
              <div class="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Company Admin
              </div>
              <ul class="space-y-0.5">
                @for (item of adminNav; track item.route) {
                  <li>
                    <a
                      [routerLink]="item.route"
                      routerLinkActive="bg-blue-50 text-blue-700 font-medium"
                      class="flex items-center justify-between rounded-lg px-2.5 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <span>{{ item.label }}</span>
                      @if (item.badge) {
                        <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                          {{ item.badge }}
                        </span>
                      }
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
        </nav>

        <!-- Runtime Footer -->
        <div class="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <div class="flex items-center justify-between">
            <span>Shell: {{ isElectron ? 'Electron' : 'Browser' }}</span>
            <span class="font-mono text-[11px] text-slate-400">v{{ appVersion() }}</span>
          </div>
        </div>
      </aside>

      <!-- Main Area -->
      <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header class="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div class="flex items-center gap-4">
            <div class="flex items-center gap-2">
              @if (apiHealth.connectionState() === 'online') {
                <span class="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true"></span>
                <span class="text-xs font-medium text-slate-700">
                  API Online v{{ apiHealth.versionInfo()?.apiVersion }}
                </span>
              } @else if (apiHealth.connectionState() === 'checking') {
                <span class="h-2 w-2 animate-pulse rounded-full bg-amber-400" aria-hidden="true"></span>
                <span class="text-xs font-medium text-slate-500">Checking API...</span>
              } @else {
                <span class="h-2 w-2 rounded-full bg-slate-400" aria-hidden="true"></span>
                <span class="text-xs font-medium text-slate-500">API Offline</span>
              }
            </div>

            <!-- SignalR Real-Time Status -->
            @if (auth.currentUser()?.companyId) {
              <div class="flex items-center gap-1.5 border-l border-slate-200 pl-3">
                @if (signalRState() === 'connected') {
                  <span class="relative flex h-2 w-2">
                    <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span class="text-[11px] font-semibold text-emerald-700">Live Sync</span>
                } @else if (signalRState() === 'connecting' || signalRState() === 'reconnecting') {
                  <span class="h-2 w-2 animate-pulse rounded-full bg-amber-500"></span>
                  <span class="text-[11px] font-medium text-amber-600">Reconnecting...</span>
                } @else {
                  <span class="h-2 w-2 rounded-full bg-slate-300"></span>
                  <span class="text-[11px] font-medium text-slate-400">Offline</span>
                }
              </div>
            }
          </div>

          <div class="flex items-center gap-4">
            @if (auth.currentUser(); as user) {
              <div class="flex items-center gap-3">
                <div class="text-right">
                  <div class="text-xs font-semibold text-slate-900">{{ user.fullName }}</div>
                  <div class="text-[11px] text-slate-500">{{ user.email }}</div>
                </div>
                <span
                  class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  [class.bg-purple-100]="user.isPlatformOwner"
                  [class.text-purple-700]="user.isPlatformOwner"
                  [class.bg-blue-100]="user.role === 'CompanyAdmin'"
                  [class.text-blue-700]="user.role === 'CompanyAdmin'"
                  [class.bg-slate-100]="user.role === 'Employee'"
                  [class.text-slate-600]="user.role === 'Employee'"
                >
                  {{ user.isPlatformOwner ? 'Platform Owner' : user.role === 'CompanyAdmin' ? 'Admin' : 'Employee' }}
                </span>
                <button
                  (click)="handleLogout()"
                  class="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                  title="Sign out of Mini CRM"
                >
                  Sign Out
                </button>
              </div>
            }
          </div>
        </header>

        <main class="flex-1 overflow-y-auto p-6">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class ShellComponent implements OnInit, OnDestroy {
  private readonly bridge = inject(ElectronBridgeService);
  readonly apiHealth = inject(ApiHealthService);
  readonly auth = inject(AuthService);
  readonly signalR = inject(SignalRService);

  readonly isElectron = this.bridge.isElectron;
  readonly appVersion = signal<string>('...');
  readonly signalRState = signal<ConnectionState>('disconnected');
  private signalRSub: Subscription | null = null;

  readonly workspaceNav: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard' },
    { label: 'Leads', route: '/leads' },
    { label: 'Kanban Board', route: '/kanban' },
  ];

  readonly adminNav: readonly NavItem[] = [
    { label: 'Employees', route: '/employees', badge: 'Admin' },
    { label: 'Company Settings', route: '/settings/company', badge: 'Admin' },
    { label: 'WhatsApp Settings', route: '/settings/whatsapp', badge: 'Admin' },
  ];

  readonly platformNav: readonly NavItem[] = [
    { label: 'Company Management', route: '/platform' },
  ];

  async ngOnInit(): Promise<void> {
    this.appVersion.set(await this.bridge.getAppVersion());
    void this.apiHealth.probeBackend();

    this.signalRSub = this.signalR.connectionState$.subscribe((state) => {
      this.signalRState.set(state);
    });

    if (this.auth.currentUser()?.companyId) {
      void this.signalR.start();
    }
  }

  async handleLogout(): Promise<void> {
    await this.signalR.stop();
    await this.auth.logout();
  }

  ngOnDestroy(): void {
    this.signalRSub?.unsubscribe();
  }
}
