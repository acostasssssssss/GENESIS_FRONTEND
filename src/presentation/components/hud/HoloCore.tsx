import { useEffect, useRef, useState, type RefObject } from 'react'
import { motion } from 'framer-motion'
import { Sparkles, WifiOff } from 'lucide-react'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import type {
  AgentStatus,
  ConnectionState,
} from '../../../domain/entities/agent'
import type { OrbitalStationId } from '../../../application/hooks/useOrbitalCarousel'
import { HOLO_STATE_THEMES, type HoloTheme } from '../../theme/holoTheme'

export interface HoloCoreProps {
  status: AgentStatus
  connectionState: ConnectionState
  activeSkill: string | null
  theme?: HoloTheme
  orbitalAngleDeg?: number
  activeStation?: OrbitalStationId
  audioLevelRef?: RefObject<number>
}

interface StateMotionConfig {
  orbitSpeed: number
  pulseSpeed: number
  pulseAmp: number
  bloomStrength: number
}

const MOTION_CONFIGS: Record<AgentStatus, StateMotionConfig> = {
  idle: {
    orbitSpeed: 0.45,
    pulseSpeed: 1.5,
    pulseAmp: 0.035,
    bloomStrength: 1.15,
  },
  listening: {
    orbitSpeed: 0.95,
    pulseSpeed: 2.6,
    pulseAmp: 0.055,
    bloomStrength: 1.4,
  },
  thinking: {
    orbitSpeed: 1.9,
    pulseSpeed: 3.8,
    pulseAmp: 0.06,
    bloomStrength: 1.48,
  },
  running_skill: {
    orbitSpeed: 2.15,
    pulseSpeed: 3.2,
    pulseAmp: 0.055,
    bloomStrength: 1.5,
  },
  speaking: {
    orbitSpeed: 1.25,
    pulseSpeed: 4.2,
    pulseAmp: 0.085,
    bloomStrength: 0.98,
  },
  error: {
    orbitSpeed: 0.85,
    pulseSpeed: 5.0,
    pulseAmp: 0.075,
    bloomStrength: 1.52,
  },
}

