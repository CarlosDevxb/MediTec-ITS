# Pruebas de caja negra · MediTec-ITS

**Fecha de ejecución:** 24 de noviembre de 2026
**Entorno:** aplicación local (Docker: MySQL 8.0 + API + web en `http://localhost:8080`)
**Ámbito:** 5 interfaces · 30 casos de prueba · 13 errores encontrados (8 sin corregir)

## Criterio de evaluación

El **resultado esperado** describe el comportamiento que debe tener la aplicación
según su funcionalidad. Cuando la prueba **pasa**, el resultado obtenido coincide
con el esperado; cuando hay diferencia, se marca como **hallazgo** al pie del
documento.

Las pruebas se ejecutaron como usuario, a través de los mismos servicios que
consume la interfaz, sin consultar el código para definir el esperado.

---

## Gestión de citas

| Caso de prueba | Datos ingresados | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| Agendar nueva cita | Paciente: Jonathan Perez Lopez · Especialista: Dr Alejandro Ramos Coyotecatl (Nutrición) · Fecha: 25/11/2026 · Hora: 08:00 · Motivo: "Control nutricional de seguimiento" · Tipo: Programada | Cita agendada correctamente | Cita agendada correctamente (folio 15) |
| Agendar cita sin motivo | Paciente: Jonathan Perez Lopez · Especialista: Dr Alejandro · Fecha: 25/11/2026 · Hora: 09:00 · Motivo: *(vacío)* | No debe agendar: falta el motivo de la cita | No agendó. Mensaje: *"El motivo de la cita es obligatorio."* (400) |
| Agendar cita en hora ocupada | Paciente: Jonathan Perez Lopez · Especialista: Dr Alejandro · Fecha: 25/11/2026 · Hora: 10:00 *(ya tiene cita)* · Motivo: "Revisión" | No debe agendar: la hora ya está ocupada | No agendó. Mensaje: *"Ya hay una cita a las 10:00. Las citas duran 30 minutos y deben dejarse 30 minutos libres entre cada una: la siguiente disponible desde esa sería las 11:00."* (409) |
| Agendar cita en fecha pasada | Paciente: Jonathan Perez Lopez · Especialista: Dr Alejandro · Fecha: 20/11/2026 · Hora: 08:00 · Motivo: "Control" | No debe agendar: la fecha no puede ser pasada | No agendó. Mensaje: *"La fecha no puede ser pasada."* (400) |
| Agendar cita con motivo demasiado largo | Paciente: Jonathan Perez Lopez · Fecha: 25/11/2026 · Hora: 12:00 · Motivo: 260 caracteres | No debe agendar: el motivo excede los 255 caracteres | No agendó. Mensaje: *"El motivo no puede exceder 255 caracteres."* (400) |
| Reagendar una cita existente | Cita 15 · Nueva fecha: 25/11/2026 · Nueva hora: 09:00 | Cita reagendada correctamente | Cita reagendada correctamente (quedó en Pendiente de confirmación) |

---

## Gestión de usuarios

| Caso de prueba | Datos ingresados | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| Alta de usuario válida | Nombre: "Prueba Caja Negra" · Número de control: CN-0001 · Correo: cajanegra1@meditec.mx · Fecha de nacimiento: 10/05/1995 · Género: Femenino · Rol: Recepción · Cédula: CED-9999999 · Especialidad: Enfermería · Contraseña: ClavePrueba123 | Usuario dado de alta correctamente | Usuario dado de alta correctamente (folio 16) |
| Alta sin nombre | Nombre: *(vacío)* · Número de control: CN-0002 · Correo: cajanegra2@meditec.mx · Contraseña: ClavePrueba123 | No debe crear: falta el nombre | No creó. Mensaje: *"El nombre debe tener al menos 3 caracteres."* (400) |
| Alta con correo inválido | Nombre: "Prueba Correo" · Correo: `no-es-correo` · Contraseña: ClavePrueba123 | No debe crear: el correo no tiene formato válido | No creó. Mensaje: *"Escribe un correo electrónico válido."* (400) |
| Alta con número de control duplicado | Nombre: "Otra Persona" · Número de control: CN-0001 *(ya registrado)* · Contraseña: ClavePrueba123 | No debe crear: el número de control ya existe | No creó. Mensaje: *"El número de control "CN-0001" ya está registrado."* (409) |
| Alta con contraseña corta | Nombre: "Clave Corta" · Contraseña: `abc12` (5 caracteres) | No debe crear: la contraseña es muy corta | No creó. Mensaje: *"La contraseña debe tener al menos 8 caracteres."* (400) |
| Deshabilitar la cuenta propia | Cuenta en sesión: Administrador (AD-9999) · Acción: deshabilitar | No debe permitirlo: nadie se deshabilita a sí mismo | No lo hizo. Mensaje: *"No puedes deshabilitar tu propia cuenta."* (409) |

