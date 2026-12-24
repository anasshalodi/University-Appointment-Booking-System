"use client";
import { useEffect, useState } from "react";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import { staffService } from "@/lib/api/services";
import { useDebounce } from "@/hooks/useDebounce";
import { toast } from "@/lib/toast";
import type { Staff } from "@/types";

function StaffDirectory() {
  const [query, setQuery] = useState("");
  const search = useDebounce(query);
  const [staff, setStaff] = useState<Staff[] | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setStaff(null);
    setError(null);
    staffService
      .list(search.trim() || undefined, ctrl.signal)
      .then(setStaff)
      .catch((err: Error) => {
        if (err.name === "AbortError") return;
        setError(err.message);
        toast.error(err.message);
      });
    return () => ctrl.abort();
  }, [search]);

  return (
    <>
      <Header />
      <main className="page">
        <h1>Find academic staff</h1>
        <input className="search" type="search" placeholder="Search by name or department"
               value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search staff" />

        {error && <p className="alert" role="alert">{error}</p>}
        {!error && staff === null && <p className="state">Loading staff…</p>}
        {staff?.length === 0 && (
          <p className="state">No staff match “{search}”. Try a different name or department.</p>
        )}

        <ul className="list">
          {staff?.map((s) => (
            <li key={s.staff_id} className="row">
              <div>
                <strong>{s.full_name}</strong>
                <div className="muted">{s.department} · {s.office_location}</div>
              </div>
              <a className="btn btn-quiet" href={`/staff/${s.staff_id}`}>View availability</a>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Student"]}>
      <StaffDirectory />
    </RoleGuard>
  );
}
