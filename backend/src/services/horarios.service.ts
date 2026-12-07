import type { PoolConnection } from 'mysql2/promise';
import pool from '../db/pool';
import { errorConflicto, errorNoEncontrado, errorValidacion } from '../utils/erroresHttp';
import {
  NOMBRES_DIA,
  type DatosHorarios,
  type DatosHorario,
  type DatosActualizarTurno,
  type DatosEliminarTurno,
} from '../validaciones/horarios.validacion';
import { asegurarPersonalActivo } from './personal.service';
import { reagendarHuerfanas, type PlanReagendamiento } from './citas.service';

/**
 * Capa de datos de los horarios del personal (tabla `horarios`).
 *
 * Reglas de negocio del módulo Operación:
 * - La clínica solo opera de lunes a viernes (días 1 a 5 del esquema).
 * - Un turno **no puede pisarse con otro del mismo personal el mismo día**:
 *   se rechaza con 409 cualquier solape, total o parcial. Distintas personas
 *   pueden compartir el mismo tramo (turnos simultáneos) y una misma persona
 *   puede tener tramos distintos el mismo día (mañana y tarde con descanso),
 *   pero nunca dos que se solapen.
 * - El alta es múltiple: se recibe la lista de días y se crea un turno por día
 *   dentro de una transacción, de modo que o se crean todos o no se crean.
 * - Un **turno completo** (misma persona y rango de horas, varios días) se
 *   edita y se elimina de una sola vez y en una sola transacción: la interfaz
 *   lo presenta como un bloque, no como un turno por día.
 *
 * SQL parametrizado: ningún valor de la petición se interpoliza en la consulta.
 */

export interface Horario {
  id: number;
  personalMedicoId: number;
  /** Nombre de la cuenta (tabla `usuarios`) */
  personal: string;
  especialidad: string;
  /** 1=Lunes … 5=Viernes */
  diaSemana: number;
  /** Formato HH:mm */
  horaInicio: string;
  /** Formato HH:mm */
  horaFin: string;
}

/** SELECT común: trae el turno con el personal al que pertenece */
const COLUMNAS = `
  SELECT h.id_horario                       AS id,
         h.personal_medico_id_personal_medico AS personalMedicoId,
         u.nombre                          AS personal,
         pm.especialidad                   AS especialidad,
         h.dia_semana                      AS diaSemana,
         h.hora_inicio                     AS horaInicio,
         h.hora_fin                        AS horaFin
    FROM horarios h
    JOIN personal_medico pm ON pm.id_personal_medico = h.personal_medico_id_personal_medico
    JOIN usuarios u ON u.id_usuarios = pm.usuarios_id_usuarios`;

/**
 * Normaliza un valor TIME de MySQL al formato HH:mm.
 * mysql2 devuelve TIME como cadena ('08:00:00'), pero se cubre también el caso
 * de Date por si el conector cambia de comportamiento.
 */
function aHora(valor: unknown): string {
  if (valor instanceof Date) {
    return `${String(valor.getHours()).padStart(2, '0')}:${String(valor.getMinutes()).padStart(2, '0')}`;
  }
  return String(valor ?? '').slice(0, 5);
}

/** Convierte una fila de MySQL al modelo de la API */
function aHorario(fila: Record<string, unknown>): Horario {
  return {
    id: Number(fila['id']),
    personalMedicoId: Number(fila['personalMedicoId']),
    personal: String(fila['personal'] ?? ''),
    especialidad: String(fila['especialidad'] ?? ''),
    diaSemana: Number(fila['diaSemana']),
    horaInicio: aHora(fila['horaInicio']),
    horaFin: aHora(fila['horaFin']),
  };
}

