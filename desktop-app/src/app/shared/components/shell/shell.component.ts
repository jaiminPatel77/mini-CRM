import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription } from 'rxjs';
import { ConnectionState, NotificationDto } from '../../../core/models/notification.models';
import { ApiHealthService } from '../../../core/services/api-health.service';
import { AuthService } from '../../../core/services/auth.service';
import { ElectronBridgeService } from '../../../core/services/electron-bridge.service';
import { NotificationService } from '../../../core/services/notification.service';
import { SignalRService } from '../../../core/services/signalr.service';
import { ChangePasswordFormComponent } from '../password/change-password-form.component';

interface NavItem {
  readonly label: string;
  readonly route: string;
  readonly iconName: string;
  readonly badge?: string;
  readonly badgeClass?: string;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, ChangePasswordFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen w-screen flex-col overflow-hidden bg-[#f4f7fb] text-slate-900 font-sans antialiased">
      <!-- Windows Desktop Window Bar & Header -->
      <header class="flex h-13 shrink-0 items-center justify-between border-b border-slate-200/90 bg-white px-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] z-20">
        <!-- Left: Logo & Company Selector & Role Badge & Status -->
        <div class="flex items-center gap-2.5">
          <!-- Logo Brand -->
          <div class="flex items-center gap-2 pr-2.5 border-r border-slate-200/80">
            <div class="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-white shadow-xs">
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M4 19h4V5H4v14zm6 0h4V9h-4v10zm6 0h4v-6h-4v6z" />
              </svg>
            </div>
            <span class="text-sm font-bold tracking-tight text-slate-900">Mini CRM</span>
          </div>

          <!-- Company Pill (tenant of the current session) -->
          @if (!auth.isPlatformOwner()) {
            <div class="flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-2xs">
              <span class="flex h-4 w-4 items-center justify-center rounded bg-blue-600 text-[10px] font-bold text-white">+</span>
              <span class="truncate max-w-[150px]">{{ auth.currentUser()?.companyName || 'Company' }}</span>
            </div>
          } @else {
            <div class="flex items-center gap-2 rounded-lg border border-purple-200 bg-purple-50/60 px-2.5 py-1 text-xs font-semibold text-purple-800 shadow-2xs">
              <span class="text-purple-600">&#x1F451;</span>
              <span>Platform Owner</span>
            </div>
          }

          <!-- Role Pill Badge (for tenants) -->
          @if (!auth.isPlatformOwner()) {
            <div class="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold shadow-2xs"
              [class.border-blue-200]="auth.isCompanyAdmin()" [class.bg-blue-50/60]="auth.isCompanyAdmin()" [class.text-blue-700]="auth.isCompanyAdmin()"
              [class.border-slate-200]="auth.isEmployee()" [class.bg-slate-50]="auth.isEmployee()" [class.text-slate-700]="auth.isEmployee()">
              @if (auth.isCompanyAdmin()) {
                <span class="text-blue-600">&#x1F451;</span>
                <span>Admin</span>
              } @else {
                <svg class="h-3.5 w-3.5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span>Employee</span>
              }
            </div>
          }

          <!-- API Online Pill -->
          <div class="hidden sm:flex items-center gap-1.5 rounded-md border border-slate-200/90 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
            <span class="font-mono text-slate-400">&lt;/&gt;</span>
            <span class="h-2 w-2 rounded-full"
              [class.bg-emerald-500]="apiHealth.connectionState() === 'online'"
              [class.bg-amber-400]="apiHealth.connectionState() === 'checking'"
              [class.bg-rose-500]="apiHealth.connectionState() === 'offline'"></span>
            <span>API: {{ apiHealth.connectionState() === 'online' ? 'Online' : apiHealth.connectionState() === 'checking' ? 'Checking' : 'Offline' }}</span>
          </div>

          <!-- SignalR Live Sync Pill -->
          @if (auth.currentUser()?.companyId) {
            <div class="hidden md:flex items-center gap-1.5 rounded-md border border-slate-200/90 bg-white px-2 py-0.5 text-[11px] font-medium shadow-2xs"
              [class.text-emerald-700]="signalRState() === 'connected'"
              [class.text-amber-700]="signalRState() === 'connecting' || signalRState() === 'reconnecting'"
              [class.text-slate-500]="signalRState() === 'disconnected'">
              <span class="text-xs">&#x21BB;</span>
              <span>Live Sync: {{ signalRState() === 'connected' ? 'Active' : signalRState() === 'connecting' ? 'Connecting' : 'Offline' }}</span>
            </div>
          }
        </div>

        <!-- Middle: Global Search -->
        <div class="hidden lg:flex items-center flex-1 max-w-sm mx-4">
          <div class="relative w-full">
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5">
              <svg class="h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Search leads, people, notes..."
              class="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1 pl-8 pr-14 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none transition-colors"
            />
            <div class="absolute inset-y-0 right-0 flex items-center pr-2">
              <kbd class="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-400 shadow-2xs">Ctrl + K</kbd>
            </div>
          </div>
        </div>

        <!-- Right: Notifications, User Profile & Window Controls -->
        <div class="flex items-center gap-2.5">
          <!-- Notification Bell & Flyout -->
          <div class="relative" (click)="$event.stopPropagation()">
            <button
              (click)="toggleNotifications($event)"
              class="relative rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              title="Notifications"
            >
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              @if (notificationService.unreadCount() > 0) {
                <span class="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 text-[9px] font-bold text-white shadow-xs">
                  {{ notificationService.unreadCount() > 99 ? '99+' : notificationService.unreadCount() }}
                </span>
              }
            </button>

            <!-- Notification Flyout Dropdown -->
            @if (isNotificationOpen()) {
              <div
                class="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden"
              >
                <!-- Flyout Header -->
                <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-slate-800">Notifications</span>
                    @if (notificationService.unreadCount() > 0) {
                      <span class="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                        {{ notificationService.unreadCount() }} new
                      </span>
                    }
                  </div>
                  @if (notificationService.unreadCount() > 0) {
                    <button
                      (click)="markAllNotificationsRead()"
                      class="text-[11px] font-medium text-blue-600 hover:text-blue-800 transition-colors"
                    >
                      Mark all read
                    </button>
                  }
                </div>

                <!-- Flyout Items List -->
                <div class="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  @if (notificationService.isLoading()) {
                    <div class="py-6 text-center text-xs text-slate-400">Loading notifications...</div>
                  } @else if (notificationService.notifications().length === 0) {
                    <div class="py-8 text-center">
                      <div class="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-2">
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                        </svg>
                      </div>
                      <p class="text-xs font-semibold text-slate-700">No notifications yet</p>
                      <p class="text-[10px] text-slate-400">You're all caught up!</p>
                    </div>
                  } @else {
                    @for (item of notificationService.notifications(); track item.notificationId) {
                      <div
                        (click)="selectNotification(item)"
                        class="p-3 text-left hover:bg-slate-50 cursor-pointer transition-colors flex gap-2.5 items-start"
                        [class.bg-blue-50/20]="!item.isRead"
                      >
                        <!-- Priority Indicator Dot -->
                        <div class="mt-1 shrink-0">
                          @switch (item.priority) {
                            @case ('Urgent') {
                              <span class="inline-block h-2 w-2 rounded-full bg-rose-500"></span>
                            }
                            @case ('Important') {
                              <span class="inline-block h-2 w-2 rounded-full bg-amber-500"></span>
                            }
                            @default {
                              <span class="inline-block h-2 w-2 rounded-full bg-blue-500"></span>
                            }
                          }
                        </div>

                        <div class="min-w-0 flex-1">
                          <div class="flex items-center justify-between gap-1">
                            <span class="text-xs font-semibold text-slate-900 truncate" [class.font-bold]="!item.isRead">
                              {{ item.title }}
                            </span>
                            <span class="text-[10px] text-slate-400 shrink-0">
                              {{ item.createdAt | date: 'shortTime' }}
                            </span>
                          </div>
                          <p class="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                            {{ item.body }}
                          </p>
                        </div>

                        @if (!item.isRead) {
                          <span class="mt-1 h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" title="Unread"></span>
                        }
                      </div>
                    }
                  }
                </div>
              </div>
            }
          </div>

