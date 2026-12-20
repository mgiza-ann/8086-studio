; ======================================================================
; SMARTLIFT 8086 — Controlador Didactico de Ascensor en Intel 8086
; Archivo: src/programs/ascensor.asm
; ======================================================================
; MAPA DE PUERTOS DE ENTRADA (IN):
;   10h : Botones interiores cabina  (bit0=PB .. bit4=P4)
;   11h : Llamadas exteriores subida (bit0=PB .. bit3=P3)
;   12h : Llamadas exteriores bajada (bit1=P1 .. bit4=P4)
;   13h : Sensores de posicion piso  (bit0=PB .. bit4=P4; 00h entre pisos)
;   14h : Peso 16-bit (IN AX, 14h -> kg, limite 450 kg)
;   16h : Sensores puertas/seguridad (b0=abierta, b1=cerrada, b2=obstaculo,
;         b3=sobrecarga, b4=limSup, b5=limInf, b6=movimiento)
;   17h : Seguridad/Energia          (b0=STOP, b1=PowerOK, b2=RESET, b3=Alarma)
;   18h : Temporizador virtual 16-bit (IN AX, 18h -> 10 ticks/seg)
;   1Ah : Botones de servicio cabina (b0=Abrir, b1=Cerrar, b2=Ventilador)
;
; MAPA DE PUERTOS DE SALIDA (OUT):
;   20h : Motor principal (00h=Detener, 01h=Subir, 02h=Bajar)
;   21h : Motor puertas   (00h=Detener, 01h=Abrir, 02h=Cerrar)
;   22h : Pantalla digital (b0..3=piso, b4..5=dir, b6=falla, b7=sobrecarga)
;   23h : Iluminacion     (00h=Apagada, 01h=Normal, 02h=Emergencia)
;   24h : Alarma          (00h=Apagada, 01h=Activa)
;   25h : Ventilador      (00h=Apagado, 01h=Activo)
;   26h : Freno           (00h=Liberado, 01h=Aplicado)
;   27h : ACK botones interiores
;   28h : ACK llamadas subida
;   29h : ACK llamadas bajada (b7=80h confirma RESET de mantenimiento)
; ======================================================================

P_CABINA     EQU 10h
P_SUBIDA     EQU 11h
P_BAJADA     EQU 12h
P_SENS_PISO  EQU 13h
P_PESO       EQU 14h
P_SEGURIDAD  EQU 16h
P_EMERGENCIA EQU 17h
P_RELOJ      EQU 18h
P_SERVICIO   EQU 1Ah

OUT_MOTOR    EQU 20h
OUT_PUERTA   EQU 21h
OUT_DISPLAY  EQU 22h
OUT_LUZ      EQU 23h
OUT_ALARMA   EQU 24h
OUT_VENT     EQU 25h
OUT_FRENO    EQU 26h
OUT_ACK_CAB  EQU 27h
OUT_ACK_UP   EQU 28h
OUT_ACK_DN   EQU 29h

PESO_MAX     EQU 450
T_PUERTA_ABI EQU 26       ; 2.6 s puertas abiertas
T_LIM_PUERTA EQU 32       ; 3.2 s timeout sensor de puerta
T_LIM_MOTOR  EQU 14       ; 1.4 s deteccion de fallo de motor
T_LIM_VIAJE  EQU 38       ; 3.8 s timeout por piso (sensor de piso)

ORG 100h

INICIO:
    ; Inicializar actuadores en estado seguro
    MOV AL, 00h
    OUT OUT_MOTOR, AL
    OUT OUT_PUERTA, AL
    OUT OUT_ALARMA, AL
    OUT OUT_VENT, AL
    MOV AL, 01h
    OUT OUT_FRENO, AL
    OUT OUT_LUZ, AL

    ; Detectar piso inicial desde sensor 13h
    CALL LEER_POSICION_ACTUAL
    CALL ACTUALIZAR_DISPLAY

    ; Mensaje inicial en Consola ASCII (INT 21h AH=09h)
    MOV AH, 09h
    MOV DX, OFFSET msg_inicio
    INT 21h

