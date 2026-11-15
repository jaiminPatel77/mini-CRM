import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { UserDto } from '../models/auth.models';
import { LeadStatus } from '../models/leads.models';
import { AuthService } from './auth.service';
import { SignalRService } from './signalr.service';

describe('SignalRService', () => {
  let service: SignalRService;

  const mockUser: UserDto = {
    id: 'user-1',
    email: 'admin@company.com',
    fullName: 'Company Admin',
    role: 'CompanyAdmin',
    companyId: 'comp-1',
    companyName: 'Acme Corp',
    isPlatformOwner: false,
  };

  const mockAuthService = {
    apiBaseUrl: 'http://localhost:5000',
    accessToken: vi.fn().mockReturnValue('test-jwt-token'),
    currentUser: vi.fn().mockReturnValue(mockUser),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        SignalRService,
        { provide: AuthService, useValue: mockAuthService },
      ],
    });

    service = TestBed.inject(SignalRService);
  });

  it('initializes in disconnected state', () => {
    expect(service.state).toBe('disconnected');
  });

  it('exposes observable event streams for leads and activities', () => {
    expect(service.leadCreated$).toBeDefined();
    expect(service.leadUpdated$).toBeDefined();
    expect(service.leadStatusChanged$).toBeDefined();
    expect(service.leadActivityAdded$).toBeDefined();
    expect(service.leadCommentAdded$).toBeDefined();
    expect(service.messageReceived$).toBeDefined();
    expect(service.reconnected$).toBeDefined();
  });

  it('does not start connection if no access token is available', async () => {
    mockAuthService.accessToken.mockReturnValueOnce(null);
    await service.start();
    expect(service.state).toBe('disconnected');
  });

  it('does not start connection for platform owner without companyId', async () => {
    mockAuthService.currentUser.mockReturnValueOnce({
      ...mockUser,
      companyId: null,
      isPlatformOwner: true,
      role: 'PlatformOwner',
    });
    await service.start();
    expect(service.state).toBe('disconnected');
  });
});

