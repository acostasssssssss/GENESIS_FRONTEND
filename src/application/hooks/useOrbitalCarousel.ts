import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react'

export type OrbitalStationId = 'core' | 'genesis' | 'memory' | 'system'

export interface OrbitalStationMeta {
  id: OrbitalStationId
  label: string
  angleDeg: number
}

export const ORBITAL_STATIONS: readonly OrbitalStationMeta[] = [
  { id: 'core', label: 'Núcleo', angleDeg: 0 },
  { id: 'genesis', label: 'Génesis', angleDeg: 90 },
  { id: 'memory', label: 'Memoria', angleDeg: 180 },
  { id: 'system', label: 'Sistema', angleDeg: 270 },
] as const

/**
 * Diferencia angular más corta en [-180, 180] desde currentAngleDeg hasta stationAngleDeg.
 */
export function shortestAngularDelta(
  stationAngleDeg: number,
  currentAngleDeg: number,
): number {
  let diff = (stationAngleDeg - currentAngleDeg) % 360
  if (diff > 180) diff -= 360
  if (diff < -180) diff += 360
  return diff
}

export function getNearestStation(angleDeg: number): OrbitalStationId {
  let bestId: OrbitalStationId = 'core'
  let bestAbs = Infinity
  for (const st of ORBITAL_STATIONS) {
    const abs = Math.abs(shortestAngularDelta(st.angleDeg, angleDeg))
    if (abs < bestAbs) {
      bestAbs = abs
      bestId = st.id
    }
  }
  return bestId
}

function isInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.closest(
      'input, textarea, select, button, a, label, [contenteditable="true"], [data-orbital-no-drag="true"]',
    ),
  )
}

export interface UseOrbitalCarouselResult {
  angleDeg: number
  activeStation: OrbitalStationId
  isDragging: boolean
  parallax: { rx: number; ry: number }
  goToStation: (id: OrbitalStationId) => void
  stepBy: (steps: number) => void
  bindStageHandlers: {
    onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => void
    onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => void
    onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => void
    onPointerCancel: (e: ReactPointerEvent<HTMLDivElement>) => void
    onPointerLeave: () => void
    onWheel: (e: ReactWheelEvent<HTMLDivElement>) => void
  }
}

