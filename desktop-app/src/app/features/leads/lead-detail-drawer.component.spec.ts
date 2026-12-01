import { provideHttpClient } from '@angular/common/http';
import { SimpleChange } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { CompanyEmployeeService } from '../../core/services/company-employee.service';
import {
  ActivityActionType,
  CommentDto,
  LeadActivityDto,
  LeadDto,
  LeadSource,
  LeadStatus,
  MessageDto,
} from '../../core/models/leads.models';
import { LeadStatusChangedNotification } from '../../core/models/notification.models';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';
import { LeadDetailDrawerComponent } from './lead-detail-drawer.component';

describe('LeadDetailDrawerComponent', () => {
  let component: LeadDetailDrawerComponent;

  const mockLead: LeadDto = {
    id: 'lead-test-1',
    companyId: 'comp-1',
    customerName: 'Anil Kumar',
    phoneNumber: '+919876543210',
    status: LeadStatus.New,
    source: LeadSource.Manual,
    version: 1,
    createdAt: new Date().toISOString(),
  };

  const mockActivities: LeadActivityDto[] = [
    {
      activityId: 'act-1',
      companyId: 'comp-1',
      leadId: 'lead-test-1',
      actionType: ActivityActionType.LeadCreated,
      oldValue: undefined,
      newValue: 'New',
      actorUserName: 'Sarah Admin',
      createdAt: new Date().toISOString(),
    },
  ];

  const mockComments: CommentDto[] = [
    {
      commentId: 'comm-1',
      leadId: 'lead-test-1',
      authorUserId: 'user-admin',
      authorUserName: 'Sarah Admin',
      body: 'Client asked to call tomorrow at 10 AM.',
      createdAt: new Date().toISOString(),
    },
  ];

  const mockLeadsService = {
    getLeadActivities: vi.fn().mockResolvedValue(mockActivities),
    getLeadMessages: vi.fn().mockResolvedValue([]),
    getComments: vi.fn().mockResolvedValue(mockComments),
    addComment: vi.fn().mockImplementation((_leadId: string, body: string) =>
      Promise.resolve({
        commentId: 'comm-new',
        leadId: 'lead-test-1',
        authorUserId: 'user-admin',
        authorUserName: 'Sarah Admin',
        body,
        createdAt: new Date().toISOString(),
      }),
    ),
    updateLeadStatus: vi.fn().mockResolvedValue({ ...mockLead, status: LeadStatus.Interested, version: 2 }),
    updateLeadAssignee: vi.fn().mockImplementation((_id: string, req: { assignedToUserId: string | null; expectedVersion: number }) =>
      Promise.resolve({
        ...mockLead,
        assignedToUserId: req.assignedToUserId ?? undefined,
        assignedToUserName: req.assignedToUserId ? 'Edward Employee' : undefined,
        version: 2,
      })
    ),
    getLeadById: vi.fn().mockResolvedValue(mockLead),
  };

  const mockEmployeeService = {
    getEmployees: vi.fn().mockResolvedValue([
      { userId: 'emp-1', id: 'emp-1', fullName: 'Edward Employee', email: 'edward@acme.com', role: 'Employee', isActive: true },
      { userId: 'admin-1', id: 'admin-1', fullName: 'Alice Admin', email: 'alice@acme.com', role: 'CompanyAdmin', isActive: true },
    ]),
  };

  const mockAuthService = {
    currentUser: vi.fn().mockReturnValue({ userId: 'admin-1', fullName: 'Alice Admin', email: 'alice@acme.com', role: 'CompanyAdmin' }),
    isEmployee: vi.fn().mockReturnValue(false),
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
      imports: [LeadDetailDrawerComponent],
      providers: [
        provideHttpClient(),
        { provide: LeadsService, useValue: mockLeadsService },
        { provide: CompanyEmployeeService, useValue: mockEmployeeService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: SignalRService, useValue: mockSignalRService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(LeadDetailDrawerComponent);
    component = fixture.componentInstance;
    component.lead = { ...mockLead };
    component.ngOnChanges({
      lead: new SimpleChange(null, component.lead, true),
    });
    fixture.detectChanges();
  });

  it('initializes and loads activities for lead', async () => {
    await component.loadActivities();
    expect(component.activities().length).toBe(1);
    expect(component.activities()[0].actionType).toBe(ActivityActionType.LeadCreated);
  });

  it('updates lead status through service call', async () => {
    await component.onStatusChange(LeadStatus.Interested);
    expect(mockLeadsService.updateLeadStatus).toHaveBeenCalledWith('lead-test-1', {
      targetStatus: LeadStatus.Interested,
      expectedVersion: 1,
      source: 'Detail',
    });
    expect(component.lead.status).toBe(LeadStatus.Interested);
    expect(component.lead.version).toBe(2);
  });

  it('loads internal comments and renders in comments tab', async () => {
    component.activeTab.set('comments');
    await component.loadComments();
    expect(mockLeadsService.getComments).toHaveBeenCalledWith('lead-test-1');
    expect(component.comments().length).toBe(1);
    expect(component.comments()[0].body).toBe('Client asked to call tomorrow at 10 AM.');
  });

  it('submits a new internal comment and clears input', async () => {
    component.newCommentText = '  Budget approved for quarterly enterprise tier  ';
    await component.submitComment();
    expect(mockLeadsService.addComment).toHaveBeenCalledWith(
      'lead-test-1',
      'Budget approved for quarterly enterprise tier',
    );
    expect(component.comments().length).toBe(2);
    expect(component.newCommentText).toBe('');
    expect(mockLeadsService.getLeadActivities).toHaveBeenCalled();
  });

  it('prepends new activity in real-time when SignalR leadActivityAdded event arrives', () => {
    const freshActivity: LeadActivityDto = {
      activityId: 'act-live-2',
      companyId: 'comp-1',
      leadId: 'lead-test-1',
      actionType: ActivityActionType.CommentAdded,
      oldValue: undefined,
      newValue: 'New comment note',
      actorUserName: 'Sarah Admin',
      createdAt: new Date().toISOString(),
    };

    mockSignalRService.leadActivityAdded$.next(freshActivity);

    expect(component.activities().length).toBe(2);
    expect(component.activities()[0].activityId).toBe('act-live-2');
  });

  it('prepends new comment in real-time when SignalR leadCommentAdded event arrives', () => {
    const liveComment: CommentDto = {
      commentId: 'comm-live-2',
      leadId: 'lead-test-1',
      authorUserId: 'user-2',
      authorUserName: 'Bob Sales',
      body: 'Incoming real-time note from peer',
      createdAt: new Date().toISOString(),
    };

    mockSignalRService.leadCommentAdded$.next(liveComment);

    expect(component.comments().length).toBe(2);
    expect(component.comments()[0].body).toBe('Incoming real-time note from peer');
  });

  it('updates lead status and version in real-time when SignalR leadStatusChanged arrives', () => {
    mockSignalRService.leadStatusChanged$.next({
      leadId: 'lead-test-1',
      oldStatus: LeadStatus.New,
      newStatus: LeadStatus.Converted,
      version: 5,
      source: 'Kanban',
      changedAtUtc: new Date().toISOString(),
    });

    expect(component.lead.status).toBe(LeadStatus.Converted);
    expect(component.lead.version).toBe(5);
  });

  it('appends new WhatsApp message in real-time when SignalR messageReceived arrives', () => {
    const liveMessage: MessageDto = {
      messageId: 'msg-live-1',
      companyId: 'comp-1',
      leadId: 'lead-test-1',
      messageContent: 'I am interested in pricing details.',
      messageType: 1,
      direction: 1,
      receivedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    mockSignalRService.messageReceived$.next(liveMessage);

    expect(component.messages().length).toBe(1);
    expect(component.messages()[0].messageContent).toBe('I am interested in pricing details.');
  });

  it('updates lead assignee when selected and loads employees', async () => {
    await component.loadEmployees();
    expect(component.employees().length).toBe(2);

    await component.selectAssignee({
      userId: 'emp-1',
      fullName: 'Edward Employee',
      email: 'edward@acme.com',
      role: 'Employee',
      isActive: true,
    });

    expect(mockLeadsService.updateLeadAssignee).toHaveBeenCalledWith('lead-test-1', {
      assignedToUserId: 'emp-1',
      expectedVersion: 1,
    });
    expect(component.lead.assignedToUserName).toBe('Edward Employee');
    expect(component.lead.version).toBe(2);
  });

  it('does not open the assignee picker for Employees (reassignment is admin-only)', () => {
    mockAuthService.isEmployee.mockReturnValue(true);
    try {
      expect(component.canReassign()).toBe(false);
      component.toggleAssigneeDropdown(new Event('click'));
      expect(component.isAssigneeOpen()).toBe(false);
    } finally {
      mockAuthService.isEmployee.mockReturnValue(false);
    }
  });

  it('closes dropdowns on outside click and escape key', () => {
    component.isStatusOpen.set(true);
    component.isAssigneeOpen.set(true);

    component.onDocumentClick();
    expect(component.isStatusOpen()).toBe(false);
    expect(component.isAssigneeOpen()).toBe(false);

    component.isStatusOpen.set(true);
    component.onEscapeKey();
    expect(component.isStatusOpen()).toBe(false);
  });
});
