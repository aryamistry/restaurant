"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Copy, Download, ExternalLink, Loader2, Printer } from "lucide-react";
import { Modal } from "@/components/shared/Modal";

interface QrData {
  tableNumber: number;
  targetUrl: string;
  dataUrl: string;
}

/**
 * Shows a table's current QR code. Pass the table's `qrToken` when it is known,
 * so the popup reloads by itself if the link changes while it is open.
 */
export function TableQrModal({
  tableId,
  qrToken,
  description = "Print or scan this QR code to open the customer menu.",
  onClose,
}: {
  tableId: string | null;
  qrToken?: string;
  description?: string;
  onClose: () => void;
}) {
  const [qr, setQr] = useState<QrData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Never leave an old code on screen while the new one loads.
    setQr(null);
    setError(null);
    setCopied(false);
    if (!tableId) return;

    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(`/api/admin/tables/${tableId}/qr`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setError(data.error || "Could not generate QR code.");
          return;
        }
        setQr(data);
      } catch {
        if (!controller.signal.aborted) {
          setError("Network error while generating QR code.");
        }
      }
    })();
    return () => controller.abort();
  }, [tableId, qrToken, attempt]);

  const handleCopy = useCallback(async () => {
    if (!qr) return;
    try {
      await navigator.clipboard.writeText(qr.targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked
    }
  }, [qr]);

  const padded = qr ? String(qr.tableNumber).padStart(2, "0") : "";

  return (
    <>
      <Modal
        open={tableId !== null}
        title={qr ? `Table ${padded} QR Code` : "QR Code"}
        description={description}
        onClose={onClose}
      >
        {error ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2.5 text-xs font-medium text-slate-700"
            >
              Try again
            </button>
          </div>
        ) : !qr ? (
          <div className="flex items-center justify-center gap-1.5 py-16 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Generating QR code...
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-center bg-slate-50 border border-slate-200 rounded-2xl p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qr.dataUrl}
                alt={`QR code for Table ${qr.tableNumber}`}
                className="w-56 h-56 rounded-lg bg-white"
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600 break-all">
              {qr.targetUrl}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white py-2.5 text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
              <a
                href={qr.dataUrl}
                download={`table-${padded}-qr.png`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2.5 text-xs font-medium text-slate-700"
              >
                <Download className="w-3.5 h-3.5" />
                Download PNG
              </a>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2.5 text-xs font-medium text-slate-700"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? "Copied!" : "Copy link"}
              </button>
            </div>

            <a
              href={qr.targetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900"
            >
              Open customer menu
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </Modal>

      {/* The only thing that prints while this popup is open (see globals.css). */}
      {tableId !== null &&
        qr &&
        createPortal(
          <div className="qr-print-sheet" aria-hidden="true">
            <p>Table {padded}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr.dataUrl} alt="" />
          </div>,
          document.body,
        )}
    </>
  );
}