export function useOrbitalCarousel(
  initialStation: OrbitalStationId = 'core',
): UseOrbitalCarouselResult {
  const initialAngle =
    ORBITAL_STATIONS.find((s) => s.id === initialStation)?.angleDeg ?? 0

  const [angleDeg, setAngleDeg] = useState<number>(initialAngle)
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [parallax, setParallax] = useState<{ rx: number; ry: number }>({
    rx: 0,
    ry: 0,
  })

  const angleRef = useRef<number>(initialAngle)
  const targetAngleRef = useRef<number>(initialAngle)
  const isAnimatingRef = useRef<boolean>(false)
  const rafIdRef = useRef<number>(0)
  const wheelSnapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const dragRef = useRef<{
    active: boolean
    moved: boolean
    pointerId: number
    startX: number
    startY: number
    startAngle: number
    lastX: number
    lastTime: number
    velocityDegPerSec: number
  }>({
    active: false,
    moved: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startAngle: initialAngle,
    lastX: 0,
    lastTime: 0,
    velocityDegPerSec: 0,
  })

  const startSpringAnimation = useCallback(() => {
    if (isAnimatingRef.current) return
    isAnimatingRef.current = true
    let lastTs = performance.now()

    const step = (now: number) => {
      if (document.hidden) {
        isAnimatingRef.current = false
        return
      }
      const dt = Math.min(0.05, (now - lastTs) / 1000)
      lastTs = now

      const diff = targetAngleRef.current - angleRef.current
      if (Math.abs(diff) < 0.08) {
        angleRef.current = targetAngleRef.current
        setAngleDeg(angleRef.current)
        isAnimatingRef.current = false
        return
      }

      const smooth = 1 - Math.exp(-10.5 * dt)
      angleRef.current += diff * smooth
      setAngleDeg(angleRef.current)
      rafIdRef.current = requestAnimationFrame(step)
    }

    rafIdRef.current = requestAnimationFrame(step)
  }, [])

  const goToStation = useCallback(
    (id: OrbitalStationId) => {
      const station = ORBITAL_STATIONS.find((s) => s.id === id)
      if (!station) return
      const delta = shortestAngularDelta(station.angleDeg, angleRef.current)
      targetAngleRef.current = angleRef.current + delta
      startSpringAnimation()
    },
    [startSpringAnimation],
  )

  const stepBy = useCallback(
    (steps: number) => {
      const snappedBase = Math.round(targetAngleRef.current / 90) * 90
      targetAngleRef.current = snappedBase + steps * 90
      startSpringAnimation()
    },
    [startSpringAnimation],
  )

  // Navegación por teclado (ArrowLeft / ArrowRight fuera de inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      const active = document.activeElement
      if (
        active instanceof HTMLElement &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return
      }
      e.preventDefault()
      stepBy(e.key === 'ArrowRight' ? 1 : -1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stepBy])

  // Reanudar snap si la pestaña vuelve a ser visible
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden && Math.abs(targetAngleRef.current - angleRef.current) >= 0.08) {
        startSpringAnimation()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      cancelAnimationFrame(rafIdRef.current)
      if (wheelSnapTimerRef.current !== null) {
        clearTimeout(wheelSnapTimerRef.current)
        wheelSnapTimerRef.current = null
      }
    }
  }, [startSpringAnimation])

  const onPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    if (isInteractiveElement(e.target)) return

    cancelAnimationFrame(rafIdRef.current)
    isAnimatingRef.current = false

    dragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startAngle: angleRef.current,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityDegPerSec: 0,
    }
  }, [])

  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d.active) {
      // Parallax sutil (±2.5deg) cuando no se está arrastrando
      if (e.pointerType === 'mouse') {
        const rect = e.currentTarget.getBoundingClientRect()
        if (rect.width > 0 && rect.height > 0) {
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
          const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
          setParallax({
            rx: Math.max(-2.5, Math.min(2.5, -ny * 2.1)),
            ry: Math.max(-2.5, Math.min(2.5, nx * 2.4)),
          })
        }
      }
      return
    }

    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY

    if (!d.moved) {
      // Si el gesto es predominantemente vertical, dejar que el contenido haga scroll normal
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        d.active = false
        return
      }
      if (Math.abs(dx) < 7) return
      d.moved = true
      setIsDragging(true)
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Ignorar si el puntero ya no está activo
      }
    }

    const now = performance.now()
    const dtSec = Math.max(0.008, (now - d.lastTime) / 1000)
    const stepDx = e.clientX - d.lastX
    const degPerPx = 0.24
    const nextAngle = d.startAngle - dx * degPerPx

    d.velocityDegPerSec = (-stepDx * degPerPx) / dtSec
    d.lastX = e.clientX
    d.lastTime = now

    angleRef.current = nextAngle
    targetAngleRef.current = nextAngle
    setAngleDeg(nextAngle)
  }, [])

  const finishDrag = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = dragRef.current
      if (!d.active) return
      const wasMoved = d.moved
      d.active = false
      d.moved = false
      setIsDragging(false)

      if (wasMoved) {
        try {
          if (e.currentTarget.hasPointerCapture(d.pointerId)) {
            e.currentTarget.releasePointerCapture(d.pointerId)
          }
        } catch {
          // Ignorar
        }
        // Inercia ligera + encaje magnético a la estación de 90° más cercana
        const projected = angleRef.current + d.velocityDegPerSec * 0.14
        targetAngleRef.current = Math.round(projected / 90) * 90
        startSpringAnimation()
      }
    },
    [startSpringAnimation],
  )

  const onPointerLeave = useCallback(() => {
    if (!dragRef.current.active) {
      setParallax({ rx: 0, ry: 0 })
    }
  }, [])

  // Rueda horizontal (trackpad horizontal o Shift + scroll) sin bloquear el scroll vertical interno
  const onWheel = useCallback(
    (e: ReactWheelEvent<HTMLDivElement>) => {
      const isHorizontalIntent =
        e.shiftKey ||
        (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.25 && Math.abs(e.deltaX) > 4)
      if (!isHorizontalIntent) return

      const rawDelta = e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)
        ? e.deltaY
        : e.deltaX
      if (Math.abs(rawDelta) < 1) return

      cancelAnimationFrame(rafIdRef.current)
      isAnimatingRef.current = false

      const nextAngle = angleRef.current + rawDelta * 0.18
      angleRef.current = nextAngle
      targetAngleRef.current = nextAngle
      setAngleDeg(nextAngle)

      if (wheelSnapTimerRef.current !== null) {
        clearTimeout(wheelSnapTimerRef.current)
      }
      wheelSnapTimerRef.current = setTimeout(() => {
        wheelSnapTimerRef.current = null
        targetAngleRef.current = Math.round(angleRef.current / 90) * 90
        startSpringAnimation()
      }, 160)
    },
    [startSpringAnimation],
  )

  return {
    angleDeg,
    activeStation: getNearestStation(angleDeg),
    isDragging,
    parallax,
    goToStation,
    stepBy,
    bindStageHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onPointerLeave,
      onWheel,
    },
  }
}
