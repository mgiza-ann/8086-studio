# 8086 Studio | SmartLift 8086 — Simulador Interactivo Intel 8086

**8086 Studio | SmartLift 8086** es una aplicación web educativa, modular y responsive diseñada para el aprendizaje práctico de la arquitectura del microprocesador **Intel 8086**, la programación en lenguaje ensamblador (ASM) y el control electromecánico real mediante puertos de entrada/salida (`IN` / `OUT`).

Toda la simulación se ejecuta 100 % en el navegador en tiempo real sin servidores externos, conservando tanto las vistas clásicas del emulador (**Emulador** y **Extendida**) como el laboratorio integrado **SmartLift 8086** en modo oscuro y modo claro.

---

## Características Principales

### 1. Espacio de Trabajo Modular de 8 Paneles Independientes
En la vista **SmartLift**, la interfaz se organiza en 8 paneles independientes administrables desde la barra superior de paneles:

1. **Editor ASM (Intel 8086)** — Monaco Editor con resaltado de sintaxis, autocompletado, ayuda contextual al pasar el cursor, puntos de interrupción en el margen izquierdo, recuperación automática de borrador y confirmación antes de descartar cambios.
2. **Registros y Banderas (8086)** — `AX`–`DX` (`AH`/`AL`..`DH`/`DL`), `CS`/`DS`/`SS`/`ES`, `IP`/`SP`/`BP`/`SI`/`DI`, las 9 banderas `FLAGS` con indicadores numéricos (`0`/`1`) y resaltado temporal de cambios, formatos `HEX`/`DEC`/`BIN` y botón de copiado rápido.
3. **Herramientas técnicas** — Pestañas integradas de **Memoria 1 MiB + Desensamblado**, **Pila (`SS:SP`)**, **Variables**, **Código máquina**, **Historial** (con buscador, filtros por categoría y exportación CSV) y **Pasajeros / Escenarios**.
4. **Edificio y ascensor 3D** — Corte arquitectónico de 5 niveles (`PB`–`P4`) con cabina, motor, poleas, cables, contrapeso sincronizado, puertas y pasajeros.
5. **Perspectiva del pasajero** — Vista 2.5D/3D sincronizada de **Pasillo** y **Cabina** con transición automática al abordar/bajar y botones reales diferenciados.
6. **Hardware y fallos (`IN` / `OUT`)** — Sensores de posición (`13h`), carga (`14h–15h`), puertas (`16h`), simulador de fallos (sensor de piso, puerta abierta/cerrada, obstáculo, sobrecarga >450 kg, fallo de motor, corte eléctrico), `STOP` y `RESET` de mantenimiento (`17h`).
7. **Consola ASCII (`INT 21h`)** — Entrada/salida de caracteres ASCII con aviso visible incluso cuando el panel está oculto, registro de eventos y auto-scroll inteligente que respeta la lectura manual.
8. **Monitor IN/OUT** — Trazabilidad en tiempo real generada únicamente por instrucciones `IN` y `OUT` reales ejecutadas por la CPU, con filtros (`Cambios`, `Todos`, `IN`, `OUT`) y exportación a CSV.

Cada panel admite:
- **Minimizar / Restaurar**, **Maximizar / Restaurar** (o salir con `Escape`), **Ocultar / Volver a mostrar**.
- **Redimensionamiento** por arrastre con `requestAnimationFrame`, con **flechas del teclado** sobre cada separador y **doble clic / `Enter` / `Home`** para restablecer proporciones.
- **Reordenamiento por arrastre** entre zonas (deshabilitable activando el bloqueo de distribución).
- **Escala individual** (`85 %` a `125 %`) y recuperación rápida del tamaño original.
- **Reclamación automática de espacio** sin huecos vacíos y pantalla de recuperación si se ocultan todos los paneles.

---

### 2. Distribuciones Predefinidas y Personalizadas

| Distribución | Propósito |
| :--- | :--- |
| **General** | Equilibrio completo (~35 % / 30 % / 35 %, fila inferior ~19 %) con los 8 paneles disponibles. |
| **Programación** | Prioridad al editor ASM, registros, herramientas técnicas, consola y monitor de puertos con vista secundaria del edificio. |
| **Simulación** | Prioridad al edificio 3D, perspectiva del pasajero y panel de hardware con monitor IN/OUT; editor oculto. |
| **Depuración** | Editor ASM, registros, banderas, memoria/pila/variables/historial, consola y monitor IN/OUT. |
| **Exposición** | Modo de presentación universitaria con panel HUD de telemetría grande (piso actual, destino, dirección, puertas, pasajeros, peso, motor, alarmas y estado CPU), controles esenciales y pantalla completa. |
| **Personalizada** | Permite **guardar, renombrar, duplicar, aplicar y eliminar** distribuciones propias con persistencia versionada y validada en `localStorage`. |

---

### 3. Comunicación Real Intel 8086 mediante Puertos (`IN` / `OUT`)

La interfaz gráfica nunca mueve la cabina directamente: los botones y sensores escriben en el bus virtual (`IOPortBus.ts`) y el programa `src/programs/ascensor.asm` decide los comandos de salida:

