/**
 * 8086 Studio - Intel 8086 Simulator
 * Educational Programs Library with Explanations & Step-by-Step Learning Objectives
 */

import ascensorAsm from '../programs/ascensor.asm?raw';

export interface ExampleProgram {
  id: string;
  title: string;
  category: 'Aritmética' | 'Lógica y Saltos' | 'Memoria y Pila' | 'Avanzado';
  description: string;
  learningObjectives: string[];
  code: string;
}

export const SMARTLIFT_ASM_CODE = ascensorAsm;

export const EXAMPLE_PROGRAMS: ExampleProgram[] = [
  {
    id: 'smartlift-8086',
    title: 'SmartLift 8086 — Controlador Completo de Ascensor (IN / OUT)',
    category: 'Avanzado',
    description: 'Controlador electromecánico completo en Intel 8086 que lee botones y sensores mediante IN (10h–1Ah), controla motor, puertas, freno, display y alarma mediante OUT (20h–29h) y gestiona fallos y comandos ASCII.',
    learningObjectives: [
      'Usar instrucciones reales IN y OUT (E4/E5/E6/E7) contra el bus virtual IOPortBus',
      'Implementar una máquina de estados de ascensor con seguridad, peso (450 kg) y obstáculos',
      'Consultar teclado de forma no bloqueante con INT 21h (AH=06h) sin detener sensores',
      'Probar fallos de sensores, fallo de motor, STOP de emergencia y RESET seguro'
    ],
    code: ascensorAsm,
  },
  {
    id: 'ascii-entrada-salida',
    title: 'Entrada/Salida ASCII y Conversión Numérica (INT 21H AH=01H / 02H)',
    category: 'Avanzado',
    description: 'Lee un dígito desde la Consola ASCII con eco (INT 21H AH=01H), lo convierte a número con SUB AL, \'0\', le suma 1 y lo vuelve a convertir a carácter ASCII con ADD DL, \'0\' para mostrarlo.',
    learningObjectives: [
      'Leer caracteres ASCII con eco usando INT 21H (AH=01H)',
      'Convertir carácter ASCII a valor numérico con SUB AL, \'0\'',
      'Convertir número a carácter ASCII con ADD DL, \'0\' e imprimir con AH=02H'
    ],
    code: `; Entrada y conversion ASCII (INT 21H AH=01H / AH=02H / AH=09H)
ORG 100H

MOV AH, 09H
MOV DX, OFFSET prompt
INT 21H

; Leer un digito (0..8) desde la Consola ASCII con eco
MOV AH, 01H
INT 21H             ; AL = codigo ASCII ingresado
SUB AL, '0'         ; Convierte ASCII -> numero (0..8)
INC AL              ; Suma 1 al numero
MOV BL, AL          ; Guarda resultado en BL

MOV AH, 09H
MOV DX, OFFSET salida
INT 21H

MOV DL, BL
ADD DL, '0'         ; Convierte numero -> caracter ASCII
MOV AH, 02H
INT 21H             ; Imprime digito resultante

MOV AX, 4C00H
INT 21H

prompt DB 'Ingrese un digito (0-8) en la Consola ASCII: $'
salida DB 0Ah, 'El digito siguiente es: $'
`,
  },
  {
    id: 'cuenta-regresiva-temporizador',
    title: 'Cuenta Regresiva con Temporizador Virtual (IN AX, 18H)',
    category: 'Lógica y Saltos',
    description: 'Realiza una cuenta regresiva del 5 al 0 sincronizada con el temporizador virtual (puerto 18h-19h) e imprime cada dígito en ASCII; al reiniciar se restablece limpiamente.',
    learningObjectives: [
      'Leer el reloj virtual de 16 bits con IN AX, 18H (opcode E5 18)',
      'Convertir el contador a ASCII (ADD DL, \'0\') y mostrarlo con INT 21H AH=02H',
      'Comprobar reinicio limpio de registros, memoria y salida ASCII'
    ],
    code: `; Cuenta regresiva sincronizada con el reloj virtual (Puerto 18h)
ORG 100H

INICIO_CUENTA:
MOV AH, 09H
MOV DX, OFFSET titulo
INT 21H

MOV BL, 05h         ; Iniciar cuenta regresiva en 5

CICLO_DIGITO:
MOV DL, BL
ADD DL, '0'         ; Convertir numero a ASCII
MOV AH, 02h
INT 21h
MOV DL, ' '
MOV AH, 02h
INT 21h

; Esperar 5 ticks del temporizador virtual (0.5 s simulado)
IN  AX, 18h
MOV CX, AX
ESPERAR_TICK:
IN  AX, 18h
SUB AX, CX
CMP AX, 0005h
JB  ESPERAR_TICK

CMP BL, 00h
JE  FIN_CUENTA
DEC BL
JMP CICLO_DIGITO

FIN_CUENTA:
MOV AH, 09H
MOV DX, OFFSET fin_msg
INT 21H
HLT

titulo  DB 'Cuenta regresiva SmartLift: $'
fin_msg DB 0Ah, 'Puertas listas!', 0Ah, '$'
`,
  },
  {
    id: 'clase-datoA-datoB',
    title: 'Suma directa en variable (datoA + datoB)',
    category: 'Memoria y Pila',
    description: 'Lee datoA (5) en AL y lo suma directamente en la variable datoB (10 → 15 = 0Fh), generando los bytes A0 08 01 00 06 09 01 C3 05 0A en 07100..07109.',
    learningObjectives: [
      'Ver CS=DS=SS=ES=0700H y SP=FFFEH en modo .COM (ORG 100H)',
      'Observar los bytes en vivo en 07100..07109 junto al desensamblado',
      'Comprobar cómo datoB cambia de 0Ah (10) a 0Fh (15) en memoria real y en Variables'
    ],
    code: `org 100h
mov al, datoA
add datoB, al
ret

datoA db 5  ; bin=00000101b
datoB db 10 ; hex=0Ah or bin=00001010b
`
  },
  {
    id: 'int21h-screen',
    title: 'Imprimir en Pantalla (INT 21H — Pantalla)',
    category: 'Avanzado',
    description: 'Utiliza la interrupción DOS INT 21H (AH=09H y AH=4CH) para mostrar una cadena de texto en la ventana "Pantalla" del simulador.',
    learningObjectives: [
      'Cargar la dirección de una cadena en DX mediante OFFSET',
      'Invocar la interrupción INT 21H (código máquina CD 21) con AH=09H',
      'Visualizar la salida en vivo en la pantalla del simulador',
      'Finalizar el programa con MOV AX, 4C00H e INT 21H'
    ],
    code: `; Impresión en pantalla usando INT 21H
ORG 100H

MOV AH, 09H          ; Función 09H: imprimir cadena terminada en '$'
MOV DX, OFFSET msg   ; Dirección de la cadena en DS:DX
INT 21H              ; Código máquina: CD 21 -> imprime en pantalla

MOV AX, 4C00H        ; Función 4CH: finalizar programa
INT 21H

msg DB 'Hola desde 8086 Studio!$'
`
  },
  {
    id: 'ejemplo-1-suma-inmediatos',
    title: 'Ejemplo 1: Suma de valores inmediatos (ORG 100H)',
    category: 'Aritmética',
    description: 'Suma 5 + 10 en registros de 8 bits (AL y BL) iniciando en ORG 100H. Resultado esperado: BL = 15 decimal (0FH) con código máquina B0 05, B3 0A, 00 C3, C3.',
    learningObjectives: [
      'Comprender ORG 100H y el registro IP inicial en 0100H',
      'Observar la codificación real Intel 8086: B0 05, B3 0A, 00 C3, C3',
      'Verificar BL = 15 decimal (0FH) y la activación de PF = 1',
      'Finalizar un programa .COM con RET'
    ],
    code: `; Ejemplo 1: Suma de valores inmediatos
ORG 100H
MOV AL, 5       ; AL = 05H (5 decimal)
MOV BL, 10      ; BL = 0AH (10 decimal)
ADD BL, AL      ; BL = 10 + 5 = 15 (0FH)
RET
`
  },
  {
    id: 'ejemplo-2-suma-variables',
    title: 'Ejemplo 2: Suma utilizando variables (DB)',
    category: 'Memoria y Pila',
    description: 'Declara variables de tipo Byte (DB) en memoria y las suma en el acumulador AL. Permite inspeccionar dataA y dataB en el Visor de Variables en tiempo real.',
    learningObjectives: [
      'Declarar variables de 8 bits con la directiva DB (dataA DB 5, dataB DB 10)',
      'Leer variables desde la memoria del segmento DS (MOV AL, dataA)',
      'Observar las variables en HEX, DEC y BIN en la pestaña Variables',
      'Verificar resultado: AL = 0FH (15 decimal)'
    ],
    code: `; Ejemplo 2: Suma utilizando variables DB
ORG 100H

MOV AL, dataA     ; Lee dataA (05H) desde memoria DS
ADD AL, dataB     ; Suma dataB (0AH) -> AL = 0FH (15 dec)
MOV resultado, AL ; Guarda el resultado en memoria real
RET

dataA DB 5
dataB DB 10
resultado DB 0
`
  },
  {
    id: 'ejemplo-3-resta',
    title: 'Ejemplo 3: Resta de valores (SUB)',
    category: 'Aritmética',
    description: 'Ejecuta la sustracción 20 - 5 en registros de 8 bits. Resultado esperado: AL = 15 decimal (0FH).',
    learningObjectives: [
      'Cargar operandos de 8 bits en AL y BL',
      'Aplicar la instrucción SUB AL, BL',
      'Verificar AL = 15 decimal (0FH) y banderas resultantes'
    ],
    code: `; Ejemplo 3: Resta
ORG 100H
MOV AL, 20      ; AL = 14H (20 decimal)
MOV BL, 5       ; BL = 05H (5 decimal)
SUB AL, BL      ; AL = 20 - 5 = 15 (0FH)
RET
`
  },
  {
    id: 'ejemplo-4-incremento',
    title: 'Ejemplo 4: Incremento (INC)',
    category: 'Aritmética',
    description: 'Incrementa el registro AL en 1 sin modificar la bandera de acarreo (CF). Resultado esperado: AL = 6 decimal (06H).',
    learningObjectives: [
      'Utilizar la instrucción INC sobre un registro de 8 bits',
      'Comprobar que INC no modifica CF en la arquitectura Intel 8086',
      'Verificar AL = 6 decimal (06H)'
    ],
    code: `; Ejemplo 4: Incremento
ORG 100H
MOV AL, 5       ; AL = 05H (5 decimal)
INC AL          ; AL = 06H (6 decimal)
RET
`
  },
  {
    id: 'ejemplo-5-palabras-dw',
    title: 'Ejemplo 5: Operaciones con palabras (DW - 16 bits)',
    category: 'Memoria y Pila',
    description: 'Declara variables de 16 bits (DW) almacenadas en formato Little-Endian y las suma en AX. Resultado esperado: AX = 300 decimal (012CH).',
    learningObjectives: [
      'Declarar variables de palabra de 16 bits con DW (numeroA DW 100, numeroB DW 200)',
      'Observar el almacenamiento Little-Endian en Memoria y Variables',
      'Ejecutar suma de 16 bits en AX: 100 + 200 = 300 (012CH)'
    ],
    code: `; Ejemplo 5: Operaciones con palabras (16 bits)
ORG 100H

MOV AX, numeroA   ; AX = 100 (0064H) desde memoria DS
ADD AX, numeroB   ; AX = 100 + 200 = 300 (012CH)
RET

numeroA DW 100
numeroB DW 200
`
  },
  {
    id: 'add-two-numbers',
    title: '1. Suma de dos números (8 y 16 bits)',
    category: 'Aritmética',
    description: 'Demuestra la transferencia de datos inmediatos a registros y la adición aritmética, observando banderas de cero (ZF) y paridad (PF).',
    learningObjectives: [
      'Aprender a cargar constantes con MOV',
      'Ejecutar suma aritmética con ADD',
      'Comprender cómo se sincronizan AX, AH y AL',
      'Observar la actualización de las banderas ZF, SF y PF'
    ],
    code: `; ============================================
; 8086 Studio - Suma de dos números
; ============================================
MOV AX, 0005H      ; Carga 5H en el acumulador AX
MOV BX, 0003H      ; Carga 3H en el registro base BX
ADD AX, BX         ; AX = AX + BX -> AX = 0008H

; Ahora una suma con desbordamiento en 8 bits:
MOV AL, 0F0H       ; Carga 240 decimal en AL
MOV BL, 20H        ; Carga 32 decimal en BL
ADD AL, BL         ; 240 + 32 = 272 (Excede 255 -> activa Carry Flag CF)
HLT                ; Detiene la ejecución
`
  },
  {
    id: 'sub-and-signs',
    title: '2. Resta de números y banderas de signo',
    category: 'Aritmética',
    description: 'Ilustra la sustracción con SUB y cómo se activan las banderas Sign Flag (SF) al obtener resultados negativos en complemento a 2, y Carry Flag (CF) ante préstamos.',
    learningObjectives: [
      'Entender la resta en ensamblador con SUB',
      'Observar la activación de la bandera de signo (SF=1)',
      'Identificar la bandera de préstamo/acarreo (CF=1) cuando minuendo < sustraendo',
      'Ver la representación de números negativos en hexadecimal'
    ],
    code: `; ============================================
; 8086 Studio - Resta y Banderas de Signo
; ============================================
MOV AX, 0010H      ; Carga 16 decimal en AX
MOV BX, 0004H      ; Carga 4 decimal en BX
SUB AX, BX         ; AX = 16 - 4 = 12 (000CH)

; Resta que produce resultado negativo:
MOV CX, 0002H      ; CX = 2
MOV DX, 0005H      ; DX = 5
SUB CX, DX         ; CX = 2 - 5 = -3 (FFFDH en complemento a dos)
                   ; Activa SF=1 (Sign Flag) y CF=1 (Carry/Borrow)
HLT
`
  },
  {
    id: 'multiplication',
    title: '3. Multiplicación (MUL e IMUL)',
    category: 'Aritmética',
    description: 'Explica la multiplicación de 8 y 16 bits sin signo y con signo, demostrando el uso del par de registros DX:AX para el producto.',
    learningObjectives: [
      'Comprender el uso implícito de AL y AX en la multiplicación',
      'Ver cómo los resultados de 16 bits se almacenan en AX, y los de 32 bits en DX:AX',
      'Comparar multiplicación sin signo (MUL) con multiplicación con signo (IMUL)'
    ],
    code: `; ============================================
; 8086 Studio - Multiplicación (MUL e IMUL)
; ============================================
; 1. Multiplicación de 8 bits sin signo:
MOV AL, 14H        ; AL = 20 decimal
MOV BL, 05H        ; BL = 5 decimal
MUL BL             ; AX = AL * BL = 20 * 5 = 100 (0064H)

; 2. Multiplicación de 16 bits produciendo resultado en DX:AX:
MOV AX, 1000H      ; AX = 4096 decimal
MOV BX, 0020H      ; BX = 32 decimal
MUL BX             ; DX:AX = AX * BX = 4096 * 32 = 131072 (00020000H)
                   ; DX = 0002H, AX = 0000H, activa CF=1 y OF=1
HLT
`
  },
  {
    id: 'division',
    title: '4. División (DIV) - Cociente y Residuo',
    category: 'Aritmética',
    description: 'Muestra la división de 8 y 16 bits, verificando la separación del cociente y del residuo entre registros AL/AH y AX/DX.',
    learningObjectives: [
      'Entender la división en el 8086 con DIV',
      'Identificar dónde se almacena el cociente y el residuo',
      'Comprender la protección contra división por cero'
    ],
    code: `; ============================================
; 8086 Studio - División (DIV)
; ============================================
; 1. División de 8 bits: Dividendo en AX (16 bits), Divisor en registro de 8 bits
MOV AX, 0019H      ; AX = 25 decimal
MOV BL, 04H        ; BL = 4 decimal
DIV BL             ; 25 / 4 -> Cociente AL = 6 (06H), Residuo AH = 1 (01H)

; 2. División de 16 bits: Dividendo en DX:AX, Divisor de 16 bits
MOV DX, 0000H      ; Parte alta del dividendo
MOV AX, 0064H      ; AX = 100 decimal
MOV CX, 0007H      ; CX = 7 decimal
DIV CX             ; 100 / 7 -> Cociente AX = 14 (000EH), Residuo DX = 2 (0002H)
HLT
`
  },
  {
    id: 'comparison-and-jumps',
    title: '5. Comparación (CMP) y Saltos Condicionales',
    category: 'Lógica y Saltos',
    description: 'Demuestra cómo la instrucción CMP resta virtualmente dos operandos para condicionar saltos como JE, JL o JG.',
    learningObjectives: [
      'Comprender cómo CMP afecta las banderas sin alterar los registros',
      'Manejar saltos condicionales JE (Jump if Equal), JL (Jump if Less), JG (Jump if Greater)',
      'Estructurar bifurcaciones de código similares a if/else'
    ],
    code: `; ============================================
; 8086 Studio - Comparación y Saltos Condicionales
; ============================================
MOV AX, 000AH      ; AX = 10
MOV BX, 0014H      ; BX = 20

CMP AX, BX         ; Compara AX con BX (10 - 20)
JL  ES_MENOR       ; Si AX < BX, salta a la etiqueta ES_MENOR

MOV DX, 0000H      ; No se ejecutará si se tomó el salto
JMP FIN

ES_MENOR:
MOV DX, 0001H      ; Marca indicando que AX era menor
MOV CX, 00AAH

FIN:
HLT
`
  },
  {
    id: 'loops-with-cx',
    title: '6. Bucles automáticos con LOOP y CX',
    category: 'Lógica y Saltos',
    description: 'Utiliza el registro contador CX y la instrucción LOOP para acumular una serie de sumas repetitivas.',
    learningObjectives: [
      'Utilizar el registro CX como contador de ciclo en 8086',
      'Comprender el funcionamiento de la instrucción LOOP (decrementa CX y salta si CX != 0)',
      'Ver la acumulación de resultados en cada iteración'
    ],
    code: `; ============================================
; 8086 Studio - Bucle con LOOP y CX
; Calcula la sumatoria: 1 + 2 + 3 + 4 + 5 = 15 (000FH)
; ============================================
MOV CX, 0005H      ; Cantidad de iteraciones en CX
MOV AX, 0000H      ; Acumulador suma en AX
MOV BX, 0001H      ; Contador incremental en BX

BUCLE_SUMA:
ADD AX, BX         ; Suma el valor actual de BX a AX
INC BX             ; BX = BX + 1
LOOP BUCLE_SUMA    ; Decrementa CX; si CX != 0, salta a BUCLE_SUMA

HLT                ; Al finalizar, AX = 000FH (15 dec) y CX = 0000H
`
  },
  {
    id: 'stack-operations',
    title: '7. Manejo de Pila (PUSH, POP y SP)',
    category: 'Memoria y Pila',
    description: 'Explora el funcionamiento de la pila LIFO (Last-In, First-Out), observando cómo el Stack Pointer (SP) decrece con PUSH y crece con POP.',
    learningObjectives: [
      'Entender la estructura LIFO de la pila de memoria',
      'Comprobar que PUSH resta 2 a SP y escribe en formato little-endian',
      'Comprobar que POP suma 2 a SP y restaura los valores',
      'Preservar y recuperar registros en subrutinas'
    ],
    code: `; ============================================
; 8086 Studio - Pila (PUSH, POP y Stack Pointer)
; ============================================
MOV AX, 1234H      ; Prepara un valor en AX
MOV BX, 5678H      ; Prepara un valor en BX

PUSH AX            ; Apila AX: SP disminuye en 2 bytes
PUSH BX            ; Apila BX: SP disminuye en otros 2 bytes

; Sobrescribimos los registros con ceros
MOV AX, 0000H
MOV BX, 0000H

; Recuperamos los valores en orden inverso (LIFO):
POP BX             ; Recupera 5678H en BX
POP AX             ; Recupera 1234H en AX

HLT
`
  },
  {
    id: 'memory-addressing',
    title: '8. Acceso a Memoria y Direccionamiento [BX+SI]',
    category: 'Memoria y Pila',
    description: 'Aprende los modos de direccionamiento por base e índice en la memoria de 1 MiB del Intel 8086.',
    learningObjectives: [
      'Comprender el cálculo de dirección física: (DS * 16) + Offset',
      'Utilizar direccionamiento indirecto por registro [BX]',
      'Utilizar direccionamiento base más índice [BX+SI+desplazamiento]',
      'Observar la escritura y lectura de bytes y palabras en formato little-endian'
    ],
    code: `; ============================================
; 8086 Studio - Acceso a Memoria y Direccionamiento
; ============================================
MOV BX, 0020H      ; Offset base en el Data Segment
MOV SI, 0004H      ; Índice en SI

; Escribe un valor de 16 bits en [BX+SI] (Offset 0024H)
MOV WORD PTR [BX+SI], 0CAFEH

; Escribe un byte en [BX+SI+2] (Offset 0026H)
MOV BYTE PTR [BX+SI+2], 42H

; Recupera el valor desde la memoria al registro DX
MOV DX, [BX+SI]    ; DX contendrá CAFEH

; Utiliza LEA para obtener el offset efectivo sin leer la memoria
LEA AX, [BX+SI+10H] ; AX contendrá 0020H + 0004H + 0010H = 0034H
HLT
`
  },
  {
    id: 'overflow-and-flags',
    title: '9. Desbordamiento de Registros (OF y CF)',
    category: 'Aritmética',
    description: 'Demuestra la diferencia crítica entre el desbordamiento sin signo (Carry Flag CF) y el desbordamiento aritmético con signo (Overflow Flag OF).',
    learningObjectives: [
      'Diferenciar entre aritmética con signo y sin signo',
      'Activar la bandera OF sumando dos números positivos cuyo resultado aparente ser negativo',
      'Activar la bandera CF al sobrepasar la capacidad de 16 bits (65535)'
    ],
    code: `; ============================================
; 8086 Studio - Desbordamiento (OF y CF)
; ============================================
; 1. Desbordamiento con signo en 16 bits (OF):
; 7FFFH es +32767 (el máximo positivo con signo de 16 bits).
; Si sumamos 1, da 8000H (-32768), lo cual desborda el rango con signo:
MOV AX, 7FFFH
ADD AX, 0001H      ; Activa OF=1 (Overflow Flag) y SF=1 (Sign Flag), CF=0

; 2. Desbordamiento sin signo en 16 bits (CF):
; FFFFH es 65535. Si sumamos 1, vuelve a 0000H con acarreo:
MOV BX, 0FFFFH
ADD BX, 0001H      ; Activa CF=1 (Carry Flag) y ZF=1 (Zero Flag), OF=0
HLT
`
  },
  {
    id: 'eight-bit-registers',
    title: '10. Manipulación de Registros de 8 Bits (AH, AL, BH, BL)',
    category: 'Aritmética',
    description: 'Comprueba de forma interactiva cómo las modificaciones en AH y AL se reflejan en tiempo real en el registro acumulador completo AX.',
    learningObjectives: [
      'Entender la arquitectura interna de los registros divididos de 8086',
      'Comprobar la sincronización bit a bit de AH (byte alto) y AL (byte bajo)',
      'Realizar operaciones booleanas a nivel de byte con AND, OR y XOR'
    ],
    code: `; ============================================
; 8086 Studio - Manipulación de Registros de 8 bits
; ============================================
MOV AX, 0000H      ; Limpia AX

MOV AH, 12H        ; Asigna la parte alta: AX ahora es 1200H
MOV AL, 34H        ; Asigna la parte baja: AX ahora es 1234H

MOV BH, 0ABH       ; Parte alta de BX
MOV BL, 0CDH       ; Parte baja de BX: BX ahora es ABCDH

; Intercambio de bytes bajos:
XCHG AL, BL        ; Ahora AL tiene CDH y BL tiene 34H

; Operación lógica sobre byte:
XOR AH, AH         ; Pone AH en 00H rápidamente (AX pasa a 00CDH)
HLT
`
  },
  {
    id: 'fibonacci-series',
    title: '11. Cálculo de Serie de Fibonacci en Memoria',
    category: 'Avanzado',
    description: 'Calcula los primeros 7 términos de la sucesión de Fibonacci (0, 1, 1, 2, 3, 5, 8) y los almacena consecutivamente en la memoria del Data Segment.',
    learningObjectives: [
      'Combinar bucles, registros y direccionamiento de memoria',
      'Construir un algoritmo iterativo completo en lenguaje ensamblador',
      'Inspeccionar los resultados directamente en el panel de memoria'
    ],
    code: `; ============================================
; 8086 Studio - Serie de Fibonacci en Memoria
; ============================================
MOV DI, 0050H      ; Dirección base de memoria para la secuencia

; Primeros dos términos: F(0) = 0, F(1) = 1
MOV BYTE PTR [DI], 00H
INC DI
MOV BYTE PTR [DI], 01H
INC DI

MOV AL, 00H        ; F(n-2)
MOV BL, 01H        ; F(n-1)
MOV CX, 0005H      ; Calcular 5 términos adicionales

FIB_LOOP:
MOV DL, AL         ; Temporal
ADD DL, BL         ; DL = F(n-2) + F(n-1)
MOV [DI], DL       ; Almacena nuevo término en memoria
INC DI             ; Avanza puntero de memoria

MOV AL, BL         ; Actualiza F(n-2)
MOV BL, DL         ; Actualiza F(n-1)
LOOP FIB_LOOP      ; Itera hasta agotar CX

HLT
`
  },
  {
    id: 'procedures-call-ret',
    title: '12. Procedimiento Modular con CALL y RET',
    category: 'Avanzado',
    description: 'Ilustra cómo invocar una subrutina mediante CALL, pasando parámetros por registros y retornando la ejecución con RET.',
    learningObjectives: [
      'Aprender la llamada a subrutinas con CALL',
      'Comprender cómo la dirección de retorno se guarda en la pila',
      'Manejar el retorno de subrutina con RET'
    ],
    code: `; ============================================
; 8086 Studio - Procedimientos con CALL y RET
; Subrutina que eleva al cuadrado un número en AL
; ============================================
MOV AL, 05H        ; Parámetro: número 5
CALL ELEVAR_CUADRADO ; Llama a la subrutina (guarda retorno en la pila)

; El resultado estará en AX (25 = 0019H)
MOV BX, AX         ; Guarda el resultado en BX
HLT                ; Fin del programa principal

; --- SUBRUTINA: ELEVAR_CUADRADO ---
; Entrada: AL = valor
; Salida:  AX = AL * AL
ELEVAR_CUADRADO:
MOV BL, AL         ; Copia AL a BL
MUL BL             ; AX = AL * BL
RET                ; Retorna al llamador desapilando IP
`
  }
];
