import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CommentDto,
  ExportScope,
  LeadActivityDto,
  LeadDto,
  LeadSource,
  LeadStatus,
  MessageDto,
  PaginatedResult,
} from '../../core/models/leads.models';
import { LeadStatusChangedNotification } from '../../core/models/notification.models';
import { AuthService } from '../../core/services/auth.service';
import { ElectronBridgeService } from '../../core/services/electron-bridge.service';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';
import { LeadsComponent } from './leads.component';

describe('LeadsComponent', () => {
  let component: LeadsComponent;

  const mockLead: LeadDto = {
    id: 'lead-test-1',
    companyId: 'comp-1',
    customerName: 'Anil Kumar',
    phoneNumber: '+919876543210',
    status: LeadStatus.New,
    source: LeadSource.Manual,
    assignedToUserName: 'Sarah Admin',
    firstMessage: 'Inquiry message',
    lastMessage: 'Inquiry message',
    lastMessageAt: new Date().toISOString(),
    version: 1,
    createdAt: new Date().toISOString(),
  };

  const mockPaginatedResult: PaginatedResult<LeadDto> = {
    items: [mockLead],
    totalCount: 1,
    pageNumber: 1,
    pageSize: 20,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  };

  const mockLeadsService = {
    getLeads: vi.fn().mockResolvedValue(mockPaginatedResult),
    createLead: vi.fn().mockResolvedValue(mockLead),
    exportLeads: vi.fn().mockResolvedValue(new Blob(['fake-excel-content'])),
  };

  const mockAuthService = {
    isCompanyAdmin: signal(true),
    isPlatformOwner: signal(false),
    isEmployee: signal(false),
  };

  const mockBridgeService = {
    isElectron: false,
    saveExcel: vi.fn().mockResolvedValue({ success: true, filePath: 'C:/export.xlsx', canceled: false }),
  };

  let mockSignalRService: {
    leadCreated$: Subject<LeadDto>;
    leadUpdated$: Subject<LeadDto>;
    leadStatusChanged$: Subject<LeadStatusChangedNotification>;
    leadActivityAdded$: Subject<LeadActivityDto>;
    leadCommentAdded$: Subject<CommentDto>;
    messageReceived$: Subject<MessageDto>;
    reconnected$: Subject<void>;
  };

  beforeEach(async () => {
    mockSignalRService = {
      leadCreated$: new Subject<LeadDto>(),
      leadUpdated$: new Subject<LeadDto>(),
      leadStatusChanged$: new Subject<LeadStatusChangedNotification>(),
      leadActivityAdded$: new Subject<LeadActivityDto>(),
      leadCommentAdded$: new Subject<CommentDto>(),
      messageReceived$: new Subject<MessageDto>(),
      reconnected$: new Subject<void>(),
    };

    await TestBed.configureTestingModule({
      imports: [LeadsComponent],
      providers: [
        provideHttpClient(),
        { provide: LeadsService, useValue: mockLeadsService },
        { provide: SignalRService, useValue: mockSignalRService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: ElectronBridgeService, useValue: mockBridgeService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(LeadsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads and renders leads in data table', async () => {
    await component.loadLeads();
    expect(component.leads().length).toBe(1);
    expect(component.leads()[0].customerName).toBe('Anil Kumar');
    expect(component.totalCount()).toBe(1);
  });

  it('selects a lead to open detail drawer', () => {
    expect(component.selectedLead()).toBeNull();
    component.selectLead(mockLead);
    expect(component.selectedLead()).toEqual(mockLead);
    component.closeDrawer();
    expect(component.selectedLead()).toBeNull();
  });

  it('updates lead row in real-time when SignalR leadStatusChanged event arrives', () => {
    component.leads.set([{ ...mockLead }]);
    mockSignalRService.leadStatusChanged$.next({
      leadId: 'lead-test-1',
      oldStatus: LeadStatus.New,
      newStatus: LeadStatus.Contacted,
      version: 3,
      source: 'Kanban',
      changedAtUtc: new Date().toISOString(),
    });

    expect(component.leads()[0].status).toBe(LeadStatus.Contacted);
    expect(component.leads()[0].version).toBe(3);
  });

  it('toggles row selection and select all correctly', () => {
    component.leads.set([mockLead]);

    expect(component.isAllSelected()).toBe(false);
    component.toggleSelectLead('lead-test-1');
    expect(component.selectedLeadIds().has('lead-test-1')).toBe(true);
    expect(component.isAllSelected()).toBe(true);

    component.toggleSelectAll();
    expect(component.selectedLeadIds().size).toBe(0);
    expect(component.isAllSelected()).toBe(false);
  });

  it('triggers export calls to leadsService with proper scope', async () => {
    await component.exportAll();
    expect(mockLeadsService.exportLeads).toHaveBeenCalledWith(
      expect.objectContaining({ scope: ExportScope.All }),
    );
  });
});
