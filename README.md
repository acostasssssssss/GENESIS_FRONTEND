# GÉNESIS // Frontend & Desktop App

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.187-000000?logo=threedotjs&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)

Interfaz HUD holográfica 3D, cliente de voz en tiempo real y aplicación nativa de escritorio (**Tauri v2**) para **GÉNESIS**. Se conecta vía WebSocket y HTTP REST con `GENESIS_BACKEND` para ofrecer una experiencia conversacional fluida por voz y texto, tanto en navegador como como aplicación nativa de Windows.

---

## 1. Capacidades Actuales

- **Aplicación nativa de escritorio (Tauri v2):**
  - Ventana nativa (`1100x760`, mínimo `420x620`, fondo `#040b14`) con ícono personalizado (`icon.ico`, `32x32.png`, `128x128.png`, `128x128@2x.png`).
  - **System Tray (bandeja del sistema):** cerrar la ventana (`X`) la oculta en segundo plano sin cerrar el proceso; clic izquierdo la restaura y enfoca; menú contextual con **Mostrar / Ocultar GÉNESIS** y **Salir**.
  - **Atajo global `Ctrl+Shift+G`:** invoca u oculta GÉNESIS desde cualquier ventana del sistema operativo (`tauri-plugin-global-shortcut` v2).
- **Núcleo Holográfico 3D (`HoloCore`):**
  - Renderizado WebGL en tiempo real con **Three.js** y post-procesado `UnrealBloomPass` (icosaedros wireframe concéntricos, 3 órbitas inclinadas con nodos y 180 partículas volumétricas).
  - **Núcleo Cromático Autónomo:** paleta curada de 5 colores con 7 presets armónicos, cooldown anti-discoteca (`2800 ms`), deriva lenta en reposo (`15–24 s`), prioridad de alerta roja en `error` y profundidad tonal monocromática con *bloom* calibrado (`0.98`) en `speaking` para mantener la geometría wireframe nítida.
- **Voz y Modo Conversación Continua (`Conversación: ON / OFF`):**
  - Captura nativa con **Web Audio API** (`getUserMedia`, `MediaRecorder`, `AudioContext`, `AnalyserNode`) enviada a `POST /api/voice/transcribe` (compatible con WebView2 y navegador, sin depender de `webkitSpeechRecognition`).
  - **Detección automática de silencio (VAD ligero):**
    - Modo `Conversación: ON`: corte rápido tras **`1100 ms`** de silencio y reapertura automática tras **`300 ms`** anti-eco al finalizar el TTS.
    - Modo `Conversación: OFF` (manual): silencio de **`2200 ms`** para dictados más pausados, sin auto-encendido.
    - Apagado automático tras **`10 s`** sin detectar voz y límite máximo de **`60 s`** por grabación.
  - Flujo **100% por voz** (sin tarjetas visuales intrusivas de confirmación) acompañado de controles rápidos **Enviar**, **Cancelar** y **Detener voz**, más reproducción TTS con precarga encadenada (`prefetch pipeline`) y *barge-in* instantáneo.
- **Interfaz HUD reactiva:**
  - Consola flotante de comandos e historial (`CommandConsole`), gestor de memoria personal (`MemoryDrawer`), paneles de telemetría (`TelemetryPanel`) y actividad neuronal (`NeuralPanel`), barra de estado (`StatusHeader`) y subtítulos efímeros sincronizados al audio.

---

## 2. Arquitectura y Metodología

### Clean Architecture + Capa Nativa Tauri v2

El frontend aplica **Clean Architecture** separando el dominio, la lógica de aplicación, los adaptadores de red/voz y la UI pura, envueltos por la capa nativa en Rust (`src-tauri/`):

