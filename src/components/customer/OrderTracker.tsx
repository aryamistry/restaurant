"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, Receipt, WifiOff } from "lucide-react";
import type { CustomerKotView, CustomerOrderStatusResponse } from "@/lib/customer-data";
import type { KotStatus } from "@/types/database";
import type { MascotConfig } from "@/lib/mascots";
import { firstLine } from "@/lib/customer/dialogue";
import { formatIstDateTime, formatIstTime, formatPaise } from "@/lib/format";
import { RESTAURANT_DEMO_INFO } from "@/lib/constants";
import { springPop } from "@/lib/customer/motion";
import { CustomerEmptyState } from "./CustomerEmptyState";
import { Marker } from "./Doodles";
import { Mascot } from "./Mascot";
import { MascotEffects } from "./MascotEffects";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import { OrderJourney } from "./OrderJourney";

const SHORT_LABEL: Record<KotStatus, string> = {
  held: "Waiting for staff",
  new: "Received",
  accepted: "Accepted",
  preparing: "Preparing",
  ready: "Ready",
  served: "Served",
  cancelled: "Cancelled",
};

/** Follow what matters now: food that is ready, then the newest live ticket. */
function defaultTicket(kots: CustomerKotView[]): CustomerKotView | undefined {
  const live = kots.filter((k) => k.status !== "cancelled" && k.status !== "served");
  return (
    live.find((k) => k.status === "ready") ??
    live[live.length - 1] ??
    [...kots].reverse().find((k) => k.status === "served") ??
    kots[kots.length - 1]
  );
}

function headline(kots: CustomerKotView[], isPending: boolean): string {
  const live = kots.filter((k) => k.status !== "cancelled");
  if (isPending) return "Your order is in";
  if (live.length === 0) return "This order was cancelled";
  const count = (s: KotStatus) => live.filter((k) => k.status === s).length;
  if (count("served") === live.length) return "Everything is served";
  if (count("ready") > 0) {
    return live.length === 1 ? "Your food is ready" : `${count("ready")} of ${live.length} tickets ready`;
  }
  if (count("preparing") > 0) return "Your food is cooking";
  if (count("accepted") > 0) return "The kitchen is on it";
  return "Your order is in";
}