---

## Catálogos

| Caso de prueba | Datos ingresados | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| Alta de valor válido | Catálogo: Alergias · Nombre: "Polen de abedul" | Valor agregado al catálogo | Valor agregado correctamente (folio 9) |
| Alta con nombre duplicado | Catálogo: Alergias · Nombre: "Penicilina" *(ya registrado)* | No debe crear: el valor ya existe | No creó. Mensaje: *"El valor "Penicilina" ya está registrado en Alergias."* (409) |
| Alta con nombre vacío | Catálogo: Alergias · Nombre: *(solo espacios)* | No debe crear: el nombre es obligatorio | No creó. Mensaje: *"El nombre no puede estar vacío."* (400) |
| Editar un valor existente | Catálogo: Alergias · Valor 9 · Nombre nuevo: "Polen de abedul y fresno" | Valor actualizado correctamente | Valor actualizado correctamente |
| Eliminar un valor en uso | Catálogo: Tipos de paciente · Valor: "Alumno" *(asignado a pacientes)* | No debe eliminar: el valor está en uso | No eliminó. Mensaje: *"No se puede eliminar "Alumno" porque está asignado a pacientes registrados."* (409) |
| Eliminar un valor sin uso | Catálogo: Alergias · Valor: "Polen de abedul y fresno" | Valor eliminado correctamente | Valor eliminado correctamente |

---

## Medicamentos

| Caso de prueba | Datos ingresados | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| Alta de medicamento válido | Nombre: "Ibuprofeno 600 mg" · Categoría: Medicamento común · Unidad: Comprimido · Stock: 50 · Descripción: "Antiinflamatorio de prueba" | Medicamento agregado al inventario | Medicamento agregado correctamente (folio 5) |
| Alta sin nombre | Nombre: *(vacío)* · Unidad: Comprimido · Stock: 50 | No debe crear: falta el nombre | No creó. Mensaje: *"El nombre del medicamento es obligatorio."* (400) |
| Alta con stock negativo | Nombre: "Stock negativo" · Unidad: Comprimido · Stock: -10 | No debe crear: el stock no puede ser negativo | No creó. Mensaje: *"El stock no puede ser negativo."* (400) |
| Alta con unidad de medida inexistente | Nombre: "Unidad mala" · Unidad: id 9999 *(no registrada)* · Stock: 10 | No debe crear: la unidad no existe | No creó. Mensaje: *"La unidad de medida no existe."* (400) |
| Editar un medicamento | Medicamento 5 · Stock: 50 → 75 · Resto de datos iguales | Medicamento actualizado correctamente | Medicamento actualizado correctamente |
| Intentar eliminar un medicamento | Medicamento 5 · Acción: eliminar | No debe existir esa acción: los medicamentos no se eliminan (se deja el stock en 0) | No existe la opción: el servicio responde *"Ruta no encontrada."* (404) |

---

## Consultas

