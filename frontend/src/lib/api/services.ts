/**
 * DESIGN PATTERN #1 — FACADE
 * UI code never calls fetch() or builds URLs. It calls these small service
 * objects, which hide the endpoints, headers, JWT handling and error mapping.
 * If the backend contract changes, only this file changes.
 */
import { request } from "./client";
import type {
  Account,
  Appointment,
  AppNotification,
  BookAppointmentPayload,
  LoginResponse,
  Permission,
  RoleRecord,
  Schedule,
  Slot,
  Staff,
  StaffProfilePayload,
  SystemSettings,
  UnavailablePeriod,
  UnavailablePeriodPayload,
  User,
  WorkingHour,
  WorkingHourPayload,
} from "@/types";

export const authService = {
  login: (email: string, password: string) =>
    request<LoginResponse>("/auth/login", { method: "POST", body: { email, password } }),
  me: () => request<User>("/auth/me"),
};

export const staffService = {
  list: (search?: string, signal?: AbortSignal) =>
    request<Staff[]>(`/staff${search ? `?search=${encodeURIComponent(search)}` : ""}`, { signal }),
  get: (id: number) => request<Staff>(`/staff/${id}`),
  availability: (id: number) => request<Slot[]>(`/staff/${id}/availability`),
};

export const appointmentService = {
  book: (payload: BookAppointmentPayload) =>
    request<{ message: string; appointment: Appointment }>("/appointments", {
      method: "POST",
      body: payload,
    }),
  mine: () => request<Appointment[]>("/appointments/my"),
  requests: () => request<Appointment[]>("/appointments/requests"),
  accept: (id: number) => request<Appointment>(`/appointments/${id}/accept`, { method: "PATCH" }),
  reject: (id: number) => request<Appointment>(`/appointments/${id}/reject`, { method: "PATCH" }),
  cancel: (id: number) => request<Appointment>(`/appointments/${id}/cancel`, { method: "PATCH" }),
};

export const scheduleService = {
  mine: () => request<Schedule>("/staff/my-schedule"),
  addHours: (body: WorkingHourPayload) =>
    request<WorkingHour>("/staff/working-hours", { method: "POST", body }),
  updateHours: (id: number, body: WorkingHourPayload) =>
    request<WorkingHour>(`/staff/working-hours/${id}`, { method: "PUT", body }),
  removeHours: (id: number) => request<null>(`/staff/working-hours/${id}`, { method: "DELETE" }),
  addPeriod: (body: UnavailablePeriodPayload) =>
    request<UnavailablePeriod>("/staff/unavailable-periods", { method: "POST", body }),
  updatePeriod: (id: number, body: UnavailablePeriodPayload) =>
    request<UnavailablePeriod>(`/staff/unavailable-periods/${id}`, { method: "PUT", body }),
  removePeriod: (id: number) =>
    request<null>(`/staff/unavailable-periods/${id}`, { method: "DELETE" }),
};

export const adminService = {
  roles: () => request<RoleRecord[]>("/admin/roles"),
  users: () => request<Account[]>("/admin/users"),
  createUser: (body: { fullName: string; email: string; password: string; roleId: number }) =>
    request<Account>("/admin/users", { method: "POST", body }),
  updateUser: (id: number, body: { fullName?: string; email?: string }) =>
    request<Account>(`/admin/users/${id}`, { method: "PUT", body }),
  changeRole: (id: number, roleId: number) =>
    request<Account>(`/admin/users/${id}/role`, { method: "PUT", body: { roleId } }),
  setActive: (id: number, isActive: boolean) =>
    request<Account>(`/admin/users/${id}/status`, { method: "PATCH", body: { isActive } }),
  removeUser: (id: number) => request<null>(`/admin/users/${id}`, { method: "DELETE" }),
  createStaffProfile: (staff_id: number, body: StaffProfilePayload) =>
    request<Staff>("/admin/staff", { method: "POST", body: { staff_id, ...body } }),
  updateStaffProfile: (staff_id: number, body: StaffProfilePayload) =>
    request<unknown>(`/admin/staff/${staff_id}`, { method: "PUT", body }),
  removeStaffProfile: (staff_id: number) =>
    request<null>(`/admin/staff/${staff_id}`, { method: "DELETE" }),
  permissions: () => request<Permission[]>("/admin/permissions"),
  setPermissions: (roleId: number, permissionIds: number[]) =>
    request<Permission[]>(`/admin/roles/${roleId}/permissions`, { method: "PUT", body: { permissionIds } }),
  settings: () => request<SystemSettings>("/admin/settings"),
  saveSettings: (body: SystemSettings) =>
    request<SystemSettings>("/admin/settings", { method: "PUT", body }),
};

// The backend names the key "id"; the API document calls it "notification_id". Accept both.
type RawNotification = Omit<AppNotification, "notification_id"> & { id?: number; notification_id?: number };

export const notificationService = {
  list: async (): Promise<AppNotification[]> =>
    (await request<RawNotification[]>("/notifications")).map((n) => ({
      ...n,
      notification_id: (n.notification_id ?? n.id)!,
    })),
  markRead: (id: number) => request<unknown>(`/notifications/${id}/read`, { method: "PATCH" }),
};
