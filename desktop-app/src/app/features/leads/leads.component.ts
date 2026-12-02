import { CommonModule } from '@angular/common';
import { Component, computed, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import {
  CreateLeadRequest,
  ExportLeadsRequest,
  ExportScope,
  LEAD_STATUS_CONFIG,
  LeadDto,
  LeadFilterParams,
  LeadSource,
  LeadStatus,
  normalizeLeadStatus,
} from '../../core/models/leads.models';
import { AuthService } from '../../core/services/auth.service';
import { CompanyEmployeeService } from '../../core/services/company-employee.service';
import { EmployeeDto } from '../../core/models/auth.models';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';
import { LeadDetailDrawerComponent } from './lead-detail-drawer.component';

@Component({
  selector: 'app-leads',
  standalone: true,
  imports: [CommonModule, FormsModule, LeadDetailDrawerComponent],
  template: `
    <div class="leads-page">
      <!-- Page Header -->
      <div class="page-header">
        <div>
          <div class="flex items-center gap-3">
            <h1 class="page-title">Leads</h1>
            <span class="count-badge">{{ totalCount() }} total</span>
          </div>
          <p class="page-subtitle">Track, assign, and manage customer inquiries across all channels</p>
        </div>
        <div class="flex items-center gap-3">
          @if (canExport()) {
            <div class="export-dropdown-wrap">
              <button
                class="export-btn"
                (click)="toggleExportMenu($event)"
                [disabled]="isExporting()"
              >
                <span>📊</span>
                <span>{{ isExporting() ? 'Exporting...' : 'Export Excel' }}</span>
                <span>▼</span>
              </button>
              @if (showExportMenu()) {
                <div class="export-menu">
                  @if (selectedLeadIds().size > 0) {
                    <button class="export-menu-item font-semibold text-blue-600" (click)="exportSelected()">
                      Export Selected ({{ selectedLeadIds().size }})
                    </button>
                  }
                  @if (hasActiveFilters()) {
                    <button class="export-menu-item" (click)="exportFiltered()">
                      Export Filtered
                    </button>
                  }
                  <button class="export-menu-item" (click)="exportAll()">
                    Export All Leads
                  </button>
                </div>
              }
            </div>
          }
          <button class="primary-btn" (click)="openAddModal()">+ Add Lead</button>
        </div>
      </div>

      <!-- Filters & Search Toolbar -->
      <div class="toolbar-card">
        <div class="search-box">
          <input
            type="text"
            [(ngModel)]="searchQuery"
            (ngModelChange)="onSearchChange()"
            placeholder="Search by customer name or phone..."
            class="search-input"
          />
        </div>

        <div class="filter-group">
          <select [(ngModel)]="selectedStatus" (ngModelChange)="onSearchChange()" class="filter-select">
            <option [ngValue]="null">All Statuses</option>
            @for (opt of statusOptions; track opt.value) {
              <option [ngValue]="opt.value">{{ opt.label }}</option>
            }
          </select>

          @if (!isEmployee()) {
            <select [(ngModel)]="selectedAssigneeId" (ngModelChange)="onSearchChange()" class="filter-select" aria-label="Filter by assignee">
              <option [ngValue]="null">All Assignees</option>
              @for (emp of assignees(); track emp.userId) {
                <option [ngValue]="emp.userId">{{ emp.fullName }}</option>
              }
            </select>
          }

          <label class="date-filter">
            <span>From</span>
            <input type="date" [(ngModel)]="dateFrom" (ngModelChange)="onSearchChange()" class="filter-select" aria-label="Created from" />
          </label>
          <label class="date-filter">
            <span>To</span>
            <input type="date" [(ngModel)]="dateTo" (ngModelChange)="onSearchChange()" class="filter-select" aria-label="Created to" />
          </label>

          @if (hasActiveFilters()) {
            <button class="clear-filters-btn" (click)="clearFilters()">Clear Filters</button>
          }
        </div>
      </div>

      @if (exportError()) {
        <div class="error-state" role="alert">{{ exportError() }}</div>
      }

      <!-- Leads Data Table -->
      <div class="table-card">
        @if (isLoading()) {
          <div class="loading-state">Loading leads...</div>
        } @else if (errorMessage()) {
          <div class="error-state">{{ errorMessage() }}</div>
        } @else if (leads().length === 0) {
          <div class="empty-state">
            <div class="empty-icon">👥</div>
            <h3>No leads found</h3>
            <p>
              @if (hasActiveFilters()) {
                Try adjusting your search query or filters.
              } @else {
                Click "+ Add Lead" to record your first customer lead.
              }
            </p>
          </div>
        } @else {
          <table class="leads-table">
            <thead>
              <tr>
                <th style="width: 40px; text-align: center;">
                  <input
                    type="checkbox"
                    [checked]="isAllSelected()"
                    (change)="toggleSelectAll()"
                    aria-label="Select all leads on page"
                  />
                </th>
                <th>
                  <button class="sort-btn" (click)="sortBy('customerName')">Customer {{ sortIndicator('customerName') }}</button>
                </th>
                <th>
                  <button class="sort-btn" (click)="sortBy('status')">Status {{ sortIndicator('status') }}</button>
                </th>
                <th>Assigned To</th>
                <th>
                  <button class="sort-btn" (click)="sortBy('lastMessageAt')">Last Message {{ sortIndicator('lastMessageAt') }}</button>
                </th>
                <th>
                  <button class="sort-btn" (click)="sortBy('createdAt')">Created Date {{ sortIndicator('createdAt') }}</button>
                </th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (lead of leads(); track lead.id) {
                <tr class="table-row" (click)="selectLead(lead)">
                  <td style="width: 40px; text-align: center;" (click)="$event.stopPropagation()">
                    <input
                      type="checkbox"
                      [checked]="selectedLeadIds().has(lead.id)"
                      (change)="toggleSelectLead(lead.id)"
                      aria-label="Select lead"
                    />
                  </td>
                  <td>
                    <div class="customer-info">
                      <span class="customer-name">{{ lead.customerName }}</span>
                      <span class="customer-phone">{{ lead.phoneNumber ?? 'No phone' }}</span>
                    </div>
                  </td>
                  <td>
                    <span
                      class="status-badge"
                      [ngClass]="getStatusConfig(lead.status).badgeClass"
                    >
                      {{ getStatusConfig(lead.status).label }}
                    </span>
                  </td>
                  <td>
                    <span class="assignee-text">{{ lead.assignedToUserName ?? 'Unassigned' }}</span>
                  </td>
                  <td>
                    <div class="message-preview">
                      {{ lead.lastMessage ?? '—' }}
                    </div>
                  </td>
                  <td class="text-muted text-sm">
                    {{ lead.createdAt | date: 'mediumDate' }}
                  </td>
                  <td class="text-right">
                    <button
                      class="view-btn"
                      (click)="$event.stopPropagation(); selectLead(lead)"
                    >
                      View
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          <!-- Pagination Bar -->
          <div class="pagination-bar">
            <div class="pagination-info">
              Showing page {{ currentPage() }} of {{ totalPages() }} ({{ totalCount() }} items)
            </div>
            <div class="pagination-actions">
              <button
                class="page-btn"
                [disabled]="currentPage() <= 1"
                (click)="goToPage(currentPage() - 1)"
              >
                Previous
              </button>
              <button
                class="page-btn"
                [disabled]="currentPage() >= totalPages()"
                (click)="goToPage(currentPage() + 1)"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Slide-Over Lead Detail Drawer -->
      @if (selectedLead()) {
        <app-lead-detail-drawer
          [lead]="selectedLead()!"
          (closed)="closeDrawer()"
          (leadUpdated)="onLeadUpdated($event)"
        />
      }

      <!-- New Lead Modal -->
      @if (showAddModal()) {
        <div class="modal-backdrop" (click)="closeAddModal()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Add New Lead</h2>
              <button class="modal-close" (click)="closeAddModal()">&times;</button>
            </div>

            @if (addError()) {
              <div class="alert-error">{{ addError() }}</div>
            }

            <form (ngSubmit)="submitAddLead()" class="modal-form">
              <div class="form-group">
                <label>Customer Name *</label>
                <input
                  type="text"
                  [(ngModel)]="newLead.customerName"
                  name="customerName"
                  required
                  placeholder="e.g. Ramesh Patel"
                />
              </div>

              <div class="form-group">
                <label>Phone Number (WhatsApp)</label>
                <input
                  type="text"
                  [(ngModel)]="newLead.phoneNumber"
                  name="phoneNumber"
                  placeholder="+919876543210"
                />
              </div>

              <div class="form-group">
                <label>Lead Source</label>
                <select [(ngModel)]="newLead.source" name="source">
                  <option [ngValue]="1">Manual Entry</option>
                  <option [ngValue]="2">WhatsApp Inquiry</option>
                  <option [ngValue]="3">CSV Import</option>
                </select>
              </div>

              <div class="form-group">
                <label>Initial Message / Inquiry Note</label>
                <textarea
                  [(ngModel)]="newLead.firstMessage"
                  name="firstMessage"
                  rows="3"
                  placeholder="Customer requested quote for product..."
                ></textarea>
              </div>

              <div class="modal-actions">
                <button type="button" class="btn-cancel" (click)="closeAddModal()">Cancel</button>
                <button
                  type="submit"
                  class="primary-btn"
                  [disabled]="isSubmitting() || !newLead.customerName.trim()"
                >
                  {{ isSubmitting() ? 'Creating...' : 'Create Lead' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .leads-page {
        padding: 2rem;
        max-width: 1400px;
        margin: 0 auto;
      }
      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
      }
      .page-title {
        font-size: 1.6rem;
        font-weight: 700;
        color: #0f172a;
        margin: 0;
      }
      .count-badge {
        font-size: 0.8rem;
        font-weight: 600;
        background: #f1f5f9;
        color: #475569;
        padding: 0.2rem 0.6rem;
        border-radius: 9999px;
      }
      .page-subtitle {
        color: #64748b;
        margin: 0.25rem 0 0 0;
        font-size: 0.9rem;
      }
      .primary-btn {
        background: #0284c7;
        color: #ffffff;
        border: none;
        padding: 0.65rem 1.25rem;
        border-radius: 8px;
        font-weight: 600;
        font-size: 0.9rem;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .primary-btn:hover:not(:disabled) {
        background: #0369a1;
      }
      .export-dropdown-wrap {
        position: relative;
      }
      .export-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        padding: 0.65rem 1rem;
        border-radius: 8px;
        font-size: 0.85rem;
        font-weight: 600;
        color: #334155;
        cursor: pointer;
        transition: all 0.15s ease-in-out;
      }
      .export-btn:hover {
        background: #f8fafc;
        border-color: #94a3b8;
      }
      .export-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .export-menu {
        position: absolute;
        top: calc(100% + 4px);
        right: 0;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        min-width: 180px;
        z-index: 50;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .export-menu-item {
        padding: 0.65rem 1rem;
        font-size: 0.85rem;
        text-align: left;
        background: none;
        border: none;
        color: #334155;
        cursor: pointer;
        transition: background-color 0.1s;
      }
      .export-menu-item:hover {
        background-color: #f1f5f9;
        color: #1e293b;
      }
      .toolbar-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 0.85rem 1.25rem;
        margin-bottom: 1.25rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
      }
      .search-box {
        flex: 1;
        max-width: 450px;
      }
      .search-input {
        width: 100%;
        padding: 0.6rem 0.85rem;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        font-size: 0.9rem;
        box-sizing: border-box;
      }
      .filter-group {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      .filter-select {
        padding: 0.6rem 0.85rem;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        font-size: 0.85rem;
        color: #334155;
        background: #ffffff;
      }
      .clear-filters-btn {
        background: none;
        border: none;
        color: #0284c7;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
      }
      .table-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
      }
      .leads-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
      }
      .leads-table th {
        background: #f8fafc;
        padding: 0.85rem 1.25rem;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748b;
        border-bottom: 1px solid #e2e8f0;
      }
      .leads-table td {
        padding: 1rem 1.25rem;
        border-bottom: 1px solid #f1f5f9;
        color: #334155;
      }
      .table-row {
        cursor: pointer;
        transition: background 0.1s ease;
      }
      .table-row:hover {
        background: #f8fafc;
      }
      .customer-info {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
      }
      .customer-name {
        font-weight: 600;
        color: #0f172a;
      }
      .customer-phone {
        font-size: 0.8rem;
        color: #64748b;
      }
      .status-badge {
        display: inline-block;
        padding: 0.25rem 0.65rem;
        border-radius: 9999px;
        font-size: 0.75rem;
        font-weight: 600;
        border-width: 1px;
      }
      .assignee-text {
        font-size: 0.875rem;
        color: #475569;
      }
      .message-preview {
        max-width: 320px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 0.85rem;
        color: #64748b;
      }
      .text-muted {
        color: #64748b;
      }
      .text-sm {
        font-size: 0.85rem;
      }
      .text-right {
        text-align: right;
      }
      .view-btn {
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        padding: 0.35rem 0.75rem;
        border-radius: 6px;
        font-size: 0.8rem;
        font-weight: 600;
        color: #334155;
        cursor: pointer;
      }
      .view-btn:hover {
        background: #e2e8f0;
      }
      .pagination-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 1rem 1.25rem;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
      }
      .pagination-info {
        font-size: 0.85rem;
        color: #64748b;
      }
      .pagination-actions {
        display: flex;
        gap: 0.5rem;
      }
      .page-btn {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        padding: 0.4rem 0.85rem;
        border-radius: 6px;
        font-size: 0.8rem;
        font-weight: 600;
        color: #334155;
        cursor: pointer;
      }
      .page-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .loading-state,
      .empty-state,
      .error-state {
        padding: 4rem 2rem;
        text-align: center;
        color: #64748b;
      }
      .empty-icon {
        font-size: 2.5rem;
        margin-bottom: 0.5rem;
      }
      .empty-state h3 {
        margin: 0;
        font-size: 1.1rem;
        color: #1e293b;
      }
      .empty-state p {
        margin: 0.35rem 0 0 0;
        font-size: 0.9rem;
      }
      .modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 60;
      }
      .modal-card {
        background: #ffffff;
        border-radius: 12px;
        width: 100%;
        max-width: 520px;
        padding: 2rem;
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
      }
      .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.25rem;
      }
      .modal-header h2 {
        margin: 0;
        font-size: 1.25rem;
        color: #0f172a;
      }
      .modal-close {
        background: none;
        border: none;
        font-size: 1.5rem;
        color: #94a3b8;
        cursor: pointer;
      }
      .modal-form {
        display: flex;
        flex-direction: column;
        gap: 1.1rem;
      }
      .form-group {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }
      .form-group label {
        font-size: 0.85rem;
        font-weight: 600;
        color: #334155;
      }
      .form-group input,
      .form-group select,
      .form-group textarea {
        padding: 0.65rem 0.85rem;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        font-size: 0.9rem;
        font-family: inherit;
      }
      .alert-error {
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #b91c1c;
        padding: 0.75rem 1rem;
        border-radius: 6px;
        margin-bottom: 1rem;
        font-size: 0.85rem;
      }
      .modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
        margin-top: 1rem;
      }
      .sort-btn {
        background: none;
        border: none;
        padding: 0;
        font: inherit;
        color: inherit;
        cursor: pointer;
        text-transform: inherit;
        letter-spacing: inherit;
      }
      .sort-btn:hover {
        color: #2563eb;
      }
      .date-filter {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        font-size: 0.75rem;
        color: #64748b;
      }
      .btn-cancel {
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        padding: 0.6rem 1.1rem;
        border-radius: 6px;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
      }
    `,
  ],
})
export class LeadsComponent implements OnInit, OnDestroy {
  private readonly leadsService = inject(LeadsService);
  private readonly signalR = inject(SignalRService);
  private readonly auth = inject(AuthService);
  private readonly employeeService = inject(CompanyEmployeeService);

