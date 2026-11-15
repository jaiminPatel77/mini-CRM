import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardSummaryDto, RecentActivityDto, RecentLeadDto } from '../../core/models/dashboard.models';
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
import { DashboardService } from '../../core/services/dashboard.service';
import { LeadsService } from '../../core/services/leads.service';
import { SignalRService } from '../../core/services/signalr.service';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  const mockSummary: DashboardSummaryDto = {
    totalLeads: 12,
    newCount: 4,
    interestedCount: 2,
    contactedCount: 3,
    followUpCount: 1,
    convertedCount: 2,
    notInterestedCount: 0,
    conversionRate: 16.7,
    totalMessages: 45,
    unassignedLeadsCount: 3,
    leadsCreatedToday: 2,
    leadsCreatedThisWeek: 8,
  };

  const mockRecentLeads: RecentLeadDto[] = [
    {
      leadId: 'lead-1',
      customerName: 'Robert Smith',
      phoneNumber: '+15551234',
      status: LeadStatus.New,
      source: LeadSource.WhatsApp,
      assignedToUserName: 'Sarah Admin',
      lastMessage: 'Hello, need info',
      createdAt: new Date().toISOString(),
    },
  ];

  const mockRecentActivities: RecentActivityDto[] = [
    {
      activityId: 'act-1',
      leadId: 'lead-1',
      leadCustomerName: 'Robert Smith',
      actionType: ActivityActionType.LeadCreated,
      actorUserName: 'System',
      oldValue: undefined,
      newValue: 'New',
      createdAt: new Date().toISOString(),
    },
  ];

  const mockDashboardService = {
    getSummary: vi.fn().mockResolvedValue(mockSummary),
    getRecentLeads: vi.fn().mockResolvedValue(mockRecentLeads),
    getRecentActivities: vi.fn().mockResolvedValue(mockRecentActivities),
  };

  const mockLeadsService = {
    getLeadById: vi.fn().mockResolvedValue({
      id: 'lead-1',
      customerName: 'Robert Smith',
      phoneNumber: '+15551234',
      status: LeadStatus.New,
      source: LeadSource.WhatsApp,
      version: 1,
      createdAt: new Date().toISOString(),
    }),
    getLeadActivities: vi.fn().mockResolvedValue([]),
    getLeadMessages: vi.fn().mockResolvedValue([]),
    getComments: vi.fn().mockResolvedValue([]),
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
      imports: [DashboardComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: DashboardService, useValue: mockDashboardService },
        { provide: LeadsService, useValue: mockLeadsService },
        { provide: SignalRService, useValue: mockSignalRService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('loads and displays summary metrics on init', () => {
    expect(component.summary()).toEqual(mockSummary);
    expect(component.recentLeads().length).toBe(1);
    expect(component.recentActivities().length).toBe(1);
  });

  it('updates summary metrics and recent leads in real-time when SignalR leadCreated event arrives', () => {
    const liveLead: LeadDto = {
      id: 'lead-live-new',
      companyId: 'comp-1',
      customerName: 'Emma Watson',
      phoneNumber: '+15559876',
      status: LeadStatus.New,
      source: LeadSource.WhatsApp,
      version: 1,
      createdAt: new Date().toISOString(),
    };

    mockSignalRService.leadCreated$.next(liveLead);

    expect(component.recentLeads().length).toBe(2);
    expect(component.recentLeads()[0].customerName).toBe('Emma Watson');
    expect(component.summary()?.totalLeads).toBe(13);
    expect(component.summary()?.newCount).toBe(5);
  });

  it('prepends activity to live feed when SignalR leadActivityAdded event arrives', () => {
    const liveAct: LeadActivityDto = {
      activityId: 'act-live-99',
      companyId: 'comp-1',
      leadId: 'lead-1',
      actionType: ActivityActionType.CommentAdded,
      actorUserName: 'Sarah Admin',
      createdAt: new Date().toISOString(),
    };

    mockSignalRService.leadActivityAdded$.next(liveAct);

    expect(component.recentActivities().length).toBe(2);
    expect(component.recentActivities()[0].activityId).toBe('act-live-99');
  });
});

