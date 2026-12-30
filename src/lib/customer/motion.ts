import type { Transition, Variants } from "framer-motion";

export const springMascot: Transition = { type: "spring", stiffness: 260, damping: 21 };
export const springSheet: Transition = { type: "spring", stiffness: 380, damping: 38 };
export const springPop: Transition = { type: "spring", stiffness: 420, damping: 26 };
export const easeOut: Transition = { duration: 0.3, ease: [0.22, 1, 0.36, 1] };

export const tap = { scale: 0.96, transition: { duration: 0.12 } };

export const bubbleVariants: Variants = {
  hidden: { opacity: 0, scale: 0.85, y: 6 },
  visible: { opacity: 1, scale: 1, y: 0, transition: springPop },
  exit: { opacity: 0, scale: 0.92, transition: { duration: 0.14 } },
};

export const cardVariants: Variants = {
  hidden: { opacity: 0.5, y: 14 },
  visible: { opacity: 1, y: 0, transition: easeOut },
};
