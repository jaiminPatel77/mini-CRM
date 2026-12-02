import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { LeadsService } from '../../../core/services/leads.service';
import { CompanyAdminDashboardComponent } from './admin-dashboard.component';

describe('CompanyAdminDashboardComponent', () => {
  const summary = {
    totalLeads: 9, newCount: 3, interestedCount: 2, contactedCount: 1, followUpCount: 1,
    convertedCount: 1, notInterestedCount: 1, unassignedLeadsCount: 2, totalMessages: 5,
    leadsCreatedToday: 1, leadsCreatedThisWeek: 4, conversionRate: 11.1,
  };
  const recentLead = {
    id: 'l1', customerName: 'Anil Kumar', phoneNumber: '+919800000000', status: 'New',
    lastMessage: 'Any update?', lastMessageAt: '2026-12-01T10:00:00Z', createdAt: '2026-12-01T09:00:00Z',
  };

  let dashboard: Record<string, ReturnType<typeof vi.fn>>;
  let leads: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(() => {
    dashboard = {
      getSummary: vi.fn().mockResolvedValue(summary),
      getRecentLeads: vi.fn().mockResolvedValue([recentLead]),
      getRecentActivities: vi.fn().mockResolvedValue([]),
      getEmployeePerformance: vi.fn().mockResolvedValue([]),
    };
    leads = {
      getRecentComments: vi.fn().mockResolvedValue([]),
      exportAndSave: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [CompanyAdminDashboardComponent],
      providers: [
        provideRouter([]),
        { provide: DashboardService, useValue: dashboard },
        { provide: LeadsService, useValue: leads },
        { provide: AuthService, useValue: { currentUser: signal({ fullName: 'Priya Admin', companyName: 'TEST Co' }) } },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(CompanyAdminDashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve)); // let the async ngOnInit load settle
    fixture.detectChanges();
    return fixture;
  }

  it('still shows every other section when one endpoint fails (regression: 404 on comments/recent)', async () => {
    leads['getRecentComments'].mockRejectedValue(new HttpErrorResponse({ status: 404, statusText: 'Not Found' }));
    const fixture = await render();
    const component = fixture.componentInstance;
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(component.summary()).toEqual(summary);
    expect(component.recentLeads()).toHaveLength(1);
    expect(component.kpis()[0].value).toBe(9);
    expect(text).toContain('Anil Kumar');
    expect(text).toContain('Could not load: team notes.');
    expect(text).toContain('Notes could not be loaded.');
    expect(text).not.toContain('No internal notes yet.');
  });

  it('shows no error banner when everything loads', async () => {
    const fixture = await render();
    expect(fixture.componentInstance.errorMessage()).toBeNull();
    expect(fixture.componentInstance.failed().size).toBe(0);
  });

  it('shows dashes, not zeros, when the summary itself fails', async () => {
    dashboard['getSummary'].mockRejectedValue(new HttpErrorResponse({ status: 500 }));
    const fixture = await render();
    expect(fixture.componentInstance.kpis()[0].value).toBe('—');
    expect(fixture.componentInstance.recentLeads()).toHaveLength(1);
    expect(fixture.componentInstance.errorMessage()).toContain('lead totals');
  });

  it('keeps the previous data for a section that fails on Refresh', async () => {
    const fixture = await render();
    dashboard['getRecentLeads'].mockRejectedValue(new HttpErrorResponse({ status: 503 }));
    await fixture.componentInstance.loadData();
    expect(fixture.componentInstance.recentLeads()).toHaveLength(1);
    expect(fixture.componentInstance.errorMessage()).toContain('recent leads');
  });
});
