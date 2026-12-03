import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';
import pool from '../db/pool';

/** Datos que viajan dentro del token (nunca la contraseña) */
export interface UsuarioToken {
  id: number;
  numeroControl: string;
  nombre: string;
  rol: string;
  /** Perfil base del rol (define panel e identidad clínica) */
  perfil: string;
  /** Acciones concedidas al rol (permisos explícitos, tabla `rol_permisos`) */
  permisos: string[];
  /** Especialidad del personal médico (para enrutar su portal) */
  especialidad?: string;
}

// Amplía Request para exponer el usuario autenticado
declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioToken;
    }
  }
}

/**
 * Middleware de autenticación: exige un JWT válido en
 * `Authorization: Bearer <token>` y deja el usuario en `req.usuario`.
 */
/**
 * Middleware de autenticación: exige un JWT válido en
 * `Authorization: Bearer <token>` y deja el usuario en `req.usuario`.
 *
 * Además de la firma del token, se comprueba que la cuenta **siga existiendo
 * y activa**: un token emitido antes de eliminar o deshabilitar a alguien deja
 * de servir en el momento, no al expirar. Es un dato más por petición, pero en
 * un sistema con expedientes clínicos el acceso tiene que poder revocarse.
 */
export async function verificarToken(req: Request, res: Response, next: NextFunction) {
  const cabecera = req.headers.authorization;
  const token = cabecera?.startsWith('Bearer ') ? cabecera.slice(7) : undefined;

  if (!token) {
    return res.status(401).json({ error: 'No se proporcionó token de autenticación.' });
  }

  let datos: UsuarioToken;
  try {
    datos = jwt.verify(token, ENV.jwt.secreto) as UsuarioToken;
  } catch {
    // No se revela si el token es inválido o expiró (evita filtrar información)
    return res.status(401).json({ error: 'Token inválido o expirado.' });
  }

  try {
    const [filas] = await pool.query(
      'SELECT id_usuarios FROM usuarios WHERE id_usuarios = ? AND estatus = 1 LIMIT 1',
      [datos.id],
    );
    if (!(filas as Array<Record<string, unknown>>)[0]) {
      return res.status(401).json({ error: 'Token inválido o expirado.' });
    }
    req.usuario = datos;
    next();
  } catch (error) {
    next(error);
  }
}
