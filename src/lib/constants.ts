export const RESTAURANT_DEMO_INFO = {
  name: "SpiceCraft Bistro (DEMO)",
  address: "123 Hackathon Lane, Demo District, Mumbai 400001 (DEMO)",
  phone: "+91 00000 00000 (DEMO)",
  gstin: "27AABCU9603R1ZM (DEMO)",
} as const;

export const DEVICE_COOKIE_NAME = "qr_device_token";
export const PAID_ACCESS_WINDOW_MINUTES = 30;
export const QR_EXPIRED_MESSAGE =
  "This QR code has expired. Scan the new code on your table or ask staff.";
export const MAX_ITEM_QTY = 20;
export const MAX_NOTE_LENGTH = 200;
export const IST_TIMEZONE = "Asia/Kolkata";

export function getGstRateBps(): number {
  const raw = Number(process.env.GST_RATE_BPS ?? "500");
  if (!Number.isFinite(raw) || raw < 0 || raw > 5000) {
    return 500;
  }
  return Math.round(raw);
}

export function getGstLabel(bps: number = getGstRateBps()): {
  totalPercent: string;
  halfPercent: string;
} {
  return {
    totalPercent: `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 1)}%`,
    halfPercent: `${(bps / 200).toFixed((bps / 2) % 100 === 0 ? 0 : 1)}%`,
  };
}