; ======================================================================
; BUCLE PRINCIPAL DE CONTROL EN TIEMPO REAL
; ======================================================================
BUCLE_CONTROL:
    CALL VERIFICAR_SEGURIDAD
    CMP estado_ctrl, 05h
    JE  CICLO_FALLA

    CALL LEER_TECLADO_ASCII
    CALL LEER_ENTRADAS
    CALL VERIFICAR_PESO
    CMP flag_sobrecarga, 01h
    JE  FIN_CICLO

    ; Maquina de estados controlada por 8086
    MOV AL, estado_ctrl
    CMP AL, 00h
    JE  IR_REPOSO
    CMP AL, 01h
    JE  IR_MOVIENDO
    CMP AL, 02h
    JE  IR_ABRIENDO
    CMP AL, 03h
    JE  IR_ABIERTA
    CMP AL, 04h
    JE  IR_CERRANDO
    JMP CICLO_FALLA

IR_REPOSO:
    CALL ESTADO_REPOSO
    JMP FIN_CICLO
IR_MOVIENDO:
    CALL ESTADO_MOVIENDO
    JMP FIN_CICLO
IR_ABRIENDO:
    CALL ESTADO_ABRIENDO
    JMP FIN_CICLO
IR_ABIERTA:
    CALL ESTADO_PUERTA_ABIERTA
    JMP FIN_CICLO
IR_CERRANDO:
    CALL ESTADO_CERRANDO
    JMP FIN_CICLO

CICLO_FALLA:
    CALL ESTADO_FALLA

FIN_CICLO:
    CALL ACTUALIZAR_DISPLAY
    JMP BUCLE_CONTROL

; ======================================================================
; PROCEDIMIENTO: VERIFICAR_SEGURIDAD (STOP, Corte Electrico, Alarma)
; ======================================================================
VERIFICAR_SEGURIDAD:
    IN  AL, P_EMERGENCIA
    ; Bit 1 = PowerOK (0 = corte electrico)
    TEST AL, 02h
    JZ  CORTE_ENERGIA

    ; Restaurar iluminacion normal si habia energia
    MOV BL, 01h
    MOV AL, BL
    OUT OUT_LUZ, AL

    ; Bit 0 = Parada de emergencia STOP
    IN  AL, P_EMERGENCIA
    TEST AL, 01h
    JNZ EMERGENCIA_STOP

    ; Bit 3 = Boton interior de alarma
    TEST AL, 08h
    JZ  SEG_SIN_ALARMA_BTN
    MOV AL, 01h
    OUT OUT_ALARMA, AL
    RET

SEG_SIN_ALARMA_BTN:
    ; Si no hay falla ni sobrecarga, apagar alarma
    CMP estado_ctrl, 05h
    JE  SEG_FIN
    CMP flag_sobrecarga, 01h
    JE  SEG_FIN
    MOV AL, 00h
    OUT OUT_ALARMA, AL
SEG_FIN:
    RET

CORTE_ENERGIA:
    MOV AL, 02h
    OUT OUT_LUZ, AL
    MOV DX, OFFSET msg_corte
    CALL ACTIVAR_PROTECCION
    RET

EMERGENCIA_STOP:
    MOV DX, OFFSET msg_stop
    CALL ACTIVAR_PROTECCION
    RET

; ======================================================================
; PROCEDIMIENTO: ACTIVAR_PROTECCION (DX = mensaje ASCII)
; ======================================================================
ACTIVAR_PROTECCION:
    MOV AL, 00h
    OUT OUT_MOTOR, AL
    OUT OUT_PUERTA, AL
    MOV AL, 01h
    OUT OUT_FRENO, AL
    OUT OUT_ALARMA, AL
    MOV direccion_act, 00h

    CMP estado_ctrl, 05h
    JE  PROT_YA_ACTIVA
    MOV estado_ctrl, 05h
    MOV AH, 09h
    INT 21h
PROT_YA_ACTIVA:
    RET

