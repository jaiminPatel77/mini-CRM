import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { routes } from '../../../app.routes';
import { UserDto } from '../../../core/models/auth.models';
import { ConnectionState } from '../../../core/models/notification.models';
import { ApiHealthService, ApiVersionInfo } from '../../../core/services/api-health.service';
import { AuthService } from '../../../core/services/auth.service';
import { SignalRService } from '../../../core/services/signalr.service';
import { ShellComponent } from './shell.component';

describe('ShellComponent', () => {
  const mockApiHealth = {
    connectionState: signal<'online' | 'offline' | 'checking'>('online'),
    versionInfo: signal<ApiVersionInfo | null>({
      apiVersion: '1.0.0',
      minClientVersion: '0.1.0',
      serverTimeUtc: new Date().toISOString(),
      environment: 'Testing',
    }),
    probeBackend: () => Promise.resolve('online' as const),
  };

  const mockUser: UserDto = {
    id: 'user-admin',
    email: 'admin@acme.local',
    fullName: 'Jane Admin',
    role: 'CompanyAdmin',
    companyId: 'comp-1',
    companyName: 'Acme Corp',
    isPlatformOwner: false,
  };

  const mockAuthService = {
    currentUser: signal<UserDto | null>(mockUser),
    accessToken: signal<string | null>('valid-mock-token'),
    isInitialized: signal<boolean>(true),
    isAuthenticated: signal<boolean>(true),
    isPlatformOwner: signal<boolean>(false),
    isCompanyAdmin: signal<boolean>(true),
    isEmployee: signal<boolean>(false),
    mustChangePassword: signal<boolean>(false),
    lastSignIn: signal<{ at: string; ip: string | null } | null>(null),
    initSession: () => Promise.resolve(true),
    logout: () => Promise.resolve(),
  };

  const mockSignalRService = {
    connectionState$: of('connected' as ConnectionState),
    start: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        { provide: ApiHealthService, useValue: mockApiHealth },
        { provide: AuthService, useValue: mockAuthService },
        { provide: SignalRService, useValue: mockSignalRService },
      ],
    }).compileComponents();
  });

  it('renders company navigation links and company admin links for company admin', async () => {
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    for (const label of [
      'Dashboard',
      'Leads',
      'Kanban Board',
      'Employees',
      'Company Settings',
      'WhatsApp Settings',
    ]) {
      expect(text).toContain(label);
    }
    expect(text).toContain('Acme Corp');
    expect(text).toContain('Jane Admin');
  });

  it('navigates between dashboard, leads, and kanban routes', async () => {
    const router = TestBed.inject(Router);
    expect(await router.navigateByUrl('/leads')).toBe(true);
    expect(router.url).toBe('/leads');

    expect(await router.navigateByUrl('/kanban')).toBe(true);
    expect(router.url).toBe('/kanban');

    expect(await router.navigateByUrl('/dashboard')).toBe(true);
    expect(router.url).toBe('/dashboard');
  });

  it('displays API online status indicator when backend is reachable', async () => {
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('API: Online');
    expect(text).toContain('Live Sync');
  });
});