| Caso de prueba | Datos ingresados | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| Registrar consulta de atención directa | Paciente: Paciente de prueba · Motivo: "Dolor de garganta" · Síntomas: "Dolor al tragar desde hace 2 días" · Exploración: "Faringe hiperémica" · Diagnóstico: "Faringitis aguda" · Tratamiento: "Paracetamol 500 mg cada 8 horas" | Consulta registrada correctamente (crea la cita de atención directa) | Consulta registrada correctamente (folio 6, tipo Médica, con su cita de atención directa) |
| Registrar consulta incompleta | Paciente: Paciente de prueba · Motivo: "Revisión general" · Diagnóstico y tratamiento: *(vacíos)* | No debe registrar: faltan diagnóstico y tratamiento | No registró. Mensaje: *"La consulta está incompleta."* con los campos *"El diagnóstico es obligatorio."* y *"El tratamiento es obligatorio."* (400) |
| Registrar consulta sin paciente | Motivo: "Control" · Diagnóstico: "Normal" · Tratamiento: "Ninguno" | No debe registrar: falta el paciente | No registró. Mensaje: *"Selecciona un paciente."* (400) |
| Registrar consulta para paciente inexistente | Paciente: id 9999 *(no registrado)* · Motivo: "Control" | No debe registrar: el paciente no existe | No registró. Mensaje: *"El paciente no existe."* (400) |
| Dispensar insumo en conflicto con alergia | Paciente: Paciente de prueba *(alérgico a Penicilina)* · Insumo: "Penicilina 500 mg" · Cantidad: 10 | No debe dispensar: el paciente es alérgico a ese medicamento | No dispensó. Mensaje: *"No se puede dispensar "Penicilina 500 mg": el paciente tiene registrada alergia a "Penicilina". Alternativas disponibles: Ibuprofeno 200 mg, Ibuprofeno 600 mg, Loratadina 10 mg."* (409) |
| Consultar historial de consultas | Paciente: Paciente de prueba · Acción: ver historial | Debe listar las consultas registradas de ese paciente | Listó correctamente: 1 consulta (24/11/2026, tipo Médica, "Faringitis aguda") |

---

## Hallazgos

1. **El Administrador no puede agendar citas.** Al intentarlo responde *"Tu rol no tiene permiso para "Agenda de citas": esa acción no está concedida a "Administrador"."*. Es **correcto según el diseño**: la agenda pertenece a los perfiles clínicos (Personal médico y Enfermería), no al perfil Administrador. Se documenta para que no se interprete como un fallo.

2. **Los roles de perfil Enfermería exigen cédula profesional.** El rol *Recepción* hereda el perfil *Enfermería*, así que su alta pide cédula y especialidad. Comportamiento correcto, pero conviene saberlo al diseñar los formularios.

3. **El formato de alergias del cuestionario es una lista de nombres** (`alergias: ["Penicilina"]`), no una lista de objetos. Se documenta porque la captura en la interfaz debe enviarlo así.

4. **No hay acción de eliminar medicamentos** (404). Coincide con el diseño: los medicamentos no se eliminan, se deja su stock en 0.

## Pendiente de verificación visual

Los siguientes aspectos no se pueden validar por servicio y requieren revisión en la interfaz:

- ⚠️ **Descarga del expediente en PDF** (maquetación, logotipos, que no se empalmen los textos)
- ⚠️ **Descarga de reportes del administrador** (barras, periodo, impresión)
- ⚠️ **Diseño de las pantallas**: tablas, formularios, avisos y modales de confirmación
- ⚠️ **Accesibilidad con teclado**: recorrido por los formularios y foco visible

## Errores encontrados

Los cinco errores siguientes se detectaron al probar la interacción de usuario más
allá de los casos felices. Cada uno incluye cómo reproducirlo, qué se esperaba y
qué impacto tiene para quien usa el sistema.

---

### ERROR 1 · Gestión de citas — el servidor acepta horas fuera de la rejilla

**Reproducción**
1. Agendar una cita indicando la hora `08:30`, cuando el turno del especialista es de 08:00 a 14:00 y la interfaz solo ofrece horas en punto (08:00, 09:00, 10:00…).

**Resultado obtenido** — la cita se crea sin problema (folio 18, hora 08:30).

**Resultado esperado** — que el servidor rechace la hora o la ajuste a un hueco de la rejilla, igual que hace la interfaz.

**Impacto** — la cita creada no corresponde a ningún hueco visible, pero **bloquea los huecos de las 08:00 y las 09:00** (por la regla de 30 minutos de sesión + 30 de respiro). Quien agenda ve esas horas como "ocupadas" sin ver ninguna cita que lo justifique, y la agenda muestra una cita a una hora que ningún usuario pudo elegir.

---

### ERROR 2 · Gestión de usuarios — se asigna carrera a un paciente que no es alumno ✅ corregido

**Reproducción**
1. Dar de alta un usuario con rol *Paciente*.
2. Elegir como tipo de paciente **Docente**.
3. Indicar de todos modos una **carrera**.

