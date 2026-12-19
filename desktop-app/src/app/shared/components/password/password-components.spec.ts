import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../../../core/services/auth.service';
import { apiErrorMessage } from '../../utils/api-error';
import { ChangePasswordFormComponent } from './change-password-form.component';
import { ResetPasswordDialogComponent } from './reset-password-dialog.component';

describe('apiErrorMessage', () => {
  it('prefers the server reason, explains rate limiting, and falls back', () => {
    expect(apiErrorMessage({ status: 400, error: { detail: 'Too common.' } }, 'x')).toBe('Too common.');
    expect(apiErrorMessage({ status: 404, error: { message: 'Missing.' } }, 'x')).toBe('Missing.');
    expect(apiErrorMessage({ status: 429, error: null }, 'x')).toContain('wait a minute');
    expect(apiErrorMessage(new Error('boom'), 'x')).toBe('x');
    expect(apiErrorMessage(null, 'x')).toBe('x');
  });
});

describe('ChangePasswordFormComponent', () => {
  const isPlatformOwner = signal(false);
  const changePassword = vi.fn();

  function create() {
    TestBed.configureTestingModule({
      imports: [ChangePasswordFormComponent],
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null), isPlatformOwner, changePassword } },
      ],
    });
    const fixture = TestBed.createComponent(ChangePasswordFormComponent);
    fixture.detectChanges();
    return fixture;
  }

  function fill(form: ChangePasswordFormComponent, next: string, repeat = next) {
    form.current.set('current');
    form.next.set(next);
    form.repeat.set(repeat);
  }

  beforeEach(() => {
    changePassword.mockReset();
    isPlatformOwner.set(false);
  });

  it('needs 12 characters and a matching repeat', () => {
    const form = create().componentInstance;
    fill(form, 'short');
    expect(form.canSubmit()).toBe(false);
    fill(form, 'quiet-meadow-58', 'quiet-meadow-59');
    expect(form.canSubmit()).toBe(false);
    fill(form, 'quiet-meadow-58');
    expect(form.canSubmit()).toBe(true);
  });

  it('needs 16 characters for the Platform Owner', () => {
    isPlatformOwner.set(true);
    const form = create().componentInstance;
    fill(form, 'quiet-meadow-58');
    expect(form.canSubmit()).toBe(false);
    fill(form, 'quiet-meadow-5891');
    expect(form.canSubmit()).toBe(true);
  });

  it('shows the server reason on failure and clears the fields on success', async () => {
    const fixture = create();
    const form = fixture.componentInstance;
    const changed = vi.fn();
    form.changed.subscribe(changed);
    fill(form, 'quiet-meadow-58');

    changePassword.mockRejectedValueOnce({ status: 400, error: { detail: 'Your current password is incorrect.' } });
    await form.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Your current password is incorrect.');
    expect(changed).not.toHaveBeenCalled();

    changePassword.mockResolvedValueOnce(undefined);
    await form.submit();
    expect(changePassword).toHaveBeenLastCalledWith('current', 'quiet-meadow-58');
    expect(changed).toHaveBeenCalledOnce();
    expect(form.current() + form.next() + form.repeat()).toBe('');
  });
});

describe('ResetPasswordDialogComponent', () => {
  it('resets only after confirmation, then shows the temporary password', async () => {
    const reset = vi.fn().mockResolvedValue({
      userId: 'u-1',
      fullName: 'Emp One',
      email: 'emp@test.local',
      temporaryPassword: 'temp-value-for-test',
    });
    const fixture = TestBed.createComponent(ResetPasswordDialogComponent);
    fixture.componentRef.setInput('fullName', 'Emp One');
    fixture.componentRef.setInput('email', 'emp@test.local');
    fixture.componentRef.setInput('reset', reset);
    fixture.detectChanges();

    expect(reset).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('signed out on every device');

    await fixture.componentInstance.confirm();
    fixture.detectChanges();
    expect(reset).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('code').textContent).toBe('temp-value-for-test');
  });
});
