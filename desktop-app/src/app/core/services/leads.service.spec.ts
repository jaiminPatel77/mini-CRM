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
});

