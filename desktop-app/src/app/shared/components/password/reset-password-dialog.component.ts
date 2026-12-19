import { Component, input, output, signal } from '@angular/core';
import { PasswordResetResult } from '../../../core/models/auth.models';
import { apiErrorMessage } from '../../utils/api-error';

/**
 * Confirms an administrator password reset, then shows the one-time temporary password.
 * The password is only kept in this component, so it is gone once the dialog closes. That is also why
 * clicking outside does not close it.
 */
@Component({
  selector: 'app-reset-password-dialog',
  standalone: true,
  template: `
    <div class="backdrop">
      <div class="card" role="dialog" aria-modal="true" aria-labelledby="reset-title">
        @if (result(); as done) {
          <h2 id="reset-title">Temporary password for {{ done.fullName }}</h2>
          <p>Give this to {{ done.email }} in person or by phone. It is shown only once.</p>
          <div class="secret">
            <code>{{ done.temporaryPassword }}</code>
            <button type="button" class="secondary" (click)="copy(done.temporaryPassword)">
              {{ copied() ? 'Copied' : 'Copy' }}
            </button>
          </div>
          @if (copyFailed()) {
            <p class="error" role="alert">Could not copy. Select the password and copy it yourself.</p>
          }
          <p class="note">They must choose their own password the first time they sign in with it.</p>
          <div class="actions">
            <button type="button" class="primary" (click)="closed.emit()">Done</button>
          </div>
        } @else {
          <h2 id="reset-title">Reset password for {{ fullName() }}?</h2>
          <p>
            {{ email() }} is signed out on every device and their current password stops working. You get a temporary
            password to pass on.
          </p>
          @if (errorMessage()) {
            <p class="error" role="alert">{{ errorMessage() }}</p>
          }
          <div class="actions">
            <button type="button" class="secondary" (click)="closed.emit()" [disabled]="isWorking()">Cancel</button>
            <button type="button" class="primary" (click)="confirm()" [disabled]="isWorking()">
              {{ isWorking() ? 'Resetting...' : 'Reset password' }}
            </button>
          </div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .backdrop {
        position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center;
        background: rgba(15, 23, 42, 0.5); padding: 1rem;
      }
      .card {
        width: 100%; max-width: 460px; background: #fff; border-radius: 14px; padding: 1.75rem; color: #334155;
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2); font-size: 0.9rem;
      }
      h2 { margin: 0 0 0.75rem; font-size: 1.2rem; font-weight: 700; color: #0f172a; }
      p { margin: 0 0 0.9rem; overflow-wrap: anywhere; }
      .secret {
        display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.9rem;
        background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 0.65rem 0.85rem;
      }
      .secret code { font-size: 1rem; font-weight: 600; color: #0f172a; user-select: all; overflow-wrap: anywhere; }
      .note { color: #64748b; font-size: 0.82rem; }
      .error { color: #b91c1c; }
      .actions { display: flex; justify-content: flex-end; gap: 0.75rem; }
      button { padding: 0.6rem 1.1rem; border-radius: 8px; font-weight: 600; cursor: pointer; }
      button:disabled { opacity: 0.55; cursor: not-allowed; }
      .primary { background: #0284c7; color: #fff; border: none; }
      .secondary { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
    `,
  ],
})
export class ResetPasswordDialogComponent {
  readonly fullName = input.required<string>();
  readonly email = input.required<string>();
  /** Performs the reset; supplied by the page because the endpoint depends on who is resetting whom. */
  readonly reset = input.required<() => Promise<PasswordResetResult>>();
  readonly closed = output<void>();

  readonly result = signal<PasswordResetResult | null>(null);
  readonly isWorking = signal(false);
  readonly copied = signal(false);
  readonly copyFailed = signal(false);
  readonly errorMessage = signal<string | null>(null);

  async confirm(): Promise<void> {
    if (this.isWorking()) return;
    this.isWorking.set(true);
    this.errorMessage.set(null);
    try {
      this.result.set(await this.reset()());
    } catch (err: unknown) {
      this.errorMessage.set(apiErrorMessage(err, 'Could not reset the password. Please try again.'));
    } finally {
      this.isWorking.set(false);
    }
  }

  async copy(password: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(password);
      this.copied.set(true);
      this.copyFailed.set(false);
    } catch {
      this.copyFailed.set(true);
    }
  }
}
