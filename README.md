# GÉNESIS — 3D Holographic HUD & Desktop App

> Interfaz orbital 3D en tiempo real, cliente de voz de baja latencia y aplicación nativa de escritorio (**Tauri v2**) para **GÉNESIS**, construida con **React 19**, **TypeScript**, **Three.js**, **Framer Motion** y **Clean Architecture**.

<p align="left">
  <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19.3" />
  <img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 7.0" />
  <img src="https://img.shields.io/badge/Vite-8.4-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8.4" />
  <img src="https://img.shields.io/badge/Three.js-0.187-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js 0.187" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4.3" />
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
</p>

---

## Vista Previa de la Interfaz (HUD Orbital 3D)

<p align="center">
  <img src="./public/Vistas.png" alt="GÉNESIS HUD 3D — Cabina Orbital con Núcleo Holográfico y Panel Sistema Activo" width="100%" />
</p>
<p align="center">
  <em>Cabina Orbital 360° en aplicación nativa de escritorio (Tauri v2): Núcleo Holográfico 3D reactivo al audio, panel <code>SISTEMA ACTIVO</code> con ECG en tiempo real, globo 3D y monitor de cuota TPM en el encabezado.</em>
</p>

<table>
  <tr>
    <td width="50%">
      <img src="./public/vista2.png" alt="GÉNESIS HUD 3D — Paleta Magenta Neón y Panel Neuronal" width="100%" />
      <p align="center"><sub><b>Núcleo Cromático Autónomo (Magenta / Azul)</b> y estación <code>GÉNESIS</code> con grafo neuronal y procesos en tiempo real.</sub></p>
    </td>
    <td width="50%">
      <img src="./public/vista3.png" alt="GÉNESIS HUD 3D — Paleta Cian Violeta y Profundidad de Campo Orbital" width="100%" />
      <p align="center"><sub><b>Cabina en reposo (Cian / Violeta)</b> con profundidad de campo 3D sobre estaciones laterales y barra inferior minimalista.</sub></p>
    </td>
  </tr>
</table>

> **Demo en video incluida en el repositorio:** [`public/muestra.mp4`](./public/muestra.mp4)
> **Backend asociado:** [`GENESIS_BACKEND`](../GENESIS_BACKEND) *(FastAPI + Clean Architecture + MCP multi-cuenta + Groq TPM)*

---

## 1. Propósito y Experiencia de Usuario

**GÉNESIS Frontend** convierte a un asistente de IA modular en una **cabina holográfica interactiva** que corre tanto en navegador web como en una aplicación de escritorio ligera en Windows (**Tauri v2**):

- **Navegación Orbital 360°:** gira entre 4 estaciones (`Núcleo 3D`, `Génesis / Actividad Neuronal`, `Memoria 3D` y `Sistema Activo`) mediante arrastre, rueda del mouse o clic en estaciones laterales, con encaje elástico y feedback sonoro sutil.
- **Conversación natural por voz o texto:** dictado con detección automática de silencio (VAD), reproducción TTS reactiva al núcleo 3D, *barge-in* instantáneo y activación por palabra clave en modo standby.
- **Control visual sin saturación:** header minimalista de 3 zonas (`ONLINE | GÉNESIS | TPM`, reloj central y popover de ajustes) más dock inferior compacto que se expande al escribir.

---

## 2. Aspectos Destacados de Ingeniería Frontend

### Escenario Orbital 3D Infinito (`OrbitalStage` + `useOrbitalCarousel`)
- Proyección trigonométrica 3D en **CSS acelerado por GPU** (`perspective`, `transform-style: preserve-3d`, `translate3d`, `rotateY`, `scale`, `blur` por profundidad) sin crear contextos WebGL adicionales.
- **Un único contexto WebGL** dedicado al núcleo `HoloCore` (Three.js + `UnrealBloomPass`), pausado automáticamente cuando gira hacia la parte posterior de la órbita (`>= 135°`) para ahorrar GPU en portátiles.

### Núcleo Holográfico Reactivo al Audio (`HoloCore`)
- Icosaedros wireframe concéntricos, 3 órbitas inclinadas con nodos y 180 partículas volumétricas sincronizadas al nivel de audio real mediante `AnalyserNode` (`audioLevelRef`) sin provocar re-renders de React.
- **Núcleo Cromático Autónomo:** paleta curada con transición suave entre estados (`idle`, `listening`, `thinking`, `running_skill`, `speaking`, `error`), cooldown anti-parpadeo (`2800 ms`) y deriva orgánica en reposo.

### Estación de Memoria 3D de Doble Plano (`MemoryStationPanel` + `memoryHelpers`)
- **Cabina curva dual en 3D:** al seleccionar o crear un recuerdo, la Tarjeta Madre (`MEMORIA // NÚCLEO`) y el **Inspector Satélite 3D** se acomodan lado a lado centrados con `clamp()`, ángulos sutiles (`rotateY(5deg)` / `rotateY(-6deg) translateZ(36px)`) y un conector holográfico anclado.
- **Parser inteligente multi-ruta:** detecta múltiples rutas Windows/POSIX dentro de un mismo recuerdo y etiqueta automáticamente cada bloque (`BACKEND`, `FRONTEND`, `MOBILE`, `RUTA`) con copia en 1 clic, ocultando el texto crudo por defecto (con toggle `Editar texto`).
- **Sincronización optimista de `is_pinned`:** fuente de verdad en `GENESIS_BACKEND` (`PATCH /memory/{key}/pin`) con actualización inmediata en React, reversión ante errores y migración automática única desde `localStorage`.