/** Lista los turnos (opcionalmente los de una persona), por día y hora */
export async function listarHorarios(
  filtro: { personalMedicoId?: number } = {},
): Promise<Horario[]> {
  const where = filtro.personalMedicoId
    ? ' WHERE h.personal_medico_id_personal_medico = ?'
    : '';
  const parametros = filtro.personalMedicoId ? [filtro.personalMedicoId] : [];
  const [filas] = await pool.query(
    `${COLUMNAS}${where} ORDER BY h.dia_semana ASC, h.hora_inicio ASC, u.nombre ASC`,
    parametros,
  );
  return (filas as Array<Record<string, unknown>>).map(aHorario);
}

/** Busca un turno por id (o null si no existe) */
export async function buscarHorario(id: number): Promise<Horario | null> {
  const [filas] = await pool.query(`${COLUMNAS} WHERE h.id_horario = ? LIMIT 1`, [id]);
  const fila = (filas as Array<Record<string, unknown>>)[0];
  return fila ? aHorario(fila) : null;
}

/**
 * Crea un turno por cada día indicado (alta múltiple).
 * Todos los días se validan antes de escribir y la inserción es transaccional.
 */
export async function crearHorarios(datos: DatosHorarios): Promise<Horario[]> {
  await asegurarPersonalActivo(datos.personalMedicoId);

  // Se valida todo antes de tocar la base: si un día ya tiene ese turno,
  // no se crea ninguno (ni siquiera parcialmente)
  for (const dia of datos.dias) {
    await asegurarTurnoLibre(datos.personalMedicoId, dia, datos.horaInicio, datos.horaFin);
  }

  const conexion = await pool.getConnection();
  const ids: number[] = [];
  try {
    await conexion.beginTransaction();
    for (const dia of datos.dias) {
      const [resultado] = await conexion.query(
        'INSERT INTO horarios (personal_medico_id_personal_medico, dia_semana, hora_inicio, hora_fin) VALUES (?, ?, ?, ?)',
        [datos.personalMedicoId, dia, datos.horaInicio, datos.horaFin],
      );
      ids.push(Number((resultado as { insertId: number }).insertId));
    }
    await conexion.commit();
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }

  // Se devuelven ya con el personal resuelto, como en el resto del módulo
  const creados: Horario[] = [];
  for (const id of ids) {
    const turno = await buscarHorario(id);
    if (turno) creados.push(turno);
  }
  return creados;
}

/** Actualiza un turno existente (personal, día u horas) */
export async function actualizarHorario(id: number, datos: DatosHorario): Promise<Horario> {
  const actual = await buscarHorario(id);
  if (!actual) throw errorNoEncontrado('El turno no existe.');

  await asegurarPersonalActivo(datos.personalMedicoId);
  await asegurarTurnoLibre(
    datos.personalMedicoId,
    datos.diaSemana,
    datos.horaInicio,
    datos.horaFin,
    [id],
  );

  await pool.query(
    'UPDATE horarios SET personal_medico_id_personal_medico = ?, dia_semana = ?, hora_inicio = ?, hora_fin = ? WHERE id_horario = ?',
    [datos.personalMedicoId, datos.diaSemana, datos.horaInicio, datos.horaFin, id],
  );

  const actualizado = await buscarHorario(id);
  if (!actualizado) throw errorNoEncontrado('El turno no existe.');
  return actualizado;
}

/** Elimina un turno del calendario */
export async function eliminarHorario(
  id: number,
  opciones?: { simulacion?: boolean },
): Promise<{ horario: Horario; plan: PlanReagendamiento }> {
  const actual = await buscarHorario(id);
  if (!actual) throw errorNoEncontrado('El turno no existe.');

  const plan = await ejecutarCambioConPlan(
    actual.personalMedicoId,
    async (conexion) => {
      await conexion.query('DELETE FROM horarios WHERE id_horario = ?', [id]);
    },
    opciones,
  );

  return { horario: actual, plan };
}

/**
 * Rechaza los duplicados exactos: mismo personal, mismo día y mismo rango de
 * horas. `excluirIds` evita que un turno se confirme consigo mismo al editarlo.
 */