          <!-- User Profile Dropdown Pill -->
          @if (auth.currentUser(); as user) {
            <div class="flex items-center gap-2 border-l border-slate-200 pl-2.5">
              <div class="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-[11px] font-bold text-white shadow-2xs">
                {{ user.fullName ? user.fullName.charAt(0) : 'U' }}
              </div>
              <div class="flex items-center gap-1">
                <span class="text-xs font-semibold text-slate-800">{{ user.fullName || user.email }}</span>
              </div>
              <button
                (click)="openPasswordDialog()"
                class="ml-1 shrink-0 rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                title="Change password"
                aria-label="Change password"
              >
                <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
              </button>
              <button
                (click)="handleLogout()"
                class="ml-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors"
                title="Sign out of Mini CRM"
              >
                Sign Out
              </button>
            </div>
          }

          <!-- Desktop Window Controls (Minimize / Maximize / Close) -->
          <div class="flex items-center border-l border-slate-200 pl-2 text-slate-400">
            <button class="h-6 w-6 flex items-center justify-center rounded hover:bg-slate-100 hover:text-slate-700 text-sm" title="Minimize">&minus;</button>
            <button class="h-6 w-6 flex items-center justify-center rounded hover:bg-slate-100 hover:text-slate-700 text-xs" title="Maximize">&#x25A2;</button>
            <button class="h-6 w-6 flex items-center justify-center rounded hover:bg-rose-50 hover:text-rose-600 text-sm" title="Close">&times;</button>
          </div>
        </div>
      </header>

