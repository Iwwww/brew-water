import { useEffect, useRef } from 'react'

const styles = {
  Аромат: ['petal', '#7d548e', '#e596ce'],
  Сладость: ['star', '#a75c13', '#ffbd40'],
  Тело: ['pearl', '#157356', '#74cf91'],
  Терпкость: ['shard', '#486499', '#80baf1'],
  Горечь: ['ember', '#a34225', '#ff8542'],
  Послевкусие: ['comet', '#5053a0', '#b89afa'],
  'Вкус воды': ['bubble', '#126882', '#69dbed'],
  Оценка: ['spark', '#8f5a1f', '#ffc861'],
} as const
export function effect(name: string) {
  return styles[name as keyof typeof styles] ?? styles.Оценка
}
type Style = ReturnType<typeof effect>
const tau = Math.PI * 2
function draw(ctx: CanvasRenderingContext2D, style: Style, level: number, time: number, dark: boolean) {
  const [kind, ink, light] = style
  const width = (level - 1) * 46
  const strength = (level - 1) / 4
  const max = level === 5
  const count = [0, 0, 6, 13, 22, 36][level]
  const color = max ? (dark ? '#ff88ac' : '#c01a57') : dark ? light : ink
  ctx.clearRect(0, 0, width, 44)
  // All distances use the selected cell's leading edge as the origin.
  const glow = ctx.createRadialGradient(width, 22, 1, width, 22, width)
  glow.addColorStop(0, max ? '#fb326f' : light)
  glow.addColorStop(0.4, max ? '#ed597b' : ink)
  glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow
  ctx.globalAlpha = 0.12 + strength * 0.26
  ctx.fillRect(0, 0, width, 44)
  const speed = [0, 0, 32, 63, 109, 182][level]
  for (let i = 0; i < count; i++) {
    const seed = (i * 0.618034 + 0.12) % 1,
      phase = i * 2.399
    const lift = Math.sin(i * 17.67),
      wind = Math.cos(i * 37.4)
    const rise = kind === 'ember' || kind === 'bubble' || kind === 'petal'
    const fast = kind === 'comet' || kind === 'spark' || kind === 'shard'
    const life = width / (speed * (fast ? 1.32 : rise ? 0.83 : 1) * (0.78 + seed * 0.5))
    const t = (time / life + seed) % 1
    const x = width * (1 - t)
    const y =
      22 +
      lift * (8 + 10 * t) +
      (rise ? 8 - 21 * t : 0) +
      Math.sin(phase + t * tau) * (fast ? 1 : kind === 'petal' ? 7 : 3)
    const r = (0.9 + ((i * 13) % 7) * 0.34) * (0.68 + strength * 0.46)
    const alpha = Math.min(1, t * 13, (1 - t) * 3) * (0.5 + strength * 0.46)
    const tint = i % 4 === 0 ? '#fff5cd' : i % 3 === 0 ? light : color
    ctx.save()
    ctx.translate(x, y)
    ctx.globalAlpha = alpha
    ctx.fillStyle = tint
    ctx.strokeStyle = tint
    if (fast || (max && i % 3 === 0)) {
      const length = (fast ? 5 : 3) + strength * seed * (kind === 'comet' ? 38 : 17)
      const tail = ctx.createLinearGradient(0, 0, length, 0)
      tail.addColorStop(0, tint)
      tail.addColorStop(1, 'transparent')
      ctx.fillStyle = tail
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.48)
      ctx.lineTo(length, wind * 3)
      ctx.lineTo(0, r * 0.48)
      ctx.fill()
      ctx.fillStyle = tint
    }
    if (max || i % 4 === 0) {
      ctx.shadowBlur = max ? 6 : 3
      ctx.shadowColor = max ? '#ff3476' : light
    }
    ctx.beginPath()
    if (kind === 'petal') {
      ctx.rotate(phase + t * 4)
      ctx.moveTo(-r * 1.7, 0)
      ctx.quadraticCurveTo(0, -r * 1.8, r * 1.7, 0)
      ctx.quadraticCurveTo(0, r * 1.65, -r * 1.7, 0)
      ctx.fill()
    } else if (kind === 'star' || (kind === 'spark' && i % 3 === 0)) {
      ctx.rotate(phase + t * 1.8)
      const size = r * (1.4 + 0.55 * Math.sin(t * 12 + phase))
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8,
          b = j % 2 ? size * 0.27 : size
        ctx.lineTo(b * Math.cos(a), b * Math.sin(a))
      }
      ctx.fill()
    } else if (kind === 'shard') {
      ctx.rotate(wind * 0.5)
      ctx.moveTo(-2 * r, 0)
      ctx.lineTo(r, -r)
      ctx.lineTo(0.4 * r, r)
      ctx.fill()
    } else if (kind === 'ember') {
      ctx.rotate(0.5 + t)
      ctx.roundRect(-r * 0.45, -r, r * 0.9, r * 2, 0.4)
      ctx.fill()
    } else if (kind === 'bubble' || kind === 'pearl') {
      ctx.arc(0, 0, r * (kind === 'pearl' ? 1.65 : 1.28), 0, tau)
      if (kind === 'bubble') {
        ctx.lineWidth = 1
        ctx.stroke()
      } else {
        ctx.globalAlpha *= 0.68
        ctx.fill()
      }
      ctx.fillStyle = '#fffee6'
      ctx.beginPath()
      ctx.arc(-r * 0.35, -r * 0.45, r * 0.36, 0, tau)
      ctx.fill()
    } else {
      ctx.arc(0, 0, r * 0.66, 0, tau)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

export function Particles({ name, level }: { name: string; level: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const style = effect(name)
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const dark = getComputedStyle(canvas).colorScheme === 'dark'
    let frame = 0,
      visible = false,
      start = 0,
      last = -100
    function loop(now: number) {
      if (now - last > 30) {
        draw(ctx!, style, level, (now - start) / 1000, dark)
        last = now
      }
      frame = requestAnimationFrame(loop)
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (!visible || document.hidden) return
      start = performance.now()
      last = -100
      if (reduce.matches) draw(ctx!, style, level, 0, dark)
      else frame = requestAnimationFrame(loop)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(canvas)
    reduce.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      reduce.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [level, style])
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      data-effect={style[0]}
      className="particles"
      width={(level - 1) * 92}
      height={88}
      style={{ width: (level - 1) * 20 + '%' }}
    />
  )
}
