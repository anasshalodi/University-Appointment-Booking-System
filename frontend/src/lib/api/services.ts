/**
 * DESIGN PATTERN #1 — FACADE
 * UI code never calls fetch() or builds URLs. It calls these small service
 * objects, which hide the endpoints, headers, JWT handling and error mapping.
 * If the backend contract changes, only this file changes.
 */
import { request } from "./client";
import type {
  Appointment,
  AppNotification,
  BookAppointmentPayload,
  LoginResponse,
  Slot,
  Staff,
  User,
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

export const notificationService = {
  list: () => request<AppNotification[]>("/notifications"),
  markRead: (id: number) =>
    request<AppNotification>(`/notifications/${id}/read`, { method: "PATCH" }),
};
