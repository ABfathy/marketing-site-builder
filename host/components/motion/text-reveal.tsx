"use client";

import { motion, useReducedMotion, type Transition } from "motion/react";
import { useRef, type ElementType } from "react";

type TextRevealProps = {
  text: string | string[];
  as?: ElementType;
  className?: string;
  split?: "word" | "char";
  stagger?: number;
  delay?: number;
  blur?: number;
  yOffset?: string | number;
  animate?: boolean;
};

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function TextReveal({
  text,
  as: Comp = "span",
  className,
  split = "word",
  stagger = 0.07,
  delay = 0,
  blur = 8,
  yOffset = "24%",
  animate = true,
}: TextRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const lines = Array.isArray(text) ? text : [text];

  if (!animate) {
    return <Comp className={className}>{lines.map((line, index) => <span key={`${line}-${index}`} className="block">{line}</span>)}</Comp>;
  }

  return (
    <Comp ref={ref} className={className}>
      {lines.map((line, lineIndex) => {
        const units = split === "word" ? line.split(" ") : Array.from(line);
        const lineOffset = lines.slice(0, lineIndex).reduce(
          (total, previousLine) => total + (split === "word" ? previousLine.split(" ").length : Array.from(previousLine).length),
          0,
        );
        return (
          <span key={`${line}-${lineIndex}`} className="block">
            {units.map((unit, unitIndexInLine) => {
              const transitionDelay = delay + (lineOffset + unitIndexInLine) * stagger;
              const initial = reducedMotion
                ? { opacity: 0 }
                : { y: yOffset, opacity: 0, filter: `blur(${blur}px)` };
              const animate = reducedMotion
                ? { opacity: 1 }
                : { y: 0, opacity: 1, filter: "blur(0px)" };
              const transition: Transition = reducedMotion
                ? { opacity: { duration: 0.25, ease: EASE_OUT, delay: transitionDelay * 0.3 } }
                : {
                    y: { type: "spring", stiffness: 160, damping: 25, mass: 1.1, delay: transitionDelay },
                    opacity: { duration: 0.55, ease: EASE_OUT, delay: transitionDelay },
                    filter: { duration: 0.7, ease: EASE_OUT, delay: transitionDelay },
                  };
              return (
                <motion.span
                  key={`${unit}-${unitIndexInLine}`}
                  initial={initial}
                  animate={animate}
                  transition={transition}
                  className="inline-block will-change-transform"
                >
                  {unit}
                  {split === "word" && unitIndexInLine < units.length - 1 ? <span aria-hidden="true">&nbsp;</span> : null}
                </motion.span>
              );
            })}
          </span>
        );
      })}
    </Comp>
  );
}
