import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage } from '../../shared/utils/api-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-container">
      <div class="login-card">
        <div class="brand-header">
          <div class="brand-badge">CRM</div>
          <h1>Mini CRM</h1>
          <p class="brand-subtitle">Desktop Multi-Tenant Workspace</p>
        </div>

        @if (errorMessage()) {
          <div class="error-banner" role="alert">
            <span class="error-icon">!</span>
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form (ngSubmit)="handleLogin()" class="login-form">
          <div class="form-group">
            <label for="email">Work Email</label>
            <input
              id="email"
              type="email"
              [(ngModel)]="email"
              name="email"
              required
              autocomplete="email"
              placeholder="name@company.com"
              [disabled]="isLoading()"
            />
          </div>

          <div class="form-group">
            <label for="password">Password</label>
            <input
              id="password"
              type="password"
              [(ngModel)]="password"
              name="password"
              required
              autocomplete="current-password"
              placeholder="••••••••••••"
              [disabled]="isLoading()"
            />
          </div>

          <button
            type="submit"
            class="submit-button"
            [disabled]="isLoading() || !email || !password"
          >
            @if (isLoading()) {
              <span class="spinner"></span>
              <span>Signing In...</span>
            } @else {
              <span>Sign In</span>
            }
          </button>
        </form>

        <button
          type="button"
          class="forgot-link"
          [attr.aria-expanded]="showForgotHelp()"
          (click)="showForgotHelp.set(!showForgotHelp())"
        >
          Forgot password?
        </button>
        @if (showForgotHelp()) {
          <p class="forgot-help">
            Ask your company administrator to reset it. They give you a temporary password, and you choose a new one
            when you sign in. Company administrators should contact the Mini CRM platform owner.
          </p>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .login-container {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        background: radial-gradient(circle at 50% 20%, #1e293b 0%, #0f172a 100%);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        padding: 1.5rem;
      }

      .login-card {
        width: 100%;
        max-width: 420px;
        background: #ffffff;
        border-radius: 16px;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.35);
        padding: 2.5rem 2rem;
        box-sizing: border-box;
      }

      .brand-header {
        text-align: center;
        margin-bottom: 2rem;
      }

      .brand-badge {
        display: inline-block;
        padding: 0.35rem 0.85rem;
        background: #0284c7;
        color: #ffffff;
        font-weight: 700;
        font-size: 0.85rem;
        border-radius: 9999px;
        letter-spacing: 0.05em;
        margin-bottom: 0.75rem;
      }

      .brand-header h1 {
        margin: 0;
        font-size: 1.75rem;
        font-weight: 700;
        color: #0f172a;
      }

      .brand-subtitle {
        margin: 0.35rem 0 0 0;
        font-size: 0.9rem;
        color: #64748b;
      }

      .error-banner {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #b91c1c;
        padding: 0.75rem 1rem;
        border-radius: 8px;
        margin-bottom: 1.5rem;
        font-size: 0.875rem;
      }

      .error-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #b91c1c;
        color: #ffffff;
        font-weight: bold;
        font-size: 0.75rem;
      }

      .login-form {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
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
        width: 100%;
        padding: 0.75rem 0.9rem;
        font-size: 0.95rem;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        box-sizing: border-box;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }

      .form-group input:focus {
        outline: none;
        border-color: #0284c7;
        box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.15);
      }

      .submit-button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        margin-top: 0.5rem;
        padding: 0.85rem;
        background: #0284c7;
        color: #ffffff;
        border: none;
        border-radius: 8px;
        font-size: 1rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease;
      }

      .submit-button:hover:not(:disabled) {
        background: #0369a1;
      }

      .submit-button:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      .forgot-link {
        display: block;
        margin: 1.25rem auto 0;
        background: none;
        border: none;
        color: #0369a1;
        font-size: 0.875rem;
        font-weight: 600;
        cursor: pointer;
      }

      .forgot-help {
        margin: 0.75rem 0 0;
        padding: 0.75rem 1rem;
        background: #f1f5f9;
        border-radius: 8px;
        color: #334155;
        font-size: 0.85rem;
      }

      .spinner {
        width: 16px;
        height: 16px;
        border: 2px solid #ffffff;
        border-top-color: transparent;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
      }

      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showForgotHelp = signal(false);

  async handleLogin(): Promise<void> {
    if (!this.email || !this.password) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    try {
      const user = await this.auth.login(this.email.trim(), this.password);
      if (user.mustChangePassword) {
        void this.router.navigate(['/change-password']);
      } else if (user.isPlatformOwner) {
        void this.router.navigate(['/platform']);
      } else {
        void this.router.navigate(['/dashboard']);
      }
    } catch (err: unknown) {
      const unauthorized = (err as { status?: number } | null)?.status === 401;
      this.errorMessage.set(
        apiErrorMessage(
          err,
          unauthorized
            ? 'Invalid email or password.'
            : 'Could not connect to CRM backend service. Please check your network.',
        ),
      );
    } finally {
      this.isLoading.set(false);
    }
  }
}

