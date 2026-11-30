# 8086 Studio — Simulador Interactivo Intel 8086

**8086 Studio** es una aplicación web interactiva, educativa y responsive diseñada para el aprendizaje práctico de la arquitectura de computadores, el microprocesador Intel 8086 y la programación en lenguaje ensamblador (ASM).

Toda la simulación se ejecuta 100% en el navegador del usuario en tiempo real, sin requerir servidores locales, aplicaciones de escritorio, emuladores pesados ni bases de datos externas.

---

## 🚀 Características Principales

### 1. Editor de Código Ensamblador Dual
- **Monaco Editor para Computadoras:** Resaltado de sintaxis nativo para 8086, detección de comentarios con `;`, autocompletado de mnemónicos y registros, numeración de líneas y visualización de la línea en ejecución.
- **Editor Táctil para Dispositivos Móviles:** Barra de accesos directos táctiles (`MOV`, `ADD`, `SUB`, `JMP`, `AX`, `BX`, `CX`, `DX`, `[`, `]`, `,`, `;`) optimizada para teléfonos inteligentes y tabletas sin desbordamientos horizontales.
- **Herramientas del Editor:**
  - Carga de archivos `.asm` o `.txt` desde el dispositivo.
  - Descarga del código fuente desarrollado en formato `.asm`.
  - Validación sintáctica y semántica de operandos.
  - Biblioteca integrada con 12 ejemplos pedagógicos precargados.
  - Limpieza rápida del área de trabajo.

### 2. Panel Completo de Registros Intel 8086
- **Sincronización Real de 16 y 8 bits:**
  - `AX` sincronizado bidireccionalmente con `AH` (byte alto) y `AL` (byte bajo).
  - `BX` sincronizado con `BH` y `BL`.
  - `CX` sincronizado con `CH` y `CL`.
  - `DX` sincronizado con `DH` y `DL`.
- **Registros de Segmento:** `CS` (Código), `DS` (Datos), `SS` (Pila), `ES` (Extra).
- **Registros de Puntero e Índice:** `SP` (Stack Pointer), `BP` (Base Pointer), `SI` (Source Index), `DI` (Destination Index), `IP` (Instruction Pointer).
- **Formatos de Visualización:**
  - Alternador en un clic entre **Hexadecimal**, **Decimal** (con y sin signo) y **Binario**.
  - Registro de valores iniciales, valores anteriores y valores actuales con transiciones animadas.

### 3. Registro FLAGS (Banderas)
- Semántica auténtica del Intel 8086:
  - **CF** (Carry Flag)
  - **PF** (Parity Flag — paridad del byte inferior)
  - **AF** (Auxiliary Carry Flag — acarreo BCD bit 3 a 4)
  - **ZF** (Zero Flag)
  - **SF** (Sign Flag — bit más significativo)
  - **TF** (Trap Flag)
  - **IF** (Interrupt Flag)
  - **DF** (Direction Flag)
  - **OF** (Overflow Flag — desbordamiento con signo)
- Resaltado visual en **Amarillo** con indicador pulsante ante cualquier alteración de banderas en cada instrucción.

### 4. Memoria de 1 MiB y Pila (Stack)
- **Espacio Direccionable de 1 MiB (0x00000 a 0xFFFFF):**
  - Cálculo de dirección física: `Dirección Física = (Segmento × 16) + Desplazamiento`.
  - Formato **Little-Endian**: almacenamiento de palabras con byte de menor peso en la dirección baja.
  - Navegación rápida por Segmento:Desplazamiento o dirección física, con saltos preconfigurados a `DS:0000`, `SS:SP` y `CS:IP`.
  - Renderizado paginado ultra fluido para mantener 60 FPS sin saturación de memoria en el DOM.
- **Visor Visual de Pila (Stack):**
  - Muestra el crecimiento descendente de la pila según el puntero `SP`.
  - Visualización del tope de pila actual y desglose de bytes de cada palabra apilada.
- **Resaltado en Violeta** para cada posición de memoria modificada durante la ejecución.

### 5. Historial de Ejecución y Comparador de Estados
- Registro detallado paso a paso con explicación didáctica en lenguaje natural de la operación realizada.
- Visualización de deltas: valores anteriores vs nuevos de registros, banderas modificadas y direcciones de memoria alteradas.
- **Modal de Comparación:** Permite contrastar de un vistazo el estado inicial de la máquina frente al estado actual/final.

### 6. Controles de Ejecución y Deshacer (Undo)
- **Ejecutar:** Modo automático a velocidad configurable (50 ms a 1500 ms por instrucción).
- **Paso a Paso:** Procesa exactamente una instrucción por interacción.
- **Retroceder un Paso (Undo Completo):** Restaura íntegramente los registros, las banderas, las posiciones de memoria y el puntero IP del paso anterior.
- **Pausar / Detener / Reiniciar:** Control total sobre la máquina simulada.
- **Protección contra Bucles Infinitos:** Límite configurable de pasos para evitar bloqueos del navegador en bucles `JMP` no controlados.

---