export function OrderTracker({
  statusData,
  mascot,
  tableNumber,
  gstHalfPercent,
  offline,
  onRetry,
  onAddMore,
  onStartNewOrder,
}: {
  statusData: CustomerOrderStatusResponse;
  mascot: MascotConfig;
  tableNumber: number;
  gstHalfPercent: string;
  offline: boolean;
  onRetry: () => void;
  /** Left out on a replaced link, where only the receipt may be shown */
  onAddMore?: () => void;
  onStartNewOrder?: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);

  if (statusData.state === "rejected") {
    return (
      <CustomerEmptyState
        tableNumber={tableNumber}
        state="error"
        line="Let's get a human to help."
        title="Staff couldn't confirm this order"
        description={`This device wasn't confirmed for Table ${tableNumber}. Please speak with a member of staff and they will sort it out.`}
        action={
          <button type="button" onClick={onAddMore} className="tb-btn tb-btn-dark">
            Back to the menu
          </button>
        }
      />
    );
  }

  const order = statusData.order;
  if (!order) return null;

  const isPending = statusData.state === "pending";
  const isBilled = order.status === "billed";
  const isPaid = statusData.state === "paid" || order.status === "paid";
  const ticket = order.kots.find((k) => k.id === picked) ?? defaultTicket(order.kots);
  const runningPaise = order.kots
    .filter((k) => k.status !== "cancelled")
    .reduce((sum, k) => sum + k.items.reduce((s, it) => s + it.pricePaise * it.quantity, 0), 0);

  return (
    <section className="mx-auto max-w-5xl px-4 pb-16 pt-5 md:px-8 md:pt-10">
      {offline && (
        <div role="status" className="mb-5 flex items-center justify-between gap-3 rounded-[22px] bg-[var(--yellow-soft)] py-2 pl-5 pr-2 text-sm font-semibold">
          <span className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden /> Can&rsquo;t reach the restaurant. Updates are paused.
          </span>
          <button type="button" onClick={onRetry} className="tb-btn tb-btn-sm bg-white">Retry</button>
        </div>
      )}

      {isPaid ? (
        <Farewell
          mascot={mascot}
          tableNumber={tableNumber}
          detail={`Paid${order.paymentMethod ? ` by ${order.paymentMethod === "upi" ? "UPI" : "cash"}` : ""}${
            order.paidAt ? `, ${formatIstDateTime(order.paidAt)}` : ""
          }. Your receipt stays here for 30 minutes.`}
          onStartNewOrder={onStartNewOrder}
        />
      ) : isBilled ? (
        <div className="flex flex-col items-center rounded-[32px] px-5 pb-8 pt-8 text-center" style={{ background: "linear-gradient(180deg, var(--m-soft), var(--m-mid))" }}>
          <MascotSpeechBubble live text={firstLine(mascot.number, "billed")} tail="bottom" className="mb-3" />
          <Mascot tableNumber={tableNumber} state="billed" decorative className="w-40 md:w-52" />
          <h1 className="tb-display mt-4 text-4xl md:text-6xl">
            Your bill is <Marker>ready</Marker>
          </h1>
          <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-[#3A3B40]">
            Pay our staff by cash or UPI. To add anything else, please ask them.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1 className="tb-display text-4xl md:text-6xl">{headline(order.kots, isPending)}</h1>
            {!isPending && (
              <button type="button" onClick={onAddMore} className="tb-btn tb-btn-dark">
                <Plus className="h-4 w-4" aria-hidden /> Add more items
              </button>
            )}
          </div>

          {order.kots.length > 1 && (
            <div role="group" aria-label="Order tickets" className="tb-scroll-x -mx-4 mt-5 flex gap-2 px-4 py-1 md:mx-0 md:px-1">
              {order.kots.map((k) => {
                const on = k.id === ticket?.id;
                return (
                  <button
                    key={k.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPicked(k.id)}
                    className={`relative flex h-14 shrink-0 cursor-pointer flex-col items-start justify-center rounded-[20px] px-4 text-left ${on ? "text-white" : "bg-white shadow-[inset_0_0_0_1.5px_var(--line)]"}`}
                  >
                    {on && <motion.span layoutId="ticket" transition={springPop} className="absolute inset-0 rounded-[20px] bg-[var(--ink)]" />}
                    <span className="relative text-sm font-extrabold leading-tight">Ticket {k.kotNo}</span>
                    <span className={`relative text-xs font-semibold ${on ? "text-white/75" : "text-[var(--muted)]"}`}>{SHORT_LABEL[k.status]}</span>
                  </button>
                );
              })}
            </div>
          )}

          {ticket && (
            <div className="mt-4 md:mt-8">
              {ticket.status === "cancelled" ? (
                <p className="rounded-[26px] bg-[#F4F3EE] p-6 text-[15px] font-semibold">
                  Staff cancelled ticket {ticket.kotNo}. It won&rsquo;t be on your bill. Ask them if that&rsquo;s a surprise.
                </p>
              ) : (
                <OrderJourney key={ticket.id} status={ticket.status} mascot={mascot} tableNumber={tableNumber} />
              )}
            </div>
          )}
        </>
      )}

      <div className="mt-8 grid items-start gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-lg font-extrabold tracking-tight">What you ordered</h2>
          {order.kots.map((kot) => (
            <div key={kot.id} className={`rounded-[26px] bg-white p-5 shadow-[0_0_0_1px_var(--line)] ${kot.status === "cancelled" ? "opacity-60" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-extrabold">
                  Ticket {kot.kotNo}
                  <span className="ml-2 text-[13px] font-semibold text-[var(--muted)]">{formatIstTime(kot.createdAt)}</span>
                </span>
                <span className="rounded-full bg-[var(--m-soft)] px-3 py-1 text-xs font-bold text-[var(--m-deep)]">{SHORT_LABEL[kot.status]}</span>
              </div>
              <ul className="mt-3 space-y-2.5">
                {kot.items.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3 text-[15px]">
                    <span className="min-w-0">
                      <span className="font-extrabold tabular-nums">{item.quantity}×</span> {item.name}
                      {item.note && <span className="mt-0.5 block text-[13px] text-[var(--muted)]">Note: {item.note}</span>}
                    </span>
                    <span className={`font-bold tabular-nums ${kot.status === "cancelled" ? "line-through" : ""}`}>
                      {formatPaise(item.pricePaise * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {(isBilled || isPaid) && order.totalPaise !== null ? (
          <div className="rounded-[26px] bg-[var(--yellow-soft)] p-5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <Receipt className="h-5 w-5" aria-hidden /> Invoice {order.invoiceNo}
            </h2>
            <dl className="mt-4 space-y-2 text-[15px]">
              {(
                [
                  ["Subtotal", order.subtotalPaise],
                  [`CGST (${gstHalfPercent})`, order.cgstPaise],
                  [`SGST (${gstHalfPercent})`, order.sgstPaise],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <dt>{label}</dt>
                  <dd className="font-semibold tabular-nums">{formatPaise(value)}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between border-t-2 border-dashed border-[#D9BE6B] pt-3">
                <dt className="font-extrabold">{isPaid ? "Total paid" : "Total to pay"}</dt>
                <dd className="text-2xl font-extrabold tabular-nums tracking-tight">{formatPaise(order.totalPaise)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-[#5C5236]">
              {RESTAURANT_DEMO_INFO.name}, GSTIN {RESTAURANT_DEMO_INFO.gstin}
            </p>
          </div>
        ) : (
          !isPending &&
          runningPaise > 0 && (
            <div className="flex items-center justify-between rounded-[26px] bg-[var(--yellow-soft)] p-5 md:mt-10">
              <span>
                <span className="block font-extrabold">Total so far</span>
                <span className="text-[13px] text-[#5C5236]">Before GST</span>
              </span>
              <span className="text-2xl font-extrabold tabular-nums tracking-tight">{formatPaise(runningPaise)}</span>
            </div>
          )
        )}
      </div>
    </section>
  );
}

function Farewell({
  mascot,
  tableNumber,
  detail,
  onStartNewOrder,
}: {
  mascot: MascotConfig;
  tableNumber: number;
  detail: string;
  onStartNewOrder?: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center rounded-[32px] px-5 pb-8 pt-8 text-center md:pb-12"
      style={{ background: "linear-gradient(180deg, var(--m-soft), var(--m-mid))" }}
    >
      <MascotSpeechBubble live text={firstLine(mascot.number, "paid")} tail="bottom" className="mb-3" />
      <div className="relative w-48 md:w-60">
        <Mascot tableNumber={tableNumber} state="paid" className="w-full" />
        <MascotEffects effect={mascot.effect} burst={1} count={18} spread={170} />
      </div>
      <h1 className="tb-display mt-5 text-[2.6rem] md:text-6xl">
        That was <Marker>delicious!</Marker>
      </h1>
      <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-[#3A3B40]">
        Thanks for spending your meal with {mascot.name}. {detail}
      </p>
      {onStartNewOrder && (
        <button type="button" onClick={onStartNewOrder} className="tb-btn tb-btn-dark mt-5">
          Start a new order
        </button>
      )}
    </div>
  );
}
