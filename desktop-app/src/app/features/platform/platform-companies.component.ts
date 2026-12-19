import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CompanyAdminDto, CompanyDto } from '../../core/models/auth.models';
import { ResetPasswordDialogComponent } from '../../shared/components/password/reset-password-dialog.component';
import { apiErrorMessage } from '../../shared/utils/api-error';
import { PlatformService, ProvisionCompanyRequest } from '../../core/services/platform.service';

@Component({
  selector: 'app-platform-companies',
  standalone: true,
  imports: [CommonModule, FormsModule, ResetPasswordDialogComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Company Management</h1>
          <p class="page-subtitle">Provision and manage tenant accounts on the Mini CRM platform</p>
        </div>
        <button class="primary-btn" (click)="openModal()">+ Provision Company</button>
      </div>

      @if (errorMessage()) {
        <div class="alert-banner error">{{ errorMessage() }}</div>
      }
      @if (successMessage()) {
        <div class="alert-banner success">{{ successMessage() }}</div>
      }

      <div class="table-card">
        @if (isLoading()) {
          <div class="loading-state">Loading companies...</div>
        } @else if (companies().length === 0) {
          <div class="empty-state">No companies provisioned yet. Click "+ Provision Company" to get started.</div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>Company Name</th>
                <th>Company ID</th>
                <th>Initial Admin</th>
                <th>Created At</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (c of companies(); track c.id) {
                <tr>
                  <td class="font-medium">{{ c.name }}</td>
                  <td class="font-mono text-sm text-muted">{{ c.id }}</td>
                  <td>{{ c.adminEmail ?? '—' }}</td>
                  <td class="text-sm text-muted">{{ c.createdAtUtc | date: 'medium' }}</td>
                  <td>
                    <span class="badge" [class.badge-active]="c.isActive" [class.badge-inactive]="!c.isActive">
                      {{ c.isActive ? 'Active' : 'Suspended' }}
                    </span>
                  </td>
                  <td>
                    <button
                      class="action-btn"
                      [class.btn-suspend]="c.isActive"
                      [class.btn-activate]="!c.isActive"
                      (click)="toggleStatus(c)"
                    >
                      {{ c.isActive ? 'Suspend' : 'Activate' }}
                    </button>
                    <button
                      class="action-btn"
                      style="background: #e2e8f0; color: #1e293b;"
                      (click)="openLimitsModal(c)"
                    >
                      User Limits
                    </button>
                    <button
                      class="action-btn"
                      style="background: #e2e8f0; color: #1e293b;"
                      (click)="openAdminsModal(c)"
                    >
                      Reset admin password
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>

      @if (adminsCompany(); as company) {
        <div class="modal-backdrop" (click)="adminsCompany.set(null)">
          <div class="modal-card" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Administrators of {{ company.name }}</h2>
              <button class="close-btn" aria-label="Close" (click)="adminsCompany.set(null)">&times;</button>
            </div>
            @for (admin of companyAdmins(); track admin.userId) {
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.6rem 0;">
                <div style="min-width: 0; overflow-wrap: anywhere;">
                  <div class="font-medium">{{ admin.fullName }}</div>
                  <div class="text-sm text-muted">
                    {{ admin.email }}{{ admin.isActive ? '' : ' (suspended)' }}{{ admin.mustChangePassword ? ' (has a temporary password)' : '' }}
                  </div>
                </div>
                <button
                  class="action-btn"
                  style="background: #e2e8f0; color: #1e293b; flex-shrink: 0;"
                  (click)="chooseAdmin(company, admin)"
                >
                  Reset password
                </button>
              </div>
            } @empty {
              <p class="text-muted">This company has no administrators.</p>
            }
          </div>
        </div>
      }

      @if (resetTarget(); as target) {
        <app-reset-password-dialog
          [fullName]="target.admin.fullName"
          [email]="target.admin.email"
          [reset]="resetPassword"
          (closed)="resetTarget.set(null)"
        />
      }

      @if (showModal()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Provision New Company</h2>
              <button class="close-btn" (click)="closeModal()">&times;</button>
            </div>

            <form (ngSubmit)="submitProvision()" class="modal-form">
              @if (createError()) {
                <div class="alert-banner error" style="margin-bottom: 0;" role="alert">{{ createError() }}</div>
              }
              <div class="form-group">
                <label>Company Name</label>
                <input
                  type="text"
                  [(ngModel)]="newCompany.name"
                  name="companyName"
                  required
                  placeholder="e.g. Acme Corp"
                />
              </div>

              <div class="form-group">
                <label>Admin Full Name</label>
                <input
                  type="text"
                  [(ngModel)]="newCompany.adminFullName"
                  name="adminFullName"
                  required
                  placeholder="Jane Doe"
                />
              </div>

              <div class="form-group">
                <label>Admin Email</label>
                <input
                  type="email"
                  [(ngModel)]="newCompany.adminEmail"
                  name="adminEmail"
                  required
                  placeholder="jane@acmecorp.com"
                />
              </div>

              <div class="form-group">
                <label>Initial Admin Password</label>
                <input
                  type="password"
                  [(ngModel)]="newCompany.adminPassword"
                  name="adminPassword"
                  required
                  placeholder="At least 12 characters"
                />
              </div>

              <div style="display: flex; gap: 1rem;">
                <div class="form-group" style="flex: 1;">
                  <label>Max Admins</label>
                  <input
                    type="number"
                    min="1"
                    [(ngModel)]="newCompany.maxAdmins"
                    name="maxAdmins"
                    placeholder="e.g. 5"
                  />
                </div>
                <div class="form-group" style="flex: 1;">
                  <label>Max Employees</label>
                  <input
                    type="number"
                    min="1"
                    [(ngModel)]="newCompany.maxEmployees"
                    name="maxEmployees"
                    placeholder="e.g. 50"
                  />
                </div>
              </div>

              <div class="modal-actions">
                <button type="button" class="secondary-btn" (click)="closeModal()">Cancel</button>
                <button
                  type="submit"
                  class="primary-btn"
                  [disabled]="isSubmitting() || !isFormValid()"
                >
                  {{ isSubmitting() ? 'Provisioning...' : 'Create Company' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      @if (showLimitsModal() && selectedCompanyForLimits()) {
        <div class="modal-backdrop" (click)="closeLimitsModal()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>User Capacity Limits - {{ selectedCompanyForLimits()?.name }}</h2>
              <button class="close-btn" (click)="closeLimitsModal()">&times;</button>
            </div>
            <form (ngSubmit)="submitLimitsUpdate()">
              <div class="form-group">
                <label>Max Admins</label>
                <input
                  type="number"
                  min="1"
                  [(ngModel)]="limitsForm.maxAdmins"
                  name="editMaxAdmins"
                  required
                />
              </div>
              <div class="form-group">
                <label>Max Employees</label>
                <input
                  type="number"
                  min="1"
                  [(ngModel)]="limitsForm.maxEmployees"
                  name="editMaxEmployees"
                  required
                />
              </div>
              <div class="modal-actions">
                <button type="button" class="secondary-btn" (click)="closeLimitsModal()">Cancel</button>
                <button
                  type="submit"
                  class="primary-btn"
                  [disabled]="isSubmittingLimits()"
                >
                  {{ isSubmittingLimits() ? 'Saving...' : 'Save Limits' }}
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
      .page-container {
        padding: 2rem;
        max-width: 1200px;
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
      .page-subtitle {
        color: #64748b;
        margin: 0.25rem 0 0 0;
        font-size: 0.9rem;
      }
      .primary-btn {
        background: #0284c7;
        color: #fff;
        border: none;
        padding: 0.65rem 1.25rem;
        border-radius: 8px;
        font-weight: 600;
        cursor: pointer;
      }
      .primary-btn:hover:not(:disabled) {
        background: #0369a1;
      }
      .secondary-btn {
        background: #f1f5f9;
        color: #334155;
        border: 1px solid #cbd5e1;
        padding: 0.65rem 1.25rem;
        border-radius: 8px;
        font-weight: 600;
        cursor: pointer;
      }
      .alert-banner {
        padding: 0.75rem 1rem;
        border-radius: 8px;
        margin-bottom: 1.25rem;
        font-size: 0.9rem;
      }
      .alert-banner.error {
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
      }
      .alert-banner.success {
        background: #f0fdf4;
        color: #15803d;
        border: 1px solid #bbf7d0;
      }
      .table-card {
        background: #fff;
        border-radius: 12px;
        border: 1px solid #e2e8f0;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
      }
      .data-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
      }
      .data-table th {
        background: #f8fafc;
        padding: 0.85rem 1rem;
        font-size: 0.8rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748b;
        border-bottom: 1px solid #e2e8f0;
      }
      .data-table td {
        padding: 1rem;
        border-bottom: 1px solid #f1f5f9;
        color: #334155;
      }
      .font-medium {
        font-weight: 600;
      }
      .font-mono {
        font-family: monospace;
      }
      .text-sm {
        font-size: 0.85rem;
      }
      .text-muted {
        color: #64748b;
      }
      .badge {
        display: inline-block;
        padding: 0.25rem 0.65rem;
        border-radius: 9999px;
        font-size: 0.75rem;
        font-weight: 600;
      }
      .badge-active {
        background: #dcfce7;
        color: #15803d;
      }
      .badge-inactive {
        background: #fee2e2;
        color: #b91c1c;
      }
      .action-btn {
        padding: 0.4rem 0.85rem;
        margin: 0.15rem 0.5rem 0.15rem 0;
        border-radius: 6px;
        border: none;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
      }
      .btn-suspend {
        background: #fee2e2;
        color: #b91c1c;
      }
      .btn-activate {
        background: #dcfce7;
        color: #15803d;
      }
      .loading-state,
      .empty-state {
        padding: 3rem;
        text-align: center;
        color: #64748b;
      }
      .modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 50;
      }
      .modal-card {
        background: #fff;
        border-radius: 14px;
        width: 100%;
        max-width: 500px;
        padding: 2rem;
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
      }
      .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
      }
      .modal-header h2 {
        margin: 0;
        font-size: 1.3rem;
        color: #0f172a;
      }
      .close-btn {
        background: none;
        border: none;
        font-size: 1.5rem;
        cursor: pointer;
        color: #94a3b8;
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
      .form-group input {
        padding: 0.65rem 0.85rem;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        font-size: 0.95rem;
      }
      .modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
        margin-top: 1rem;
      }
    `,
  ],
})
export class PlatformCompaniesComponent implements OnInit {
  private readonly platformService = inject(PlatformService);

  readonly companies = signal<CompanyDto[]>([]);
  readonly isLoading = signal(false);
  readonly isSubmitting = signal(false);
  readonly showModal = signal(false);
  readonly showLimitsModal = signal(false);
  readonly isSubmittingLimits = signal(false);
  readonly selectedCompanyForLimits = signal<CompanyDto | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly createError = signal<string | null>(null);
  readonly adminsCompany = signal<CompanyDto | null>(null);
  readonly companyAdmins = signal<CompanyAdminDto[]>([]);
  readonly resetTarget = signal<{ companyId: string; admin: CompanyAdminDto } | null>(null);

  readonly resetPassword = () => {
    const target = this.resetTarget();
    return this.platformService.resetCompanyAdminPassword(target?.companyId ?? '', target?.admin.userId ?? '');
  };

  newCompany: ProvisionCompanyRequest = {
    name: '',
    adminFullName: '',
    adminEmail: '',
    adminPassword: '',
    maxAdmins: 5,
    maxEmployees: 50,
  };

  limitsForm = {
    maxAdmins: 5,
    maxEmployees: 50,
  };

  ngOnInit(): void {
    void this.loadCompanies();
  }

  async loadCompanies(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const data = await this.platformService.getCompanies();
      this.companies.set(data);
    } catch {
      this.errorMessage.set('Failed to load companies list.');
    } finally {
      this.isLoading.set(false);
    }
  }

  openModal(): void {
    this.newCompany = {
      name: '',
      adminFullName: '',
      adminEmail: '',
      adminPassword: '',
      maxAdmins: 5,
      maxEmployees: 50,
    };
    this.createError.set(null);
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  async openLimitsModal(company: CompanyDto): Promise<void> {
    const companyId = company.id || company.companyId;
    if (!companyId) return;

    this.selectedCompanyForLimits.set(company);
    this.errorMessage.set(null);
    try {
      const limits = await this.platformService.getUserLimits(companyId);
      this.limitsForm = {
        maxAdmins: limits.maxAdmins ?? 5,
        maxEmployees: limits.maxEmployees ?? 50,
      };
      this.showLimitsModal.set(true);
    } catch {
      this.errorMessage.set('Failed to load company limits.');
    }
  }

  async openAdminsModal(company: CompanyDto): Promise<void> {
    const companyId = company.id || company.companyId;
    if (!companyId) return;

    this.errorMessage.set(null);
    try {
      this.companyAdmins.set(await this.platformService.getCompanyAdmins(companyId));
      this.adminsCompany.set(company);
    } catch (err: unknown) {
      this.errorMessage.set(apiErrorMessage(err, 'Failed to load company administrators.'));
    }
  }

  chooseAdmin(company: CompanyDto, admin: CompanyAdminDto): void {
    this.adminsCompany.set(null);
    this.resetTarget.set({ companyId: company.id || company.companyId || '', admin });
  }

  closeLimitsModal(): void {
    this.showLimitsModal.set(false);
    this.selectedCompanyForLimits.set(null);
  }

  async submitLimitsUpdate(): Promise<void> {
    const comp = this.selectedCompanyForLimits();
    const companyId = comp?.id || comp?.companyId;
    if (!companyId) return;

    this.isSubmittingLimits.set(true);
    this.errorMessage.set(null);
    try {
      await this.platformService.updateUserLimits(companyId, {
        maxAdmins: this.limitsForm.maxAdmins,
        maxEmployees: this.limitsForm.maxEmployees,
      });
      this.successMessage.set(`Updated user limits for "${comp?.name}".`);
      this.closeLimitsModal();
    } catch (err: unknown) {
      this.errorMessage.set(apiErrorMessage(err, 'Failed to update company limits.'));
    } finally {
      this.isSubmittingLimits.set(false);
    }
  }

  isFormValid(): boolean {
    return Boolean(
      this.newCompany.name.trim() &&
        this.newCompany.adminFullName.trim() &&
        this.newCompany.adminEmail.trim() &&
        this.newCompany.adminPassword.length >= 12,
    );
  }

  async submitProvision(): Promise<void> {
    if (!this.isFormValid()) return;

    this.isSubmitting.set(true);
    this.createError.set(null);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    try {
      const created = await this.platformService.provisionCompany({
        name: this.newCompany.name.trim(),
        adminFullName: this.newCompany.adminFullName.trim(),
        adminEmail: this.newCompany.adminEmail.trim(),
        adminPassword: this.newCompany.adminPassword,
        maxAdmins: this.newCompany.maxAdmins,
        maxEmployees: this.newCompany.maxEmployees,
      });

      this.successMessage.set(`Successfully provisioned "${created.name}"!`);
      this.closeModal();
      await this.loadCompanies();
    } catch (err: unknown) {
      this.createError.set(apiErrorMessage(err, 'Failed to provision company.'));
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async toggleStatus(company: CompanyDto): Promise<void> {
    const companyId = company.id || company.companyId;
    if (!companyId) return;
    const nextStatus = !company.isActive;
    try {
      await this.platformService.toggleCompanyStatus(companyId, nextStatus);
      await this.loadCompanies();
    } catch {
      this.errorMessage.set('Failed to update company status.');
    }
  }
}