  private readonly subs: Subscription[] = [];

  readonly leads = signal<LeadDto[]>([]);
  readonly totalCount = signal(0);
  readonly currentPage = signal(1);
  readonly totalPages = signal(1);
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  // Role gating & selection
  readonly canExport = computed(() => this.auth.isCompanyAdmin() || this.auth.isPlatformOwner());
  readonly selectedLeadIds = signal<Set<string>>(new Set());
  readonly isExporting = signal(false);
  readonly showExportMenu = signal(false);

  // Filters & sorting
  searchQuery = '';
  selectedStatus: LeadStatus | null = null;
  selectedAssigneeId: string | null = null;
  dateFrom = '';
  dateTo = '';
  readonly sortField = signal<string>('createdAt');
  readonly sortDescending = signal(true);
  readonly assignees = signal<EmployeeDto[]>([]);
  readonly exportError = signal<string | null>(null);
  readonly isEmployee = computed(() => this.auth.isEmployee());

  // Selected lead for detail drawer
  readonly selectedLead = signal<LeadDto | null>(null);

  // New lead modal
  readonly showAddModal = signal(false);
  readonly isSubmitting = signal(false);
  readonly addError = signal<string | null>(null);
  newLead: CreateLeadRequest = {
    customerName: '',
    phoneNumber: '',
    source: LeadSource.Manual,
    firstMessage: '',
  };

