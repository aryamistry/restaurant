import { UtensilsCrossed } from "lucide-react";
import { getMascotConfig } from "@/lib/mascots";

export default function TableNotFound() {
  const mascot = getMascotConfig(1);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center">
      <p className="rounded-[20px] bg-[var(--ink)] px-5 py-3 text-[15px] font-semibold text-white">Hmm, I don&rsquo;t know this table.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mascot.src} alt={mascot.label} width={800} height={800} className="mt-2 h-auto w-56" />
      <h1 className="tb-display mt-5 text-4xl">This QR code isn&rsquo;t active</h1>
      <p className="mt-3 max-w-[36ch] text-[15px] leading-relaxed text-[var(--muted)]">
        Scan the code on your table once more. If it still doesn&rsquo;t work, our staff will gladly take your order.
      </p>
      <p className="mt-6 inline-flex items-center gap-2 text-sm font-bold">
        <UtensilsCrossed className="h-4 w-4" aria-hidden /> SpiceCraft Bistro
      </p>
    </main>
  );
}
