import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AnnouncementAudience,
  AnnouncementDto,
  AnnouncementPriority,
  AnnouncementTargetScope,
  CreateAnnouncementRequest,
} from '../../../core/models/notification.models';
import { CompanyDto } from '../../../core/models/auth.models';
import { NotificationService } from '../../../core/services/notification.service';
import { PlatformService } from '../../../core/services/platform.service';

@Component({
  selector: 'app-announcements',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-5">
      <!-- Page Header -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-xl font-bold text-slate-900 tracking-tight">Platform Announcements</h1>
          <p class="text-xs text-slate-500 mt-0.5">
            Broadcast targeted system updates, scheduled maintenance, and policies to tenant companies
          </p>
        </div>
        <button
          (click)="openComposeModal()"
          class="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
        >
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Compose Announcement</span>
        </button>
      </div>

      <!-- Alerts -->
      @if (errorMessage()) {
        <div class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 flex items-center justify-between">
          <span>{{ errorMessage() }}</span>
          <button (click)="errorMessage.set(null)" class="text-rose-500 hover:text-rose-700 font-bold">&times;</button>
        </div>
      }
      @if (successMessage()) {
        <div class="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 flex items-center justify-between">
          <span>{{ successMessage() }}</span>
          <button (click)="successMessage.set(null)" class="text-emerald-500 hover:text-emerald-700 font-bold">&times;</button>
        </div>
      }

      <!-- Top Summary Metrics Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div class="text-[11px] font-medium text-slate-500">Total Announcements</div>
          <div class="text-xl font-bold text-slate-900 mt-1">{{ announcements().length }}</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Platform lifetime total</div>
        </div>

        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div class="text-[11px] font-medium text-slate-500">Active Broadcasts</div>
          <div class="text-xl font-bold text-blue-600 mt-1">{{ activeAnnouncementsCount() }}</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Currently visible in tenant inboxes</div>
        </div>

        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div class="text-[11px] font-medium text-slate-500">Total Deliveries</div>
          <div class="text-xl font-bold text-emerald-600 mt-1">{{ totalDeliveredCount() }}</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Notifications distributed</div>
        </div>

        <div class="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div class="text-[11px] font-medium text-slate-500">Overall Read Rate</div>
          <div class="text-xl font-bold text-indigo-600 mt-1">{{ overallReadRate() }}%</div>
          <div class="text-[10px] text-slate-400 mt-0.5">Read / Delivered ratio</div>
        </div>
      </div>

      <!-- Announcements Table Card -->
      <div class="rounded-xl border border-slate-200/90 bg-white shadow-2xs overflow-hidden">
        <div class="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 bg-slate-50/50">
          <h2 class="text-xs font-bold text-slate-800 uppercase tracking-wider">Broadcast History</h2>
          <span class="text-[11px] text-slate-500">{{ announcements().length }} total broadcasts</span>
        </div>

        @if (isLoading()) {
          <div class="p-8 text-center text-xs text-slate-400">Loading platform announcements...</div>
        } @else if (announcements().length === 0) {
          <div class="p-12 text-center">
            <div class="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600 mb-2">
              <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </div>
            <p class="text-xs font-semibold text-slate-700">No announcements published yet</p>
            <p class="text-[11px] text-slate-400 mt-0.5">Create your first broadcast to notify all or selected companies.</p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-semibold text-slate-600">
                  <th class="py-2.5 px-4">Title & Details</th>
                  <th class="py-2.5 px-3">Audience</th>
                  <th class="py-2.5 px-3">Target Scope</th>
                  <th class="py-2.5 px-3">Priority</th>
                  <th class="py-2.5 px-3">Read Rate</th>
                  <th class="py-2.5 px-3">Status</th>
                  <th class="py-2.5 px-3">Published</th>
                  <th class="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (item of announcements(); track item.announcementId) {
                  <tr class="hover:bg-slate-50/60 transition-colors">
                    <td class="py-3 px-4">
                      <div class="font-semibold text-slate-900">{{ item.title }}</div>
                      <div class="text-[11px] text-slate-500 truncate max-w-xs mt-0.5">{{ item.body }}</div>
                    </td>
                    <td class="py-3 px-3">
                      <span class="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                        {{ item.audience === 'Both' ? 'All Roles' : item.audience === 'AdminOnly' ? 'Admins Only' : 'Employees Only' }}
                      </span>
                    </td>
                    <td class="py-3 px-3">
                      <span class="text-slate-700 font-medium">
                        {{ item.targetScope === 'AllCompanies' ? 'All Companies' : (item.targetCompanyCount + ' Companies') }}
                      </span>
                    </td>
                    <td class="py-3 px-3">
                      @switch (item.priority) {
                        @case ('Urgent') {
                          <span class="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200">
                            Urgent
                          </span>
                        }
                        @case ('Important') {
                          <span class="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                            Important
                          </span>
                        }
                        @default {
                          <span class="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-200">
                            Standard
                          </span>
                        }
                      }
                    </td>
                    <td class="py-3 px-3">
                      <div class="flex items-center gap-1.5">
                        <div class="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            class="h-full bg-blue-600 rounded-full"
                            [style.width.%]="item.totalDeliveredCount > 0 ? (item.totalReadCount / item.totalDeliveredCount * 100) : 0"
                          ></div>
                        </div>
                        <span class="text-[11px] font-medium text-slate-700">
                          {{ item.totalReadCount }}/{{ item.totalDeliveredCount }}
                        </span>
                      </div>
                    </td>
                    <td class="py-3 px-3">
                      <span
                        class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        [class.bg-emerald-50]="item.status === 'Published'"
                        [class.text-emerald-700]="item.status === 'Published'"
                        [class.bg-slate-100]="item.status === 'Revoked'"
                        [class.text-slate-600]="item.status === 'Revoked'"
                      >
                        {{ item.status }}
                      </span>
                    </td>
                    <td class="py-3 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                      {{ item.publishedAt ? (item.publishedAt | date: 'short') : (item.createdAt | date: 'short') }}
                    </td>
                    <td class="py-3 px-4 text-right">
                      @if (item.status === 'Published') {
                        <button
                          (click)="revokeAnnouncement(item.announcementId)"
                          class="rounded border border-rose-200 bg-white px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          Revoke
                        </button>
                      } @else {
                        <span class="text-[11px] text-slate-400 italic">Inactive</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <!-- Compose Announcement Modal -->
      @if (showComposeModal()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div class="w-full max-w-lg rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <!-- Modal Header -->
            <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 class="text-sm font-bold text-slate-900">New Platform Announcement</h3>
              <button (click)="closeComposeModal()" class="text-slate-400 hover:text-slate-600 text-lg">&times;</button>
            </div>

            <!-- Modal Body -->
            <form (ngSubmit)="submitAnnouncement()" class="p-5 space-y-4">
              <!-- Title -->
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Announcement Title *</label>
                <input
                  type="text"
                  [(ngModel)]="form.title"
                  name="title"
                  required
                  placeholder="e.g. Scheduled System Maintenance Notice"
                  class="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  (ngModelChange)="onFormChange()"
                />
              </div>

              <!-- Body -->
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Message Body *</label>
                <textarea
                  [(ngModel)]="form.body"
                  name="body"
                  required
                  rows="4"
                  placeholder="Enter the full announcement details and instructions..."
                  class="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  (ngModelChange)="onFormChange()"
                ></textarea>
              </div>

              <!-- Audience & Priority -->
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Target Audience</label>
                  <select
                    [(ngModel)]="form.audience"
                    name="audience"
                    (ngModelChange)="onFormChange()"
                    class="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="Both">Both (Admins & Employees)</option>
                    <option value="AdminOnly">Company Admins Only</option>
                    <option value="EmployeeOnly">Employees Only</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    [(ngModel)]="form.priority"
                    name="priority"
                    class="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="Standard">Standard (Blue)</option>
                    <option value="Important">Important (Amber)</option>
                    <option value="Urgent">Urgent (Red)</option>
                  </select>
                </div>
              </div>

              <!-- Target Scope -->
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Target Scope</label>
                <div class="flex items-center gap-4 text-xs">
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      [(ngModel)]="form.targetScope"
                      name="targetScope"
                      value="AllCompanies"
                      (change)="onFormChange()"
                      class="text-blue-600 focus:ring-0"
                    />
                    <span>All Tenant Companies</span>
                  </label>
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      [(ngModel)]="form.targetScope"
                      name="targetScope"
                      value="SelectedCompanies"
                      (change)="onFormChange()"
                      class="text-blue-600 focus:ring-0"
                    />
                    <span>Selected Companies Only</span>
                  </label>
                </div>
              </div>

              <!-- Selected Companies Picker -->
              @if (form.targetScope === 'SelectedCompanies') {
                <div class="rounded-lg border border-slate-200 bg-slate-50/50 p-2.5 max-h-32 overflow-y-auto space-y-1.5">
                  <div class="text-[11px] font-semibold text-slate-600 mb-1">Select Companies:</div>
                  @for (c of availableCompanies(); track c.id) {
                    <label class="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        [checked]="isCompanySelected(c.id)"
                        (change)="toggleCompanySelection(c.id)"
                        class="rounded border-slate-300 text-blue-600 focus:ring-0"
                      />
                      <span>{{ c.name }}</span>
                    </label>
                  }
                </div>
              }

              <!-- Live Recipient Preview Banner -->
              <div class="rounded-lg border border-blue-200 bg-blue-50/50 p-2.5 flex items-center justify-between text-xs">
                <div class="flex items-center gap-2 text-blue-700">
                  <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span class="font-medium">
                    Estimated Recipients:
                    <strong class="font-bold">{{ previewRecipientsCount() }}</strong> users across
                    <strong class="font-bold">{{ previewCompaniesCount() }}</strong> companies
                  </span>
                </div>
                @if (isPreviewLoading()) {
                  <span class="text-[10px] text-blue-500 animate-pulse">Calculating...</span>
                }
              </div>

              <!-- Modal Actions -->
              <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  (click)="closeComposeModal()"
                  class="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  [disabled]="isSubmitting() || !isFormValid()"
                  class="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {{ isSubmitting() ? 'Publishing...' : 'Publish Announcement' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class AnnouncementsComponent implements OnInit {
  private readonly notificationService = inject(NotificationService);
  private readonly platformService = inject(PlatformService);

  readonly announcements = signal<AnnouncementDto[]>([]);
  readonly availableCompanies = signal<CompanyDto[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isSubmitting = signal<boolean>(false);
  readonly isPreviewLoading = signal<boolean>(false);
  readonly showComposeModal = signal<boolean>(false);

  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly previewCompaniesCount = signal<number>(0);
  readonly previewRecipientsCount = signal<number>(0);

  form: {
    title: string;
    body: string;
    priority: AnnouncementPriority;
    audience: AnnouncementAudience;
    targetScope: AnnouncementTargetScope;
    selectedCompanyIds: string[];
  } = {
    title: '',
    body: '',
    priority: 'Standard',
    audience: 'Both',
    targetScope: 'AllCompanies',
    selectedCompanyIds: [],
  };

  async ngOnInit(): Promise<void> {
    await this.loadAnnouncements();
    await this.loadCompanies();
  }

  activeAnnouncementsCount(): number {
    return this.announcements().filter((a) => a.status === 'Published').length;
  }

  totalDeliveredCount(): number {
    return this.announcements().reduce((acc, a) => acc + a.totalDeliveredCount, 0);
  }

  overallReadRate(): number {
    const delivered = this.totalDeliveredCount();
    if (delivered === 0) return 0;
    const read = this.announcements().reduce((acc, a) => acc + a.totalReadCount, 0);
    return Math.round((read / delivered) * 100);
  }

  async loadAnnouncements(): Promise<void> {
    this.isLoading.set(true);
    try {
      this.notificationService.getPlatformAnnouncements().subscribe({
        next: (items) => {
          this.announcements.set(items);
          this.isLoading.set(false);
        },
        error: () => {
          this.errorMessage.set('Failed to load platform announcements.');
          this.isLoading.set(false);
        },
      });
    } catch {
      this.isLoading.set(false);
    }
  }

  async loadCompanies(): Promise<void> {
    try {
      const companies = await this.platformService.getCompanies();
      this.availableCompanies.set(companies);
    } catch {
      // Ignored
    }
  }

  openComposeModal(): void {
    this.form = {
      title: '',
      body: '',
      priority: 'Standard',
      audience: 'Both',
      targetScope: 'AllCompanies',
      selectedCompanyIds: [],
    };
    this.showComposeModal.set(true);
    this.triggerPreview();
  }

  closeComposeModal(): void {
    this.showComposeModal.set(false);
  }

  isCompanySelected(companyId?: string): boolean {
    if (!companyId) return false;
    return this.form.selectedCompanyIds.includes(companyId);
  }

  toggleCompanySelection(companyId?: string): void {
    if (!companyId) return;
    if (this.isCompanySelected(companyId)) {
      this.form.selectedCompanyIds = this.form.selectedCompanyIds.filter((id) => id !== companyId);
    } else {
      this.form.selectedCompanyIds.push(companyId);
    }
    this.triggerPreview();
  }

  onFormChange(): void {
    this.triggerPreview();
  }

  triggerPreview(): void {
    this.isPreviewLoading.set(true);
    const req: CreateAnnouncementRequest = {
      title: this.form.title || 'Preview',
      body: this.form.body || 'Preview',
      priority: this.form.priority,
      audience: this.form.audience,
      targetScope: this.form.targetScope,
      targetCompanyIds: this.form.targetScope === 'SelectedCompanies' ? this.form.selectedCompanyIds : undefined,
    };

    this.notificationService.previewRecipients(req).subscribe({
      next: (preview) => {
        this.previewCompaniesCount.set(preview.targetCompanyCount);
        this.previewRecipientsCount.set(preview.estimatedRecipientCount);
        this.isPreviewLoading.set(false);
      },
      error: () => {
        this.isPreviewLoading.set(false);
      },
    });
  }

  isFormValid(): boolean {
    return (
      Boolean(this.form.title.trim()) &&
      Boolean(this.form.body.trim()) &&
      (this.form.targetScope === 'AllCompanies' || this.form.selectedCompanyIds.length > 0)
    );
  }

  submitAnnouncement(): void {
    if (!this.isFormValid()) return;

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const req: CreateAnnouncementRequest = {
      title: this.form.title.trim(),
      body: this.form.body.trim(),
      priority: this.form.priority,
      audience: this.form.audience,
      targetScope: this.form.targetScope,
      targetCompanyIds: this.form.targetScope === 'SelectedCompanies' ? this.form.selectedCompanyIds : undefined,
    };

    this.notificationService.createAndPublishAnnouncement(req).subscribe({
      next: (created) => {
        this.successMessage.set(`Announcement "${created.title}" successfully published!`);
        this.closeComposeModal();
        this.isSubmitting.set(false);
        void this.loadAnnouncements();
      },
      error: (err) => {
        this.errorMessage.set(err?.error?.message ?? 'Failed to publish announcement.');
        this.isSubmitting.set(false);
      },
    });
  }

  revokeAnnouncement(announcementId: string): void {
    this.notificationService.revokeAnnouncement(announcementId).subscribe({
      next: () => {
        this.successMessage.set('Announcement successfully revoked.');
        void this.loadAnnouncements();
      },
      error: () => {
        this.errorMessage.set('Failed to revoke announcement.');
      },
    });
  }
}