  readonly statusOptions = [
    { value: LeadStatus.New, label: 'New' },
    { value: LeadStatus.Interested, label: 'Interested' },
    { value: LeadStatus.Contacted, label: 'Contacted' },
    { value: LeadStatus.FollowUp, label: 'Follow-up' },
    { value: LeadStatus.Converted, label: 'Converted' },
    { value: LeadStatus.NotInterested, label: 'Not Interested' },
  ];

  ngOnInit(): void {
    void this.loadLeads();
    this.setupSignalR();
    if (!this.auth.isEmployee()) {
      void this.loadAssignees();
    }
  }

  private async loadAssignees(): Promise<void> {
    try {
      const list = await this.employeeService.getEmployees();
      this.assignees.set(list.filter((e) => e.isActive));
    } catch {
      // The assignee filter is optional; the list itself still loads.
      this.assignees.set([]);
    }
  }

  hasActiveFilters(): boolean {
    return Boolean(this.searchQuery || this.selectedStatus !== null || this.selectedAssigneeId || this.dateFrom || this.dateTo);
  }

  /** Current filter in API shape. Dates are the user's local calendar days, sent as UTC instants. */
  private buildFilter(): LeadFilterParams {
    return {
      search: this.searchQuery || undefined,
      status: this.selectedStatus ?? undefined,
      assignedToUserId: this.selectedAssigneeId ?? undefined,
      dateFrom: this.dateFrom ? new Date(`${this.dateFrom}T00:00:00`).toISOString() : undefined,
      dateTo: this.dateTo ? new Date(`${this.dateTo}T23:59:59.999`).toISOString() : undefined,
      sortBy: this.sortField(),
      sortDescending: this.sortDescending(),
    };
  }

