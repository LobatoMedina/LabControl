import type { RolCodigo } from '@prisma/client';

/**
 * Contenido del JWT (CONVENCIONES §3.2). Se firma en auth.service y se valida con zod en
 * utils/jwt.util al verificarlo. `laboratorios` = IDs de las asignaciones VIGENTES como Encargado
 * (`laboratorios_encargados.fecha_fin IS NULL`, Conflicto 2).
 */
export interface PayloadJwt {
  sub: number;
  roles: RolCodigo[];
  laboratorios: number[];
}

/** Usuario autenticado que el middleware `autenticar` deja en `req.usuario`. */
export interface UsuarioAutenticado {
  id: number;
  roles: RolCodigo[];
  laboratorios: number[];
}