const PHASES: { key: AgentStatus; label: string }[] = [
  { key: 'idle', label: 'ESPERANDO' },
  { key: 'listening', label: 'ESCUCHANDO' },
  { key: 'thinking', label: 'ANALIZANDO' },
  { key: 'running_skill', label: 'EJECUTANDO' },
  { key: 'speaking', label: 'RESPONDIENDO' },
]

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const half = size / 2
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.25, 'rgba(255,255,255,0.85)')
    grad.addColorStop(0.6, 'rgba(255,255,255,0.22)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

export function HoloCore({
  status,
  connectionState,
  activeSkill,
  theme: themeProp,
  orbitalAngleDeg = 0,
  activeStation = 'core',
  audioLevelRef,
}: HoloCoreProps) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const statusRef = useRef<AgentStatus>(status)
  statusRef.current = status
  const orbitalAngleRef = useRef<number>(orbitalAngleDeg)
  orbitalAngleRef.current = orbitalAngleDeg
  const activeStationRef = useRef<OrbitalStationId>(activeStation)
  activeStationRef.current = activeStation
  const externalAudioLevelRef = useRef<RefObject<number> | undefined>(audioLevelRef)
  externalAudioLevelRef.current = audioLevelRef

  const [webglFailed, setWebglFailed] = useState(false)

  const theme = themeProp ?? HOLO_STATE_THEMES[status]
  const themeRef = useRef<HoloTheme>(theme)
  themeRef.current = theme
  const isConnected = connectionState === 'connected'

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      })
    } catch {
      setWebglFailed(true)
      return
    }

    renderer.setClearColor(0x000000, 1)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.18
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.domElement.className = 'w-full h-full block pointer-events-none'
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
    camera.position.set(0, 0, 5.7)

    const composer = new EffectComposer(renderer)
    const renderPass = new RenderPass(scene, camera)
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(600, 600),
      MOTION_CONFIGS[statusRef.current].bloomStrength,
      0.65,
      0.15,
    )
    composer.addPass(renderPass)
    composer.addPass(bloomPass)

    const disposables: {
      geometries: THREE.BufferGeometry[]
      materials: THREE.Material[]
      textures: THREE.Texture[]
    } = {
      geometries: [],
      materials: [],
      textures: [],
    }

    const glowTexture = createGlowSpriteTexture()
    disposables.textures.push(glowTexture)

    const initialTheme = themeRef.current
    const initialMotion = MOTION_CONFIGS[statusRef.current]
    const primaryColor = new THREE.Color(initialTheme.primary)
    const secondaryColor = new THREE.Color(initialTheme.secondary)
    const accentColor = new THREE.Color(initialTheme.accent)
    const targetPrimary = new THREE.Color(initialTheme.primary)
    const targetSecondary = new THREE.Color(initialTheme.secondary)
    const targetAccent = new THREE.Color(initialTheme.accent)

    const rootGroup = new THREE.Group()
    rootGroup.position.y = -0.05
    scene.add(rootGroup)

    // 1. Núcleo interno energético
    const innerGeo = new THREE.IcosahedronGeometry(1.12, 2)
    const innerMat = new THREE.MeshBasicMaterial({
      color: secondaryColor.clone(),
      wireframe: true,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const innerMesh = new THREE.Mesh(innerGeo, innerMat)
    rootGroup.add(innerMesh)
    disposables.geometries.push(innerGeo)
    disposables.materials.push(innerMat)

    // 2. Caparazón neuronal 3D + nube de vértices
    const outerGeo = new THREE.IcosahedronGeometry(1.52, 3)
    const outerMat = new THREE.MeshBasicMaterial({
      color: primaryColor.clone(),
      wireframe: true,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const outerMesh = new THREE.Mesh(outerGeo, outerMat)
    rootGroup.add(outerMesh)

    const vertexPointsMat = new THREE.PointsMaterial({
      color: secondaryColor.clone(),
      size: 0.085,
      map: glowTexture,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const vertexPoints = new THREE.Points(outerGeo, vertexPointsMat)
    rootGroup.add(vertexPoints)
    disposables.geometries.push(outerGeo)
    disposables.materials.push(outerMat, vertexPointsMat)

    // 3. Tres órbitas 3D inclinadas + nodos orbitales brillantes
    const orbitSpecs = [
      { radius: 1.98, tiltX: 1.18, tiltY: 0.35, speed: 0.85, nodes: 3 },
      { radius: 2.18, tiltX: -1.05, tiltY: 0.95, speed: -0.68, nodes: 2 },
      { radius: 2.36, tiltX: 0.55, tiltY: -1.15, speed: 0.52, nodes: 3 },
    ]

    const orbitGroups: { group: THREE.Group; speed: number }[] = []
    const orbitMats: THREE.MeshBasicMaterial[] = []
    const nodeMats: THREE.MeshBasicMaterial[] = []

    const nodeGeo = new THREE.SphereGeometry(0.055, 10, 10)
    disposables.geometries.push(nodeGeo)

    for (const spec of orbitSpecs) {
      const grp = new THREE.Group()
      grp.rotation.set(spec.tiltX, spec.tiltY, 0)

      const torusGeo = new THREE.TorusGeometry(spec.radius, 0.011, 10, 128)
      const torusMat = new THREE.MeshBasicMaterial({
        color: primaryColor.clone(),
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const torus = new THREE.Mesh(torusGeo, torusMat)
      grp.add(torus)

      disposables.geometries.push(torusGeo)
      disposables.materials.push(torusMat)
      orbitMats.push(torusMat)

      for (let n = 0; n < spec.nodes; n++) {
        const angle = (n / spec.nodes) * Math.PI * 2
        const nMat = new THREE.MeshBasicMaterial({
          color: secondaryColor.clone(),
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const nodeMesh = new THREE.Mesh(nodeGeo, nMat)
        nodeMesh.position.set(
          Math.cos(angle) * spec.radius,
          Math.sin(angle) * spec.radius,
          0,
        )
        grp.add(nodeMesh)
        disposables.materials.push(nMat)
        nodeMats.push(nMat)
      }

      rootGroup.add(grp)
      orbitGroups.push({ group: grp, speed: spec.speed })
    }

    // 4. Partículas volumétricas flotantes (~180)
    const particleCount = 180
    const particlePositions = new Float32Array(particleCount * 3)
    const particleBaseRadii = new Float32Array(particleCount)
    const particleAngles = new Float32Array(particleCount)
    const particleSpeeds = new Float32Array(particleCount)

    for (let i = 0; i < particleCount; i++) {
      const r = 1.7 + Math.random() * 1.45
      const theta = Math.random() * Math.PI * 2
      const y = (Math.random() - 0.5) * 3.1
      particleBaseRadii[i] = r
      particleAngles[i] = theta
      particleSpeeds[i] = (0.12 + Math.random() * 0.25) * (i % 2 === 0 ? 1 : -1)
      particlePositions[i * 3] = Math.cos(theta) * r
      particlePositions[i * 3 + 1] = y
      particlePositions[i * 3 + 2] = Math.sin(theta) * r
    }

    const particlesGeo = new THREE.BufferGeometry()
    particlesGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(particlePositions, 3),
    )
    const particlesMat = new THREE.PointsMaterial({
      color: secondaryColor.clone(),
      size: 0.09,
      map: glowTexture,
      transparent: true,
      opacity: 0.74,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const particlesPoints = new THREE.Points(particlesGeo, particlesMat)
    particlesPoints.position.y = -0.05
    scene.add(particlesPoints)
    disposables.geometries.push(particlesGeo)
    disposables.materials.push(particlesMat)

    const resize = () => {
      const rect = container.getBoundingClientRect()
      const w = Math.max(280, Math.floor(rect.width))
      const h = Math.max(280, Math.floor(rect.height))
      camera.aspect = w / h
      const aspectBoost = w < h ? h / w : 1
      camera.position.z = Math.min(8.2, Math.max(5.55, 5.65 * aspectBoost))
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
      composer.setSize(w, h)
      bloomPass.resolution.set(w, h)
    }

    resize()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)

    const clock = new THREE.Clock()
    let currentOrbitSpeed = initialMotion.orbitSpeed
    let currentPulseSpeed = initialMotion.pulseSpeed
    let currentPulseAmp = initialMotion.pulseAmp
    let currentBloom = initialMotion.bloomStrength
    let currentScale = 1
    let currentAudioLevel = 0
    let currentOrbitRotY = -(orbitalAngleRef.current * Math.PI) / 180
    let currentOffsetX = 0
    let currentDepthScale = 1
    let elapsed = 0
    let animationFrameId = 0
    let isDisposed = false

    const animate = () => {
      if (isDisposed || document.hidden) {
        animationFrameId = 0
        return
      }
      const dt = Math.min(clock.getDelta(), 0.05)
      elapsed += dt

      const st = statusRef.current
      const stTheme = themeRef.current
      const motionCfg = MOTION_CONFIGS[st]

      // Suavizado exponencial independiente de FPS (mezcla cromática orgánica)
      const colorSmooth = 1 - Math.exp(-2.2 * dt)
      const motionSmooth = 1 - Math.exp(-4.2 * dt)
      const orbitSmooth = 1 - Math.exp(-8.5 * dt)

      // Sincronía 3D con el carrusel orbital (efecto globo terráqueo interactivo)
      const targetOrbitRotY = -(orbitalAngleRef.current * Math.PI) / 180
      currentOrbitRotY += (targetOrbitRotY - currentOrbitRotY) * orbitSmooth
      rootGroup.rotation.y = currentOrbitRotY
      particlesPoints.rotation.y = currentOrbitRotY * 0.6

      const station = activeStationRef.current
      const targetOffsetX =
        station === 'genesis' ? -1.35 : station === 'system' ? 1.35 : 0
      const targetDepthScale =
        station === 'core' ? 1.0 : station === 'memory' ? 0.72 : 0.82
      currentOffsetX += (targetOffsetX - currentOffsetX) * orbitSmooth
      currentDepthScale += (targetDepthScale - currentDepthScale) * orbitSmooth
      rootGroup.position.x = currentOffsetX
      rootGroup.scale.setScalar(currentDepthScale)
      particlesPoints.position.x = currentOffsetX * 0.65

      targetPrimary.set(stTheme.primary)
      targetSecondary.set(stTheme.secondary)
      targetAccent.set(stTheme.accent)
      primaryColor.lerp(targetPrimary, colorSmooth)
      secondaryColor.lerp(targetSecondary, colorSmooth)
      accentColor.lerp(targetAccent, colorSmooth)

      currentOrbitSpeed += (motionCfg.orbitSpeed - currentOrbitSpeed) * motionSmooth
      currentPulseSpeed += (motionCfg.pulseSpeed - currentPulseSpeed) * motionSmooth
      currentPulseAmp += (motionCfg.pulseAmp - currentPulseAmp) * motionSmooth
      currentBloom += (motionCfg.bloomStrength - currentBloom) * motionSmooth

      const rawAudioLevel =
        st === 'speaking' ? (externalAudioLevelRef.current?.current ?? 0) : 0
      currentAudioLevel += (rawAudioLevel - currentAudioLevel) * (1 - Math.exp(-14 * dt))

      const audioBoost = st === 'speaking' ? currentAudioLevel : 0
      const targetScale =
        1 +
        Math.sin(elapsed * currentPulseSpeed) * currentPulseAmp +
        audioBoost * 0.22
      currentScale += (targetScale - currentScale) * (1 - Math.exp(-12 * dt))

      innerMat.color.copy(secondaryColor)
      innerMat.opacity = Math.min(0.88, 0.45 + audioBoost * 0.38)
      outerMat.color.copy(primaryColor)
      outerMat.opacity = Math.min(0.62, 0.28 + audioBoost * 0.26)
      vertexPointsMat.color.copy(accentColor)
      vertexPointsMat.size = 0.085 + audioBoost * 0.065
      particlesMat.color.copy(secondaryColor)
      for (const m of orbitMats) {
        m.color.copy(primaryColor)
        m.opacity = Math.min(0.95, 0.6 + audioBoost * 0.3)
      }
      nodeMats.forEach((m, idx) =>
        m.color.copy(idx % 2 === 0 ? secondaryColor : accentColor),
      )
      bloomPass.strength =
        currentBloom +
        Math.sin(elapsed * currentPulseSpeed) * 0.1 +
        audioBoost * 0.42

      // Rotación reactiva por estado: thinking/running_skill aceleran en contra-sentido
      const isThinking = st === 'thinking' || st === 'running_skill'
      const innerDir = isThinking ? -1.45 : 1
      const outerDir = isThinking ? 1.55 : -1

      innerMesh.rotation.y += dt * 0.55 * currentOrbitSpeed * innerDir
      innerMesh.rotation.x += dt * 0.3 * currentOrbitSpeed
      innerMesh.scale.setScalar(currentScale)

      outerMesh.rotation.y += dt * 0.35 * currentOrbitSpeed * outerDir
      outerMesh.rotation.z += dt * 0.18 * currentOrbitSpeed * (1 + audioBoost * 0.6)
      outerMesh.scale.setScalar(1 + (currentScale - 1) * 0.72)

      vertexPoints.rotation.copy(outerMesh.rotation)
      vertexPoints.scale.copy(outerMesh.scale)

      const ringAudioSpeed = 1 + audioBoost * 0.85
      for (const item of orbitGroups) {
        item.group.rotation.z += dt * item.speed * currentOrbitSpeed * ringAudioSpeed
      }

      const posAttr = particlesGeo.getAttribute('position') as THREE.BufferAttribute
      const arr = posAttr.array as Float32Array
      for (let i = 0; i < particleCount; i++) {
        particleAngles[i] += dt * particleSpeeds[i] * (0.5 + currentOrbitSpeed * 0.45)
        const r = particleBaseRadii[i]
        arr[i * 3] = Math.cos(particleAngles[i]) * r
        arr[i * 3 + 1] += dt * 0.14
        if (arr[i * 3 + 1] > 1.7) arr[i * 3 + 1] = -1.7
        arr[i * 3 + 2] = Math.sin(particleAngles[i]) * r
      }
      posAttr.needsUpdate = true

      composer.render()
      animationFrameId = requestAnimationFrame(animate)
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (animationFrameId) {
          cancelAnimationFrame(animationFrameId)
          animationFrameId = 0
        }
      } else if (!isDisposed && !animationFrameId) {
        clock.getDelta()
        animationFrameId = requestAnimationFrame(animate)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    if (!document.hidden) {
      animationFrameId = requestAnimationFrame(animate)
    }

    return () => {
      isDisposed = true
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      cancelAnimationFrame(animationFrameId)
      resizeObserver.disconnect()
      for (const g of disposables.geometries) g.dispose()
      for (const m of disposables.materials) m.dispose()
      for (const tx of disposables.textures) tx.dispose()
      composer.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [])

  const isCoreFocused = activeStation === 'core'
  const emblemShiftClass =
    activeStation === 'genesis'
      ? '-translate-x-28 sm:-translate-x-44 scale-75 opacity-55'
      : activeStation === 'system'
        ? 'translate-x-28 sm:translate-x-44 scale-75 opacity-55'
        : activeStation === 'memory'
          ? 'scale-70 opacity-30'
          : 'translate-x-0 scale-100 opacity-100'

  return (
    <div
      className={`relative w-full h-full min-h-[420px] lg:min-h-0 flex-1 flex items-center justify-center select-none transition-opacity duration-500 ${
        isConnected ? 'opacity-100' : 'opacity-65'
      }`}
    >
      {/* Identidad Superior Limpia (solo visible cuando el Núcleo está en foco) */}
      <div
        className={`pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-20 text-center w-full px-2 transition-opacity duration-500 ${
          isCoreFocused ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <h2 className="font-display holo-glow-text text-xl sm:text-2xl font-bold tracking-[0.44em] text-cyan-50 uppercase pl-[0.44em] transition-colors duration-700">
          GÉNESIS
        </h2>
        <p
          className="mt-0.5 font-mono-tech text-[10px] sm:text-[11px] tracking-[0.3em] uppercase transition-colors duration-1000"
          style={{ color: theme.secondary }}
        >
          TU ASISTENTE VIRTUAL
        </p>
      </div>

      {/* Haz volumétrico desde el pedestal */}
      <div className="holo-beam pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 w-64 sm:w-80 h-3/4 opacity-80" />

      {/* Contenedor WebGL a altura completa con mix-blend-screen + máscara radial */}
      <div
        ref={mountRef}
        className="w-full h-full mix-blend-screen holo-canvas-mask flex items-center justify-center"
      >
        {webglFailed && (
          <div
            className="w-64 h-64 rounded-full blur-2xl opacity-70"
            style={{
              background: `radial-gradient(circle, ${theme.secondary}, ${theme.primary}, transparent 70%)`,
            }}
          />
        )}
      </div>

      {/* Emblema Central Hexagonal G perfectamente centrado sobre la esfera */}
      <motion.div
        className={`pointer-events-none absolute inset-0 translate-y-1 flex items-center justify-center z-10 transition-all duration-500 ${emblemShiftClass}`}
        animate={{ scale: [0.96, 1.04, 0.96], opacity: [0.9, 1, 0.9] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg
          viewBox="0 0 100 100"
          className="w-20 h-20 sm:w-24 sm:h-24 transition-all duration-1000"
          style={{
            filter: `drop-shadow(0 0 22px ${theme.secondary})`,
          }}
          aria-hidden="true"
        >
          <polygon
            points="50,6 88,28 88,72 50,94 12,72 12,28"
            fill="rgba(2, 10, 28, 0.56)"
            stroke={theme.secondary}
            strokeWidth="2.4"
            className="transition-colors duration-1000"
          />
          <polygon
            points="50,14 81,32 81,68 50,86 19,68 19,32"
            fill="none"
            stroke={theme.primary}
            strokeOpacity="0.7"
            strokeWidth="1.2"
            className="transition-colors duration-1000"
          />
          <text
            x="50"
            y="62"
            textAnchor="middle"
            fill="#f0f9ff"
            className="font-display font-bold"
            style={{ fontSize: '36px' }}
          >
            G
          </text>
        </svg>
      </motion.div>

      {/* Indicador de enlace desconectado */}
      {!isConnected && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-cyan-500/35 bg-slate-950/85 text-slate-300 font-mono-tech text-[10px] tracking-widest uppercase">
          <WifiOff className="w-3 h-3 text-amber-400" />
          <span>
            {connectionState === 'reconnecting'
              ? 'RECONECTANDO...'
              : 'ENLACE EN ESPERA'}
          </span>
        </div>
      )}

      {/* Zona inferior limpia: Pedestal sutil + Skill Pill (si aplica) + Barra de 5 Fases */}
      <div
        className={`pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center w-full px-2 transition-opacity duration-500 ${
          isCoreFocused ? 'opacity-100' : 'opacity-25'
        }`}
      >
        {activeSkill && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-1.5 flex items-center gap-1.5 px-3 py-0.5 rounded-full border border-amber-400/60 bg-amber-500/15 text-amber-300 font-mono-tech text-[11px] tracking-wider shadow-[0_0_16px_rgba(245,158,11,0.35)]"
          >
            <Sparkles className="w-3 h-3" />
            <span>SKILL // {activeSkill}</span>
          </motion.div>
        )}

        {/* Pedestal holográfico 3D reactivo */}
        <div className="relative flex items-center justify-center w-60 sm:w-72 h-7">
          <div className="holo-pedestal-glow absolute w-56 h-5 rounded-full" />
          <div
            className="absolute w-56 sm:w-64 h-11 rounded-full border-2 transition-colors duration-1000"
            style={{
              transform: 'perspective(320px) rotateX(75deg)',
              borderColor: theme.secondary,
              boxShadow: `0 0 28px ${theme.glow}, inset 0 0 18px ${theme.glow}`,
            }}
          />
          <div
            className="absolute w-36 sm:w-44 h-7 rounded-full border transition-colors duration-1000"
            style={{
              transform: 'perspective(320px) rotateX(75deg)',
              borderColor: theme.primary,
            }}
          />
        </div>

        {/* Barra de fases minimalista */}
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-tech text-[10px] tracking-[0.16em]">
          {PHASES.map((phase, idx) => {
            const isActive = status === phase.key
            return (
              <div key={phase.key} className="flex items-center gap-2">
                <span
                  className={
                    isActive
                      ? 'font-semibold holo-glow-text transition-colors duration-1000'
                      : 'text-slate-600 transition-colors duration-1000'
                  }
                  style={isActive ? { color: theme.secondary } : undefined}
                >
                  {phase.label}
                </span>
                {idx < PHASES.length - 1 && (
                  <span className="text-slate-700">•</span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
