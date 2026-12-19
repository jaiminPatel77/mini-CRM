export interface UserDto {
  id: string;
  userId?: string;
  email: string;
  fullName: string;
  role: 'PlatformOwner' | 'CompanyAdmin' | 'Employee' | string;
  companyId: string | null;
  companyName: string | null;
  isPlatformOwner: boolean;
  /** Set after an administrator reset: a new password must be chosen before anything else. */
  mustChangePassword?: boolean;
  /** Previous successful sign-in; only present in the login response. */
  lastSignInAt?: string | null;
  lastSignInIp?: string | null;
}

export interface PasswordResetResult {
  userId: string;
  fullName: string;
  email: string;
  temporaryPassword: string;
}

export interface CompanyAdminDto {
  userId: string;
  fullName: string;
  email: string;
  isActive: boolean;
  mustChangePassword: boolean;
}

export interface AuthResponseDto {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: UserDto;
}

export interface CompanyDto {
  id?: string;
  companyId?: string;
  name: string;
  companyName?: string;
  companyCode?: string;
  isActive: boolean;
  status?: string | number;
  employeeCount?: number;
  createdAtUtc?: string;
  createdAt?: string;
  adminEmail?: string;
  adminName?: string;
}

export interface PlatformCompanySummaryDto {
  companyId: string;
  companyName: string;
  companyCode: string;
  status: 'Active' | 'Suspended' | string | number;
  employeeCount: number;
  createdAt: string;
}

export interface EmployeeDto {
  id?: string;
  userId?: string;
  email: string;
  fullName: string;
  role: 'CompanyAdmin' | 'Employee' | 'Admin' | string | number;
  isActive: boolean;
  companyId?: string;
  joinedAt?: string;
}