; ======================================================================
; PROCEDIMIENTO: LEER_TECLADO_ASCII (INT 21h AH=06h no bloqueante)
; Permite escribir '0'..'4' en la consola para llamar a un piso
; ======================================================================
LEER_TECLADO_ASCII:
    MOV AH, 06h
    MOV DL, 0FFh
    INT 21h
    JZ  TEC_FIN            ; ZF=1 -> sin tecla pendiente

    ; Verificar rango ASCII '0' (30h) .. '4' (34h)
    CMP AL, '0'
    JB  TEC_FIN
    CMP AL, '4'
    JA  TEC_FIN

    ; Conversion ASCII -> numero (0..4)
    SUB AL, '0'
    MOV CL, AL
    MOV BL, 01h
    SHL BL, CL
    OR  solicitudes_pend, BL

    ; Eco en consola: "[CMD] Piso X\n" (numero -> ASCII con ADD DL, '0')
    PUSH AX
    MOV AH, 09h
    MOV DX, OFFSET msg_cmd
    INT 21h
    POP AX
    MOV DL, AL
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    MOV DL, 0Ah
    MOV AH, 02h
    INT 21h
TEC_FIN:
    RET

; ======================================================================
; PROCEDIMIENTO: LEER_ENTRADAS (Puertos 10h, 11h, 12h, 13h, 1Ah)
; ======================================================================
LEER_ENTRADAS:
    ; Acumular botones interiores (10h) y llamadas exteriores (11h, 12h)
    IN  AL, P_CABINA
    OR  solicitudes_pend, AL
    IN  AL, P_SUBIDA
    OR  solicitudes_pend, AL
    IN  AL, P_BAJADA
    OR  solicitudes_pend, AL

    ; Leer sensores de posicion (13h)
    CALL LEER_POSICION_ACTUAL

    ; Ventilador desde puerto de servicio 1Ah bit 2
    IN  AL, P_SERVICIO
    TEST AL, 04h
    JZ  VENT_OFF
    MOV AL, 01h
    OUT OUT_VENT, AL
    RET
VENT_OFF:
    MOV AL, 00h
    OUT OUT_VENT, AL
    RET

; ======================================================================
; PROCEDIMIENTO: LEER_POSICION_ACTUAL (Decodifica puerto 13h)
; ======================================================================
LEER_POSICION_ACTUAL:
    IN  AL, P_SENS_PISO
    MOV ultimo_sensor, AL
    CMP AL, 00h
    JE  POS_ENTRE_PISOS

    TEST AL, 01h
    JNZ POS_P0
    TEST AL, 02h
    JNZ POS_P1
    TEST AL, 04h
    JNZ POS_P2
    TEST AL, 08h
    JNZ POS_P3
    TEST AL, 10h
    JNZ POS_P4
    RET

POS_P0:
    MOV AL, 00h
    JMP POS_GUARDAR
POS_P1:
    MOV AL, 01h
    JMP POS_GUARDAR
POS_P2:
    MOV AL, 02h
    JMP POS_GUARDAR
POS_P3:
    MOV AL, 03h
    JMP POS_GUARDAR
POS_P4:
    MOV AL, 04h
POS_GUARDAR:
    CMP AL, piso_actual
    JE  POS_ENTRE_PISOS
    MOV piso_actual, AL
    ; Actualizar sello de tiempo al confirmar un nuevo piso
    IN  AX, P_RELOJ
    MOV t_ultimo_piso, AX
POS_ENTRE_PISOS:
    RET

; ======================================================================
; PROCEDIMIENTO: VERIFICAR_PESO (Puerto 14h-15h -> 16 bits, limite 450 kg)
; ======================================================================
VERIFICAR_PESO:
    IN  AX, P_PESO
    CMP AX, PESO_MAX
    JA  HAY_SOBRECARGA

    ; Peso dentro del limite
    MOV flag_sobrecarga, 00h
    RET

HAY_SOBRECARGA:
    ; Detener motor, aplicar freno, abrir puertas y activar alarma
    MOV AL, 00h
    OUT OUT_MOTOR, AL
    MOV AL, 01h
    OUT OUT_FRENO, AL
    OUT OUT_ALARMA, AL
    MOV direccion_act, 00h

    ; Mantener puertas abiertas para bajar peso
    IN  AL, P_SEGURIDAD
    TEST AL, 01h
    JNZ OVL_PUERTA_LISTA
    MOV AL, 01h
    OUT OUT_PUERTA, AL
    JMP OVL_MENSAJE
