export type Role = "Student" | "Academic Staff" | "Administrator";

export type AppointmentStatus = "Pending" | "Accepted" | "Rejected" | "Cancelled";

export interface User {
  user_id: number;
  full_name: string;
  role: Role;
}

export interface LoginResponse {
  message: string;
  access_token: string;
  user: User;
}

export interface Staff {
  staff_id: number;
  full_name: string;
  department: string;
  office_location: string;
}

export interface Slot {
  start_datetime: string; // ISO 8601
  end_datetime: string;
}

export interface Appointment {
  appointment_id: number;
  student_id: number;
  staff_id: number;
  start_datetime: string;
  end_datetime: string;
  status: AppointmentStatus;
  student_name?: string; // shown when the backend provides it
}

export interface BookAppointmentPayload {
  staff_id: number;
  start_datetime: string;
  end_datetime: string;
}

export type DayOfWeek =
  | "Sunday" | "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday";

export interface WorkingHour {
  id: number;
  day_of_week: DayOfWeek;
  start_time: string; // HH:mm:ss, campus time
  end_time: string;
}
export type WorkingHourPayload = Omit<WorkingHour, "id">;

export interface UnavailablePeriod {
  id: number;
  start_datetime: string; // ISO 8601
  end_datetime: string;
  reason: string;
}
export type UnavailablePeriodPayload = Omit<UnavailablePeriod, "id">;

export interface Schedule {
  working_hours: WorkingHour[];
  unavailable_periods: UnavailablePeriod[];
}

export interface RoleRecord {
  id: number;
  name: Role;
}

/** Account as returned by the admin endpoints, which use camelCase. */
export interface Account {
  id: number;
  fullName: string;
  email: string;
  isActive: boolean;
  role: RoleRecord;
}

export interface Permission {
  id: number;
  name: string;
  description: string;
  roles: { id: number; name: Role; allowed: boolean }[]; // only the roles it can be given to
}

export interface SystemSettings {
  slot_minutes: number;
  booking_window_days: number;
}

export interface StaffProfilePayload {
  department: string;
  office_location: string;
}

export interface AppNotification {
  notification_id: number;
  appointment_id: number;
  message: string;
  is_read: boolean;
  created_at: string;
}
