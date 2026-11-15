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
  readonly icon: string;
  readonly badge?: string;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen w-screen flex-col overflow-hidden bg-slate-50 text-slate-900 font-sans">
      <!-- Windows Desktop Window Bar & Header -->
      <header class="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 shadow-xs">
        <!-- Left: Logo & Company Selector & Role Badge & Status -->
        <div class="flex items-center gap-3">
          <!-- Logo Brand -->
          <div class="flex items-center gap-2 pr-2 border-r border-slate-200">
            <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <span class="text-sm font-bold tracking-tight text-slate-900">Mini CRM</span>
          </div>

          <!-- Company Selector Pill (Tenant users) -->
          @if (!auth.isPlatformOwner()) {
            <div class="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-2xs">
              <span class="flex h-4 w-4 items-center justify-center rounded bg-blue-600 text-[10px] font-bold text-white">+</span>
              <span class="truncate max-w-[160px]">{{ auth.currentUser()?.companyName || 'Workspace' }}</span>
              <svg class="h-3 w-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          }

          <!-- Role Pill Badge -->
          <div class="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold"
            [class.border-purple-200]="auth.isPlatformOwner()" [class.bg-purple-50/70]="auth.isPlatformOwner()" [class.text-purple-700]="auth.isPlatformOwner()"
            [class.border-blue-200]="auth.isCompanyAdmin()" [class.bg-blue-50/70]="auth.isCompanyAdmin()" [class.text-blue-700]="auth.isCompanyAdmin()"
            [class.border-slate-200]="auth.isEmployee()" [class.bg-slate-50]="auth.isEmployee()" [class.text-slate-700]="auth.isEmployee()">
            @if (auth.isPlatformOwner() || auth.isCompanyAdmin()) {
              <span>&#x1F451;</span>
            } @else {
              <svg class="h-3.5 w-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            }
            <span>{{ auth.isPlatformOwner() ? 'Platform Owner' : auth.isCompanyAdmin() ? 'Admin' : 'Employee' }}</span>
          </div>

          <!-- API Online Pill -->
          <div class="hidden sm:flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            <span class="font-mono text-slate-400">&lt;/&gt;</span>
            <span class="h-2 w-2 rounded-full"
              [class.bg-emerald-500]="apiHealth.connectionState() === 'online'"
              [class.bg-amber-400]="apiHealth.connectionState() === 'checking'"
              [class.bg-rose-500]="apiHealth.connectionState() === 'offline'"></span>
            <span>API: {{ apiHealth.connectionState() === 'online' ? 'Online' : apiHealth.connectionState() === 'checking' ? 'Checking' : 'Offline' }}</span>
          </div>

          <!-- SignalR Live Sync Pill -->
          @if (auth.currentUser()?.companyId) {
            <div class="hidden md:flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium"
              [class.text-emerald-700]="signalRState() === 'connected'"
              [class.text-amber-700]="signalRState() === 'connecting' || signalRState() === 'reconnecting'"
              [class.text-slate-500]="signalRState() === 'disconnected'">
              <span class="text-xs">&#x21BB;</span>
              <span>Live Sync: {{ signalRState() === 'connected' ? 'Active' : signalRState() === 'connecting' ? 'Connecting' : 'Offline' }}</span>
            </div>
          }
        </div>

        <!-- Middle: Global Search -->
        <div class="hidden xl:flex items-center flex-1 max-w-md mx-6">
          <div class="relative w-full">
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <svg class="h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Search leads, people, notes..."
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-14 text-xs placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <div class="absolute inset-y-0 right-0 flex items-center pr-2">
              <kbd class="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-400 shadow-2xs">Ctrl + K</kbd>
            </div>
          </div>
        </div>

        <!-- Right: Notifications, User Profile & Window Controls -->
        <div class="flex items-center gap-3">
          <!-- Notification Bell -->
          <button class="relative rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" title="Notifications">
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <span class="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-blue-600"></span>
          </button>

          <!-- User Profile & Sign Out -->
          @if (auth.currentUser(); as user) {
            <div class="flex items-center gap-2 border-l border-slate-200 pl-3">
              <div class="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                {{ user.fullName.charAt(0) }}
              </div>
              <div class="hidden sm:block text-left text-xs leading-tight">
                <div class="font-semibold text-slate-900 truncate max-w-[120px]">{{ user.fullName }}</div>
                <div class="text-[10px] text-slate-400 truncate max-w-[120px]">{{ user.email }}</div>
              </div>
              <button
                (click)="handleLogout()"
                class="ml-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                title="Sign out of Mini CRM"
              >
                Sign Out
              </button>
            </div>
          }

          <!-- Desktop Window Controls (Minimize / Maximize / Close) -->
          <div class="hidden md:flex items-center gap-1 border-l border-slate-200 pl-2 text-slate-400">
            <button class="h-6 w-6 flex items-center justify-center rounded hover:bg-slate-100 hover:text-slate-700" title="Minimize">&minus;</button>
            <button class="h-6 w-6 flex items-center justify-center rounded hover:bg-slate-100 hover:text-slate-700" title="Maximize">&#x25A2;</button>
            <button class="h-6 w-6 flex items-center justify-center rounded hover:bg-rose-100 hover:text-rose-600" title="Close">&times;</button>
          </div>
        </div>
      </header>

      <!-- Main Layout Body -->
      <div class="flex flex-1 overflow-hidden">
        <!-- Sidebar Navigation -->
        <aside class="flex w-60 shrink-0 flex-col border-r border-slate-200/80 bg-slate-50/70" aria-label="Sidebar Navigation">
          <nav class="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            <!-- Platform Owner Sidebar Links -->
            @if (auth.isPlatformOwner()) {
              <div class="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Platform Management</div>
              @for (item of platformNav; track item.route) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="bg-blue-50 text-blue-700 font-semibold shadow-2xs border border-blue-100"
                  class="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 transition-colors"
                >
                  <div class="flex items-center gap-2.5">
                    <span class="text-sm text-slate-400 group-hover:text-slate-600" [innerHTML]="item.icon"></span>
                    <span>{{ item.label }}</span>
                  </div>
                  @if (item.badge) {
                    <span class="rounded bg-slate-200/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">{{ item.badge }}</span>
                  }
                </a>
              }
            }

            <!-- Company Tenant Sidebar Links (Admin or Employee) -->
            @if (!auth.isPlatformOwner()) {
              <div class="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Main Menu</div>
              @for (item of (auth.isCompanyAdmin() ? adminWorkspaceNav : employeeWorkspaceNav); track item.route) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="bg-blue-50 text-blue-700 font-semibold shadow-2xs border border-blue-100"
                  class="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 transition-colors"
                >
                  <div class="flex items-center gap-2.5">
                    <span class="text-sm text-slate-400" [innerHTML]="item.icon"></span>
                    <span>{{ item.label }}</span>
                  </div>
                  @if (item.badge) {
                    <span class="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-bold text-blue-700">{{ item.badge }}</span>
                  }
                </a>
              }

              <!-- Company Admin Specific Links -->
              @if (auth.isCompanyAdmin()) {
                <div class="mt-5 mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Company Admin</div>
                @for (item of adminSettingsNav; track item.route) {
                  <a
                    [routerLink]="item.route"
                    routerLinkActive="bg-blue-50 text-blue-700 font-semibold shadow-2xs border border-blue-100"
                    class="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 transition-colors"
                  >
                    <div class="flex items-center gap-2.5">
                      <span class="text-sm text-slate-400" [innerHTML]="item.icon"></span>
                      <span>{{ item.label }}</span>
                    </div>
                    @if (item.badge) {
                      <span class="rounded bg-slate-200/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">{{ item.badge }}</span>
                    }
                  </a>
                }
              }
            }
          </nav>

          <!-- Sidebar Footer with App Version -->
          <div class="border-t border-slate-200/80 p-3">
            <div class="flex items-center gap-2.5 rounded-lg bg-white p-2 border border-slate-200/80 shadow-2xs">
              <div class="flex h-7 w-7 items-center justify-center rounded bg-blue-600 text-white font-bold text-xs">
                M
              </div>
              <div class="min-w-0 flex-1 text-xs">
                <div class="font-semibold text-slate-800">Mini CRM</div>
                <div class="text-[10px] text-slate-400">Desktop v{{ appVersion() }}</div>
              </div>
            </div>
          </div>
        </aside>

        <!-- Main Page Content Area -->
        <main class="flex-1 overflow-y-auto bg-slate-50/50 p-6">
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
  readonly appVersion = signal<string>('1.0.0');
  readonly signalRState = signal<ConnectionState>('disconnected');
  private signalRSub: Subscription | null = null;

  readonly employeeWorkspaceNav: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: '&#x25A6;' },
    { label: 'My Leads', route: '/leads', icon: '&#x1F464;' },
    { label: 'Kanban Board', route: '/kanban', icon: '&#x25A5;' },
    { label: 'Activity Timeline', route: '/activities', icon: '&#x23F0;' },
    { label: 'Comments / Notes', route: '/comments', icon: '&#x1F4AC;' },
  ];

  readonly adminWorkspaceNav: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: '&#x25A6;' },
    { label: 'Leads', route: '/leads', icon: '&#x1F464;' },
    { label: 'Kanban Board', route: '/kanban', icon: '&#x25A5;' },
    { label: 'Activity Timeline', route: '/activities', icon: '&#x23F0;' },
    { label: 'Comments / Notes', route: '/comments', icon: '&#x1F4AC;' },
  ];

  readonly adminSettingsNav: readonly NavItem[] = [
    { label: 'Employees', route: '/employees', icon: '&#x1F465;', badge: 'Admin' },
    { label: 'Company Settings', route: '/settings/company', icon: '&#x2699;', badge: 'Admin' },
    { label: 'WhatsApp Settings', route: '/settings/whatsapp', icon: '&#x2706;', badge: 'Admin' },
  ];

  readonly platformNav: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: '&#x25A6;' },
    { label: 'Companies', route: '/platform', icon: '&#x1F3E2;' },
  ];

  async ngOnInit(): Promise<void> {
    const ver = await this.bridge.getAppVersion();
    if (ver && ver !== '...') {
      this.appVersion.set(ver);
    }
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