- **`src/domain/`**: entidades y contratos puros (`agent`, `memory`, `voice`, `ports/realtime`) sin dependencias de React ni librerías externas.
- **`src/application/`**: hooks de orquestación (`useGenesisAgent`, `useGenesisVoice`, `useGenesisMemory`) y controlador de grabación/VAD (`voiceRecorder.ts`).
- **`src/infrastructure/`**: configuración de entorno (`env.ts`), cliente HTTP Axios (`genesisApiClient.ts`), cliente WebSocket con reconexión exponencial (`genesisSocketClient.ts`) y adaptador de reproducción de audio (`browserVoiceAdapter.ts`).
- **`src/presentation/`**: páginas (`GenesisHudPage.tsx`), componentes visuales HUD (`HoloCore`, `StatusHeader`, `TelemetryPanel`, `NeuralPanel`, `CommandConsole`, `MemoryDrawer`) y sistema de temas (`holoTheme.ts`).
- **`src-tauri/`**: contenedor nativo Tauri v2 en Rust (System Tray, atajo global, permisos `capabilities/default.json` y empaquetado de escritorio).

### Metodología de Trabajo

- Desarrollo incremental por fases y lotes acotados sobre ramas `feature/*` → `deployment` → `master`.
- Validación obligatoria antes de integrar cambios mediante chequeo estricto de tipos (`npx tsc --noEmit`), build de producción web (`npm run build`) y verificación de Rust (`cargo check`).

---

## 3. Stack Tecnológico y Herramientas

| Categoría | Tecnología | Propósito |
| --- | --- | --- |
| UI & Lenguaje | React `19.3` + TypeScript `~7.0` | Componentes reactivos tipados |
| Bundler | Vite `8.4` (`@vitejs/plugin-react`) | Servidor de desarrollo rápido y build de producción |
| Estilos & Animación | Tailwind CSS `4.3` + Framer Motion `15.0` | Estética HUD translúcida y transiciones fluidas |
| Gráficos 3D | Three.js `0.187` (`EffectComposer`, `UnrealBloomPass`) | Renderizado WebGL del núcleo holográfico `HoloCore` |
| Iconografía | `lucide-react` `1.87` | Iconos vectoriales del HUD |
| Comunicación | Axios `1.22` + WebSocket nativo | Consumo REST (`/health`, `/memory`, `/voice/*`, `/api/voice/transcribe`) y `/ws/chat` |
| Captura de Audio | Web Audio API (`MediaRecorder`, `AnalyserNode`) | Grabación nativa y detección de silencio (VAD) |
| App de Escritorio | Tauri v2 (`@tauri-apps/cli` `2.13`, `tauri` `2`, `tauri-plugin-global-shortcut` `2`) | Empaquetado nativo, System Tray y atajo global en Rust |
| Linting | `oxlint` `1.94` | Análisis estático ultrarrápido |

---

## 4. Estructura del Proyecto

```text
GENESIS_FRONTEND/
├── public/                              # Assets públicos y favicon
├── src/
│   ├── domain/                          # Entidades y puertos puros
│   │   ├── entities/                    # agent.ts, memory.ts, voice.ts
│   │   └── ports/                       # realtime.ts
│   ├── application/
│   │   └── hooks/                       # useGenesisAgent, useGenesisVoice, useGenesisMemory, voiceRecorder
│   ├── infrastructure/
│   │   ├── config/                      # env.ts (VITE_API_URL, VITE_WS_URL)
│   │   ├── http/                        # genesisApiClient.ts
│   │   ├── voice/                       # browserVoiceAdapter.ts
│   │   └── websocket/                   # genesisSocketClient.ts
│   ├── presentation/
│   │   ├── components/hud/              # HoloCore, StatusHeader, TelemetryPanel, NeuralPanel, CommandConsole, MemoryDrawer
│   │   ├── pages/                       # GenesisHudPage.tsx
│   │   └── theme/                       # holoTheme.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── src-tauri/                           # Capa nativa de escritorio (Tauri v2 / Rust)
│   ├── capabilities/
│   │   └── default.json                 # Permisos core y global-shortcut
│   ├── icons/                           # icon.ico, 32x32.png, 128x128.png, 128x128@2x.png, etc.
│   ├── src/
│   │   ├── lib.rs                       # System Tray, CloseRequested->hide y Ctrl+Shift+G
│   │   └── main.rs
│   ├── build.rs
│   ├── Cargo.toml
│   └── tauri.conf.json
├── .env.example
├── index.html
├── package.json
└── vite.config.ts
```

