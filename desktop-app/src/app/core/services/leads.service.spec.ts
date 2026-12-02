import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LeadSource, LeadStatus } from '../models/leads.models';
import { LeadsService } from './leads.service';

describe('LeadsService', () => {
  let service: LeadsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(LeadsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getLeads builds correct query params and returns paginated result', async () => {
    const promise = service.getLeads({
      search: 'Ramesh',
      status: LeadStatus.New,
      pageNumber: 1,
      pageSize: 20,
    });

    const req = httpMock.expectOne((r) =>
      r.url === 'http://localhost:5000/api/v1/leads' &&
      r.params.get('search') === 'Ramesh' &&
      r.params.get('status') === '1',
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      items: [
        {
          id: 'lead-1',
          companyId: 'comp-1',
          customerName: 'Ramesh Patel',
          status: LeadStatus.New,
          source: LeadSource.Manual,
          version: 1,
          createdAt: new Date().toISOString(),
        },
      ],
      totalCount: 1,
      pageNumber: 1,
      pageSize: 20,
      totalPages: 1,
    });

    const result = await promise;
    expect(result.items.length).toBe(1);
    expect(result.items[0].customerName).toBe('Ramesh Patel');
  });

  it('updateLeadStatus sends PATCH with expected version and returns updated lead', async () => {
    const promise = service.updateLeadStatus('lead-1', {
      targetStatus: LeadStatus.Interested,
      expectedVersion: 1,
      source: 'Detail',
    });

    const req = httpMock.expectOne('http://localhost:5000/api/v1/leads/lead-1/status');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      targetStatus: LeadStatus.Interested,
      expectedVersion: 1,
      source: 'Detail',
    });

    req.flush({
      id: 'lead-1',
      companyId: 'comp-1',
      customerName: 'Ramesh Patel',
      status: LeadStatus.Interested,
      source: LeadSource.Manual,
      version: 2,
      createdAt: new Date().toISOString(),
    });

    const updated = await promise;
    expect(updated.status).toBe(LeadStatus.Interested);
    expect(updated.version).toBe(2);
  });

  const tick = () => new Promise((resolve) => setTimeout(resolve));

  it('getRecentComments uses the company-wide feed endpoint when the server has it', async () => {
    const promise = service.getRecentComments(4);
    const req = httpMock.expectOne((r) => r.url === 'http://localhost:5000/api/v1/comments/recent' && r.params.get('limit') === '4');
    req.flush([{ commentId: 'c1', leadId: 'l1', leadCustomerName: 'Anil', authorUserId: 'u1', authorUserName: 'Ravi', body: 'hi', createdAt: '2026-12-01T10:00:00Z' }]);
    expect((await promise).map((c) => c.commentId)).toEqual(['c1']);
  });

  it('getRecentComments falls back to per-lead comments when an older server answers 404', async () => {
    const promise = service.getRecentComments(2);
    httpMock
      .expectOne((r) => r.url === 'http://localhost:5000/api/v1/comments/recent')
      .flush({ message: 'Not found' }, { status: 404, statusText: 'Not Found' });
    await tick();

    httpMock
      .expectOne((r) => r.url === 'http://localhost:5000/api/v1/leads' && r.params.get('sortBy') === 'createdAt')
      .flush({
        items: [
          { id: 'l1', customerName: 'Anil' },
          { id: 'l2', customerName: 'Fatima' },
        ],
        totalCount: 2, pageNumber: 1, pageSize: 20, totalPages: 1,
      });
    await tick();

    httpMock.expectOne('http://localhost:5000/api/v1/leads/l1/comments?limit=2').flush([
      { commentId: 'a', leadId: 'l1', authorUserId: 'u1', authorUserName: 'Ravi', body: 'old', createdAt: '2026-11-01T10:00:00Z' },
    ]);
    httpMock.expectOne('http://localhost:5000/api/v1/leads/l2/comments?limit=2').flush([
      { commentId: 'b', leadId: 'l2', authorUserId: 'u1', authorUserName: 'Ravi', body: 'newest', createdAt: '2026-12-01T10:00:00Z' },
      { commentId: 'c', leadId: 'l2', authorUserId: 'u2', authorUserName: 'Meera', body: 'middle', createdAt: '2026-11-15T10:00:00Z' },
    ]);

    const feed = await promise;
    expect(feed.map((c) => c.commentId)).toEqual(['b', 'c']);
    expect(feed[0].leadCustomerName).toBe('Fatima');
  });

  it('getRecentComments does not hide other errors behind the fallback', async () => {
    const promise = service.getRecentComments(4);
    httpMock
      .expectOne((r) => r.url === 'http://localhost:5000/api/v1/comments/recent')
      .flush({ message: 'boom' }, { status: 500, statusText: 'Server Error' });
    await expect(promise).rejects.toMatchObject({ status: 500 });
  });
});
