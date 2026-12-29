import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { DEVICE_COOKIE_NAME } from "./constants";

export function hashDeviceToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateDeviceToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function readDeviceTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  if (!value || value.length < 32) return null;
  return value;
}

export function readDeviceTokenFromRequest(req: NextRequest): string | null {
  const value = req.cookies.get(DEVICE_COOKIE_NAME)?.value;
  if (!value || value.length < 32) return null;
  return value;
}

export function isHttpsRequest(req: NextRequest): boolean {
  const forwarded = req.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return req.url.startsWith("https://");
}

export function attachDeviceCookie(
  res: NextResponse,
  rawToken: string,
  req: NextRequest,
): void {
  res.cookies.set(DEVICE_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days (access is still strictly scoped per order in DB)
  });
}