OVL_PUERTA_LISTA:
    MOV AL, 00h
    OUT OUT_PUERTA, AL

OVL_MENSAJE:
    CMP flag_sobrecarga, 01h
    JE  OVL_FIN
    MOV flag_sobrecarga, 01h
    MOV estado_ctrl, 03h
    IN  AX, P_RELOJ
    MOV t_puerta, AX
    MOV AH, 09h
    MOV DX, OFFSET msg_sobrecarga
    INT 21h
OVL_FIN:
    RET

; ======================================================================
; ESTADO 0: REPOSO (Evalua botones de puerta y busca proximo destino)
; ======================================================================
ESTADO_REPOSO:
    MOV AL, 00h
    OUT OUT_MOTOR, AL
    MOV AL, 01h
    OUT OUT_FRENO, AL
    MOV direccion_act, 00h

    ; Boton manual de abrir puerta (1Ah bit 0)
    IN  AL, P_SERVICIO
    TEST AL, 01h
    JNZ REP_ABRIR

    ; Verificar si hay solicitud en el piso actual
    MOV CL, piso_actual
    MOV BL, 01h
    SHL BL, CL
    MOV AL, solicitudes_pend
    TEST AL, BL
    JZ  REP_BUSCAR_OTRO

    ; Atender solicitud en el piso actual
    CALL CONFIRMAR_PISO_ACTUAL
REP_ABRIR:
    IN  AX, P_RELOJ
    MOV t_puerta, AX
    MOV AL, 01h
    OUT OUT_PUERTA, AL
    MOV estado_ctrl, 02h
    RET

REP_BUSCAR_OTRO:
    MOV AL, solicitudes_pend
    CMP AL, 00h
    JE  REP_FIN

    CALL SELECCIONAR_DESTINO
    CMP destino_valido, 00h
    JE  REP_FIN

    ; Verificar sensor de puerta cerrada (16h bit 1) antes de mover (Caso 2)
    IN  AL, P_SEGURIDAD
    TEST AL, 02h
    JNZ REP_ARRANCAR

    ; Puerta no confirmada cerrada -> ordenar cierre primero
    IN  AX, P_RELOJ
    MOV t_puerta, AX
    MOV AL, 02h
    OUT OUT_PUERTA, AL
    MOV estado_ctrl, 04h
    RET

REP_ARRANCAR:
    ; Preparar temporizadores de vigilancia de motor y sensor de piso
    IN  AX, P_RELOJ
    MOV t_ultimo_piso, AX
    MOV t_inicio_motor, AX

    ; Liberar freno y encender motor en direccion adecuada
    MOV AL, 00h
    OUT OUT_FRENO, AL
    MOV AL, piso_destino
    CMP AL, piso_actual
    JA  REP_SUBIR

    MOV direccion_act, 02h
    MOV AL, 02h
    OUT OUT_MOTOR, AL
    MOV estado_ctrl, 01h
    RET

REP_SUBIR:
    MOV direccion_act, 01h
    MOV AL, 01h
    OUT OUT_MOTOR, AL
    MOV estado_ctrl, 01h
REP_FIN:
    RET

; ======================================================================
; PROCEDIMIENTO: SELECCIONAR_DESTINO (Busca solicitud mas cercana)
; ======================================================================
SELECCIONAR_DESTINO:
    MOV destino_valido, 00h
    MOV mejor_dist, 0FFh
    MOV CX, 0005h
    MOV BL, 00h            ; Piso candidato 0..4
    MOV BH, 01h            ; Mascara 1 << BL

SEL_BUCLE:
    MOV AL, solicitudes_pend
    TEST AL, BH
    JZ  SEL_SIGUIENTE

    ; Calcular distancia absoluta |BL - piso_actual|
    MOV AL, BL
    CMP AL, piso_actual
    JAE SEL_DIF_POS
    MOV AL, piso_actual
    SUB AL, BL
    JMP SEL_COMP
SEL_DIF_POS:
    SUB AL, piso_actual
SEL_COMP:
    CMP AL, mejor_dist
    JAE SEL_SIGUIENTE
    MOV mejor_dist, AL
    MOV piso_destino, BL
    MOV destino_valido, 01h