      <!-- Previous sign-in, shown once after login so a user can spot someone else using the account -->
      @if (auth.lastSignIn(); as last) {
        <div role="status" class="flex shrink-0 items-center justify-between gap-3 border-b border-blue-100 bg-blue-50 px-4 py-1.5 text-xs text-slate-700">
          <span>
            Your last sign-in was {{ last.at | date: 'medium' }}@if (last.ip) { from {{ last.ip }}}.
            If that was not you,
            <button class="font-semibold text-blue-700 underline" (click)="openPasswordDialog()">change your password</button>.
          </span>
          <button class="font-semibold text-slate-600 hover:text-slate-900" (click)="auth.lastSignIn.set(null)">Dismiss</button>
        </div>
      }
      @if (passwordChanged()) {
        <div role="status" class="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs text-emerald-800">
          <span>Your password was changed. All your other devices were signed out.</span>
          <button class="font-semibold hover:text-emerald-950" (click)="passwordChanged.set(false)">Dismiss</button>
        </div>
      }

      @if (showPasswordDialog()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="change-password-title" class="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="change-password-title" class="mb-4 text-lg font-bold text-slate-900">Change password</h2>
            <app-change-password-form (changed)="onPasswordChanged()" (cancelled)="showPasswordDialog.set(false)" />
          </div>
        </div>
      }

