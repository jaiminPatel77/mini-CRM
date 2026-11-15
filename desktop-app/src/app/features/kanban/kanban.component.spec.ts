import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { EmployeeDto } from '../../core/models/auth.models';
import { KanbanCardDto, KanbanSummaryDto } from '../../core/models/kanban.models';
import { CommentDto, LeadActivityDto, LeadDto, LeadSource, LeadStatus, MessageDto } from '../../core/models/leads.models';
import { LeadStatusChangedNotification } from '../../core/models/notification.models';
import { CompanyEmployeeService } from '../../core/services/company-employee.service';
import { KanbanService } from '../../core/services/kanban.service';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';
import { KanbanComponent } from './kanban.component';

describe('KanbanComponent', () => {
  let component: KanbanComponent;
  let fixture: ComponentFixture<KanbanComponent>;

  const mockSummary: KanbanSummaryDto = {
    statusCounts: [
      { status: LeadStatus.New, count: 5 },
      { status: LeadStatus.Interested, count: 3 },
      { status: LeadStatus.Contacted, count: 2 },
      { status: LeadStatus.FollowUp, count: 4 },
      { status: LeadStatus.Converted, count: 1 },
      { status: LeadStatus.NotInterested, count: 0 },
    ],
    totalCount: 15,
  };

  const getFreshCards = (): Record<LeadStatus, KanbanCardDto[]> => ({
    [LeadStatus.New]: [
      {
        id: 'card-1',
        customerName: 'Rahul Sharma',
        phoneNumber: '+919988776655',
        status: LeadStatus.New,
        source: LeadSource.WhatsApp,
        assignedToUserId: 'emp-1',
        assignedToUserName: 'Agent Sarah',
        commentCount: 2,
        version: 1,
        createdAt: new Date().toISOString(),
      },
    ],
    [LeadStatus.Interested]: [],
    [LeadStatus.Contacted]: [],
    [LeadStatus.FollowUp]: [],
    [LeadStatus.Converted]: [],
    [LeadStatus.NotInterested]: [],
  });

  const mockEmployees: EmployeeDto[] = [
    {
      id: 'emp-1',
      fullName: 'Agent Sarah',
      email: 'sarah@example.com',
      role: 'Employee',
      isActive: true,
      companyId: 'comp-1',
    },
  ];

  let currentCards: Record<LeadStatus, KanbanCardDto[]>;

  const mockKanbanService = {
    getSummary: vi.fn().mockImplementation(() => Promise.resolve(mockSummary)),
    getCards: vi.fn().mockImplementation((status: LeadStatus) => {
      const items = (currentCards[status] || []).map((c) => ({ ...c }));
      return Promise.resolve({
        items,
        totalCount: items.length,
        pageNumber: 1,
        pageSize: 20,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      });
    }),
  };

  const mockLeadsService = {
    updateLeadStatus: vi.fn().mockResolvedValue({
      id: 'card-1',
      status: LeadStatus.Interested,
      version: 2,
    }),
    getLeadById: vi.fn().mockResolvedValue({
      id: 'card-1',
      companyId: 'comp-1',
      customerName: 'Rahul Sharma',
      phoneNumber: '+919988776655',
      status: LeadStatus.New,
      source: LeadSource.WhatsApp,
      version: 1,
      createdAt: new Date().toISOString(),
    }),
    getLeadActivities: vi.fn().mockResolvedValue([]),
    getLeadMessages: vi.fn().mockResolvedValue([]),
    getComments: vi.fn().mockResolvedValue([]),
  };

  const mockEmployeeService = {
    getEmployees: vi.fn().mockResolvedValue(mockEmployees),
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
    currentCards = getFreshCards();
    vi.clearAllMocks();

    mockSignalRService = {
      leadCreated$: new Subject<LeadDto>(),
      leadUpdated$: new Subject<LeadDto>(),
      leadStatusChanged$: new Subject<LeadStatusChangedNotification>(),
      leadActivityAdded$: new Subject<LeadActivityDto>(),
      leadCommentAdded$: new Subject<CommentDto>(),
      messageReceived$: new Subject<MessageDto>(),
      reconnected$: new Subject<void>(),
    };

    mockLeadsService.updateLeadStatus.mockResolvedValue({
      id: 'card-1',
      status: LeadStatus.Interested,
      version: 2,
    });

    mockLeadsService.getLeadById.mockResolvedValue({
      id: 'card-1',
      companyId: 'comp-1',
      customerName: 'Rahul Sharma',
      phoneNumber: '+919988776655',
      status: LeadStatus.New,
      source: LeadSource.WhatsApp,
      version: 1,
      createdAt: new Date().toISOString(),
    });

    await TestBed.configureTestingModule({
      imports: [KanbanComponent],
      providers: [
        provideHttpClient(),
        { provide: KanbanService, useValue: mockKanbanService },
        { provide: LeadsService, useValue: mockLeadsService },
        { provide: CompanyEmployeeService, useValue: mockEmployeeService },
        { provide: SignalRService, useValue: mockSignalRService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(KanbanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('initializes and renders 6 status columns', () => {
    expect(component.columns.length).toBe(6);
    expect(component.columns.map((c) => c.title)).toEqual([
      'New',
      'Interested',
      'Contacted',
      'Follow-up',
      'Converted',
      'Not Interested',
    ]);
    expect(component.totalBoardCount()).toBe(15);
  });

  it('loads cards into the appropriate status columns', () => {
    const newCol = component.columns.find((c) => c.status === LeadStatus.New);
    expect(newCol).toBeDefined();
    expect(newCol!.cards.length).toBe(1);
    expect(newCol!.cards[0].customerName).toBe('Rahul Sharma');
    expect(newCol!.cards[0].commentCount).toBe(2);
  });

  it('moves card via accessible status menu and calls updateLeadStatus with source Kanban', async () => {
    const card = component.columns[0].cards[0];
    expect(card).toBeDefined();
    const mouseEvent = new MouseEvent('click');

    await component.moveCardViaMenu(card, LeadStatus.Interested, mouseEvent);

    expect(mockLeadsService.updateLeadStatus).toHaveBeenCalledWith('card-1', {
      targetStatus: LeadStatus.Interested,
      expectedVersion: 1,
      source: 'Kanban',
    });

    // Verify card is now in Interested column
    const interestedCol = component.columns.find((c) => c.status === LeadStatus.Interested);
    expect(interestedCol!.cards.length).toBe(1);
    expect(interestedCol!.cards[0].id).toBe('card-1');
    expect(interestedCol!.cards[0].version).toBe(2);
  });

  it('rolls back card to original column on 409 conflict during menu move', async () => {
    const card = component.columns[0].cards[0];
    expect(card).toBeDefined();
    const mouseEvent = new MouseEvent('click');

    mockLeadsService.updateLeadStatus.mockRejectedValueOnce({
      status: 409,
      error: { message: 'Conflict detected' },
    });

    await component.moveCardViaMenu(card, LeadStatus.FollowUp, mouseEvent);

    // Should rollback card to New column
    const newCol = component.columns.find((c) => c.status === LeadStatus.New);
    expect(newCol!.cards.some((c) => c.id === 'card-1')).toBe(true);
    expect(component.noticeMessage()).toContain('modified concurrently');
  });

  it('opens lead detail drawer on card click', async () => {
    const card = component.columns[0].cards[0];
    expect(card).toBeDefined();
    await component.openLeadDrawer(card);

    expect(mockLeadsService.getLeadById).toHaveBeenCalledWith('card-1');
    expect(component.selectedLead()).toBeTruthy();
    expect(component.selectedLead()?.customerName).toBe('Rahul Sharma');
  });

  it('moves card in real-time when SignalR leadStatusChanged event arrives', () => {
    mockSignalRService.leadStatusChanged$.next({
      leadId: 'card-1',
      oldStatus: LeadStatus.New,
      newStatus: LeadStatus.Contacted,
      version: 2,
      source: 'Kanban',
      changedAtUtc: new Date().toISOString(),
    });

    const newCol = component.columns.find((c) => c.status === LeadStatus.New);
    const contactedCol = component.columns.find((c) => c.status === LeadStatus.Contacted);

    expect(newCol!.cards.some((c) => c.id === 'card-1')).toBe(false);
    expect(contactedCol!.cards.some((c) => c.id === 'card-1')).toBe(true);
    expect(contactedCol!.cards[0].version).toBe(2);
  });

  it('prepends card to New column when SignalR leadCreated event arrives', () => {
    const freshLead: LeadDto = {
      id: 'card-realtime-2',
      companyId: 'comp-1',
      customerName: 'Pooja Verma',
      phoneNumber: '+919876500000',
      status: LeadStatus.New,
      source: LeadSource.WhatsApp,
      version: 1,
      createdAt: new Date().toISOString(),
    };

    mockSignalRService.leadCreated$.next(freshLead);

    const newCol = component.columns.find((c) => c.status === LeadStatus.New);
    expect(newCol!.cards.some((c) => c.id === 'card-realtime-2')).toBe(true);
    expect(newCol!.cards[0].customerName).toBe('Pooja Verma');
  });

  it('increments commentCount on card when SignalR leadCommentAdded arrives', () => {
    const newComment: CommentDto = {
      commentId: 'comm-99',
      leadId: 'card-1',
      authorUserId: 'user-admin',
      authorUserName: 'Admin User',
      body: 'Real-time note',
      createdAt: new Date().toISOString(),
    };

    const card = component.columns[0].cards[0];
    const initialComments = card.commentCount;

    mockSignalRService.leadCommentAdded$.next(newComment);

    expect(card.commentCount).toBe(initialComments + 1);
  });
});
