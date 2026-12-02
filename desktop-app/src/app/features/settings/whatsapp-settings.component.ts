import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import {
  RegisterWhatsAppAccountRequest,
  WhatsAppAccountDto,
  WhatsAppSettingsService,
  UpdateWhatsAppAccountRequest,
} from '../../core/services/whatsapp-settings.service';

@Component({
  selector: 'app-whatsapp-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">WhatsApp Cloud API Settings</h1>
          <p class="page-subtitle">Configure official Meta WhatsApp Business Cloud API accounts and inbound webhook integration</p>
        </div>
        @if (isAdmin()) {
          <button class="primary-btn" (click)="openModal()">+ Connect WhatsApp Account</button>
        }
      </div>

      @if (errorMessage()) {
        <div class="alert-banner error" role="alert">{{ errorMessage() }}</div>
      }
      @if (successMessage()) {
        <div class="alert-banner success" role="alert">{{ successMessage() }}</div>
      }

      <div class="info-card">
        <div class="info-icon">⚡</div>
        <div class="info-content">
          <h3>Meta Cloud API Webhook</h3>
          <p>
            Incoming WhatsApp enquiries to your registered numbers create or update leads automatically. In the Meta App
            Dashboard (WhatsApp &rarr; Configuration) set the <strong>Callback URL</strong> to:
          </p>
          <div class="webhook-url-row">
            <code class="webhook-url">{{ webhookUrl }}</code>
            <button type="button" class="copy-btn" (click)="copyWebhookUrl()">{{ copied() ? 'Copied' : 'Copy' }}</button>
          </div>
          <p class="text-xs">
            Subscribe to the <code>messages</code> field. The verify token and app secret are configured on the server by
            your platform operator; every webhook is checked with an HMAC-SHA256 signature.
          </p>
        </div>
      </div>

      <div class="table-card">
        @if (isLoading()) {
          <div class="loading-state">Loading connected WhatsApp accounts...</div>
        } @else if (accounts().length === 0) {
          <div class="empty-state">
            <p class="empty-title">No WhatsApp Accounts Connected</p>
            <p class="empty-desc">Connect an official Meta WhatsApp Business Cloud API number to start capturing leads automatically.</p>
            @if (isAdmin()) {
              <button class="primary-btn" (click)="openModal()">+ Connect First Account</button>
            }
          </div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>Account Display Name</th>
                <th>Phone Number</th>
                <th>Phone Number ID</th>
                <th>WABA ID</th>
                <th>Status</th>
                <th>Replies</th>
                <th>Connected Since</th>
                @if (isAdmin()) {
                  <th class="text-right">Actions</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (acc of accounts(); track acc.whatsAppAccountId) {
                <tr>
                  <td class="font-medium">{{ acc.displayName }}</td>
                  <td>{{ acc.displayPhoneNumber }}</td>
                  <td><code>{{ acc.phoneNumberId }}</code></td>
                  <td><code>{{ acc.wabaId }}</code></td>
                  <td>
                    <span class="badge" [class.badge-active]="acc.status === 'Active' || acc.status === 1" [class.badge-inactive]="acc.status !== 'Active' && acc.status !== 1">
                      {{ (acc.status === 'Active' || acc.status === 1) ? 'Active' : 'Disconnected' }}
                    </span>
                  </td>
                  <td>
                    <span class="badge" [class.badge-active]="acc.hasAccessToken" [class.badge-inactive]="!acc.hasAccessToken"
                      [title]="acc.hasAccessToken ? 'An access token is stored (encrypted); agents can reply from leads.' : 'No access token: inbound only.'">
                      {{ acc.hasAccessToken ? 'Enabled' : 'Inbound only' }}
                    </span>
                  </td>
                  <td>{{ acc.createdAt | date:'mediumDate' }}</td>
                  @if (isAdmin()) {
                    <td class="text-right whitespace-nowrap">
                      <button class="link-btn" (click)="startTokenEdit(acc)" [disabled]="updatingId() === acc.whatsAppAccountId">
                        {{ acc.hasAccessToken ? 'Replace token' : 'Add token' }}
                      </button>
                      <button class="link-btn" (click)="toggleStatus(acc)" [disabled]="updatingId() === acc.whatsAppAccountId">
                        {{ isActive(acc) ? 'Suspend' : 'Activate' }}
                      </button>
                    </td>
                  }
                </tr>
                @if (tokenEditId() === acc.whatsAppAccountId) {
                  <tr class="token-edit-row">
                    <td colspan="8">
                      <div class="token-edit">
                        <input
                          type="password"
                          [(ngModel)]="tokenDraft"
                          autocomplete="off"
                          placeholder="Paste the permanent System User access token"
                          aria-label="WhatsApp access token"
                        />
                        <button class="primary-btn" (click)="saveToken(acc)" [disabled]="!tokenDraft.trim() || updatingId() === acc.whatsAppAccountId">Save</button>
                        @if (acc.hasAccessToken) {
                          <button class="link-btn" (click)="clearToken(acc)" [disabled]="updatingId() === acc.whatsAppAccountId">Remove token</button>
                        }
                        <button class="link-btn" (click)="cancelTokenEdit()">Cancel</button>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        }
      </div>

      @if (showModal()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Connect WhatsApp Business Number</h2>
              <button class="close-btn" (click)="closeModal()">&times;</button>
            </div>

            <form (ngSubmit)="submitConnect()" class="modal-form">
              <div class="form-group">
                <label for="displayName">Display Name</label>
                <input
                  id="displayName"
                  type="text"
                  [(ngModel)]="newAccount.displayName"
                  name="displayName"
                  required
                  placeholder="e.g. Acme Customer Care"
                />
              </div>

              <div class="form-group">
                <label for="displayPhoneNumber">Display Phone Number (E.164)</label>
                <input
                  id="displayPhoneNumber"
                  type="text"
                  [(ngModel)]="newAccount.displayPhoneNumber"
                  name="displayPhoneNumber"
                  required
                  placeholder="+1 555-123-4567"
                />
              </div>

              <div class="form-group">
                <label for="phoneNumberId">Phone Number ID (Meta Developer Portal)</label>
                <input
                  id="phoneNumberId"
                  type="text"
                  [(ngModel)]="newAccount.phoneNumberId"
                  name="phoneNumberId"
                  required
                  placeholder="e.g. 104829104829104"
                />
              </div>

              <div class="form-group">
                <label for="wabaId">WhatsApp Business Account ID (WABA ID)</label>
                <input
                  id="wabaId"
                  type="text"
                  [(ngModel)]="newAccount.wabaId"
                  name="wabaId"
                  required
                  placeholder="e.g. 209482910482910"
                />
              </div>

              <div class="form-group">
                <label for="accessToken">System User Permanent Access Token</label>
                <input
                  id="accessToken"
                  type="password"
                  [(ngModel)]="newAccount.accessToken"
                  name="accessToken"
                  placeholder="EAAG... (Stored securely server-side)"
                />
                <span class="helper-text">Encrypted with AES-256 before storage. Never sent to the client.</span>
              </div>

              <div class="modal-actions">
                <button type="button" class="secondary-btn" (click)="closeModal()">Cancel</button>
                <button
                  type="submit"
                  class="primary-btn"
                  [disabled]="isSubmitting() || !isFormValid()"
                >
                  {{ isSubmitting() ? 'Connecting...' : 'Connect Number' }}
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
      .info-card {
        display: flex;
        gap: 1rem;
        background: #f0fdf4;
        border: 1px solid #bbf7d0;
        border-radius: 10px;
        padding: 1.25rem;
        margin-bottom: 1.5rem;
      }
      .info-icon {
        font-size: 1.5rem;
      }
      .info-content h3 {
        margin: 0 0 0.35rem 0;
        font-size: 0.95rem;
        font-weight: 600;
        color: #166534;
      }
      .info-content p {
        margin: 0;
        font-size: 0.88rem;
        color: #15803d;
        line-height: 1.4;
      }
      .info-content code {
        background: #dcfce7;
        padding: 0.15rem 0.4rem;
        border-radius: 4px;
        font-family: monospace;
      }
      .table-card {
        background: #ffffff;
        border-radius: 12px;
        border: 1px solid #e2e8f0;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
        overflow: hidden;
      }
      .data-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
      }
      .data-table th {
        background: #f8fafc;
        padding: 0.85rem 1.25rem;
        font-size: 0.8rem;
        font-weight: 600;
        color: #475569;
        border-bottom: 1px solid #e2e8f0;
        text-transform: uppercase;
      }
      .data-table td {
        padding: 1rem 1.25rem;
        border-bottom: 1px solid #f1f5f9;
        font-size: 0.92rem;
        color: #1e293b;
      }
      .data-table tr:last-child td {
        border-bottom: none;
      }
      .font-medium {
        font-weight: 600;
      }
      code {
        font-family: monospace;
        font-size: 0.85rem;
        background: #f1f5f9;
        padding: 0.2rem 0.4rem;
        border-radius: 4px;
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
      .webhook-url-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin: 0.4rem 0;
        flex-wrap: wrap;
      }
      .webhook-url {
        user-select: all;
        word-break: break-all;
      }
      .copy-btn,
      .link-btn {
        background: none;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 0.2rem 0.6rem;
        font-size: 0.75rem;
        font-weight: 600;
        color: #2563eb;
        cursor: pointer;
        margin-left: 0.25rem;
      }
      .link-btn:disabled,
      .copy-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .token-edit {
        display: flex;
        gap: 0.5rem;
        align-items: center;
      }
      .token-edit input {
        flex: 1;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 0.4rem 0.6rem;
        font-size: 0.8rem;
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
      .loading-state,
      .empty-state {
        padding: 4rem;
        text-align: center;
        color: #64748b;
      }
      .empty-title {
        font-size: 1.15rem;
        font-weight: 600;
        color: #1e293b;
        margin: 0 0 0.5rem 0;
      }
      .empty-desc {
        font-size: 0.9rem;
        margin: 0 0 1.25rem 0;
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
        margin-bottom: 1.5rem;
      }
      .modal-header h2 {
        margin: 0;
        font-size: 1.25rem;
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
      .helper-text {
        font-size: 0.78rem;
        color: #64748b;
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
export class WhatsAppSettingsComponent implements OnInit {
  private readonly whatsappService = inject(WhatsAppSettingsService);
  private readonly auth = inject(AuthService);

  readonly accounts = signal<WhatsAppAccountDto[]>([]);
  readonly isLoading = signal(false);
  readonly isSubmitting = signal(false);
  readonly showModal = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly copied = signal(false);
  readonly updatingId = signal<string | null>(null);
  readonly tokenEditId = signal<string | null>(null);
  tokenDraft = '';

  get webhookUrl(): string {
    return this.whatsappService.webhookUrl;
  }

  isActive(acc: WhatsAppAccountDto): boolean {
    return acc.status === 'Active' || acc.status === 1;
  }

  async copyWebhookUrl(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.webhookUrl);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.errorMessage.set('Could not access the clipboard. Select the URL and copy it manually.');
    }
  }

  startTokenEdit(acc: WhatsAppAccountDto): void {
    this.tokenDraft = '';
    this.tokenEditId.set(acc.whatsAppAccountId);
  }

  cancelTokenEdit(): void {
    this.tokenDraft = '';
    this.tokenEditId.set(null);
  }

  async saveToken(acc: WhatsAppAccountDto): Promise<void> {
    const token = this.tokenDraft.trim();
    if (!token) return;
    await this.applyUpdate(acc, { accessToken: token }, `Access token saved for "${acc.displayName}". Replies are enabled.`);
    this.cancelTokenEdit();
  }

  async clearToken(acc: WhatsAppAccountDto): Promise<void> {
    await this.applyUpdate(acc, { accessToken: '' }, `Access token removed for "${acc.displayName}". The number is now inbound only.`);
    this.cancelTokenEdit();
  }

  async toggleStatus(acc: WhatsAppAccountDto): Promise<void> {
    const next = this.isActive(acc) ? 'Suspended' : 'Active';
    await this.applyUpdate(
      acc,
      { status: next },
      next === 'Active'
        ? `"${acc.displayName}" is active again.`
        : `"${acc.displayName}" is suspended. Incoming messages to this number are no longer turned into leads.`,
    );
  }

  private async applyUpdate(acc: WhatsAppAccountDto, request: UpdateWhatsAppAccountRequest, success: string): Promise<void> {
    this.updatingId.set(acc.whatsAppAccountId);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const updated = await this.whatsappService.updateAccount(acc.whatsAppAccountId, request);
      this.accounts.update((list) => list.map((a) => (a.whatsAppAccountId === updated.whatsAppAccountId ? updated : a)));
      this.successMessage.set(success);
    } catch (err: unknown) {
      const error = err as { error?: { message?: string } };
      this.errorMessage.set(error?.error?.message ?? 'Failed to update the WhatsApp account.');
    } finally {
      this.updatingId.set(null);
    }
  }

  newAccount: RegisterWhatsAppAccountRequest = {
    displayName: '',
    displayPhoneNumber: '',
    phoneNumberId: '',
    wabaId: '',
    accessToken: '',
  };

  get isAdmin(): () => boolean {
    return () => this.auth.isCompanyAdmin();
  }

  ngOnInit(): void {
    void this.loadAccounts();
  }

  async loadAccounts(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const data = await this.whatsappService.getAccounts();
      this.accounts.set(data);
    } catch (err: unknown) {
      const error = err as { error?: { message?: string } };
      this.errorMessage.set(error?.error?.message ?? 'Failed to load WhatsApp accounts.');
    } finally {
      this.isLoading.set(false);
    }
  }

  openModal(): void {
    this.newAccount = {
      displayName: '',
      displayPhoneNumber: '',
      phoneNumberId: '',
      wabaId: '',
      accessToken: '',
    };
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  isFormValid(): boolean {
    return Boolean(
      this.newAccount.displayName.trim() &&
        this.newAccount.displayPhoneNumber.trim() &&
        this.newAccount.phoneNumberId.trim() &&
        this.newAccount.wabaId.trim(),
    );
  }

  async submitConnect(): Promise<void> {
    if (!this.isFormValid()) return;

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    try {
      const created = await this.whatsappService.registerAccount({
        displayName: this.newAccount.displayName.trim(),
        displayPhoneNumber: this.newAccount.displayPhoneNumber.trim(),
        phoneNumberId: this.newAccount.phoneNumberId.trim(),
        wabaId: this.newAccount.wabaId.trim(),
        accessToken: this.newAccount.accessToken?.trim() || undefined,
      });

      this.successMessage.set(`Successfully connected WhatsApp number "${created.displayPhoneNumber}" (${created.displayName})!`);
      this.closeModal();
      await this.loadAccounts();
    } catch (err: unknown) {
      const error = err as { error?: { message?: string } };
      this.errorMessage.set(error?.error?.message ?? 'Failed to connect WhatsApp account.');
    } finally {
      this.isSubmitting.set(false);
    }
  }
}

