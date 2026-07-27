"use client";

import { motion, useReducedMotion, type MotionStyle } from "motion/react";
import { useEffect, useState, type ElementType } from "react";

const DIA_PALETTE = ["#60a5fa", "#818cf8", "#c084fc", "#fb7185", "#fbbf24"];
const TRAIL_HALF_WIDTH = 14;

function diaGradient(foregroundColor: string, colors: string[]) {
  const palette = colors.length ? colors : DIA_PALETTE;
  const trail = palette
    .map((color, index) => {
      const offset = -TRAIL_HALF_WIDTH + (index / Math.max(palette.length - 1, 1)) * TRAIL_HALF_WIDTH * 2;
      return `${color} calc(var(--dia-sweep) + ${offset}%)`;
    })
    .join(", ");

  return `linear-gradient(90deg, ${foregroundColor} 0%, ${foregroundColor} calc(var(--dia-sweep) - ${TRAIL_HALF_WIDTH}%), ${trail}, ${foregroundColor} calc(var(--dia-sweep) + ${TRAIL_HALF_WIDTH}%), ${foregroundColor} 100%)`;
}

export function DiaTextAnimation({
  prefix,
  words,
  as: Comp = "span",
  colors = DIA_PALETTE,
  foregroundColor = "var(--dashboard-fg)",
  duration = 1.2,
  pauseDuration = 1.2,
  className,
}: {
  prefix: string;
  words: string[];
  as?: ElementType;
  colors?: string[];
  foregroundColor?: string;
  duration?: number;
  pauseDuration?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const [activeIndex, setActiveIndex] = useState(0);
  const activeWord = words[activeIndex] ?? words[0] ?? "";
  const longestWord = words.reduce((longest, word) => (word.length > longest.length ? word : longest), "");
  const gradient = diaGradient(foregroundColor, colors);

  useEffect(() => {
    if (words.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % words.length);
    }, (duration + pauseDuration) * 1000);
    return () => window.clearInterval(interval);
  }, [duration, pauseDuration, words.length]);

  const motionStyle = {
    "--dia-sweep": reduceMotion ? "114%" : "-14%",
    "--dia-gradient": gradient,
  } as MotionStyle;

  return (
    <Comp className={`block ${className ?? ""}`} aria-label={`${prefix} ${activeWord}`}>
      <span aria-hidden="true">
        {prefix}&nbsp;
        <span className="inline-grid align-baseline">
          <span className="invisible col-start-1 row-start-1 whitespace-nowrap">{longestWord}</span>
          <motion.span
            key={`${activeWord}-${activeIndex}`}
            initial={reduceMotion ? false : { opacity: 0.56, filter: "blur(6px)", y: 5 }}
            animate={{
              "--dia-sweep": "114%",
              opacity: 1,
              filter: "blur(0px)",
              y: 0,
            }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : {
                    "--dia-sweep": { duration, ease: [0.77, 0, 0.175, 1] },
                    opacity: { duration: 0.36, ease: [0.16, 1, 0.3, 1] },
                    filter: { duration: 0.48, ease: [0.16, 1, 0.3, 1] },
                    y: { duration: 0.36, ease: [0.16, 1, 0.3, 1] },
                  }
            }
            className="col-start-1 row-start-1 whitespace-nowrap bg-clip-text text-transparent [background-image:var(--dia-gradient)] [contain:paint]"
            style={motionStyle}
          >
            {activeWord}
          </motion.span>
        </span>
      </span>
      <span className="sr-only">{activeWord}</span>
    </Comp>
  );
}