  sortBy(field: string): void {
    if (this.sortField() === field) {
      this.sortDescending.update((d) => !d);
    } else {
      this.sortField.set(field);
      this.sortDescending.set(field === 'createdAt' || field === 'lastMessageAt');
    }
    this.currentPage.set(1);
    void this.loadLeads();
  }

  sortIndicator(field: string): string {
    if (this.sortField() !== field) return '';
    return this.sortDescending() ? '▼' : '▲';
  }

  ngOnDestroy(): void {
    for (const sub of this.subs) {
      sub.unsubscribe();
    }
  }

  private setupSignalR(): void {
    this.subs.push(
      this.signalR.leadCreated$.subscribe(() => {
        if (this.currentPage() === 1) {
          void this.loadLeads();
        }
      }),
    );

    this.subs.push(
      this.signalR.leadStatusChanged$.subscribe((evt) => {
        const current = this.leads();
        const found = current.find((l) => l.id === evt.leadId);
        if (found) {
          found.status = evt.newStatus;
          found.version = evt.version;
          this.leads.set([...current]);
        }
      }),
    );

    this.subs.push(
      this.signalR.leadUpdated$.subscribe((updated) => {
        const current = this.leads();
        const idx = current.findIndex((l) => l.id === updated.id);
        if (idx !== -1) {
          current[idx] = updated;
          this.leads.set([...current]);
        }
      }),
    );

    this.subs.push(
      this.signalR.reconnected$.subscribe(() => {
        void this.loadLeads();
      }),
    );
  }