SEL_SIGUIENTE:
    INC BL
    SHL BH, 1
    LOOP SEL_BUCLE
    RET

; ======================================================================
; ESTADO 1: MOVIENDO (Vigila llegada, puerta, motor y sensor de piso)
; ======================================================================
ESTADO_MOVIENDO:
    ; 1) Seguridad: puerta debe seguir confirmada cerrada
    IN  AL, P_SEGURIDAD
    TEST AL, 02h
    JZ  MOV_FALLA_PUERTA

    ; 2) Verificar si el sensor del piso destino se activo (puerto 13h)
    MOV CL, piso_destino
    MOV BL, 01h
    SHL BL, CL
    IN  AL, P_SENS_PISO
    TEST AL, BL
    JNZ MOV_LLEGADA

    ; 3) Verificar fallo de motor (Caso 5: sin movimiento tras T_LIM_MOTOR)
    IN  AL, P_SEGURIDAD
    TEST AL, 40h           ; Bit 6 = deteccion de movimiento
    JNZ MOV_EN_MARCHA
    IN  AX, P_RELOJ
    SUB AX, t_inicio_motor
    CMP AX, T_LIM_MOTOR
    JAE MOV_FALLA_MOTOR
    JMP MOV_VER_LIMITE

MOV_EN_MARCHA:
    IN  AX, P_RELOJ
    MOV t_inicio_motor, AX

MOV_VER_LIMITE:
    ; 4) Verificar final de carrera o timeout sin confirmacion de sensor (Caso 1)
    IN  AL, P_SEGURIDAD
    CMP direccion_act, 01h
    JE  MOV_CHK_SUP
    TEST AL, 20h           ; Limite inferior (PB) sin sensor PB
    JNZ MOV_FALLA_SENSOR
    JMP MOV_CHK_TIMEOUT

MOV_CHK_SUP:
    TEST AL, 10h           ; Limite superior (P4) sin sensor P4
    JNZ MOV_FALLA_SENSOR

MOV_CHK_TIMEOUT:
    IN  AX, P_RELOJ
    SUB AX, t_ultimo_piso
    CMP AX, T_LIM_VIAJE
    JAE MOV_FALLA_SENSOR
    RET

MOV_LLEGADA:
    ; Detener motor y aplicar freno inmediatamente
    MOV AL, 00h
    OUT OUT_MOTOR, AL
    MOV AL, 01h
    OUT OUT_FRENO, AL
    MOV direccion_act, 00h
    MOV AL, piso_destino
    MOV piso_actual, AL

    CALL CONFIRMAR_PISO_ACTUAL

    ; Imprimir llegada en Consola ASCII
    MOV AH, 09h
    MOV DX, OFFSET msg_llegada
    INT 21h
    MOV DL, piso_actual
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    MOV DL, 0Ah
    MOV AH, 02h
    INT 21h

    ; Ordenar apertura de puertas
    IN  AX, P_RELOJ
    MOV t_puerta, AX
    MOV AL, 01h
    OUT OUT_PUERTA, AL
    MOV estado_ctrl, 02h
    RET

MOV_FALLA_PUERTA:
    MOV DX, OFFSET msg_err_puerta
    CALL ACTIVAR_PROTECCION
    RET

MOV_FALLA_MOTOR:
    MOV DX, OFFSET msg_err_motor
    CALL ACTIVAR_PROTECCION
    RET

MOV_FALLA_SENSOR:
    MOV DX, OFFSET msg_err_sensor
    CALL ACTIVAR_PROTECCION
    RET

; ======================================================================
; PROCEDIMIENTO: CONFIRMAR_PISO_ACTUAL (ACK puertos 27h, 28h, 29h)
; ======================================================================
CONFIRMAR_PISO_ACTUAL:
    MOV CL, piso_actual
    MOV AL, 01h
    SHL AL, CL
    OUT OUT_ACK_CAB, AL
    OUT OUT_ACK_UP, AL
    OUT OUT_ACK_DN, AL
    NOT AL
    AND solicitudes_pend, AL
    RET

