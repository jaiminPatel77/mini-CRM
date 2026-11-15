import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { CompanyProfileDto, CompanySettingsService } from '../../core/services/company-settings.service';

@Component({
  selector: 'app-company-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Company Settings</h1>
          <p class="page-subtitle">Manage company profile, organization details, and workspace preferences</p>
        </div>
      </div>

      @if (errorMessage()) {
        <div class="alert-banner error" role="alert">{{ errorMessage() }}</div>
      }
      @if (successMessage()) {
        <div class="alert-banner success" role="alert">{{ successMessage() }}</div>
      }

      @if (isLoading()) {
        <div class="loading-state">Loading company profile...</div>
      } @else if (profile()) {
        <div class="settings-grid">
          <div class="card profile-card">
            <div class="card-header">
              <h2>Organization Profile</h2>
              <span class="badge" [class.badge-active]="profile()!.status === 'Active'" [class.badge-inactive]="profile()!.status !== 'Active'">
                {{ profile()!.status }}
              </span>
            </div>

            <form (ngSubmit)="saveProfile()" class="settings-form">
              <div class="form-group">
                <label for="companyName">Company Name</label>
                <input
                  id="companyName"
                  type="text"
                  [(ngModel)]="editName"
                  name="companyName"
                  required
                  [disabled]="!isAdmin() || isSaving()"
                  placeholder="Enter official company name"
                />
                @if (!isAdmin()) {
                  <span class="helper-text">Only Company Admins can modify the organization name.</span>
                }
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label>Company Code (Unique Tenant Prefix)</label>
                  <div class="read-only-box">{{ profile()!.companyCode }}</div>
                  <span class="helper-text">Immutable system identifier for tenant scoping.</span>
                </div>

                <div class="form-group">
                  <label>Workspace ID</label>
                  <div class="read-only-box code">{{ profile()!.companyId }}</div>
                  <span class="helper-text">Global UUID for backend integrations.</span>
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label>Created Date</label>
                  <div class="read-only-box">{{ profile()!.createdAt | date:'medium' }}</div>
                </div>

                <div class="form-group">
                  <label>Active Team Members</label>
                  <div class="read-only-box">{{ profile()!.employeeCount }} members</div>
                </div>
              </div>

              @if (isAdmin()) {
                <div class="form-actions">
                  <button
                    type="submit"
                    class="primary-btn"
                    [disabled]="isSaving() || !editName.trim() || editName.trim() === profile()!.companyName"
                  >
                    {{ isSaving() ? 'Saving Changes...' : 'Save Profile Changes' }}
                  </button>
                  <button
                    type="button"
                    class="secondary-btn"
                    (click)="resetForm()"
                    [disabled]="isSaving() || editName.trim() === profile()!.companyName"
                  >
                    Cancel
                  </button>
                </div>
              }
            </form>
          </div>

          <div class="card stats-card">
            <h3>Workspace Health & Telemetry</h3>
            <div class="telemetry-item">
              <span class="telemetry-label">Multi-Tenant Isolation</span>
              <span class="telemetry-value active-text">Enforced (Row-Level Security)</span>
            </div>
            <div class="telemetry-item">
              <span class="telemetry-label">Connected WhatsApp Numbers</span>
              <span class="telemetry-value">{{ profile()!.whatsAppAccountCount }} account(s)</span>
            </div>
            <div class="telemetry-item">
              <span class="telemetry-label">Active Team Seats</span>
              <span class="telemetry-value">{{ profile()!.employeeCount }} seat(s) used</span>
            </div>
            <div class="telemetry-item">
              <span class="telemetry-label">Data Storage Region</span>
              <span class="telemetry-value">Local Persistent Store (LTS)</span>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .page-container {
        padding: 2rem;
        max-width: 1100px;
        margin: 0 auto;
      }
      .page-header {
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
      .alert-banner {
        padding: 0.85rem 1.25rem;
        border-radius: 8px;
        margin-bottom: 1.25rem;
        font-size: 0.95rem;
        font-weight: 500;
      }
      .alert-banner.error {
        background: #fee2e2;
        color: #991b1b;
        border: 1px solid #fecaca;
      }
      .alert-banner.success {
        background: #dcfce7;
        color: #166534;
        border: 1px solid #bbf7d0;
      }
      .settings-grid {
        display: grid;
        grid-template-columns: 1fr 340px;
        gap: 1.5rem;
      }
      .card {
        background: #ffffff;
        border-radius: 12px;
        border: 1px solid #e2e8f0;
        padding: 1.75rem;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
      }
      .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
      }
      .card-header h2 {
        font-size: 1.25rem;
        font-weight: 600;
        color: #1e293b;
        margin: 0;
      }
      .settings-form {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
      }
      .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
      }
      .form-group {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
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
      .form-group input:disabled {
        background: #f1f5f9;
        color: #64748b;
        cursor: not-allowed;
      }
      .read-only-box {
        padding: 0.65rem 0.85rem;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        font-size: 0.92rem;
        color: #334155;
      }
      .read-only-box.code {
        font-family: monospace;
        font-size: 0.85rem;
      }
      .helper-text {
        font-size: 0.78rem;
        color: #64748b;
      }
      .form-actions {
        display: flex;
        gap: 0.75rem;
        margin-top: 0.75rem;
      }
      .primary-btn {
        background: #0284c7;
        color: #ffffff;
        border: none;
        padding: 0.65rem 1.25rem;
        border-radius: 6px;
        font-weight: 600;
        cursor: pointer;
      }
      .primary-btn:hover:not(:disabled) {
        background: #0369a1;
      }
      .primary-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .secondary-btn {
        background: #f1f5f9;
        color: #475569;
        border: 1px solid #cbd5e1;
        padding: 0.65rem 1.25rem;
        border-radius: 6px;
        font-weight: 500;
        cursor: pointer;
      }
      .badge {
        padding: 0.25rem 0.65rem;
        border-radius: 9999px;
        font-size: 0.75rem;
        font-weight: 600;
        text-transform: uppercase;
      }
      .badge-active {
        background: #dcfce7;
        color: #15803d;
      }
      .badge-inactive {
        background: #fee2e2;
        color: #b91c1c;
      }
      .stats-card h3 {
        font-size: 1.05rem;
        font-weight: 600;
        color: #1e293b;
        margin: 0 0 1.25rem 0;
      }
      .telemetry-item {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        padding: 0.75rem 0;
        border-bottom: 1px solid #f1f5f9;
      }
      .telemetry-item:last-child {
        border-bottom: none;
      }
      .telemetry-label {
        font-size: 0.8rem;
        color: #64748b;
        font-weight: 500;
      }
      .telemetry-value {
        font-size: 0.95rem;
        font-weight: 600;
        color: #0f172a;
      }
      .active-text {
        color: #16a34a;
      }
      .loading-state {
        padding: 4rem;
        text-align: center;
        color: #64748b;
        background: #ffffff;
        border-radius: 12px;
        border: 1px solid #e2e8f0;
      }
    `,
  ],
})
export class CompanySettingsComponent implements OnInit {
  private readonly settingsService = inject(CompanySettingsService);
  private readonly auth = inject(AuthService);

  readonly profile = signal<CompanyProfileDto | null>(null);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  editName = '';

  get isAdmin(): () => boolean {
    return () => this.auth.isCompanyAdmin() || this.auth.isPlatformOwner();
  }

  ngOnInit(): void {
    void this.loadProfile();
  }

  async loadProfile(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const data = await this.settingsService.getProfile();
      this.profile.set(data);
      this.editName = data.companyName;
    } catch (err: unknown) {
      const error = err as { error?: { message?: string } };
      this.errorMessage.set(error?.error?.message ?? 'Failed to load company profile.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async saveProfile(): Promise<void> {
    if (!this.editName.trim()) return;

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    try {
      const updated = await this.settingsService.updateProfile({
        companyName: this.editName.trim(),
      });
      this.profile.set(updated);
      this.editName = updated.companyName;
      this.successMessage.set('Company profile updated successfully!');
    } catch (err: unknown) {
      const error = err as { error?: { message?: string } };
      this.errorMessage.set(error?.error?.message ?? 'Failed to save company profile.');
    } finally {
      this.isSaving.set(false);
    }
  }

  resetForm(): void {
    if (this.profile()) {
      this.editName = this.profile()!.companyName;
    }
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }
}

