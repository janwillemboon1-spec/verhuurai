"use client";

import { useState } from "react";

export function KopieerKnop({ tekst, label, klaar }: { tekst: string; label: string; klaar: string }) {
  const [gekopieerd, setGekopieerd] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(tekst);
        setGekopieerd(true);
        setTimeout(() => setGekopieerd(false), 2000);
      }}
      className="text-xs font-semibold text-accent border border-accent/40 rounded-lg px-2.5 py-1 hover:bg-accent/5"
    >
      {gekopieerd ? klaar : label}
    </button>
  );
}

export function PrintKnop({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="text-sm text-accent hover:underline">
      🖨️ {label}
    </button>
  );
}
