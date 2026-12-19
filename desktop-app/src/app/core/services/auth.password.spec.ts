import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { routes } from '../../app.routes';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { UserDto } from '../models/auth.models';
import { AuthService } from './auth.service';
import { ElectronBridgeService, StoredSession } from './electron-bridge.service';

const API = 'http://localhost:5000/api/v1';
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('AuthService password change', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let stored: StoredSession | null;

  const user: UserDto = {
    id: 'u-1',
    userId: 'u-1',
    email: 'emp@test.local',
    fullName: 'Emp',
    role: 'Employee',
    companyId: 'c-1',
    companyName: 'Test',
    isPlatformOwner: false,
  };

  beforeEach(() => {
    stored = { refreshToken: 'rt-old', user: user as StoredSession['user'] };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter(routes),
        {
          provide: ElectronBridgeService,
          useValue: {
            saveSession: async (session: StoredSession) => Boolean((stored = session)),
            loadSession: async () => stored,
            clearSession: async () => {
              stored = null;
              return true;
            },
          },
        },
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    auth.accessToken.set('at-old');
    auth.currentUser.set(user);
    auth.isInitialized.set(true);
  });

  afterEach(() => http.verify());

  const session = (n: string) => ({ accessToken: `at-${n}`, refreshToken: `rt-${n}`, user });

  it('replaces the whole session with the one the server returns', async () => {
    const change = auth.changePassword('old', 'new');
    await tick();
    const req = http.expectOne(`${API}/auth/change-password`);
    expect(req.request.body).toEqual({ currentPassword: 'old', newPassword: 'new' });
    req.flush(session('new'));
    await change;

    expect(auth.accessToken()).toBe('at-new');
    expect(stored?.refreshToken).toBe('rt-new');
  });

  it('keeps the current session when the server refuses the change', async () => {
    const change = auth.changePassword('wrong', 'new');
    await tick();
    http.expectOne(`${API}/auth/change-password`).flush({ detail: 'no' }, { status: 400, statusText: 'Bad Request' });
    await expect(change).rejects.toMatchObject({ status: 400 });

    expect(auth.accessToken()).toBe('at-old');
    expect(stored?.refreshToken).toBe('rt-old');
  });

  it('a request rejected mid-change waits for the new session instead of signing the user out', async () => {
    const change = auth.changePassword('old', 'new');
    await tick();
    const leads = firstValueFrom(TestBed.inject(HttpClient).get(`${API}/leads`));
    http.expectOne(`${API}/leads`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await tick();
    http.expectNone(`${API}/auth/refresh`);

    http.expectOne(`${API}/auth/change-password`).flush(session('new'));
    await change;
    await tick();

    const retry = http.expectOne(`${API}/leads`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer at-new');
    retry.flush([]);
    await leads;
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('refreshes and retries when the access token expired before the change (no self-deadlock)', async () => {
    const change = auth.changePassword('old', 'new');
    await tick();
    http.expectOne(`${API}/auth/change-password`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await tick();
    http.expectOne(`${API}/auth/refresh`).flush(session('refreshed'));
    await tick();

    const retry = http.expectOne(`${API}/auth/change-password`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer at-refreshed');
    retry.flush(session('new'));
    await change;
    expect(stored?.refreshToken).toBe('rt-new');
  });

  it('routes a user with a temporary password to the change-password screen only', async () => {
    const router = TestBed.inject(Router);
    auth.currentUser.set({ ...user, mustChangePassword: true });
    await router.navigateByUrl('/leads');
    expect(router.url).toBe('/change-password');
  });

  it('keeps signed-out visitors away from the change-password screen', async () => {
    const router = TestBed.inject(Router);
    auth.accessToken.set(null);
    await router.navigateByUrl('/change-password');
    expect(router.url).toBe('/login');
  });
});