---

## 5. Requisitos Previos e Instalación Paso a Paso

### Requisitos para Modo Web
- **Node.js 20+** y **npm**

### Requisitos Adicionales para Modo Escritorio (Tauri v2)
- **Rust y Cargo** (`rustup`) — en Windows asegúrate de tener `%USERPROFILE%\.cargo\bin` en el `PATH`.
- **Windows:** Microsoft C++ Build Tools (Desktop development with C++) y **Microsoft Edge WebView2** (preinstalado en Windows 10/11).
- **Linux:** `libwebkit2gtk-4.1-dev`, `build-essential`, `curl`, `wget`, `libssl-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`.
- **macOS:** Xcode Command Line Tools.

> **Importante:** `GENESIS_BACKEND` debe estar ejecutándose en local (`http://127.0.0.1:8000`) o en un servidor accesible para habilitar voz, modelos LLM, memoria y herramientas MCP.

### Instalación

1. **Clonar el repositorio y entrar al directorio:**
   ```bash
   git clone <url-del-repositorio>
   cd GENESIS_FRONTEND
   ```

2. **Instalar dependencias de Node.js:**
   ```bash
   npm install
   ```

3. **Crear el archivo `.env` a partir de la plantilla:**
   ```bash
   cp .env.example .env
   ```
   *(En PowerShell: `Copy-Item .env.example .env`)*

---

## 6. Configuración (`.env`)

Las variables de entorno se leen en `src/infrastructure/config/env.ts`:

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8000` | URL base HTTP de `GENESIS_BACKEND` (usada para `/health`, `/memory`, `/voice/*` y `/api/voice/transcribe`) |
| `VITE_WS_URL` | `ws://127.0.0.1:8000/ws/chat` | URL WebSocket en tiempo real hacia `GENESIS_BACKEND` |

---

## 7. Ejecución en Desarrollo y Compilación del Instalador (`.exe`)

Todos los scripts están definidos en `package.json`:

- **Modo Web (desarrollo en navegador):**
  ```bash
  npm run dev
  ```
  Abre `http://localhost:5173`.

- **Modo Escritorio Nativo (Tauri v2 en desarrollo):**
  ```bash
  npm run tauri:dev
  ```
  *(Si en Windows PowerShell aún no tienes Cargo en el `PATH` de la sesión, ejecuta antes: `$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"`).*

- **Compilación Web de Producción:**
  ```bash
  npm run build
  ```
  Genera el bundle optimizado en `dist/`.

- **Compilación de Aplicación Nativa / Instalador *Release* (`.exe` / `.msi`):**
  ```bash
  npm run tauri:build
  ```
  Los instaladores generados en Windows quedan en:
  - `src-tauri/target/release/bundle/nsis/` (instalador `.exe`)
  - `src-tauri/target/release/bundle/msi/` (instalador `.msi`)

---

## 8. Verificación de Calidad

Antes de integrar cambios, valida tipos TypeScript, bundle de producción y compilación Rust:

```bash
npx tsc --noEmit
npm run build
```

Y dentro de `src-tauri/`:

```bash
cd src-tauri
cargo check
```

Opcionalmente puedes correr el linter rápido:

```bash
npm run lint
```

---

## 9. Seguridad y Contribución (Preparación Open Source)

### Archivos y carpetas que NUNCA deben subirse al repositorio
Asegúrate de mantener en `.gitignore`:
- `.env` (configuraciones locales o URLs privadas)
- `node_modules/`
- `dist/`
- `src-tauri/target/` (artefactos pesados de compilación Rust)

### Estado del Proyecto
**GÉNESIS Frontend & Desktop App** se encuentra en desarrollo activo y listo para evolucionar como proyecto Open Source. Las contribuciones deben respetar la separación de capas (`domain`, `application`, `infrastructure`, `presentation`, `src-tauri`) y pasar `npx tsc --noEmit`, `npm run build` y `cargo check` sin errores.
