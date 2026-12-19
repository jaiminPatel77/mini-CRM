import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ChangePasswordFormComponent } from '../../shared/components/password/change-password-form.component';

/** Shown after an administrator reset: nothing else is reachable until a new password is chosen. */
@Component({
  selector: 'app-change-password-page',
  standalone: true,
  imports: [ChangePasswordFormComponent],
  template: `
    <main class="page">
      <section class="card">
        <h1>Choose a new password</h1>
        <p>Your password was reset by an administrator. Set your own password to continue.</p>
        <app-change-password-form
          currentLabel="Temporary password"
          cancelLabel="Sign out"
          (changed)="openApp()"
          (cancelled)="auth.logout()"
        />
      </section>
    </main>
  `,
  styles: [
    `
      .page {
        min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 1.5rem;
        box-sizing: border-box; background: radial-gradient(circle at 50% 20%, #1e293b 0%, #0f172a 100%);
      }
      .card { width: 100%; max-width: 440px; background: #fff; border-radius: 16px; padding: 2rem; box-sizing: border-box; }
      h1 { margin: 0 0 0.5rem; font-size: 1.4rem; font-weight: 700; color: #0f172a; }
      p { margin: 0 0 1.25rem; font-size: 0.9rem; color: #475569; }
    `,
  ],
})
export class ChangePasswordPageComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  openApp(): void {
    void this.router.navigate([this.auth.isPlatformOwner() ? '/platform' : '/dashboard']);
  }
}
