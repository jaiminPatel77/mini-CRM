import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { UserDto } from '../../core/models/auth.models';
import { AuthService } from '../../core/services/auth.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let router: Router;

  const mockUser: UserDto = {
    id: 'u-admin',
    email: 'admin@acme.local',
    fullName: 'Jane Admin',
    role: 'CompanyAdmin',
    companyId: 'comp-1',
    companyName: 'Acme Corp',
    isPlatformOwner: false,
  };

  const mockAuthService = {
    currentUser: signal<UserDto | null>(null),
    accessToken: signal<string | null>(null),
    login: vi.fn().mockResolvedValue(mockUser),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('renders login form elements', () => {
    expect(component).toBeTruthy();
    expect(component.email).toBe('');
    expect(component.password).toBe('');
  });

  it('calls auth.login and navigates to dashboard on successful login', async () => {
    component.email = 'admin@acme.local';
    component.password = 'Password123!';

    await component.handleLogin();

    expect(mockAuthService.login).toHaveBeenCalledWith('admin@acme.local', 'Password123!');
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});
