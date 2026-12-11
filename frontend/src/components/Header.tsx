"use client";
import { useAuth } from "@/context/AuthContext";

export default function Header() {
  const { user, logout } = useAuth();
  return (
    <header className="topbar">
      <strong>UABS</strong>
      <span className="muted">{user?.full_name} · {user?.role}</span>
      <button className="btn btn-quiet" onClick={logout}>Log out</button>
    </header>
  );
}
