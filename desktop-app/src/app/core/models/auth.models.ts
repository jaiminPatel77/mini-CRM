export interface UserDto {
  id: string;
  userId?: string;
  email: string;
  fullName: string;
  role: 'PlatformOwner' | 'CompanyAdmin' | 'Employee' | string;
  companyId: string | null;
  companyName: string | null;
  isPlatformOwner: boolean;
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
  isActive: boolean;
  createdAtUtc?: string;
  adminEmail?: string;
  adminName?: string;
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

