import { cancelFrame, frame } from "motion"
import { useLayoutEffect, useRef, useState } from "react"

const duration = 2.85
const colors = ["#ffe94d", "#ffab38", "#ff648a", "#f43df0", "#9372ff", "#21d5ff", "#a4f753"]
const between = (min: number, max: number) => min + (max - min) * Math.random()

function makeParticles(width: number, height: number) {
  return Array.from({ length: 72 }, (_, index) => {
    const shape = index % 4
    const size = between(4, 8)
    return {
      color: colors[index % colors.length],
      round: shape === 0,
      width: shape === 1 ? size * 2 : size,
      height: shape === 1 ? between(1.5, 3) : size * between(0.65, 1),
      xSpeed: width * between(-0.88, 0.88),
      lift: height * between(0.36, 0.83),
      gravity: height * between(0.68, 0.93),
      angle: between(0, Math.PI * 2),
      spin: between(-10, 10),
      flip: between(4, 13),
      drift: between(-14, 14),
    }
  })
}

export function WorkoutConfetti({ finishByMs }: { finishByMs: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [playing, setPlaying] = useState(true)

  useLayoutEffect(() => {
    if (!playing) return
    const canvas = ref.current
    const context = canvas?.getContext("2d")
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    const hidden = () => document.visibilityState !== "visible" || preference.matches
    if (!canvas || !context || hidden() || performance.now() > finishByMs) {
      setPlaying(false)
      return
    }

    const { clientWidth: width, clientHeight: height } = canvas
    const density = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * density)
    canvas.height = Math.round(height * density)
    context.scale(density, density)
    const particles = makeParticles(Math.min(width, 940), height)
    const startedAt = performance.now()
    let firstFrame = true

    const draw = ({ timestamp }: { timestamp: number }) => {
      const seconds = Math.max(0, (timestamp - startedAt) / 1000)
      if (seconds >= duration || (firstFrame && (hidden() || timestamp > finishByMs))) {
        stop()
        return
      }
      firstFrame = false
      context.clearRect(0, 0, width, height)
      const spread = (1 - Math.exp(-1.85 * seconds)) / 1.85
      context.globalAlpha = Math.min(1, (duration - seconds) / 0.55)
      for (const particle of particles) {
        const x = width / 2 + particle.xSpeed * spread + particle.drift * Math.sin(seconds * 4)
        const y = height * 0.46 - particle.lift * seconds + particle.gravity * seconds ** 2 / 2
        if (y > height + particle.width) continue
        context.save()
        context.translate(x, y)
        context.rotate(particle.angle + particle.spin * seconds)
        context.scale(0.12 + 0.88 * Math.abs(Math.cos(particle.angle + particle.flip * seconds)), 1)
        context.fillStyle = particle.color
        if (particle.round) {
          context.beginPath()
          context.arc(0, 0, particle.width / 2, 0, Math.PI * 2)
          context.fill()
        } else {
          context.fillRect(-particle.width / 2, -particle.height / 2, particle.width, particle.height)
        }
        context.restore()
      }
    }

    function stop() {
      cancelFrame(draw)
      setPlaying(false)
    }

    frame.render(draw, true)
    const cancelWhenHidden = () => { if (hidden()) stop() }
    document.addEventListener("visibilitychange", cancelWhenHidden)
    preference.addEventListener("change", cancelWhenHidden)
    return () => {
      cancelFrame(draw)
      document.removeEventListener("visibilitychange", cancelWhenHidden)
      preference.removeEventListener("change", cancelWhenHidden)
    }
  }, [finishByMs, playing])

  return playing ? <canvas ref={ref} className="workout-background" data-confetti aria-hidden="true" /> : null
}
