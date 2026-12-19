import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EmployeeDto } from '../../core/models/auth.models';
import { CompanyCapacityDto } from '../../core/models/notification.models';
import { AuthService } from '../../core/services/auth.service';
import { ResetPasswordDialogComponent } from '../../shared/components/password/reset-password-dialog.component';
import { apiErrorMessage } from '../../shared/utils/api-error';
import { CompanyEmployeeService, CreateEmployeeRequest } from '../../core/services/company-employee.service';

@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [CommonModule, FormsModule, ResetPasswordDialogComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Team & Employees</h1>
          <p class="page-subtitle">Manage company team members, access roles, and permissions</p>
        </div>
        <button class="primary-btn" (click)="openModal()">+ Add Team Member</button>
      </div>

      @if (errorMessage()) {
        <div class="alert-banner error">{{ errorMessage() }}</div>
      }
      @if (successMessage()) {
        <div class="alert-banner success">{{ successMessage() }}</div>
      }

      <!-- Seat Capacity Bar -->
      @if (capacity(); as cap) {
        <div class="capacity-card" style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1rem 1.25rem; margin-bottom: 1.5rem; display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; flex-wrap: wrap;">
          <div style="display: flex; gap: 2rem; align-items: center;">
            <div>
              <div style="font-size: 0.75rem; font-weight: 600; color: #64748b; text-transform: uppercase;">Admin Seats</div>
              <div style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin-top: 0.2rem;">
                {{ cap.activeAdmins }} <span style="font-size: 0.85rem; font-weight: 500; color: #94a3b8;">/ {{ cap.maxAdmins ?? '∞' }}</span>
              </div>
            </div>
            <div style="width: 1px; height: 32px; background: #e2e8f0;"></div>
            <div>
              <div style="font-size: 0.75rem; font-weight: 600; color: #64748b; text-transform: uppercase;">Employee Seats</div>
              <div style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin-top: 0.2rem;">
                {{ cap.activeEmployees }} <span style="font-size: 0.85rem; font-weight: 500; color: #94a3b8;">/ {{ cap.maxEmployees ?? '∞' }}</span>
              </div>
            </div>
          </div>

          @if (!cap.canAddEmployee && !cap.canAddAdmin) {
            <div style="display: flex; align-items: center; gap: 0.5rem; background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 0.5rem 0.75rem; font-size: 0.8rem; color: #be123c;">
              <span>⚠️ Maximum company seat limits reached. Contact Platform Administrator to add seats.</span>
            </div>
          } @else if (!cap.canAddEmployee) {
            <div style="display: flex; align-items: center; gap: 0.5rem; background: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; padding: 0.5rem 0.75rem; font-size: 0.8rem; color: #b45309;">
              <span>⚠️ Employee seat limit reached ({{ cap.activeEmployees }}/{{ cap.maxEmployees }}).</span>
            </div>
          }
        </div>
      }

      <div class="table-card">
        @if (isLoading()) {
          <div class="loading-state">Loading team members...</div>
        } @else if (employees().length === 0) {
          <div class="empty-state">No team members registered yet. Click "+ Add Team Member" to invite someone.</div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>Member Name</th>
                <th>Email Address</th>
                <th>Assigned Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (emp of employees(); track (emp.id || emp.userId)) {
                <tr>
                  <td class="font-medium">{{ emp.fullName }}</td>
                  <td>{{ emp.email }}</td>
                  <td>
                    <span class="role-badge" [class.role-admin]="emp.role === 'CompanyAdmin' || emp.role === 'Admin' || emp.role === 1">
                      {{ (emp.role === 'CompanyAdmin' || emp.role === 'Admin' || emp.role === 1) ? 'Company Admin' : 'Employee' }}
                    </span>
                  </td>
                  <td>
                    <span class="badge" [class.badge-active]="emp.isActive" [class.badge-inactive]="!emp.isActive">
                      {{ emp.isActive ? 'Active' : 'Suspended' }}
                    </span>
                  </td>
                  <td>
                    @if ((emp.id || emp.userId) !== currentUserId) {
                      <button
                        class="action-btn"
                        [class.btn-suspend]="emp.isActive"
                        [class.btn-activate]="!emp.isActive"
                        (click)="toggleStatus(emp)"
                      >
                        {{ emp.isActive ? 'Suspend' : 'Activate' }}
                      </button>
                      <button class="action-btn btn-reset" (click)="resetTarget.set(emp)">Reset password</button>
                    } @else {
                      <span class="text-sm text-muted">Current User</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>

      @if (resetTarget(); as target) {
        <app-reset-password-dialog
          [fullName]="target.fullName"
          [email]="target.email"
          [reset]="resetPassword"
          (closed)="resetTarget.set(null)"
        />
      }

      @if (showModal()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Add New Team Member</h2>
              <button class="close-btn" (click)="closeModal()">&times;</button>
            </div>

            <form (ngSubmit)="submitCreate()" class="modal-form">
              @if (createError()) {
                <div class="alert-banner error" style="margin-bottom: 0;" role="alert">{{ createError() }}</div>
              }
              <div class="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  [(ngModel)]="newEmployee.fullName"
                  name="fullName"
                  required
                  placeholder="e.g. John Doe"
                />
              </div>

              <div class="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  [(ngModel)]="newEmployee.email"
                  name="email"
                  required
                  placeholder="john@company.com"
                />
              </div>

              <div class="form-group">
                <label>Role</label>
                <select [(ngModel)]="newEmployee.role" name="role">
                  <option value="Employee">Employee (Standard CRM Access)</option>
                  <option value="CompanyAdmin">Company Admin (Full Company Access)</option>
                </select>
              </div>

              <div class="form-group">
                <label>Initial Password</label>
                <input
                  type="password"
                  [(ngModel)]="newEmployee.password"
                  name="password"
                  required
                  placeholder="At least 12 characters"
                />
              </div>

              <div class="modal-actions">
                <button type="button" class="secondary-btn" (click)="closeModal()">Cancel</button>
                <button
                  type="submit"
                  class="primary-btn"
                  [disabled]="isSubmitting() || !isFormValid()"
                >
                  {{ isSubmitting() ? 'Creating...' : 'Add Member' }}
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
      .role-badge {
        display: inline-block;
        padding: 0.2rem 0.55rem;
        border-radius: 6px;
        font-size: 0.75rem;
        font-weight: 600;
        background: #f1f5f9;
        color: #475569;
      }
      .role-admin {
        background: #e0f2fe;
        color: #0369a1;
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
      .btn-reset {
        background: #e2e8f0;
        color: #1e293b;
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
      .form-group input,
      .form-group select {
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
export class EmployeesComponent implements OnInit {
  private readonly employeeService = inject(CompanyEmployeeService);
  private readonly auth = inject(AuthService);

  readonly employees = signal<EmployeeDto[]>([]);
  readonly capacity = signal<CompanyCapacityDto | null>(null);
  readonly isLoading = signal(false);
  readonly isSubmitting = signal(false);
  readonly showModal = signal(false);
  readonly createError = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly resetTarget = signal<EmployeeDto | null>(null);

  readonly resetPassword = () => {
    const target = this.resetTarget();
    return this.employeeService.resetPassword(target?.id || target?.userId || '');
  };

  get currentUserId(): string | undefined {
    return this.auth.currentUser()?.id || this.auth.currentUser()?.userId;
  }

  newEmployee: CreateEmployeeRequest = {
    fullName: '',
    email: '',
    role: 'Employee',
    password: '',
  };

  ngOnInit(): void {
    void this.loadEmployees();
  }

  async loadEmployees(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const [data, cap] = await Promise.all([
        this.employeeService.getEmployees(),
        this.employeeService.getCapacity().catch(() => null),
      ]);
      this.employees.set(data);
      if (cap) {
        this.capacity.set(cap);
      }
    } catch {
      this.errorMessage.set('Failed to load team members.');
    } finally {
      this.isLoading.set(false);
    }
  }

  openModal(): void {
    this.newEmployee = {
      fullName: '',
      email: '',
      role: 'Employee',
      password: '',
    };
    this.createError.set(null);
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  isFormValid(): boolean {
    return Boolean(
      this.newEmployee.fullName.trim() &&
        this.newEmployee.email.trim() &&
        this.newEmployee.password.length >= 12,
    );
  }

  async submitCreate(): Promise<void> {
    if (!this.isFormValid()) return;

    this.isSubmitting.set(true);
    this.createError.set(null);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    try {
      const created = await this.employeeService.createEmployee({
        fullName: this.newEmployee.fullName.trim(),
        email: this.newEmployee.email.trim(),
        role: this.newEmployee.role,
        password: this.newEmployee.password,
      });

      this.successMessage.set(`Successfully added team member "${created.fullName}"!`);
      this.closeModal();
      await this.loadEmployees();
    } catch (err: unknown) {
      this.createError.set(apiErrorMessage(err, 'Failed to add team member.'));
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async toggleStatus(emp: EmployeeDto): Promise<void> {
    const empId = emp.id || emp.userId;
    if (!empId) return;
    const nextStatus = !emp.isActive;
    try {
      await this.employeeService.toggleEmployeeStatus(empId, nextStatus);
      await this.loadEmployees();
    } catch {
      this.errorMessage.set('Failed to update employee status.');
    }
  }
}