/**
 * Comprueba que el turno propuesto no se pise con otro del mismo personal el
 * mismo día. Un personal puede tener varios tramos distintos en un día (por
 * ejemplo, mañana y tarde con descanso), pero nunca dos que se solapen.
 */
async function asegurarTurnoLibre(
  personalMedicoId: number,
  diaSemana: number,
  horaInicio: string,
  horaFin: string,
  excluirIds: readonly number[] = [],
): Promise<void> {
  const excluidos = [...excluirIds];
  // Dos tramos se solapan cuando uno empieza antes de que el otro termine y
  // termina después de que el otro empiece
  const [filas] = await pool.query(
    excluidos.length > 0
      ? `SELECT id_horario, hora_inicio, hora_fin FROM horarios
          WHERE personal_medico_id_personal_medico = ? AND dia_semana = ?
            AND hora_inicio < ? AND hora_fin > ?
            AND id_horario NOT IN (?)
          LIMIT 1`
      : `SELECT id_horario, hora_inicio, hora_fin FROM horarios
          WHERE personal_medico_id_personal_medico = ? AND dia_semana = ?
            AND hora_inicio < ? AND hora_fin > ?
          LIMIT 1`,
    excluidos.length > 0
      ? [personalMedicoId, diaSemana, horaFin, horaInicio, excluidos]
      : [personalMedicoId, diaSemana, horaFin, horaInicio],
  );

  const encontrado = (filas as Array<Record<string, unknown>>)[0];
  if (!encontrado) return;

  const diaTexto = NOMBRES_DIA[diaSemana - 1] ?? `día ${diaSemana}`;
  const inicioOtro = aHora(encontrado['hora_inicio']);
  const finOtro = aHora(encontrado['hora_fin']);

  // Si el tramo coincide exactamente, el mensaje aclara que es un duplicado
  const esDuplicado = inicioOtro === horaInicio && finOtro === horaFin;
  throw errorConflicto(
    esDuplicado
      ? `Ese turno ya existe el ${diaTexto.toLowerCase()} de ${horaInicio} a ${horaFin}. Quita ese día o cambia el horario.`
      : `El turno de ${horaInicio} a ${horaFin} se solapa con el que ya existe el ${diaTexto.toLowerCase()} de ${inicioOtro} a ${finOtro}. Quita ese día o ajusta el horario.`,
  );
}

/** Filas de un turno completo (misma persona y rango de horas), por día */
async function buscarTurno(
  personalMedicoId: number,
  horaInicio: string,
  horaFin: string,
): Promise<Horario[]> {
  const [filas] = await pool.query(
    `${COLUMNAS}
      WHERE h.personal_medico_id_personal_medico = ?
        AND h.hora_inicio = ? AND h.hora_fin = ?
      ORDER BY h.dia_semana ASC`,
    [personalMedicoId, horaInicio, horaFin],
  );
  return (filas as Array<Record<string, unknown>>).map(aHorario);
}

/**
 * Reemplaza un turno completo en una sola transacción: se eliminan todos sus
 * días (misma persona y rango de horas) y se crean los nuevos, con horas
 * nuevas si el turno se movió. Así la edición de un bloque es atómica: o se
 * aplica entera o no se aplica nada.
 */
/**
 * Ejecuta un cambio de horario dentro de una transacción y reubica las citas
 * que quedan fuera del horario resultante.
 *
 * Si `simulacion` es verdadero, el cambio se aplica y se revierte: sirve para
 * calcular el plan que se muestra antes de confirmar, y garantiza que el plan
 * sea exactamente lo que haría el cambio real.
 */
async function ejecutarCambioConPlan(
  personalMedicoId: number,
  aplicarCambio: (conexion: PoolConnection) => Promise<void>,
  { simulacion = false }: { simulacion?: boolean } = {},
): Promise<PlanReagendamiento> {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    await aplicarCambio(conexion);
    const plan = await reagendarHuerfanas(conexion, personalMedicoId);
    if (simulacion) await conexion.rollback();
    else await conexion.commit();
    return plan;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
}

