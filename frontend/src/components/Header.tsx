"use client";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

export default function Header() {
  const { user, logout } = useAuth();
  return (
    <header className="topbar">
      <strong>UABS</strong>
      {user?.role === "Student" && (
        <nav className="nav">
          <Link href="/staff">Find staff</Link>
          <Link href="/appointments">My appointments</Link>
        </nav>
      )}
      <span className="muted">{user?.full_name} · {user?.role}</span>
      <button className="btn btn-quiet" onClick={logout}>Log out</button>
    </header>
  );
}
