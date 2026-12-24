"use client";
import { useState } from "react";

interface Props {
  label: string;
  confirmLabel: string;
  busyLabel: string;
  keepLabel?: string;
  onConfirm: () => Promise<void>;
}

/** A button that asks for confirmation in place before running a hard-to-undo action. */
export default function ConfirmButton({ label, confirmLabel, busyLabel, keepLabel = "Keep it", onConfirm }: Props) {
  const [step, setStep] = useState<"idle" | "asking" | "busy">("idle");

  if (step === "idle") {
    return <button type="button" className="btn btn-quiet" onClick={() => setStep("asking")}>{label}</button>;
  }
  const busy = step === "busy";
  return (
    <>
      <button type="button" className="btn btn-danger" disabled={busy}
              onClick={async () => {
                setStep("busy");
                try { await onConfirm(); } finally { setStep("idle"); }
              }}>
        {busy ? busyLabel : confirmLabel}
      </button>
      <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setStep("idle")}>{keepLabel}</button>
    </>
  );
}