| Dirección | Tipo | Descripción |
| :--- | :---: | :--- |
| `10h` | `IN` | Botones interiores de cabina (`b0..b4` = `PB..P4`) |
| `11h` | `IN` | Llamadas exteriores de subida ↑ (`b0..b3`) |
| `12h` | `IN` | Llamadas exteriores de bajada ↓ (`b1..b4`) |
| `13h` | `IN` | Sensores de posición magnéticos (`b0..b4` = `PB..P4`) |
| `14h–15h` | `IN` | Peso total en cabina en kg (16 bits, límite 450 kg) |
| `16h` | `IN` | Puertas y seguridad (`b0` abierta, `b1` cerrada, `b2` obstáculo, `b3` sobrecarga, `b4–b5` límites, `b6` movimiento) |
| `17h` | `IN` | `STOP` (`b0`), alimentación 220V (`b1`), `RESET` (`b2`), alarma cabina (`b3`) |
| `18h–19h` | `IN` | Reloj / temporizador virtual de 16 bits |
| `1Ah` | `IN` | Botones de apertura/cierre de puertas y ventilador |
| `20h` | `OUT` | Motor principal (`00h` detener, `01h` subir, `02h` bajar) |
| `21h` | `OUT` | Motor de puertas (`00h` detener, `01h` abrir, `02h` cerrar) |
| `22h` | `OUT` | Indicador digital (piso, dirección, falla y sobrecarga) |
| `23h–26h` | `OUT` | Iluminación (`23h`), alarma (`24h`), ventilador (`25h`) y freno (`26h`) |
| `27h–29h` | `OUT` | Confirmaciones (ACK) de botones atendidos y `RESET` |

---

### 4. Controles de Calidad de Vida y Accesibilidad

- **Puntos de interrupción (Breakpoints):** Clic en el margen izquierdo del editor ASM para pausar la ejecución automática al llegar a una línea.
- **Indicador IPS en vivo:** Muestra las instrucciones ejecutadas por segundo (`ins/s`).
- **Control independiente de tipografía:** Ajustes separados para el tamaño de letra del editor (`12–20 px`) y de la interfaz (`12–16 px`), manteniendo mínimos legibles.
- **Modo de bajo consumo (Eco) y control de animaciones:** Pausa animaciones CSS y reduce la frecuencia de repintado sin alterar la física ni la lógica del 8086; respeta `prefers-reduced-motion`.
- **Bloqueo de distribución:** Evita arrastrar paneles o mover separadores accidentalmente durante exposiciones.
- **Exportación CSV y copiado rápido:** Exporta historial y monitor IN/OUT a CSV, y copia valores de registros o direcciones `CS:IP` en un clic.
- **Accesibilidad:** Nombres accesibles (`aria-label`) en controles de icono, redimensionamiento de separadores con teclado, anillos de enfoque visibles e indicadores textuales/icónicos adicionales al color.

---

### 5. Atajos de Teclado Configurables

Los atajos se pueden personalizar desde el botón de teclado en la barra de herramientas de SmartLift (usan `Alt+` por defecto para evitar conflictos con Monaco Editor y el navegador):

| Atajo por defecto | Acción |
| :--- | :--- |
| `Alt+R` | Ejecutar CPU 8086 |
| `Alt+P` | Pausar ejecución |
| `Alt+S` | Avanzar 1 instrucción (Paso) |
| `Alt+B` | Retroceder 1 instrucción (Undo) |
| `Alt+X` | Reiniciar CPU |
| `Alt+F` | Entrar / salir de pantalla completa |
| `Alt+0` | Restaurar distribución predeterminada |
| `Escape` | Salir de un panel maximizado (respetando modales y controles de Monaco) |

---

## Arquitectura del Proyecto

```text
src/
├── core/                  # CPU 8086, ALU, Lexer, Parser, MachineCodeEncoder, Disassembler, IOPortBus
├── devices/               # SmartLiftDevice (física, sensores, actuadores, pasajeros, fallos)
├── programs/              # ascensor.asm (controlador real en ensamblador 8086)
├── controllers/           # SimulatorController (ejecución continua/clásica, breakpoints, IPS, Undo)
├── models/                # Registers, Flags, Memory (1 MiB), Instruction, HistoryStep, CPUState
├── types/                 # workspace.ts (esquema versionado de paneles, dimensiones y ajustes)
├── config/                # workspacePresets.ts (metadatos, presets y validación estricta)
├── hooks/                 # useSimulator, useWorkspaceLayout, useLayoutPersistence, usePanelResize, useAdaptiveScale, useKeyboardShortcuts
├── components/
│   ├── workspace/         # WorkspaceGrid, WorkspacePanel, WorkspaceToolbar, ModularPanelDock, AdaptivePanelBox, PanelWindowControls, ResizeSplitter, PresentationHud
│   ├── smartlift/         # BuildingShaftView, PassengerPerspectiveView, HardwarePanel, CompactRegistersPanel, SmartLiftTechTabs, BottomConsoleAndPorts
│   └── ...                # AsmEditor, MemoryPanel, HistoryPanel, VariablesWindow, ExamplesModal, QuickReferenceModal
├── views/                 # Header, SmartLiftLayout, Emu8086Layout, DesktopLayout, MobileLayout
└── tests/                 # 10 suites de pruebas unitarias (76 pruebas con Vitest)
```

---

## Instalación, Pruebas y Ejecución Local

```bash
# 1. Instalar dependencias
npm install

# 2. Ejecutar el servidor de desarrollo
npm run dev

# 3. Ejecutar pruebas unitarias (Vitest)
npm test

# 4. Compilar para producción (TypeScript + Vite)
npm run build

# 5. Ejecutar análisis estático (Oxlint)
npm run lint
```

> **Nota sobre compatibilidad:** 8086 Studio es un simulador educativo propio del Intel 8086; no afirma compatibilidad 1:1 con todos los binarios externos de EMU8086, y las protecciones de SmartLift tienen fines estrictamente académicos.