  async loadLeads(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const filter: LeadFilterParams = {
      ...this.buildFilter(),
      pageNumber: this.currentPage(),
      pageSize: 20,
    };

    try {
      const result = await this.leadsService.getLeads(filter);
      this.leads.set(result.items);
      this.totalCount.set(result.totalCount);
      this.totalPages.set(result.totalPages);
    } catch {
      this.errorMessage.set('Failed to load leads from backend.');
    } finally {
      this.isLoading.set(false);
    }
  }

  onSearchChange(): void {
    this.currentPage.set(1);
    void this.loadLeads();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.selectedStatus = null;
    this.selectedAssigneeId = null;
    this.dateFrom = '';
    this.dateTo = '';
    this.currentPage.set(1);
    void this.loadLeads();
  }

  goToPage(page: number): void {
    this.currentPage.set(page);
    void this.loadLeads();
  }

  getStatusConfig(status: unknown) {
    const normalized = normalizeLeadStatus(status);
    return LEAD_STATUS_CONFIG[normalized] ?? LEAD_STATUS_CONFIG[LeadStatus.New];
  }

  selectLead(lead: LeadDto): void {
    this.selectedLead.set(lead);
  }

  closeDrawer(): void {
    this.selectedLead.set(null);
  }

  onLeadUpdated(updated: LeadDto): void {
    this.leads.update((items) =>
      items.map((item) => (item.id === updated.id ? updated : item)),
    );
    this.selectedLead.set(updated);
  }