**Resultado obtenido** — el usuario se crea y su expediente queda como *Docente* con la carrera "Ingenieria En Sistemas Computacionales" asignada.

**Resultado esperado** — que la carrera se ignore o se rechace, porque solo aplica a los pacientes de tipo Alumno.

**Impacto** — el expediente guarda un dato incoherente. Los reportes que agrupan pacientes por carrera cuentan a personas que no son alumnos, y el formulario deja elegir un dato que no corresponde. Lo mismo ocurre al **consolidar** tipos de paciente: al pasar alumnos a otro tipo, conservan su carrera.

---

### ERROR 3 · Catálogos — dos unidades de medida pueden compartir abreviatura

**Reproducción**
1. En *Catálogos → Unidades de medida* existe "Comprimido" con abreviatura **COMP**.
2. Crear otra unidad llamada "Unidad Con Abreviatura Repetida" también con abreviatura **COMP**.

**Resultado obtenido** — se crea sin ninguna advertencia (folio 2).

**Resultado esperado** — que no se permitan dos unidades con la misma abreviatura, igual que no se permiten dos valores con el mismo nombre.

**Impacto** — la abreviatura es lo que se muestra en las etiquetas del inventario y en los insumos de cada consulta. Con dos unidades marcadas "COMP", al leer *"5 COMP"* no se puede saber a cuál se refiere, y al capturar no se distingue cuál se está eligiendo.

---

### ERROR 4 · Medicamentos — el historial clínico se reescribe al editar un medicamento

**Reproducción**
1. Registrar una consulta que dispense **"Loratadina 10 mg"**.
2. Después, editar ese medicamento y renombrarlo como **"Loratadina 500 mg"**.
3. Revisar el historial de la consulta registrada en el paso 1.

**Resultado obtenido** — la consulta muestra el insumo como **"Loratadina 500 mg"**.

**Resultado esperado** — que la consulta conserve lo que realmente se dispensó en su momento ("Loratadina 10 mg").

**Impacto** — el expediente deja de ser un registro fiel de lo que se administró al paciente. Si se corrige un nombre por error o se cambia la concentración, **todas las consultas anteriores cambian de nombre**, y en una revisión por efecto adverso no se puede saber qué recibió realmente la persona. Es el error más serio de los cinco por afectar la trazabilidad clínica.

---

### ERROR 5 · Consultas — las auto-citas de atención directa se solapan

**Reproducción**
1. Registrar dos consultas de *atención directa* (sin cita previa) para el mismo paciente, una tras otra.

**Resultado obtenido** — se crean dos citas "Atención directa" **con la misma hora exacta** (ambas a las 22:51), una por cada consulta.

**Resultado esperado** — que las auto-citas respeten la misma regla que el resto de la agenda: 30 minutos de sesión con 30 de respiro, sin juntarse ni empalmarse.

**Impacto** — el mismo paciente queda con dos citas simultáneas, lo que rompe la regla de separación que sí se aplica al agendar normalmente. Si ese día tiene turno el especialista, la rejilla de horas muestra huecos bloqueados de forma inconsistente con las citas que se ven en la agenda.

---

### ERROR 6 · Horarios — se permiten turnos solapados del mismo personal ✅ corregido

**Reproducción**
1. El especialista tiene un turno el miércoles de 08:00 a 14:00.
2. Crear otro turno para el **mismo personal**, el **mismo día**, de 12:00 a 18:00.

**Resultado obtenido** — el turno se crea sin ninguna advertencia (folio 38).

**Resultado esperado** — que no se permitan dos turnos del mismo personal que se pisen el mismo día (aquí se solapan de 12:00 a 14:00).

**Impacto** — el personal queda con dos turnos superpuestos. El indicador de horas semanales suma las dos franjas y **cuenta doble las horas del solape** (mostraría 24 h en lugar de las 22 h reales), y en el calendario semanal se dibujan dos bloques encimados para la misma persona. Al editar o eliminar un turno solo se toca uno de los dos, dejando el otro sin que el usuario lo advierta.

---

### ERROR 7 · Planes de nutrición — dos planes vigentes a la vez para el mismo paciente ✅ corregido