; ======================================================================
; ESTADO 2: ABRIENDO PUERTAS
; ======================================================================
ESTADO_ABRIENDO:
    MOV AL, 01h
    OUT OUT_PUERTA, AL

    ; Comprobar sensor puerta abierta (16h bit 0)
    IN  AL, P_SEGURIDAD
    TEST AL, 01h
    JNZ ABR_COMPLETA

    ; Timeout si sensor de puerta abierta esta averiado
    IN  AX, P_RELOJ
    SUB AX, t_puerta
    CMP AX, T_LIM_PUERTA
    JAE ABR_FALLA
    RET

ABR_COMPLETA:
    MOV AL, 00h
    OUT OUT_PUERTA, AL
    IN  AX, P_RELOJ
    MOV t_puerta, AX
    MOV estado_ctrl, 03h
    RET

ABR_FALLA:
    MOV DX, OFFSET msg_err_pab
    CALL ACTIVAR_PROTECCION
    RET

; ======================================================================
; ESTADO 3: PUERTA ABIERTA (Temporizador virtual + obstaculos + botones)
; ======================================================================
ESTADO_PUERTA_ABIERTA:
    MOV AL, 00h
    OUT OUT_PUERTA, AL

    ; Si hay obstaculo (16h bit 2) o boton abrir (1Ah bit 0), reiniciar espera
    IN  AL, P_SEGURIDAD
    TEST AL, 04h
    JNZ ABI_REINICIAR
    IN  AL, P_SERVICIO
    TEST AL, 01h
    JNZ ABI_REINICIAR

    ; Boton manual cerrar puerta (1Ah bit 1)
    TEST AL, 02h
    JNZ ABI_CERRAR

    ; Esperar T_PUERTA_ABI ticks del reloj virtual
    IN  AX, P_RELOJ
    SUB AX, t_puerta
    CMP AX, T_PUERTA_ABI
    JAE ABI_CERRAR
    RET

ABI_REINICIAR:
    IN  AX, P_RELOJ
    MOV t_puerta, AX
    RET

ABI_CERRAR:
    IN  AX, P_RELOJ
    MOV t_puerta, AX
    MOV AL, 02h
    OUT OUT_PUERTA, AL
    MOV estado_ctrl, 04h
    RET

; ======================================================================
; ESTADO 4: CERRANDO PUERTAS (Caso 2 y Caso 4)
; ======================================================================
ESTADO_CERRANDO:
    ; Caso 4: Obstaculo o boton abrir -> reabrir inmediatamente
    IN  AL, P_SEGURIDAD
    TEST AL, 04h
    JNZ CER_REABRIR
    IN  AL, P_SERVICIO
    TEST AL, 01h
    JNZ CER_REABRIR

    ; Verificar sensor puerta cerrada (16h bit 1)
    IN  AL, P_SEGURIDAD
    TEST AL, 02h
    JNZ CER_COMPLETA

    ; Caso 2: Timeout de cierre si sensor puerta cerrada esta averiado
    IN  AX, P_RELOJ
    SUB AX, t_puerta
    CMP AX, T_LIM_PUERTA
    JAE CER_FALLA_SENSOR
    RET

CER_REABRIR:
    IN  AX, P_RELOJ
    MOV t_puerta, AX
    MOV AL, 01h
    OUT OUT_PUERTA, AL
    MOV estado_ctrl, 02h
    MOV AH, 09h
    MOV DX, OFFSET msg_obstaculo
    INT 21h
    RET

CER_COMPLETA:
    MOV AL, 00h
    OUT OUT_PUERTA, AL
    MOV estado_ctrl, 00h
    RET

CER_FALLA_SENSOR:
    MOV DX, OFFSET msg_err_puerta
    CALL ACTIVAR_PROTECCION
    RET

