import { Routes } from '@angular/router';
import { authGuard, loginGuard, passwordChangeGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/login.component').then((m) => m.LoginComponent),
    canActivate: [loginGuard],
  },
  {
    path: 'change-password',
    loadComponent: () =>
      import('./features/change-password/change-password-page.component').then(
        (m) => m.ChangePasswordPageComponent,
      ),
    canActivate: [passwordChangeGuard],
  },
  {
    path: '',
    loadComponent: () =>
      import('./shared/components/shell/shell.component').then((m) => m.ShellComponent),
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'leads',
        loadComponent: () =>
          import('./features/leads/leads.component').then((m) => m.LeadsComponent),
      },
      {
        path: 'kanban',
        loadComponent: () =>
          import('./features/kanban/kanban.component').then((m) => m.KanbanComponent),
      },
      {
        path: 'activities',
        loadComponent: () =>
          import('./features/activities/activity-timeline.component').then(
            (m) => m.ActivityTimelineComponent,
          ),
      },
      {
        path: 'comments',
        loadComponent: () =>
          import('./features/comments/comments-page.component').then(
            (m) => m.CommentsPageComponent,
          ),
      },
      {
        path: 'employees',
        loadComponent: () =>
          import('./features/employees/employees.component').then((m) => m.EmployeesComponent),
        canActivate: [roleGuard(['CompanyAdmin'])],
      },
      {
        path: 'settings/company',
        loadComponent: () =>
          import('./features/settings/company-settings.component').then(
            (m) => m.CompanySettingsComponent,
          ),
      },
      {
        path: 'settings/whatsapp',
        loadComponent: () =>
          import('./features/settings/whatsapp-settings.component').then(
            (m) => m.WhatsAppSettingsComponent,
          ),
      },
      {
        path: 'platform',
        loadComponent: () =>
          import('./features/platform/platform-companies.component').then(
            (m) => m.PlatformCompaniesComponent,
          ),
        canActivate: [roleGuard(['PlatformOwner'])],
      },
      {
        path: 'platform/announcements',
        loadComponent: () =>
          import('./features/platform/announcements/announcements.component').then(
            (m) => m.AnnouncementsComponent,
          ),
        canActivate: [roleGuard(['PlatformOwner'])],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