      <!-- Main Layout Body -->
      <div class="flex flex-1 overflow-hidden">
        <!-- Sidebar Navigation (Width ~215px) -->
        <aside class="flex w-[215px] shrink-0 flex-col border-r border-slate-200/90 bg-white shadow-[1px_0_2px_rgba(0,0,0,0.02)]" aria-label="Sidebar Navigation">
          <nav class="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
            <!-- Platform Owner Navigation -->
            @if (auth.isPlatformOwner()) {
              @for (item of platformNav; track item.label) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="bg-blue-50 text-blue-600 font-semibold border-blue-200"
                  [routerLinkActiveOptions]="{ exact: true }"
                  class="flex items-center justify-between rounded-lg border border-transparent px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                >
                  <div class="flex items-center gap-2.5">
                    @switch (item.iconName) {
                      @case ('dashboard') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                      }
                      @case ('announcements') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" /></svg>
                      }
                      @case ('companies') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                      }
                      @case ('provisioning') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
                      }
                      @case ('users') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                      }
                      @case ('health') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                      }
                      @case ('integrations') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" /></svg>
                      }
                      @case ('audit') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                      }
                      @case ('billing') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                      }
                      @default {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                      }
                    }
                    <span>{{ item.label }}</span>
                  </div>
                  @if (item.badge) {
                    <span class="rounded px-1.5 py-0.5 text-[9px] font-semibold" [ngClass]="item.badgeClass || 'bg-slate-100 text-slate-600'">{{ item.badge }}</span>
                  }
                </a>
              }
            }

            <!-- Company Admin Navigation -->
            @if (auth.isCompanyAdmin()) {
              @for (item of adminNav; track item.label) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="bg-blue-50 text-blue-600 font-semibold border-blue-200"
                  [routerLinkActiveOptions]="{ exact: true }"
                  class="flex items-center justify-between rounded-lg border border-transparent px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                >
                  <div class="flex items-center gap-2.5">
                    @switch (item.iconName) {
                      @case ('dashboard') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                      }
                      @case ('leads') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                      }
                      @case ('kanban') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" /></svg>
                      }
                      @case ('timeline') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      }
                      @case ('comments') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                      }
                      @case ('employees') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                      }
                      @case ('settings') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                      }
                      @case ('whatsapp') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                      }
                      @case ('reports') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                      }
                    }
                    <span>{{ item.label }}</span>
                  </div>
                </a>
              }
            }

            <!-- Employee Navigation -->
            @if (auth.isEmployee()) {
              @for (item of employeeNav; track item.label) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="bg-blue-50 text-blue-600 font-semibold border-blue-200"
                  [routerLinkActiveOptions]="{ exact: true }"
                  class="flex items-center justify-between rounded-lg border border-transparent px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                >
                  <div class="flex items-center gap-2.5">
                    @switch (item.iconName) {
                      @case ('dashboard') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                      }
                      @case ('leads') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                      }
                      @case ('kanban') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" /></svg>
                      }
                      @case ('timeline') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      }
                      @case ('comments') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                      }
                      @case ('messages') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                      }
                      @case ('tasks') {
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
                      }
                    }
                    <span>{{ item.label }}</span>
                  </div>
                  @if (item.badge) {
                    <span class="rounded-full bg-blue-600 px-1.5 py-0.2 text-[9px] font-bold text-white">{{ item.badge }}</span>
                  }
                </a>
              }
            }
          </nav>

          <!-- Sidebar Footer with App Version matching references -->
          <div class="border-t border-slate-100 p-3">
            <div class="flex items-center gap-2 rounded-lg bg-slate-50/80 px-2.5 py-2 border border-slate-200/60">
              <div class="flex h-6 w-6 items-center justify-center rounded bg-blue-600 text-white font-bold text-[10px] shadow-2xs">
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </div>
              <div class="min-w-0 flex-1 text-xs">
                <div class="font-bold text-slate-800 text-[11px] leading-tight">Mini CRM</div>
                <div class="text-[10px] text-slate-400 leading-tight">v{{ appVersion() }}</div>
              </div>
            </div>
          </div>
        </aside>

        <!-- Main Page Content Area -->
        <main class="flex-1 overflow-y-auto bg-[#f4f7fb] p-5">
          <router-outlet />
        </main>
      </div>

      <!-- Selected Notification View Modal -->
      @if (selectedNotification(); as n) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div class="w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div class="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-slate-50/50">
              <div class="flex items-center gap-2">
                <span
                  class="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  [class.bg-rose-100]="n.priority === 'Urgent'"
                  [class.text-rose-700]="n.priority === 'Urgent'"
                  [class.bg-amber-100]="n.priority === 'Important'"
                  [class.text-amber-700]="n.priority === 'Important'"
                  [class.bg-blue-100]="n.priority === 'Standard'"
                  [class.text-blue-700]="n.priority === 'Standard'"
                >
                  {{ n.priority }}
                </span>
                <span class="text-[11px] text-slate-400">{{ n.createdAt | date: 'medium' }}</span>
              </div>
              <button (click)="selectedNotification.set(null)" class="text-slate-400 hover:text-slate-600 text-lg">&times;</button>
            </div>
            <div class="p-4 space-y-2">
              <h3 class="text-sm font-bold text-slate-900">{{ n.title }}</h3>
              <p class="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">{{ n.body }}</p>
            </div>
            <div class="border-t border-slate-100 px-4 py-2.5 flex justify-end">
              <button
                (click)="selectedNotification.set(null)"
                class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ShellComponent implements OnInit, OnDestroy {
  private readonly bridge = inject(ElectronBridgeService);
  readonly apiHealth = inject(ApiHealthService);
  readonly auth = inject(AuthService);
  readonly signalR = inject(SignalRService);
  readonly notificationService = inject(NotificationService);

  readonly isElectron = this.bridge.isElectron;
  readonly appVersion = signal<string>('');
  readonly signalRState = signal<ConnectionState>('disconnected');
  readonly isNotificationOpen = signal<boolean>(false);
  readonly selectedNotification = signal<NotificationDto | null>(null);
  private signalRSub: Subscription | null = null;

  readonly employeeNav: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', iconName: 'dashboard' },
    { label: 'My Leads', route: '/leads', iconName: 'leads' },
    { label: 'Kanban Board', route: '/kanban', iconName: 'kanban' },
    { label: 'Activity Timeline', route: '/activities', iconName: 'timeline' },
    { label: 'Comments / Notes', route: '/comments', iconName: 'comments' },
  ];

  readonly adminNav: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', iconName: 'dashboard' },
    { label: 'Leads', route: '/leads', iconName: 'leads' },
    { label: 'Kanban Board', route: '/kanban', iconName: 'kanban' },
    { label: 'Activity Timeline', route: '/activities', iconName: 'timeline' },
    { label: 'Comments / Notes', route: '/comments', iconName: 'comments' },
    { label: 'Employees', route: '/employees', iconName: 'employees' },
    { label: 'Company Settings', route: '/settings/company', iconName: 'settings' },
    { label: 'WhatsApp Settings', route: '/settings/whatsapp', iconName: 'whatsapp' },
    { label: 'Reports / Export', route: '/leads', iconName: 'reports' },
  ];

  readonly showPasswordDialog = signal(false);
  readonly passwordChanged = signal(false);

  readonly platformNav: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', iconName: 'dashboard' },
    { label: 'Announcements', route: '/platform/announcements', iconName: 'announcements' },
    { label: 'Companies', route: '/platform', iconName: 'companies' },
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
      this.notificationService.loadNotifications().subscribe({ error: () => {} });
    }
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.isNotificationOpen()) {
      this.isNotificationOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isNotificationOpen()) {
      this.isNotificationOpen.set(false);
    }
  }

  toggleNotifications(event?: Event): void {
    event?.stopPropagation();
    const nextState = !this.isNotificationOpen();
    this.isNotificationOpen.set(nextState);
    if (nextState && this.auth.currentUser()?.companyId) {
      this.notificationService.loadNotifications().subscribe({ error: () => {} });
    }
  }

  markAllNotificationsRead(): void {
    this.notificationService.markAllAsRead().subscribe({ error: () => {} });
  }

  selectNotification(item: NotificationDto): void {
    this.selectedNotification.set(item);
    this.isNotificationOpen.set(false);
    if (!item.isRead) {
      this.notificationService.markAsRead(item.notificationId).subscribe({ error: () => {} });
    }
  }

  openPasswordDialog(): void {
    this.passwordChanged.set(false);
    this.showPasswordDialog.set(true);
  }

  async onPasswordChanged(): Promise<void> {
    this.showPasswordDialog.set(false);
    this.auth.lastSignIn.set(null);
    this.passwordChanged.set(true);

    // The server closed this user's real-time connections; reconnect with the new session.
    if (this.auth.currentUser()?.companyId) {
      await this.signalR.stop();
      await this.signalR.start();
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
