"use client";
import { useEffect, useState } from "react";
import { toast, type ToastMessage } from "@/lib/toast";

export default function ToastHost() {
  const [items, setItems] = useState<ToastMessage[]>([]);
  useEffect(() => toast.subscribe(setItems), []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          <span>{t.text}</span>
          <button onClick={() => toast.dismiss(t.id)} aria-label="Dismiss">×</button>
        </div>
      ))}
    </div>
  );
}