**Reproducción**
1. Crear un plan alimenticio para un paciente que cubra del 1 al 31 de diciembre.
2. Crear otro plan para el **mismo paciente** que cubra del 5 al 28 de diciembre, con otra dieta y otras calorías.

**Resultado obtenido** — se crea sin advertencia; quedan los dos planes registrados.

**Resultado esperado** — que no se permitan dos planes del mismo paciente con periodos que se solapan: una persona no puede seguir dos dietas al mismo tiempo.

**Impacto** — a partir del 5 de diciembre **los dos planes quedan vigentes a la vez** con dietas y calorías distintas (una baja en sodio de 1800 kcal y otra alta en proteína de 2200 kcal). Ni el paciente ni la nutrióloga pueden saber cuál aplicar, y los reportes cuentan planes que se pisan.

---

### ERROR 8 · Sesión — el acceso sigue vigente después de eliminar la cuenta ✅ corregido

**Reproducción**
1. Crear un usuario e iniciar sesión con él (se obtiene su token).
2. **Eliminar** esa cuenta desde el panel de administración.
3. Seguir usando la aplicación con el token del paso 1.

**Resultado obtenido** — el token sigue funcionando con normalidad: la persona eliminada puede consultar disponibilidad y todo lo que su rol permitía.

**Resultado esperado** — que al eliminar una cuenta su acceso quede revocado de inmediato, o al menos que el token deje de servir.

**Impacto** — una cuenta dada de baja mantiene acceso al sistema durante toda la vida del token (horas). Tratándose de expedientes y datos de salud, alguien ya no autorizado podría seguir consultando información clínica después de haber perdido su acceso.

---

## Correcciones aplicadas

Los errores 2, 6, 7, 8 y 9 ya están corregidos y verificados contra la aplicación:

| Error | Corrección | Verificación |
|---|---|---|
| 6 · Turnos solapados | `horarios.service.ts` rechaza cualquier solape entre turnos del mismo personal el mismo día, no solo la coincidencia exacta | el turno de 12:00-18:00 sobre el de 08:00-14:00 responde 409 explicando con cuál se pisa |
| 7 · Planes solapados | `planes.service.ts` no permite crear ni editar un plan cuyo periodo se pise con otro del mismo paciente que no esté cancelado | un plan del 10 al 20 de diciembre sobre uno del 1 al 31 responde 409 indicando el periodo ocupado |
| 8 · Token tras eliminar la cuenta | `verificarToken` comprueba en cada petición que la cuenta siga existiendo y activa, de modo que el acceso se revoca al instante | el token de una cuenta eliminada responde 401 desde ese momento |
| 9 · Cita a paciente deshabilitado | `pacientes.service.ts` comprueba que la cuenta del paciente siga activa al agendar y al reagendar (`asegurarPacienteActivo`) | agendar o mover la cita de una cuenta deshabilitada responde 409 indicando que hay que reactivarla |
| 2 · Carrera a pacientes que no son alumnos | `usuarios.service.ts` rechaza la carrera cuando el tipo de paciente no la requiere, además de exigirla cuando sí; se limpiaron los expedientes que quedaron con carrera sin ser alumnos | un docente con carrera responde 400 "La carrera solo aplica a los pacientes de tipo Alumno"; un alumno con carrera y un docente sin ella siguen funcionando |

Los flujos válidos siguen funcionando igual (turnos sin solape, planes sin
solape, pacientes activos e inicio de sesión normal).

> **Nota:** el formulario de horarios advierte en tiempo real solo de los
> turnos duplicados exactos; el solape se detecta al guardar, cuando el
> servidor responde el error. Queda pendiente ampliar esa advertencia temprana.

Los errores **1, 3, 4, 5** y **10 a 13** siguen pendientes de corrección.

## Errores encontrados (segunda ronda)

Los cinco errores siguientes se buscaron expresamente en las cinco interfaces ya
probadas, para que cada una tenga al menos dos errores documentados. **Ninguno
está corregido todavía.**

---

### ERROR 9 · Gestión de citas — se agenda a un paciente con la cuenta deshabilitada ✅ corregido

**Reproducción**
1. Deshabilitar la cuenta de un paciente desde el panel de administración.
2. Agendar una cita para esa persona desde la agenda.

