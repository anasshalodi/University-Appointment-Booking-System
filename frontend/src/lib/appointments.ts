import type { Appointment } from "@/types";

export const studentLabel = (a: Appointment) => a.student_name ?? `Student #${a.student_id}`;
