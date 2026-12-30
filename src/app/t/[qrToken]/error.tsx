"use client";

import { useEffect } from "react";
import { getMascotConfig } from "@/lib/mascots";

export default function TableError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const mascot = getMascotConfig(3);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center">
      <p className="rounded-[20px] bg-[var(--ink)] px-5 py-3 text-[15px] font-semibold text-white">Oopsie! The kitchen door is stuck.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mascot.src} alt={mascot.label} width={800} height={800} className="mt-2 h-auto w-56" />
      <h1 className="tb-display mt-5 text-4xl">We couldn&rsquo;t load your table</h1>
      <p className="mt-3 max-w-[36ch] text-[15px] leading-relaxed text-[var(--muted)]">
        Check your connection and try again. If you already ordered, your order is safe with us.
      </p>
      <button type="button" onClick={() => (reset(), window.location.reload())} className="tb-btn tb-btn-dark mt-6">
        Try again
      </button>
    </main>
  );
}