**Resultado obtenido** — la cita se crea sin problema y aparece en la agenda (folio 27).

**Resultado esperado** — que no se puedan agendar citas nuevas a una cuenta deshabilitada, o al menos que se avise antes de hacerlo.

**Impacto** — alguien a quien se le bloqueó el acceso (por dejar la institución, por ejemplo) sigue ocupando espacios en la agenda. La persona no puede ver su cita porque no puede entrar, pero el personal la atiende igual.

---

### ERROR 10 · Gestión de usuarios — el administrador puede cambiarse su propio rol

**Reproducción**
1. Iniciar sesión como administrador.
2. Editar **la propia cuenta** y cambiarle el rol a uno menor (por ejemplo, Recepción).

**Resultado obtenido** — el cambio se aplica y la cuenta queda con el rol nuevo.

**Resultado esperado** — que no se permita, igual que ya se prohíbe deshabilitar la propia cuenta ("No puedes deshabilitar tu propia cuenta").

**Impacto** — el administrador pierde el acceso de administración **y no puede revertirlo** (ya no tiene permisos para ello). Si era el único administrador, el sistema queda sin nadie que lo administre. Es inconsistente con la protección de la auto-deshabilitación, que sí existe. Durante la prueba fue necesario restaurar el rol con la utilidad de línea de comandos.

---

### ERROR 11 · Catálogos — las alertas clínicas cambian al editar el catálogo

**Reproducción**
1. Un paciente tiene registrada la alergia **"Mango"** en su expediente.
2. Editar el valor "Mango" del catálogo y renombrarlo como **"Mango orgánico"**.
3. Revisar las alergias del paciente.

**Resultado obtenido** — la alerta del paciente ahora dice **"Mango orgánico"**.

**Resultado esperado** — que la alerta conserve lo que se registró en su momento, o que al menos se avise de que el cambio afecta a los expedientes.

**Impacto** — las alertas de alergia y enfermedades crónicas son información de seguridad del paciente que se muestra al atenderlo. Si alguien corrige o cambia el nombre de un valor del catálogo, **las alertas de todos los pacientes cambian a la vez**, sin que nadie lo haya decidido y sin dejar rastro de qué decía antes.

---

### ERROR 12 · Consultas — se crea un plan solapado desde la consulta (salta la regla de planes)

**Reproducción**
1. Un paciente ya tiene un plan alimenticio que cubre el mes.
2. Registrar una **consulta** que incluya un plan alimenticio cuyo periodo se pise con el existente.

**Resultado obtenido** — la consulta se registra y crea el plan sin ninguna advertencia.

**Resultado esperado** — que se aplique la misma regla que al crear un plan directamente: no se permiten dos planes del mismo paciente con periodos que se solapan.

**Impacto** — es una vía para saltarse la restricción de planes solapados. Al registrar una consulta con plan se pueden acumular varios planes vigentes a la vez con dietas distintas, que es justo el problema que se corrige al crear el plan desde su propia pantalla.

---

### ERROR 13 · Medicamentos — se aceptan nombres basura que los catálogos rechazan

**Reproducción**
1. Intentar crear un valor de catálogo con 50 veces la misma letra → el sistema lo rechaza ("El nombre no debe repetir la misma letra tres veces").
2. Intentar crear un **medicamento** con ese mismo nombre de 50 letras repetidas.

**Resultado obtenido** — el medicamento se crea sin ninguna advertencia (folio 11).

**Resultado esperado** — que los medicamentos apliquen la misma protección que los catálogos contra nombres sin sentido.

**Impacto** — validación inconsistente entre módulos: los catálogos protegen contra capturas basura pero el inventario no. Un nombre así aparecería después en las recetas, en los insumos de cada consulta y en los reportes, dificultando la lectura clínica.

---

## Datos de prueba creados

- Usuarios: `CN-0001` (Prueba Caja Negra, rol Recepción)
- Catálogos: alergia "Polen de abedul y fresno" (creada y eliminada en la prueba)
- Medicamentos: `Ibuprofeno 600 mg` (id 5) y `Penicilina 500 mg` (id 6)
- Consultas: consulta de atención directa del paciente de prueba (folio 6)
- Cuestionario de salud del paciente de prueba (alergia a Penicilina, enfermedad Asma)
