import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ORBITAL_STATIONS,
  shortestAngularDelta,
  type OrbitalStationId,
} from '../../../application/hooks/useOrbitalCarousel'

export interface OrbitalStageProps {
  angleDeg: number
  isDragging: boolean
  parallax: { rx: number; ry: number }
  onSelectStation: (id: OrbitalStationId) => void
  bindStageHandlers: {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => void
    onPointerLeave: () => void
    onWheel: (e: React.WheelEvent<HTMLDivElement>) => void
  }
  renderCore: (isPaused: boolean) => ReactNode
  stations: {
    genesis: ReactNode
    memory: ReactNode
    system: ReactNode
  }
}

interface ProjectedOrbitalItem {
  transform: string
  opacity: number
  blurPx: number
  zIndex: number
  isFocused: boolean
  isRear: boolean
}

function projectUnifiedOrbitalItem(
  deltaDeg: number,
  viewportWidth: number,
  isCore: boolean,
): ProjectedOrbitalItem {
  const rad = (deltaDeg * Math.PI) / 180
  const absDelta = Math.abs(deltaDeg)

  // Desplazamiento lateral visible dentro de ±33vw (clamp 260px..460px) para 1366px y 1920px
  const radiusX = Math.max(260, Math.min(viewportWidth * 0.33, 460))
  const translateX = Math.sin(rad) * radiusX
  const translateZ = -140 * (1 - Math.cos(rad))
  const rotateY = isCore ? 0 : -Math.sin(rad) * 32

  const sideScale = isCore ? 0.68 : 0.76
  const rearScale = isCore ? 0.5 : 0.55
  const scale =
    absDelta <= 90
      ? 1 - (absDelta / 90) * (1 - sideScale)
      : sideScale - ((absDelta - 90) / 90) * (sideScale - rearScale)

  const sideOpacity = isCore ? 0.45 : 0.55
  const fadeEndDeg = isCore ? 135 : 130
  let opacity: number
  if (absDelta <= 90) {
    opacity = 1 - (absDelta / 90) * (1 - sideOpacity)
  } else if (absDelta < fadeEndDeg) {
    opacity =
      sideOpacity * (1 - (absDelta - 90) / (fadeEndDeg - 90))
  } else {
    opacity = 0
  }

  const maxSideBlur = isCore ? 1.5 : 2.0
  const blurPx =
    absDelta <= 12
      ? 0
      : Math.min(maxSideBlur, ((absDelta - 12) / 78) * maxSideBlur)

  const isFocused = absDelta < 22
  const isRear = absDelta >= fadeEndDeg
  const zIndex = isRear
    ? 1
    : isFocused
      ? 30
      : isCore
        ? 12
        : 15

  return {
    transform: `translate3d(${translateX.toFixed(1)}px, 0px, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
    opacity: Math.max(0, Math.min(1, opacity)),
    blurPx,
    zIndex,
    isFocused,
    isRear,
  }
}

export function OrbitalStage({
  angleDeg,
  isDragging,
  parallax,
  onSelectStation,
  bindStageHandlers,
  renderCore,
  stations,
}: OrbitalStageProps) {
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1366,
  )

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const stageTransformStyle: CSSProperties = {
    transformStyle: 'preserve-3d',
    transform: isDragging
      ? 'rotateX(0deg) rotateY(0deg)'
      : `rotateX(${parallax.rx.toFixed(2)}deg) rotateY(${parallax.ry.toFixed(2)}deg)`,
    transition: isDragging ? 'none' : 'transform 220ms ease-out',
  }

  const coreDelta = shortestAngularDelta(0, angleDeg)
  const coreMetrics = projectUnifiedOrbitalItem(coreDelta, viewportWidth, true)
  const isCorePaused = Math.abs(coreDelta) >= 135

  const cardStations = ORBITAL_STATIONS.filter((s) => s.id !== 'core') as Array<{
    id: 'genesis' | 'memory' | 'system'
    label: string
    angleDeg: number
  }>

  return (
    <main
      {...bindStageHandlers}
      className={`orbital-stage relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Escenario CSS 3D Unificado: Núcleo + 3 Estaciones bajo la misma ley orbital */}
      <div
        style={stageTransformStyle}
        className="relative w-full h-full flex items-center justify-center pointer-events-none"
      >
        {/* Estación 0°: Núcleo Holográfico 3D (único contexto WebGL) */}
        <div
          style={{
            transform: coreMetrics.transform,
            opacity: coreMetrics.opacity,
            filter:
              coreMetrics.blurPx > 0.05
                ? `blur(${coreMetrics.blurPx.toFixed(2)}px)`
                : 'none',
            zIndex: coreMetrics.zIndex,
            pointerEvents: coreMetrics.isRear ? 'none' : 'auto',
          }}
          onClick={(e) => {
            if (!coreMetrics.isFocused && !coreMetrics.isRear && !isDragging) {
              e.stopPropagation()
              onSelectStation('core')
            }
          }}
          className={`orbital-card-shell absolute w-[min(90vw,560px)] h-[min(470px,calc(100vh-175px))] min-h-[340px] flex items-center justify-center ${
            !coreMetrics.isFocused && !coreMetrics.isRear ? 'cursor-pointer' : ''
          }`}
        >
          <div className="w-full h-full pointer-events-none">
            {renderCore(isCorePaused)}
          </div>
        </div>

        {/* Estaciones 90° (Génesis), 180° (Memoria), 270° (Sistema) */}
        {cardStations.map((station) => {
          const delta = shortestAngularDelta(station.angleDeg, angleDeg)
          const metrics = projectUnifiedOrbitalItem(delta, viewportWidth, false)

          const cardWidthClass =
            station.id === 'memory'
              ? 'w-[92vw] sm:w-[460px] lg:w-[500px]'
              : 'w-[90vw] sm:w-[360px] lg:w-[400px]'

          const cardStyle: CSSProperties = {
            transform: metrics.transform,
            opacity: metrics.opacity,
            filter:
              metrics.blurPx > 0.05
                ? `blur(${metrics.blurPx.toFixed(2)}px)`
                : 'none',
            zIndex: metrics.zIndex,
            pointerEvents: metrics.isRear ? 'none' : 'auto',
          }

          return (
            <div
              key={station.id}
              style={cardStyle}
              onClick={(e) => {
                if (!metrics.isFocused && !metrics.isRear && !isDragging) {
                  e.stopPropagation()
                  onSelectStation(station.id)
                }
              }}
              className={`orbital-card-shell absolute ${cardWidthClass} max-h-[min(500px,calc(100vh-175px))] h-[min(470px,calc(100vh-175px))] min-h-[320px] rounded-xl overflow-hidden ${
                metrics.isFocused
                  ? 'holo-glass-3d orbital-card-focused'
                  : 'holo-orbital-side-card orbital-side-hover cursor-pointer'
              }`}
            >
              <div
                className={`w-full h-full overflow-y-auto ${
                  metrics.isFocused
                    ? 'pointer-events-auto select-text'
                    : 'pointer-events-none'
                }`}
              >
                {stations[station.id]}
              </div>

              {!metrics.isFocused && !metrics.isRear && (
                <div className="pointer-events-none absolute top-2.5 right-3 px-2 py-0.5 rounded-full border border-cyan-400/40 bg-slate-950/85 font-mono-tech text-[9px] tracking-[0.18em] text-cyan-200 uppercase">
                  {station.label}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </main>
  )
}