## 🎨 Sistema Visual de Colores y Accesibilidad

| Color | Elemento | Significado |
| :--- | :--- | :--- |
| 🟢 **Verde** | Registro modificado | El registro acaba de cambiar de valor en la instrucción actual |
| 🔵 **Azul** | Próxima instrucción | Apuntada por el registro IP para ser ejecutada |
| 🟡 **Amarillo** | Bandera modificada | Una o varias banderas del registro FLAGS fueron alteradas |
| 🔴 **Rojo** | Error de ejecución | Error de sintaxis, división por cero o desbordamiento |
| 🟣 **Violeta** | Memoria modificada | Dirección de memoria que ha sido leída/escrita recientemente |
| ⚪ **Gris** | Elemento sin cambios | Registros y memoria en estado estable |

---

## 📚 Repertorio de Instrucciones 8086 Soportado

- **Transferencia de Datos:** `MOV`, `XCHG`, `LEA`
- **Aritmética:** `ADD`, `ADC`, `SUB`, `SBB`, `MUL`, `IMUL`, `DIV`, `IDIV`, `INC`, `DEC`, `NEG`
- **Lógica:** `AND`, `OR`, `XOR`, `NOT`, `TEST`
- **Comparación:** `CMP`
- **Saltos y Bucles:** `JMP`, `JE`, `JZ`, `JNE`, `JNZ`, `JC`, `JB`, `JNC`, `JAE`, `JA`, `JBE`, `JG`, `JL`, `JGE`, `JLE`, `LOOP`, `LOOPE`, `LOOPNE`
- **Pila y Procedimientos:** `PUSH`, `POP`, `CALL`, `RET`
- **Desplazamientos y Rotaciones:** `SHL`, `SAL`, `SHR`, `SAR`, `ROL`, `ROR`
- **Control del Procesador:** `NOP`, `HLT`, `CLC`, `STC`, `CLI`, `STI`, `CLD`, `STD`
- **Directivas de Ensamblador:** `DB` (Define Byte), `DW` (Define Word), `ORG` (Origen de desplazamiento), `BYTE PTR`, `WORD PTR`

---

## 🏗️ Arquitectura de Software (MVC Estricto)

El proyecto implementa una arquitectura Modelo-Vista-Controlador (MVC) desacoplada orientada a objetos:

```
src/
├── models/                # [MODEL] Entidades y estado del procesador
│   ├── Registers.ts       # Registros 8086 y sincronización 16b / 8b
│   ├── Flags.ts           # Registro FLAGS y definición de bits
│   ├── Memory.ts          # Espacio de 1 MiB, direccionamiento físico y little-endian
│   ├── Instruction.ts     # AST y tipos de operandos (registro, memoria, inmediato)
│   ├── HistoryStep.ts     # Registros de historial, deltas y snapshots
│   └── CPUState.ts        # Modelo de estado global y ciclo de CPU
├── core/                  # [MOTOR DE SIMULACIÓN]
│   ├── Lexer.ts           # Análisis léxico y segmentación de líneas
│   ├── Parser.ts          # Análisis sintáctico, resolución de etiquetas y bytes
│   ├── ALU.ts             # Unidad Aritmético-Lógica (operaciones y cálculo de FLAGS)
│   ├── AddressResolver.ts # Cálculo de dirección efectiva [BX+SI+disp] y LEA
│   └── CPU.ts             # Motor central de ejecución, paso a paso y desapilado
├── controllers/           # [CONTROLLER] Coordinación de eventos y bucle
│   └── SimulatorController.ts # Ejecución automática, timers, pausa y protección
├── dao/                   # [DAO] Persistencia de datos local
│   └── LocalStorageDAO.ts # Almacenamiento en LocalStorage de proyectos y ajustes
├── services/              # [SERVICIOS]
│   ├── AsmFileService.ts  # Carga y descarga de archivos .asm
│   └── ExamplePrograms.ts # Catálogo pedagógico de 12 programas con explicaciones
├── hooks/                 # [HOOKS] Integración reactiva
│   ├── useSimulator.ts    # Enlace entre SimulatorController y estado React
│   ├── useTheme.ts        # Gestión de modo oscuro y claro
│   └── useResponsive.ts   # Detección de vista (móvil, tablet, escritorio)
├── utils/                 # [UTILIDADES]
│   ├── Formatters.ts      # Conversiones a Hex (H), Decimal (±) y Binario
│   ├── Colors.ts          # Tokens de diseño y colores semánticos
│   └── Validators.ts      # Validación de sintaxis y literales numéricos
├── components/            # [COMPONENTES VISUALES REUTILIZABLES]
│   ├── editor/            # AsmEditor (Monaco + Editor táctil móvil)
│   ├── registers/         # RegisterCard y RegisterPanel
│   ├── flags/             # FlagsPanel
│   ├── memory/            # MemoryPanel (Volcado Hex + Visor de Pila)
│   ├── history/           # HistoryPanel y StateComparisonModal
│   ├── controls/          # ControlToolbar
│   ├── reference/         # QuickReferenceModal
│   └── examples/          # ExamplesModal
├── views/                 # [VISTAS]
│   ├── Header.tsx         # Barra de navegación superior
│   ├── DesktopLayout.tsx  # Distribución multipanel para computadoras
│   └── MobileLayout.tsx   # Distribución por pestañas para móviles y tablets
├── tests/                 # [PRUEBAS UNITARIAS AUTOMATIZADAS]
│   ├── registers.test.ts  # Pruebas de sincronización AX/AH/AL, BX, CX, DX
│   ├── alu.test.ts        # Pruebas de ALU y cálculo exacto de FLAGS
│   ├── memory.test.ts     # Pruebas de memoria little-endian y pila
│   ├── instructions.test.ts # Pruebas de ejecución de instrucciones y saltos
│   ├── undo.test.ts       # Pruebas de retroceso de instrucción (Undo)
│   └── parser.test.ts     # Pruebas de análisis sintáctico y operandos
├── App.tsx                # Orquestador principal de la vista
├── index.css              # Estilos base Tailwind y barras de desplazamiento
└── main.tsx               # Punto de entrada de la aplicación
```

