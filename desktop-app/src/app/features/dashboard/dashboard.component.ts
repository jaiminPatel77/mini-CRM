import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { CompanyAdminDashboardComponent } from './admin-dashboard/admin-dashboard.component';
import { EmployeeDashboardComponent } from './employee-dashboard/employee-dashboard.component';
import { PlatformOwnerDashboardComponent } from './platform-dashboard/platform-dashboard.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    EmployeeDashboardComponent,
    CompanyAdminDashboardComponent,
    PlatformOwnerDashboardComponent,
  ],
  template: `
    @if (auth.isPlatformOwner()) {
      <app-platform-dashboard />
    } @else if (auth.isCompanyAdmin()) {
      <app-admin-dashboard />
    } @else {
      <app-employee-dashboard />
    }
  `,
})
export class DashboardComponent {
  readonly auth = inject(AuthService);
}
