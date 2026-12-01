import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ElectronBridgeService, StoredSession } from './electron-bridge.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  let storedSession: StoredSession | null = null;
  const mockBridge = {
    isElectron: true,
    platform: 'win32',
    getAppVersion: () => Promise.resolve('0.1.0'),
    saveSession: (session: StoredSession) => {
      storedSession = session;
      return Promise.resolve(true);
    },
    loadSession: () => Promise.resolve(storedSession),
    clearSession: () => {
      storedSession = null;
      return Promise.resolve(true);
    },
  };

  beforeEach(() => {
    storedSession = null;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'login', component: class {} }]),
        { provide: ElectronBridgeService, useValue: mockBridge },
      ],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('login stores access token in memory and delegates refresh token to bridge', async () => {
    const loginPromise = service.login('admin@acme.local', 'Password123!');

    const req = httpMock.expectOne('http://localhost:5000/api/v1/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'admin@acme.local',
      password: 'Password123!',
    });

    req.flush({
      accessToken: 'jwt-access-token-123',
      refreshToken: 'raw-refresh-token-456',
      expiresInSeconds: 900,
      user: {
        id: 'u-1',
        email: 'admin@acme.local',
        fullName: 'Acme Admin',
        role: 'CompanyAdmin',
        companyId: 'c-1',
        companyName: 'Acme Corp',
        isPlatformOwner: false,
      },
    });

    const user = await loginPromise;
    expect(user.email).toBe('admin@acme.local');
    expect(service.accessToken()).toBe('jwt-access-token-123');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.isCompanyAdmin()).toBe(true);
    expect(storedSession?.refreshToken).toBe('raw-refresh-token-456');
  });

  it('logout clears in-memory state and deletes stored session', async () => {
    service.accessToken.set('temp-token');
    storedSession = {
      refreshToken: 'token-to-revoke',
      user: {
        id: 'u-1',
        email: 'test@minicrm.local',
        fullName: 'Test User',
        role: 'Employee',
        companyId: 'c-1',
        companyName: 'Test Corp',
        isPlatformOwner: false,
      },
    };

    const logoutPromise = service.logout();
    await Promise.resolve();

    const req = httpMock.expectOne('http://localhost:5000/api/v1/auth/logout');
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Logged out' });

    await logoutPromise;
    expect(service.accessToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(storedSession).toBeNull();
  });
  it('concurrent refresh() calls share a single /auth/refresh request (refresh tokens are single-use)', async () => {
    storedSession = {
      refreshToken: 'rt-1',
      user: {
        id: 'u-1',
        email: 'emp@acme.local',
        fullName: 'Emp',
        role: 'Employee',
        companyId: 'c-1',
        companyName: 'Acme',
        isPlatformOwner: false,
      },
    };

    const first = service.refresh();
    const second = service.refresh();
    const third = service.refresh();

    // Let the async loadSession() resolve before the HTTP call is issued
    await new Promise((resolve) => setTimeout(resolve, 0));

    const reqs = httpMock.match('http://localhost:5000/api/v1/auth/refresh');
    expect(reqs.length).toBe(1);
    expect(reqs[0].request.body).toEqual({ refreshToken: 'rt-1' });
    reqs[0].flush({
      accessToken: 'access-2',
      refreshToken: 'rt-2',
      user: { userId: 'u-1', email: 'emp@acme.local', fullName: 'Emp', role: 'Employee', companyId: 'c-1', companyName: 'Acme' },
    });

    expect(await first).toBe('access-2');
    expect(await second).toBe('access-2');
    expect(await third).toBe('access-2');
    expect(storedSession?.refreshToken).toBe('rt-2');
  });
});