export async function actualizarTurno(
  datos: DatosActualizarTurno,
  opciones?: { simulacion?: boolean },
): Promise<{ horarios: Horario[]; plan: PlanReagendamiento }> {
  await asegurarPersonalActivo(datos.personalMedicoId);

  const actuales = await buscarTurno(datos.personalMedicoId, datos.horaInicio, datos.horaFin);
  if (actuales.length === 0) throw errorNoEncontrado('El turno no existe.');

  // Los días del propio turno se excluyen de la validación de duplicados
  const idsExcluidos = actuales.map((turno) => turno.id);
  for (const dia of datos.dias) {
    await asegurarTurnoLibre(
      datos.personalMedicoId,
      dia,
      datos.nuevaHoraInicio,
      datos.nuevaHoraFin,
      idsExcluidos,
    );
  }

  const plan = await ejecutarCambioConPlan(
    datos.personalMedicoId,
    async (conexion) => {
      await conexion.query(
        `DELETE FROM horarios
          WHERE personal_medico_id_personal_medico = ?
            AND hora_inicio = ? AND hora_fin = ?`,
        [datos.personalMedicoId, datos.horaInicio, datos.horaFin],
      );
      for (const dia of datos.dias) {
        await conexion.query(
          'INSERT INTO horarios (personal_medico_id_personal_medico, dia_semana, hora_inicio, hora_fin) VALUES (?, ?, ?, ?)',
          [datos.personalMedicoId, dia, datos.nuevaHoraInicio, datos.nuevaHoraFin],
        );
      }
    },
    opciones,
  );

  return {
    horarios: await buscarTurno(datos.personalMedicoId, datos.nuevaHoraInicio, datos.nuevaHoraFin),
    plan,
  };
}

/**
 * Elimina un turno completo (todos sus días) de una sola vez.
 * Las citas que quedan sin horario se reubican en el primer hueco libre.
 */
export async function eliminarTurno(
  datos: DatosEliminarTurno,
  opciones?: { simulacion?: boolean },
): Promise<{ horarios: Horario[]; plan: PlanReagendamiento }> {
  const actuales = await buscarTurno(datos.personalMedicoId, datos.horaInicio, datos.horaFin);
  if (actuales.length === 0) throw errorNoEncontrado('El turno no existe.');

  const plan = await ejecutarCambioConPlan(
    datos.personalMedicoId,
    async (conexion) => {
      await conexion.query(
        `DELETE FROM horarios
          WHERE personal_medico_id_personal_medico = ?
            AND hora_inicio = ? AND hora_fin = ?`,
        [datos.personalMedicoId, datos.horaInicio, datos.horaFin],
      );
    },
    opciones,
  );

  return { horarios: actuales, plan };
}

/* ============================================================
   SIMULACIÓN · plan de reagendamiento antes de confirmar

   Aplica el cambio y lo revierte, así el plan que se muestra es
   exactamente lo que haría el cambio real (no hay dos versiones
   del cálculo).
   ============================================================ */

/** Operación de horario cuyo efecto sobre las citas se quiere prever */
export type OperacionHorario =
  | ({ operacion: 'eliminarTurno' } & DatosEliminarTurno)
  | ({ operacion: 'actualizarTurno' } & DatosActualizarTurno)
  | { operacion: 'eliminarHorario'; id: number };

export async function simularOperacion(
  operacion: OperacionHorario,
): Promise<PlanReagendamiento> {
  switch (operacion.operacion) {
    case 'eliminarTurno': {
      const { plan } = await eliminarTurno(operacion, { simulacion: true });
      return plan;
    }
    case 'actualizarTurno': {
      const { plan } = await actualizarTurno(operacion, { simulacion: true });
      return plan;
    }
    case 'eliminarHorario': {
      const { plan } = await eliminarHorario(operacion.id, { simulacion: true });
      return plan;
    }
    default:
      throw errorValidacion('Operación de horario no reconocida.');
  }
}