; ======================================================================
; ESTADO 5: FALLA / EMERGENCIA (Caso 6 y Caso 7: RESET seguro)
; ======================================================================
ESTADO_FALLA:
    MOV AL, 00h
    OUT OUT_MOTOR, AL
    OUT OUT_PUERTA, AL
    MOV AL, 01h
    OUT OUT_FRENO, AL
    OUT OUT_ALARMA, AL

    ; Esperar pulso de RESET (puerto 17h bit 2)
    IN  AL, P_EMERGENCIA
    TEST AL, 04h
    JZ  FAL_FIN

    ; Verificar condiciones seguras: STOP=0 (b0), PowerOK=1 (b1), Peso<=450
    TEST AL, 01h
    JNZ FAL_BLOQUEADO
    TEST AL, 02h
    JZ  FAL_BLOQUEADO
    IN  AX, P_PESO
    CMP AX, PESO_MAX
    JA  FAL_BLOQUEADO

    ; Recuperacion segura sin teletransportar cabina
    MOV AL, 80h
    OUT OUT_ACK_DN, AL
    MOV AL, 00h
    OUT OUT_ALARMA, AL
    MOV AL, 01h
    OUT OUT_LUZ, AL
    MOV estado_ctrl, 00h
    MOV flag_sobrecarga, 00h
    MOV AH, 09h
    MOV DX, OFFSET msg_reset_ok
    INT 21h
    RET

FAL_BLOQUEADO:
    ; Confirmar pulso de RESET pero permanecer en proteccion
    MOV AL, 80h
    OUT OUT_ACK_DN, AL
    MOV AH, 09h
    MOV DX, OFFSET msg_reset_no
    INT 21h
FAL_FIN:
    RET

; ======================================================================
; PROCEDIMIENTO: ACTUALIZAR_DISPLAY (Puerto 22h)
; ======================================================================
ACTUALIZAR_DISPLAY:
    MOV AL, piso_actual
    AND AL, 0Fh
    MOV BL, direccion_act
    SHL BL, 1
    SHL BL, 1
    SHL BL, 1
    SHL BL, 1
    OR  AL, BL
    CMP estado_ctrl, 05h
    JNE DISP_OVL
    OR  AL, 40h
DISP_OVL:
    CMP flag_sobrecarga, 01h
    JNE DISP_OUT
    OR  AL, 80h
DISP_OUT:
    OUT OUT_DISPLAY, AL
    RET

; ======================================================================
; VARIABLES DEL CONTROLADOR EN MEMORIA (Segmento DS)
; ======================================================================
estado_ctrl      DB 00h   ; 0=Reposo, 1=Mov, 2=Abriendo, 3=Abierta, 4=Cerrando, 5=Falla
piso_actual      DB 02h   ; Ultimo piso confirmado (0=PB .. 4=P4)
piso_destino     DB 02h   ; Piso objetivo seleccionado
direccion_act    DB 00h   ; 0=Detenido, 1=Subiendo, 2=Bajando
solicitudes_pend DB 00h   ; Mascara de pisos pendientes (bits 0..4)
ultimo_sensor    DB 04h   ; Ultima lectura de puerto 13h
destino_valido   DB 00h
mejor_dist       DB 0FFh
flag_sobrecarga  DB 00h
t_puerta         DW 0000h
t_ultimo_piso    DW 0000h
t_inicio_motor   DW 0000h

msg_inicio       DB 'SmartLift 8086 en linea. Escriba 0-4 para llamar piso.', 0Ah, '$'
msg_cmd          DB '[CMD] Solicitud ASCII -> Piso $'
msg_llegada      DB '[OK] Llegada confirmada -> Piso $'
msg_obstaculo    DB '[SEG] Obstaculo detectado: reabriendo puertas.', 0Ah, '$'
msg_sobrecarga   DB '[ALR] SOBRECARGA (>450 kg): movimiento bloqueado.', 0Ah, '$'
msg_stop         DB '[EMG] PARADA DE EMERGENCIA (STOP) activada.', 0Ah, '$'
msg_corte        DB '[EMG] CORTE ELECTRICO detectado.', 0Ah, '$'
msg_err_puerta   DB '[ERR] Sensor de puerta cerrada sin confirmacion.', 0Ah, '$'
msg_err_pab      DB '[ERR] Sensor de puerta abierta sin confirmacion.', 0Ah, '$'
msg_err_motor    DB '[ERR] Fallo de motor: sin progreso detectado.', 0Ah, '$'
msg_err_sensor   DB '[ERR] Sensor de piso sin confirmacion (proteccion).', 0Ah, '$'
msg_reset_ok     DB '[OK] RESET aceptado: sistema restablecido.', 0Ah, '$'
msg_reset_no     DB '[SEG] RESET rechazado: verifique STOP, energia y carga.', 0Ah, '$'
