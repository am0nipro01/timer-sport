import { memo, useLayoutEffect, useRef, useSyncExternalStore } from "react"
import { mix } from "motion"
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import type { MotionValue } from "motion/react"

export const workoutPalette = {
  preparation: { top: "#24599C", bottom: "#4C98ED" },
  work: { top: "#4C953F", bottom: "#63C050" },
  rest: { top: "#A64C1C", bottom: "#F39840" },
} as const

type Phase = keyof typeof workoutPalette
type Palette = (typeof workoutPalette)[Phase]
type Size = { width: number; height: number }
type WaveValues = { level: MotionValue<number>; waveTime: MotionValue<number>; top: MotionValue<string>; bottom: MotionValue<string> }
type ColorTransition = {
  palette: Palette
  elapsed: number
  top: (progress: number) => string
  bottom: (progress: number) => string
}

const waveOpacity = [0.45, 0.88]
const samples = 32
const frameDuration = 1000 / 60

function pageVisible() { return document.visibilityState === "visible" }
function subscribeToVisibility(change: () => void) {
  document.addEventListener("visibilitychange", change)
  return () => document.removeEventListener("visibilitychange", change)
}

export function useWorkoutVisible() {
  return useSyncExternalStore(subscribeToVisibility, pageVisible)
}

function amplitude(level: number) {
  return 11 * Math.min(1, level * 10, (1 - level) * 10)
}

function wavePath({ width, height }: Size, level: number, time: number, layer: number, flat: boolean) {
  const edge = height * (1 - level)
  const amp = flat ? 0 : amplitude(level)
  const phase = time / 1300 + layer * 1.7
  if (amp === 0) return "M0 " + edge + "H" + width + "V" + height + "H0Z"
  let path = "M0 " + (edge + amp * Math.sin(phase)).toFixed(2)
  for (let point = 1; point <= samples; point++) {
    const fraction = point / samples
    path += "L" + (width * fraction).toFixed(2) + " " + (edge + amp * Math.sin(fraction * 2 * Math.PI + phase)).toFixed(2)
  }
  return path + "V" + height + "H0Z"
}

function WaveAnimation({ values, target, palette }: { values: WaveValues; target: number; palette: Palette }) {
  const { level, waveTime, top, bottom } = values
  const transition = useRef<ColorTransition>(null)

  useAnimationFrame((_, delta) => {
    const current = level.get()
    const weight = 1 - Math.pow(1 - 0.065, delta / frameDuration)
    const next = current + (target - current) * weight
    if (current !== target) level.set(Math.abs(next - target) < 0.0005 ? target : next)
    if (level.get() > 0 && level.get() < 1) waveTime.set(waveTime.get() + delta)
    let colors = transition.current
    if (colors?.palette !== palette) {
      colors = { palette, elapsed: 0, top: mix(top.get(), palette.top), bottom: mix(bottom.get(), palette.bottom) }
      transition.current = colors
    }
    if (colors.elapsed >= 260) return
    colors.elapsed = Math.min(260, colors.elapsed + delta)
    const progress = colors.elapsed / 260
    top.set(progress === 1 ? palette.top : colors.top(progress))
    bottom.set(progress === 1 ? palette.bottom : colors.bottom(progress))
  })

  return null
}

export const WorkoutWave = memo(function WorkoutWave({ phase, target, paused, finished = false, visible }: {
  phase: Phase
  target: number
  paused: boolean
  finished?: boolean
  visible: boolean
}) {
  const palette = workoutPalette[phase]
  const svg = useRef<SVGSVGElement>(null)
  const reduced = Boolean(useReducedMotion())
  const animate = visible && !reduced && !paused && !finished && phase !== "preparation"
  const level = useMotionValue(target)
  const waveTime = useMotionValue(0)
  const top = useMotionValue<string>(palette.top)
  const bottom = useMotionValue<string>(palette.bottom)
  const size = useMotionValue({ width: 0, height: 0 })
  const previous = useRef({ target, visible })

  useLayoutEffect(() => {
    const element = svg.current
    if (!element) return
    const resize = () => size.set({ width: element.clientWidth, height: element.clientHeight })
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [size])

  useLayoutEffect(() => {
    if (visible && (reduced || finished || !previous.current.visible || (paused && previous.current.target !== target))) {
      level.set(target)
    }
    if (visible && (!animate || !previous.current.visible)) {
      top.set(palette.top)
      bottom.set(palette.bottom)
    }
    previous.current = { target, visible }
  }, [visible, reduced, animate, finished, paused, target, palette, level, top, bottom])

  const back = useTransform(() => wavePath(size.get(), level.get(), waveTime.get(), 0, reduced))
  const front = useTransform(() => wavePath(size.get(), level.get(), waveTime.get(), 1, reduced))
  // Under the trough, the solid continuation preserves the exact lower swatch.
  const base = useTransform(() => size.get().height * (1 - level.get()) + (reduced ? 0 : amplitude(level.get())))

  return (
    <motion.svg className="workout-background" ref={svg} aria-hidden="true" focusable="false"
      data-series-level={target} data-wave-motion={animate ? "running" : "still"} style={{ backgroundColor: top }}>
      <motion.path d={back} fill={bottom} opacity={waveOpacity[0]} />
      <motion.path d={front} fill={bottom} opacity={waveOpacity[1]} />
      <motion.rect y={base} width="100%" height="100%" fill={bottom} />
      {animate && <WaveAnimation values={{ level, waveTime, top, bottom }} target={target} palette={palette} />}
    </motion.svg>
  )
})