---

## 🧪 Pruebas Unitarias Automatizadas

El proyecto incluye 27 pruebas unitarias desarrolladas con **Vitest**:

```bash
# Ejecutar todas las pruebas unitarias:
npm run test

# Ejecutar pruebas en modo observador:
npm run test:watch
```

Cobertura de pruebas:
- Sincronización entre registros de 16 bits y sus mitades de 8 bits.
- Operaciones de la ALU y actualización fiel de banderas (`CF`, `ZF`, `SF`, `OF`, `PF`, `AF`).
- Regla 8086: `INC` y `DEC` **no** afectan la bandera de acarreo `CF`.
- Operaciones de multiplicación (`MUL`, `IMUL`) con almacenamiento en `DX:AX`.
- Detección y captura de división por cero (`DIV`, `IDIV`).
- Direccionamiento de memoria físico en 20 bits y almacenamiento Little-Endian.
- Operaciones de pila `PUSH` y `POP` con movimiento del puntero `SP`.
- Saltos condicionales (`JE`, `JL`, `JG`, etc.) y bucles (`LOOP`).
- Retroceso de pasos (`stepBackward`), verificando la restauración íntegra del procesador.

---

## 🛠️ Instalación y Ejecución Local

1. Clonar el repositorio o descargar el código:
   ```bash
   git clone https://github.com/tu-usuario/8086-studio.git
   cd 8086-studio
   ```

2. Instalar las dependencias:
   ```bash
   npm install
   ```

3. Iniciar el servidor de desarrollo:
   ```bash
   npm run dev
   ```
   Abrir en el navegador en la URL indicada (habitualmente `http://localhost:5173`).

4. Compilar para producción:
   ```bash
   npm run build
   ```

---

## 🌐 Despliegue en Vercel

El proyecto está 100% optimizado para su despliegue estático e instantáneo en **Vercel**:

- **No requiere backend ni bases de datos externas.**
- **No depende de claves API ni variables secretas.**
- **Cada visitante cuenta con una simulación completamente aislada e independiente en su navegador.**
- **Totalmente compatible con enlaces HTTPS públicos.**

### Pasos para desplegar en Vercel:

1. **Vía Interfaz Web de Vercel:**
   - Sube este repositorio a tu cuenta de GitHub.
   - En [vercel.com](https://vercel.com), haz clic en **"Add New Project"** e importa el repositorio `8086-studio`.
   - Vercel detectará automáticamente la configuración de **Vite**:
     - *Build Command:* `npm run build`
     - *Output Directory:* `dist`
     - *Install Command:* `npm install`
   - Haz clic en **"Deploy"**. Tu aplicación estará publicada y disponible públicamente en pocos segundos.

2. **Vía Vercel CLI:**
   ```bash
   npm i -g vercel
   vercel
   ```

---

## ⚠️ Transparencia y Limitaciones Reales

Conforme a los criterios pedagógicos y de diseño:
1. **Intérprete de código fuente frente a emulador binario:** El simulador interpreta directamente el código fuente ensamblador. Para evitar confusiones, el registro **IP (Instruction Pointer)** no muestra el número de línea de texto como si fuera una dirección binaria; calcula y refleja el desplazamiento en bytes acumulado por las instrucciones dentro del segmento de código (`CS`).
2. **Repertorio estricto del Intel 8086 original:** No se admiten instrucciones pertenecientes exclusivamente a procesadores posteriores (como `ENTER`, `LEAVE`, `POPA`, `POPFD` o registros extendidos de 32 bits `EAX`), garantizando fidelidad con la enseñanza de la arquitectura 8086 original.
3. **Pila:** La pila se ubica dentro del segmento `SS` con puntero `SP`, decrementándose en 2 bytes por palabra apilada en orden little-endian.

---

## 📄 Licencia

Este proyecto es de código abierto con propósitos educativos. Desarrollado con esmero pedagógico para la comunidad de estudiantes y entusiastas de la arquitectura de computadores.
