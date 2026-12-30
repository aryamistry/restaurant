import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  attachDeviceCookie,
  generateDeviceToken,
  hashDeviceToken,
  readDeviceTokenFromRequest,
} from "@/lib/device-cookie";
import { QR_EXPIRED_MESSAGE } from "@/lib/constants";
import { validatePlaceOrderPayload } from "@/lib/validation";

export const dynamic = "force-dynamic";

function mapOrderError(message: string): { status: number; error: string } {
  if (message.includes("TABLE_NOT_FOUND")) {
    return { status: 404, error: QR_EXPIRED_MESSAGE };
  }
  if (message.includes("ORDER_ALREADY_BILLED")) {
    return {
      status: 409,
      error: "This table has already been billed. Please ask staff to add more items.",
    };
  }
  if (message.includes("DEVICE_REJECTED")) {
    return {
      status: 403,
      error: "Your request for this table was declined. Please ask staff for help.",
    };
  }
  if (message.includes("DEVICE_PENDING_CONFIRMATION")) {
    return {
      status: 409,
      error: "Your first order is waiting for staff confirmation. Please wait a moment.",
    };
  }
  if (message.includes("ITEM_SOLD_OUT:")) {
    const itemName = message.split("ITEM_SOLD_OUT:")[1]?.trim() || "An item";
    return {
      status: 409,
      error: `${itemName} is currently sold out. Please remove it from your cart.`,
    };
  }
  if (message.includes("ITEM_NOT_FOUND")) {
    return { status: 400, error: "One of the items in your cart is no longer available." };
  }
  if (message.includes("INVALID_QUANTITY") || message.includes("NOTE_TOO_LONG")) {
    return { status: 400, error: "Invalid item quantity or note length." };
  }
  if (message.includes("EMPTY_CART")) {
    return { status: 400, error: "Your cart is empty." };
  }
  if (message.includes("REQUEST_ID_CONFLICT")) {
    return { status: 409, error: "Duplicate request conflict. Please try again." };
  }
  return { status: 500, error: "Could not place your order. Please try again." };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ qrToken: string }> },
) {
  try {
    const { qrToken } = await context.params;
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const validated = validatePlaceOrderPayload(rawBody);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const existingToken = readDeviceTokenFromRequest(req);
    const rawToken = existingToken ?? generateDeviceToken();
    const tokenHash = hashDeviceToken(rawToken);

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("place_customer_order", {
      p_qr_token: qrToken,
      p_token_hash: tokenHash,
      p_request_id: validated.data.requestId,
      p_items: validated.data.items,
    });

    if (error) {
      const mapped = mapOrderError(error.message || "");
      return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    }

    const response = NextResponse.json(data, { status: data?.duplicate ? 200 : 201 });
    if (!existingToken) {
      attachDeviceCookie(response, rawToken, req);
    }
    return response;
  } catch (err) {
    console.error("POST /api/t/[qrToken]/orders error:", err);
    return NextResponse.json(
      { error: "Could not place your order. Please try again." },
      { status: 500 },
    );
  }
}
