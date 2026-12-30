"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { Dish } from "@/lib/customer/recommend";
import { formatPaise } from "@/lib/format";
import { easeOut } from "@/lib/customer/motion";
import { DishImage, FoodArt } from "./FoodArt";
import { Marker } from "./Doodles";

export interface DiscoveryGroup {
  id: string;
  title: string;
  dishes: Dish[];
}

const GRADIENTS = [
  ["#FFEFC2", "#FFD666"],
  ["#F6E3D6", "#EDBE9F"],
  ["#DCEBFC", "#A9CFF5"],
  ["#EBDFFB", "#CDB2F4"],
  ["#DDF3E1", "#A6DDB4"],
  ["#FDE3EE", "#F8B7D1"],
];
const COLLAPSED = 104;
const GAP = 10;

export function FoodDiscoveryAccordion({
  groups,
  onOpenDish,
  onViewAll,
}: {
  groups: DiscoveryGroup[];
  onOpenDish: (d: Dish) => void;
  onViewAll: (groupId: string) => void;
}) {
  const [openId, setOpenId] = useState(groups[0]?.id);
  const rail = useRef<HTMLDivElement>(null);
  if (groups.length === 0) return null;

  const activate = (id: string, index: number) => {
    setOpenId(id);
    // Every card before the open one is collapsed, so its offset is known up front.
    rail.current?.scrollTo({ left: index * (COLLAPSED + GAP), behavior: "smooth" });
  };

  return (
    <section aria-labelledby="discover-title" className="pt-10 md:pt-16">
      <h2 id="discover-title" className="tb-display px-4 text-[1.75rem] md:px-8 md:text-center md:text-5xl">
        What sounds <Marker>good?</Marker>
      </h2>
      <div
        ref={rail}
        className="tb-scroll-x mt-5 flex gap-2.5 px-4 pb-1 md:mt-8 md:overflow-visible md:px-8"
      >
        {groups.map((group, i) => {
          const open = group.id === openId;
          const [from, to] = GRADIENTS[i % GRADIENTS.length];
          const lead = group.dishes[0];
          return (
            <article
              key={group.id}
              data-open={open}
              className="tb-acc-card relative h-[348px] overflow-hidden rounded-[28px] md:h-[400px]"
              style={{ background: `linear-gradient(180deg, ${from}, ${to})` }}
            >
              <button
                type="button"
                aria-expanded={open}
                aria-label={open ? undefined : `Open ${group.title}`}
                onClick={() => activate(group.id, i)}
                className={
                  open
                    ? "tb-display relative z-10 block w-full px-5 pb-0 pt-5 text-left text-2xl md:pt-6 md:text-3xl lg:pl-[41%]"
                    : "absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-end gap-3 rounded-[28px] px-2 pb-6"
                }
              >
                {open ? (
                  <motion.span
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...easeOut, delay: 0.12 }}
                    className="block truncate"
                  >
                    {group.title}
                  </motion.span>
                ) : (
                  <>
                    <FoodArt dish={lead} className="w-[74px] lg:w-[92px]" />
                    <span className="text-center text-[13px] font-extrabold leading-tight tracking-tight lg:text-base">
                      {group.title}
                    </span>
                  </>
                )}
              </button>

              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { delay: 0.16, duration: 0.28 } }}
                    exit={{ opacity: 0, transition: { duration: 0.08 } }}
                    className="absolute bottom-0 left-0 w-[min(80vw,316px)] px-4 pb-4 md:w-full md:px-5 md:pb-6 lg:pl-[41%] lg:pr-7"
                  >
                    <div className="grid grid-cols-2 gap-2 md:gap-3">
                      {group.dishes.slice(0, 4).map((dish) => (
                        <button
                          key={dish.item.id}
                          type="button"
                          onClick={() => onOpenDish(dish)}
                          className="flex h-[106px] cursor-pointer flex-col items-center justify-center rounded-[20px] bg-white px-2 text-center shadow-[0_6px_14px_-8px_rgba(21,22,25,0.35)] transition-transform active:scale-[0.97] md:h-[112px] md:hover:-translate-y-0.5"
                        >
                          {dish.item.image_url ? (
                            <DishImage dish={dish} className="h-11 w-14 rounded-xl" />
                          ) : (
                            <FoodArt dish={dish} className="h-11 w-12 md:h-12" />
                          )}
                          <span className="mt-1.5 line-clamp-1 text-[13px] font-bold leading-tight">{dish.item.name}</span>
                          <span className="mt-0.5 text-xs font-semibold text-[var(--muted)]">
                            {dish.item.available ? formatPaise(dish.item.price_paise) : "Sold out"}
                          </span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewAll(group.id)}
                      className="tb-btn tb-btn-dark tb-btn-sm mt-3 w-full"
                    >
                      View all {group.dishes.length} <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {open && (
                <motion.div
                  aria-hidden
                  initial={{ opacity: 0, scale: 0.8, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 240, damping: 20, delay: 0.1 }}
                  className="absolute bottom-10 left-[4%] hidden w-[33%] lg:block"
                >
                  <span className="absolute -bottom-1 left-[12%] right-[12%] h-4 rounded-[50%] bg-[#151619]/15 blur-md" />
                  <FoodArt dish={lead} className="relative w-full" />
                </motion.div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