  openAddModal(): void {
    this.newLead = {
      customerName: '',
      phoneNumber: '',
      source: LeadSource.Manual,
      firstMessage: '',
    };
    this.addError.set(null);
    this.showAddModal.set(true);
  }

  closeAddModal(): void {
    this.showAddModal.set(false);
  }

  async submitAddLead(): Promise<void> {
    if (!this.newLead.customerName.trim()) return;

    this.isSubmitting.set(true);
    this.addError.set(null);

    try {
      await this.leadsService.createLead({
        customerName: this.newLead.customerName.trim(),
        phoneNumber: this.newLead.phoneNumber?.trim() || undefined,
        source: this.newLead.source,
        firstMessage: this.newLead.firstMessage?.trim() || undefined,
      });

      this.closeAddModal();
      await this.loadLeads();
    } catch (err: unknown) {
      const error = err as { error?: { message?: string } };
      this.addError.set(error?.error?.message ?? 'Failed to create lead.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  isAllSelected(): boolean {
    const list = this.leads();
    if (list.length === 0) return false;
    const selected = this.selectedLeadIds();
    return list.every((l) => selected.has(l.id));
  }

  toggleSelectAll(): void {
    const list = this.leads();
    const current = new Set(this.selectedLeadIds());
    if (this.isAllSelected()) {
      for (const l of list) {
        current.delete(l.id);
      }
    } else {
      for (const l of list) {
        current.add(l.id);
      }
    }
    this.selectedLeadIds.set(current);
  }

  toggleSelectLead(id: string): void {
    const current = new Set(this.selectedLeadIds());
    if (current.has(id)) {
      current.delete(id);
    } else {
      current.add(id);
    }
    this.selectedLeadIds.set(current);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.showExportMenu()) {
      this.showExportMenu.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showExportMenu()) {
      this.showExportMenu.set(false);
    } else if (this.showAddModal()) {
      this.closeAddModal();
    }
  }

  toggleExportMenu(event?: Event): void {
    event?.stopPropagation();
    this.showExportMenu.update((v) => !v);
  }

  async exportAll(): Promise<void> {
    await this.triggerExport(ExportScope.All);
  }

  async exportFiltered(): Promise<void> {
    await this.triggerExport(ExportScope.Filtered);
  }

  async exportSelected(): Promise<void> {
    await this.triggerExport(ExportScope.Selected);
  }

  private async triggerExport(scope: ExportScope): Promise<void> {
    this.showExportMenu.set(false);
    this.isExporting.set(true);
    this.exportError.set(null);

    const request: ExportLeadsRequest = {
      scope,
      selectedLeadIds: scope === ExportScope.Selected ? Array.from(this.selectedLeadIds()) : undefined,
      filter: scope === ExportScope.Filtered ? this.buildFilter() : undefined,
    };

    try {
      await this.leadsService.exportAndSave(request);
    } catch (err: unknown) {
      const error = err as { status?: number };
      this.exportError.set(
        error?.status === 403 ? 'Only Company Admins can export leads.' : 'Export failed. Please try again.',
      );
    } finally {
      this.isExporting.set(false);
    }
  }
}

