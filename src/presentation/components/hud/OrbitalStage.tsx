import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ORBITAL_STATIONS,
  shortestAngularDelta,
  type OrbitalStationId,
} from '../../../application/hooks/useOrbitalCarousel'

export interface OrbitalStageProps {
  angleDeg: number
  activeStation: OrbitalStationId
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
  coreLayer: ReactNode
  stations: {
    genesis: ReactNode
    memory: ReactNode
    system: ReactNode
  }
}

interface ProjectedCardMetrics {
  transform: string
  opacity: number
  zIndex: number
  isFocused: boolean
  isRear: boolean
}

function projectOrbitalCard(
  deltaDeg: number,
  viewportWidth: number,
): ProjectedCardMetrics {
  const rad = (deltaDeg * Math.PI) / 180
  const absDelta = Math.abs(deltaDeg)

  // Radio horizontal responsivo para 1366x768 y 1920x1080
  const radiusX = Math.max(220, Math.min(viewportWidth * 0.34, 460))
  const translateX = Math.sin(rad) * radiusX
  const translateZ = -145 * (1 - Math.cos(rad))
  const rotateY = -Math.sin(rad) * 34

  const scale =
    absDelta <= 90
      ? 1 - (absDelta / 90) * 0.16
      : 0.84 - ((absDelta - 90) / 90) * 0.16

  const opacity =
    absDelta <= 90
      ? 1 - (absDelta / 90) * 0.22
      : 0.78 - ((absDelta - 90) / 90) * 0.6

  const zIndex = Math.round(30 - absDelta / 8)
  const isFocused = absDelta < 22
  const isRear = absDelta > 135

  return {
    transform: `translate3d(${translateX.toFixed(1)}px, 0px, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
    opacity: Math.max(0.14, Math.min(1, opacity)),
    zIndex,
    isFocused,
    isRear,
  }
}

export function OrbitalStage({
  angleDeg,
  activeStation,
  isDragging,
  parallax,
  onSelectStation,
  bindStageHandlers,
  coreLayer,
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

  const cardStations = ORBITAL_STATIONS.filter((s) => s.id !== 'core') as Array<{
    id: 'genesis' | 'memory' | 'system'
    label: string
    angleDeg: number
  }>

  const stageTransformStyle: CSSProperties = {
    transformStyle: 'preserve-3d',
    transform: isDragging
      ? 'rotateX(0deg) rotateY(0deg)'
      : `rotateX(${parallax.rx.toFixed(2)}deg) rotateY(${parallax.ry.toFixed(2)}deg)`,
    transition: isDragging ? 'none' : 'transform 220ms ease-out',
  }

  return (
    <main
      {...bindStageHandlers}
      className={`orbital-stage relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Capa única WebGL Three.js central (siempre 1 contexto WebGL) */}
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-all duration-500 ${
          activeStation === 'core' ? 'z-15 opacity-100' : 'z-10 opacity-80'
        }`}
      >
        <div className="w-full max-w-[680px] h-full max-h-[540px] flex items-center justify-center">
          {coreLayer}
        </div>
      </div>

      {/* Escenario CSS 3D acelerado por GPU para las tarjetas orbitales */}
      <div
        style={stageTransformStyle}
        className="relative w-full h-full flex items-center justify-center pointer-events-none"
      >
        {cardStations.map((station) => {
          const delta = shortestAngularDelta(station.angleDeg, angleDeg)
          const metrics = projectOrbitalCard(delta, viewportWidth)

          const cardWidthClass =
            station.id === 'memory'
              ? 'w-[92vw] sm:w-[440px] lg:w-[490px]'
              : 'w-[90vw] sm:w-[360px] lg:w-[400px]'

          const cardStyle: CSSProperties = {
            transform: metrics.transform,
            opacity: metrics.opacity,
            zIndex: metrics.zIndex,
            pointerEvents: metrics.isRear ? 'none' : 'auto',
          }

          return (
            <div
              key={station.id}
              style={cardStyle}
              onClick={(e) => {
                if (!metrics.isFocused && !isDragging) {
                  e.stopPropagation()
                  onSelectStation(station.id)
                }
              }}
              className={`orbital-card-shell absolute ${cardWidthClass} h-[min(450px,calc(100vh-225px))] min-h-[310px] rounded-xl ${
                metrics.isFocused
                  ? 'holo-glass-3d orbital-card-focused'
                  : 'holo-orbital-side-card cursor-pointer'
              }`}
            >
              {/* En tarjetas laterales inactivas, el clic completo enfoca la estación sin activar controles internos accidentalmente */}
              <div
                className={`w-full h-full ${
                  metrics.isFocused ? 'pointer-events-auto select-text' : 'pointer-events-none'
                }`}
              >
                {stations[station.id]}
              </div>

              {!metrics.isFocused && !metrics.isRear && (
                <div className="pointer-events-none absolute top-2.5 right-3 px-2 py-0.5 rounded-full border border-cyan-400/35 bg-slate-950/75 font-mono-tech text-[9px] tracking-[0.18em] text-cyan-300/90 uppercase">
                  CLICK // {station.label}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </main>
  )
}
