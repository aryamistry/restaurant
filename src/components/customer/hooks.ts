"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getLines, type DialogueEvent } from "@/lib/customer/dialogue";
import { FAVOURITES_KEY } from "@/lib/customer/config";
import type { MascotState } from "@/lib/mascots";

/* Storage can throw (private mode, blocked cookies), so every access is guarded. */
export function readStore(kind: "local" | "session", key: string): string | null {
  try {
    return (kind === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}
export function writeStore(kind: "local" | "session", key: string, value: string | null) {
  try {
    const store = kind === "local" ? localStorage : sessionStorage;
    if (value === null) store.removeItem(key);
    else store.setItem(key, value);
  } catch {
    // Preference simply isn't remembered.
  }
}

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

/** Uses the customer's own clock, so it is only known after mount. */
export function useGreeting(): string {
  const [greeting, setGreeting] = useState("Hello there");
  useEffect(() => {
    const h = new Date().getHours();
    setGreeting(h >= 4 && h < 12 ? "Good morning" : h >= 12 && h < 17 ? "Good afternoon" : "Good evening");
  }, []);
  return greeting;
}

export function useFavourites() {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    try {
      const parsed: unknown = JSON.parse(readStore("local", FAVOURITES_KEY) ?? "[]");
      if (Array.isArray(parsed)) {
        setIds(new Set(parsed.filter((v): v is string => typeof v === "string")));
      }
    } catch {
      // Corrupt value: start fresh.
    }
  }, []);
  const toggle = useCallback((id: string) => {
    setIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      writeStore("local", FAVOURITES_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);
  return { ids, toggle };
}

export interface Reaction {
  id: number;
  text: string;
  state: MascotState;
}

const COOLDOWN_MS = 9000;
const VISIBLE_MS = 3200;

/**
 * One short line at a time. Low-priority chatter is dropped during the
 * cooldown so the buddy never comments on every tap.
 */
export function useMascotReaction(mascotNumber: number) {
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const lastAt = useRef(0);
  const seq = useRef(0);
  const used = useRef<Partial<Record<DialogueEvent, number>>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const react = useCallback(
    (event: DialogueEvent, state: MascotState, important = false) => {
      const now = Date.now();
      if (!important && now - lastAt.current < COOLDOWN_MS) return;
      lastAt.current = now;
      const lines = getLines(mascotNumber, event);
      const turn = used.current[event] ?? 0;
      used.current[event] = turn + 1;
      setReaction({ id: ++seq.current, text: lines[turn % lines.length], state });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setReaction(null), VISIBLE_MS);
    },
    [mascotNumber],
  );

  return { reaction, react };
}
