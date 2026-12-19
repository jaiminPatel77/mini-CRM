import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { apiErrorMessage } from '../../utils/api-error';

/** Current / new / repeat password form, used by the header dialog and by the forced-change screen. */
@Component({
  selector: 'app-change-password-form',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form (ngSubmit)="submit()" class="password-form">
      @if (errorMessage()) {
        <div class="form-error" role="alert">{{ errorMessage() }}</div>
      }

      <!-- Lets password managers attach the new password to the right account. -->
      <input type="email" autocomplete="username" [value]="auth.currentUser()?.email ?? ''" readonly hidden />

      <div class="field">
        <label for="cp-current">{{ currentLabel() }}</label>
        <input
          id="cp-current"
          name="currentPassword"
          autocomplete="current-password"
          [type]="inputType()"
          [ngModel]="current()"
          (ngModelChange)="current.set($event)"
          [disabled]="isSaving()"
        />
      </div>

      <div class="field">
        <label for="cp-new">New password</label>
        <input
          id="cp-new"
          name="newPassword"
          autocomplete="new-password"
          aria-describedby="cp-hint"
          [type]="inputType()"
          [ngModel]="next()"
          (ngModelChange)="next.set($event)"
          [disabled]="isSaving()"
        />
        <p id="cp-hint" class="hint">
          At least {{ minimumLength() }} characters. A few unrelated words work well. Do not use your name, email or
          company.
        </p>
      </div>

      <div class="field">
        <label for="cp-repeat">Repeat new password</label>
        <input
          id="cp-repeat"
          name="repeatPassword"
          autocomplete="new-password"
          [type]="inputType()"
          [ngModel]="repeat()"
          (ngModelChange)="repeat.set($event)"
          [disabled]="isSaving()"
        />
        @if (repeat() && repeat() !== next()) {
          <p class="hint mismatch">The two new passwords do not match.</p>
        }
      </div>

      <label class="show-toggle">
        <input type="checkbox" name="showPasswords" [ngModel]="show()" (ngModelChange)="show.set($event)" />
        Show passwords
      </label>

      <p class="hint">You stay signed in here. Every other device is signed out.</p>

      <div class="actions">
        <button type="button" class="secondary" (click)="cancelled.emit()" [disabled]="isSaving()">
          {{ cancelLabel() }}
        </button>
        <button type="submit" class="primary" [disabled]="!canSubmit()">
          {{ isSaving() ? 'Saving...' : 'Change password' }}
        </button>
      </div>
    </form>
  `,
  styles: [
    `
      .password-form { display: flex; flex-direction: column; gap: 1rem; }
      .field { display: flex; flex-direction: column; gap: 0.35rem; }
      .field label { font-size: 0.85rem; font-weight: 600; color: #334155; }
      .field input { padding: 0.65rem 0.85rem; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.95rem; }
      .field input:focus { outline: none; border-color: #0284c7; box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.15); }
      .hint { margin: 0; font-size: 0.78rem; color: #64748b; }
      .mismatch { color: #b91c1c; }
      .show-toggle { display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; color: #334155; }
      .form-error {
        background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 8px;
        padding: 0.65rem 0.85rem; font-size: 0.85rem;
      }
      .actions { display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 0.25rem; }
      .actions button { padding: 0.65rem 1.1rem; border-radius: 8px; font-weight: 600; cursor: pointer; }
      .actions button:disabled { opacity: 0.55; cursor: not-allowed; }
      .primary { background: #0284c7; color: #fff; border: none; }
      .secondary { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
    `,
  ],
})
export class ChangePasswordFormComponent {
  readonly auth = inject(AuthService);

  readonly currentLabel = input('Current password');
  readonly cancelLabel = input('Cancel');
  readonly changed = output<void>();
  readonly cancelled = output<void>();

  readonly current = signal('');
  readonly next = signal('');
  readonly repeat = signal('');
  readonly show = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly inputType = computed(() => (this.show() ? 'text' : 'password'));
  /** Mirrors the server's PasswordPolicy minimums; the server remains the authority. */
  readonly minimumLength = computed(() => (this.auth.isPlatformOwner() ? 16 : 12));
  readonly canSubmit = computed(
    () =>
      !this.isSaving() &&
      this.current().length > 0 &&
      [...this.next()].length >= this.minimumLength() &&
      this.next() === this.repeat(),
  );

  async submit(): Promise<void> {
    if (!this.canSubmit()) return;

    this.isSaving.set(true);
    this.errorMessage.set(null);
    try {
      await this.auth.changePassword(this.current(), this.next());
      this.current.set('');
      this.next.set('');
      this.repeat.set('');
      this.changed.emit();
    } catch (err: unknown) {
      this.errorMessage.set(apiErrorMessage(err, 'Could not change the password. Please try again.'));
    } finally {
      this.isSaving.set(false);
    }
  }
}
