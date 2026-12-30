import { UtensilsCrossed } from "lucide-react";
import { getMascotConfig } from "@/lib/mascots";
import { RESTAURANT_DISPLAY_NAME } from "@/lib/customer/config";

/** The words match QR_EXPIRED_MESSAGE, which the API sends for the same case. */
export function QrExpired({ tableNumber = 1 }: { tableNumber?: number }) {
  const mascot = getMascotConfig(tableNumber);
  return (
    <main role="alert" className="flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mascot.src} alt="" width={800} height={800} className="h-auto w-56" />
      <h1 className="tb-display mt-5 text-4xl">This QR code has expired.</h1>
      <p className="mt-3 max-w-[36ch] text-[15px] leading-relaxed text-[var(--muted)]">
        Scan the new code on your table or ask staff.
      </p>
      <p className="mt-6 inline-flex items-center gap-2 text-sm font-bold">
        <UtensilsCrossed className="h-4 w-4" aria-hidden /> {RESTAURANT_DISPLAY_NAME}
      </p>
    </main>
  );
}
