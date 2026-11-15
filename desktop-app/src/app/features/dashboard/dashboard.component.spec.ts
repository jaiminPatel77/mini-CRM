import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  const mockUserSignal = signal<any>({
    id: 'user-1',
    email: 'admin@acme.com',
    fullName: 'Alice Admin',
    role: 'CompanyAdmin',
    companyId: 'comp-1',
    companyName: 'Acme Corp',
  });

  const mockAuthService = {
    currentUser: mockUserSignal,
    isPlatformOwner: vi.fn(() => mockUserSignal()?.role === 'PlatformOwner'),
    isCompanyAdmin: vi.fn(() => mockUserSignal()?.role === 'CompanyAdmin'),
    isEmployee: vi.fn(() => mockUserSignal()?.role === 'Employee'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('initializes DashboardComponent successfully', () => {
    expect(component).toBeTruthy();
  });

  it('identifies company admin role correctly', () => {
    mockUserSignal.set({
      id: 'admin-1',
      email: 'admin@acme.com',
      role: 'CompanyAdmin',
      companyId: 'comp-1',
    });
    fixture.detectChanges();
    expect(component.auth.isCompanyAdmin()).toBe(true);
    expect(component.auth.isPlatformOwner()).toBe(false);
  });

  it('identifies platform owner role correctly', () => {
    mockUserSignal.set({
      id: 'po-1',
      email: 'platform.owner@minicrm.local',
      role: 'PlatformOwner',
      companyId: null,
    });
    fixture.detectChanges();
    expect(component.auth.isPlatformOwner()).toBe(true);
    expect(component.auth.isCompanyAdmin()).toBe(false);
  });

  it('identifies employee role correctly', () => {
    mockUserSignal.set({
      id: 'emp-1',
      email: 'emp@acme.com',
      role: 'Employee',
      companyId: 'comp-1',
    });
    fixture.detectChanges();
    expect(component.auth.isCompanyAdmin()).toBe(false);
    expect(component.auth.isPlatformOwner()).toBe(false);
  });
});



