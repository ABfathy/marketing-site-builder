'use client'

import {
  type MotionStyle,
  motion,
  type UseInViewOptions,
  useInView,
  useReducedMotion,
} from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'

// beui.dev/components/motion/text-animation
const CHROMATIC_PALETTE = [
  '#60a5fa',
  '#818cf8',
  '#c084fc',
  '#fb7185',
  '#fbbf24',
]
const TRAIL_HALF_WIDTH = 14
const REVEAL_START = `-${TRAIL_HALF_WIDTH}%`
const REVEAL_FINISH = `${100 + TRAIL_HALF_WIDTH + 2}%`
const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const
const EASE_OUT = [0.16, 1, 0.3, 1] as const

function composeChromaticGradient(colors: string[], foregroundColor: string) {
  const palette = colors.length > 0 ? colors : CHROMATIC_PALETTE
  const colorStops = palette.map((color, index) => {
    const offset =
      palette.length === 1
        ? 0
        : -TRAIL_HALF_WIDTH +
          (index / (palette.length - 1)) * TRAIL_HALF_WIDTH * 2
    const operator = offset < 0 ? '-' : '+'
    const distance = Number(Math.abs(offset).toFixed(2))
    return `${color} calc(var(--chromatic-sweep) ${operator} ${distance}%)`
  })

  return `linear-gradient(90deg, ${foregroundColor} 0%, ${foregroundColor} calc(var(--chromatic-sweep) - ${TRAIL_HALF_WIDTH}%), ${colorStops.join(', ')}, transparent calc(var(--chromatic-sweep) + ${TRAIL_HALF_WIDTH}%), transparent 100%)`
}

type DiaTextAnimationProps = {
  prefix: string
  words: string[]
  colors?: string[]
  foregroundColor?: string
  duration?: number
  delay?: number
  pauseDuration?: number
  loop?: boolean
  startOnView?: boolean
  once?: boolean
  inViewMargin?: UseInViewOptions['margin']
  className?: string
  animate?: boolean
}

/** Dia-inspired chromatic reveal with a fixed width and a paused word cycle. */
export function ChromaticTextReveal({
  prefix,
  words,
  colors = CHROMATIC_PALETTE,
  foregroundColor = 'var(--dashboard-fg)',
  duration = 1.2,
  delay = 0,
  pauseDuration = 0.8,
  loop = true,
  startOnView = true,
  once = true,
  inViewMargin,
  className,
  animate = true,
}: DiaTextAnimationProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const timerRef = useRef<number | null>(null)
  const [wordIndex, setWordIndex] = useState(0)
  const reduceMotion = useReducedMotion()
  const isInView = useInView(ref, { once, margin: inViewMargin, amount: 0.4 })
  const shouldReveal = !startOnView || isInView || reduceMotion
  const hasWords = words.length > 0
  const activeIndex = hasWords ? wordIndex % words.length : 0
  const activeWord = words[activeIndex] ?? ''
  const displayWord = `${prefix}${activeWord}`
  const sizingWords = Array.from(new Set(words.map((word) => `${prefix}${word}`)))
  const backgroundImage = composeChromaticGradient(colors, foregroundColor)

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const scheduleNextWord = useCallback(() => {
    clearTimer()
    const isLastWord = activeIndex === words.length - 1
    if (
      reduceMotion ||
      !shouldReveal ||
      words.length < 2 ||
      (isLastWord && !loop)
    )
      return

    timerRef.current = window.setTimeout(() => {
      setWordIndex((index) => (index + 1) % words.length)
    }, pauseDuration * 1000)
  }, [
    activeIndex,
    clearTimer,
    loop,
    pauseDuration,
    reduceMotion,
    shouldReveal,
    words.length,
  ])

  useEffect(() => clearTimer, [clearTimer])

  if (!animate) {
    return <span className={className}>{`${prefix}${words[0] ?? ''}`}</span>
  }

  return (
    <span className={`relative inline-grid align-baseline leading-[1.2]${className ? ` ${className}` : ''}`}>
      {sizingWords.map((word) => (
        <span
          key={word}
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 whitespace-nowrap pe-[0.12em] pb-[0.1em]"
        >
          {word}
        </span>
      ))}

      <motion.span
        key={`${displayWord}-${activeIndex}`}
        aria-hidden="true"
        initial={
          reduceMotion
            ? false
            : {
                opacity: 0.56,
                filter: 'blur(6px)',
                transform: 'translateY(5px)',
              }
        }
        animate={{
          '--chromatic-sweep': shouldReveal ? REVEAL_FINISH : REVEAL_START,
          opacity: 1,
          filter: 'blur(0px)',
          transform: 'translateY(0px)',
        }}
        transition={{
          '--chromatic-sweep': reduceMotion
            ? { duration: 0 }
            : { duration, delay, ease: EASE_IN_OUT },
          opacity: reduceMotion
            ? { duration: 0 }
            : { duration: 0.28, ease: EASE_OUT },
          filter: reduceMotion
            ? { duration: 0 }
            : { duration: 0.36, ease: EASE_OUT },
          transform: reduceMotion
            ? { duration: 0 }
            : { duration: 0.36, ease: EASE_OUT },
        }}
        onAnimationComplete={scheduleNextWord}
        className="absolute start-0 top-0 whitespace-nowrap pe-[0.12em] pb-[0.1em] bg-clip-text text-transparent [background-image:var(--chromatic-gradient)]"
        style={
          {
            '--chromatic-sweep': reduceMotion ? REVEAL_FINISH : REVEAL_START,
            '--chromatic-gradient': backgroundImage,
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
          } as MotionStyle
        }
      >
        {displayWord}
      </motion.span>

      <span className="sr-only">{displayWord}</span>
    </span>
  )
}

export { ChromaticTextReveal as DiaTextAnimation }
