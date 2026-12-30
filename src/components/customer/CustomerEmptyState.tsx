import type { ReactNode } from "react";
import type { MascotState } from "@/lib/mascots";
import { Mascot } from "./Mascot";
import { MascotSpeechBubble } from "./MascotSpeechBubble";

export function CustomerEmptyState({
  tableNumber,
  line,
  title,
  description,
  action,
  state = "idle",
}: {
  tableNumber: number;
  line: string;
  title: string;
  description: string;
  action: ReactNode;
  state?: MascotState;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-10 text-center">
      <MascotSpeechBubble text={line} tail="bottom" className="mb-3" />
      <Mascot tableNumber={tableNumber} state={state} decorative className="w-40" />
      <h3 className="tb-display mt-5 text-2xl">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{description}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>
    </div>
  );
}
