import { MAX_ITEM_QTY, MAX_NOTE_LENGTH } from "./constants";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CartOrderItemInput {
  menuItemId: string;
  quantity: number;
  note: string;
}

export interface PlaceOrderPayload {
  requestId: string;
  items: CartOrderItemInput[];
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

export function validatePlaceOrderPayload(
  body: unknown,
): { ok: true; data: PlaceOrderPayload } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid request body." };
  }

  const record = body as Record<string, unknown>;
  const requestId =
    typeof record.requestId === "string" ? record.requestId.trim() : "";

  if (requestId.length < 8 || requestId.length > 128) {
    return { ok: false, error: "Missing or invalid request ID." };
  }

  if (!Array.isArray(record.items) || record.items.length === 0) {
    return { ok: false, error: "Your cart is empty." };
  }

  if (record.items.length > 50) {
    return { ok: false, error: "Too many items in one order." };
  }

  const items: CartOrderItemInput[] = [];

  for (const rawItem of record.items) {
    if (!rawItem || typeof rawItem !== "object") {
      return { ok: false, error: "Invalid cart item." };
    }
    const item = rawItem as Record<string, unknown>;
    if (!isUuid(item.menuItemId)) {
      return { ok: false, error: "Invalid menu item ID." };
    }
    const quantity = item.quantity;
    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_ITEM_QTY
    ) {
      return {
        ok: false,
        error: `Quantity must be a whole number between 1 and ${MAX_ITEM_QTY}.`,
      };
    }
    const note = typeof item.note === "string" ? item.note.trim() : "";
    if (note.length > MAX_NOTE_LENGTH) {
      return {
        ok: false,
        error: `Item note cannot exceed ${MAX_NOTE_LENGTH} characters.`,
      };
    }

    items.push({
      menuItemId: item.menuItemId,
      quantity,
      note,
    });
  }

  return { ok: true, data: { requestId, items } };
}
