"use client";
import { AuthProvider } from "@/context/AuthContext";
import ToastHost from "@/components/ToastHost";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <ToastHost />
    </AuthProvider>
  );
}
