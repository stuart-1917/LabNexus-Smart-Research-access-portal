export type UserRole = 'student' | 'faculty' | 'admin';

export type EquipmentStatus = 'available' | 'booked' | 'maintenance';

export type BookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export type VisualVariant =
  | 'ftir'
  | 'fesem'
  | 'utm'
  | 'gpu'
  | 'oscilloscope'
  | 'cnc'
  | 'printer3d'
  | 'xrd'
  | 'afm'
  | 'vna'
  | 'tga'
  | 'laser';

export type ApiMode = 'sandbox' | 'spring' | 'api';

export interface User {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
}

export interface EquipmentSpec {
  label: string;
  value: string;
}

export interface Equipment {
  id: string;
  name: string;
  shortName: string;
  lab: string;
  department: string;
  category: string;
  description: string;
  status: EquipmentStatus;
  requiresApproval: boolean;
  visualVariant: VisualVariant;
  modelNumber: string;
  hourlyRateLabel: string;
  locationCode: string;
  safetyLevel: string;
  specs: EquipmentSpec[];
  imageUrl?: string;
  accentColor?: string;
}

export interface Booking {
  id: string;
  equipmentId: string;
  equipmentName: string;
  equipmentLab: string;
  equipmentDepartment: string;
  userId: string;
  userName: string;
  userEmail: string;
  userDepartment: string;
  startTime: string; // ISO string
  endTime: string; // ISO string
  purpose: string;
  status: BookingStatus;
  requiresApproval: boolean;
  approvedById?: string;
  approvedByName?: string;
  decisionNote?: string;
  decidedAt?: string;
  cancelledAt?: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  department: string;
}

export interface CreateBookingPayload {
  equipmentId: string;
  startTime: string;
  endTime: string;
  purpose: string;
}

export interface UpsertEquipmentPayload {
  name: string;
  shortName?: string;
  lab: string;
  department: string;
  category: string;
  description: string;
  status: EquipmentStatus;
  requiresApproval: boolean;
  visualVariant: VisualVariant;
  modelNumber: string;
  locationCode: string;
  safetyLevel: string;
  hourlyRateLabel?: string;
  specs?: EquipmentSpec[];
  imageUrl?: string;
}

export interface PortalAnalytics {
  totalEquipment: number;
  availableCount: number;
  bookedCount: number;
  maintenanceCount: number;
  totalBookings: number;
  pendingApprovals: number;
  confirmedBookings: number;
  departmentBreakdown: Array<{ department: string; equipmentCount: number; bookingCount: number }>;
}

export interface ApiErrorShape {
  status: number;
  message: string;
  code?: string;
}

export class PortalApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'PortalApiError';
    this.status = status;
    this.code = code;
  }
}
