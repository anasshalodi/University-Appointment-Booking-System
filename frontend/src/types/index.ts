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
}

export interface BookAppointmentPayload {
  staff_id: number;
  start_datetime: string;
  end_datetime: string;
}

export interface AppNotification {
  notification_id: number;
  appointment_id: number;
  message: string;
  is_read: boolean;
  created_at: string;
}