### Monitor de Cuota TPM de Groq en Tiempo Real (`useGroqRateLimit`)
- Escucha el campo `rate_limit` emitido por `/ws/chat` (incluyendo respuestas `200` y eventos `429`) con **0 peticiones HTTP de polling**.
- Cuenta regresiva local de `1000 ms` (activa solo mientras `secondsLeft > 0`), mostrando:
  - **Micro-indicador en `StatusHeader`:** `TPM 74%` (cian), `TPM 32% · 18s` (ámbar) o `TPM 8% · 26s` con pulso rojo en estado crítico; clic directo hacia `SISTEMA ACTIVO`.
  - **Bloque `CUOTA GROQ (TPM)` en `TelemetryPanel`:** modelo corto activo, barra de progreso dinámica, saldo `restante / límite` y estado `Cupo listo` al recargarse.

### Pipeline de Voz Robusto y Deduplicación HTTP (`useGenesisVoice` + `genesisApiClient`)
- Captura nativa con Web Audio API (`MediaRecorder` + `AnalyserNode`) enviada a `POST /api/voice/transcribe` (compatible con WebView2 y navegadores sin depender de `webkitSpeechRecognition`).
- **Deduplicador HTTP de `/voice/speak`:** bloquea disparos duplicados en vuelo y reutiliza audio reciente en una ventana de `3.2 s` para ahorrar cuota TTS.

### Aplicación Nativa de Escritorio (`src-tauri/` — Tauri v2)
- **System Tray:** cerrar la ventana la oculta en segundo plano sin detener el proceso; clic izquierdo restaura y enfoca.
- **Atajo global `Ctrl+Shift+G`:** invoca u oculta GÉNESIS desde cualquier aplicación del sistema (`tauri-plugin-global-shortcut`).

---

## 3. Diagrama de Arquitectura

```mermaid
flowchart LR
    USER["Usuario (Voz / Teclado / Gestos 3D)"]

    subgraph Presentation["Presentation Layer (React 19 + Tailwind v4 + Three.js)"]
        PAGE["GenesisHudPage"]
        STAGE["OrbitalStage (360° CSS 3D)"]
        CORE["HoloCore (WebGL + Audio Reactive)"]
        MEM["MemoryStationPanel (Dual-Plane 3D)"]
        TEL["TelemetryPanel + NeuralPanel + StatusHeader"]
    end

    subgraph Application["Application Layer (Hooks & State)"]
        AGENT["useGenesisAgent"]
        VOICE["useGenesisVoice + voiceRecorder (VAD)"]
        MEMH["useGenesisMemory (Optimistic Pin)"]
        TPM["useGroqRateLimit (Local Countdown)"]
        ORB["useOrbitalCarousel + useGenesisStandby"]
    end

    subgraph Infrastructure["Infrastructure Layer (Adapters)"]
        WS["GenesisSocketClient (/ws/chat)"]
        HTTP["genesisApiClient (Axios + TTS Dedup)"]
        AUDIO["browserVoiceAdapter + hudSoundEffects"]
        TAURI["Tauri v2 Native Layer (Rust: Tray + Ctrl+Shift+G)"]
    end

    BACKEND["GENESIS_BACKEND (FastAPI REST + WebSockets)"]

    USER --> PAGE
    PAGE --> STAGE
    STAGE --> CORE
    STAGE --> MEM
    STAGE --> TEL
    PAGE --> AGENT
    PAGE --> VOICE
    PAGE --> MEMH
    PAGE --> TPM
    PAGE --> ORB
    AGENT --> WS
    MEMH --> HTTP
    VOICE --> HTTP
    VOICE --> AUDIO
    WS <--> BACKEND
    HTTP <--> BACKEND
    TAURI --- PAGE
```

---

## 4. Stack Tecnológico

| Capa | Tecnología | Rol en el sistema |
| --- | --- | --- |
| **UI & Tipado** | React `19.3.1`, TypeScript `~7.0.2` | Interfaz declarativa y tipado estricto |
| **Bundler** | Vite `8.4.0` (`@vitejs/plugin-react`) | Dev server instantáneo y build de producción |
| **Estilos & Animación** | Tailwind CSS `4.3.5`, Framer Motion `15.0.0`, `lucide-react` `1.87.0` | Estética holográfica glassmorphism y transiciones spring 3D |
| **Gráficos 3D** | Three.js `0.187.0` (`EffectComposer`, `UnrealBloomPass`) | Renderizado WebGL del núcleo `HoloCore` |
| **Red & Tiempo Real** | Axios `1.22.0`, WebSocket nativo | Consumo REST (`/memory`, `/voice/*`, `/health`) y `/ws/chat` |
| **Audio & Voz** | Web Audio API (`MediaRecorder`, `AnalyserNode`) | Captura nativa, VAD de silencio y reactividad visual al habla |
| **Desktop Nativo** | Tauri v2 (`@tauri-apps/cli` `2.13.0`, Rust) | Binario nativo Windows, System Tray y atajo global `Ctrl+Shift+G` |
| **Calidad & Linting** | `tsc --noEmit`, `oxlint` `1.94.0`, `cargo check` | Validación estática de TypeScript, lint y Rust |

---

## 5. Estructura del Proyecto

```text
GENESIS_FRONTEND/
├── public/                              # Capturas HUD (Vistas.png, vista2.png, vista3.png), muestra.mp4 e íconos
├── src/
│   ├── domain/                          # Entidades y contratos puros (sin React)
│   │   ├── entities/                    # agent.ts (incl. LlmRateLimitInfo), memory.ts, voice.ts
│   │   └── ports/                       # realtime.ts
│   ├── application/
│   │   └── hooks/                       # useGenesisAgent, useGenesisMemory, useGenesisVoice,
│   │                                    # useGroqRateLimit, useOrbitalCarousel, useGenesisStandby,
│   │                                    # voiceRecorder.ts, clapDetector.ts
│   ├── infrastructure/
│   │   ├── config/                      # env.ts (VITE_API_URL, VITE_WS_URL)
│   │   ├── desktop/                     # wakeFeedback.ts (integración ventana Tauri)
│   │   ├── http/                        # genesisApiClient.ts (REST + PATCH pin + dedup TTS)
│   │   ├── voice/                       # browserVoiceAdapter.ts, hudSoundEffects.ts
│   │   └── websocket/                   # genesisSocketClient.ts
│   ├── presentation/
│   │   ├── components/hud/              # OrbitalStage, HoloCore, MemoryStationPanel, memoryHelpers,
│   │   │                                # TelemetryPanel, NeuralPanel, StatusHeader, CommandConsole, MemoryDrawer
│   │   ├── pages/                       # GenesisHudPage.tsx
│   │   └── theme/                       # holoTheme.ts
│   ├── App.tsx
│   ├── index.css                        # Escenario 3D orbital, glassmorphism y animaciones GPU
│   └── main.tsx
├── src-tauri/                           # Capa nativa de escritorio (Tauri v2 / Rust)
│   ├── capabilities/default.json
│   ├── icons/
│   ├── src/                             # lib.rs (Tray + Ctrl+Shift+G), main.rs
│   ├── Cargo.toml
│   └── tauri.conf.json
├── .env.example
├── package.json
└── vite.config.ts
```

---

## 6. Configuración y Guía Rápida (Quickstart)

### Prerrequisitos
- **Modo Web:** Node.js `20+` y `npm`.
- **Modo Escritorio (Tauri v2):** Rust + Cargo (`rustup`), Microsoft C++ Build Tools y WebView2 en Windows *(o WebKitGTK en Linux / Xcode CLT en macOS)*.
- **Backend activo:** `GENESIS_BACKEND` corriendo en `http://127.0.0.1:8000` (o la URL configurada en `.env`).

### Variables de entorno (`.env`)

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8000` | URL base HTTP de `GENESIS_BACKEND` |
| `VITE_WS_URL` | `ws://127.0.0.1:8000/ws/chat` | URL WebSocket en tiempo real de `GENESIS_BACKEND` |

### Pasos de ejecución

1. **Clonar e instalar dependencias:**
   ```bash
   git clone <url-del-repositorio>
   cd GENESIS_FRONTEND
   npm install
   ```

2. **Crear `.env` desde la plantilla:**
   ```bash
   cp .env.example .env
   ```
   *(En PowerShell: `Copy-Item .env.example .env`)*

3. **Ejecutar en modo Web (desarrollo):**
   ```bash
   npm run dev
   ```
   Disponible en `http://localhost:5173`.

4. **Ejecutar como App de Escritorio nativa (Tauri v2):**
   ```bash
   npm run tauri:dev
   ```

5. **Compilar para producción:**
   - Bundle Web (`dist/`): `npm run build`
   - Instalador nativo Windows (`.exe` / `.msi`): `npm run tauri:build`

---

## 7. Verificación de Calidad

```bash
npx tsc --noEmit     # Chequeo estricto de tipos TypeScript
npm run build        # Compilación de producción (tsc -b && vite build)
npm run lint         # Análisis estático rápido con oxlint
```

Para validar la capa nativa en Rust:

```bash
cd src-tauri && cargo check
```

---

## 8. Roadmap

- **CI con GitHub Actions:** verificación automática de `tsc --noEmit`, `oxlint`, `vite build` y `cargo check` en cada Pull Request.
- **Code-splitting del bundle WebGL:** carga diferida de `three` y módulos de post-procesado para reducir el tamaño del chunk inicial.
- **Tests E2E / de componentes:** pruebas automatizadas para el parser multi-ruta (`memoryHelpers.ts`) y la cuenta regresiva de cuota TPM (`useGroqRateLimit.ts`).
- **Demo web pública desplegada:** vista interactiva conectada a un backend de demostración en modo `cloud`.
