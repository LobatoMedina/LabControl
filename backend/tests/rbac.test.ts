/**
 * C3.02 — Control de acceso basado en roles: checkRole, checkRoleEstricto y checkLaboratorio.
 * Se prueban sobre una app Express mínima con rutas de ejemplo (no necesita Prisma).
 */
import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CODIGOS_ROL, ROLES, ROLES_SOLICITANTES } from '../src/constants/roles.constants';
import { autenticar } from '../src/middleware/auth.middleware';
import { manejarErrores } from '../src/middleware/error.middleware';
import { checkLaboratorio, checkRole, checkRoleEstricto } from '../src/middleware/role.middleware';
import { tieneAlcanceLaboratorio } from '../src/utils/rbac.util';
import { bearer, USUARIOS, type UsuarioPrueba } from './helpers/fabricas';

function crearAppPrueba() {
  const app = express();
  const ok = (req: Request, res: Response): void => {
    res.json({ data: { usuario: req.usuario } });
  };

  app.get('/solo-admin', autenticar, checkRole(ROLES.ADMINISTRADOR), ok);
  app.get('/solo-auditor', autenticar, checkRole(ROLES.AUDITOR), ok);
  app.get('/solo-docente', autenticar, checkRole(ROLES.DOCENTE), ok);
  app.get(
    '/admin-o-encargado',
    autenticar,
    checkRole(ROLES.ADMINISTRADOR, ROLES.ENCARGADO_LAB),
    ok,
  );
  app.get(
    '/laboratorios/:laboratorioId/recursos',
    autenticar,
    checkRole(ROLES.ENCARGADO_LAB),
    checkLaboratorio('laboratorioId'),
    ok,
  );
  app.post('/prestamos', autenticar, checkRoleEstricto(...ROLES_SOLICITANTES), ok);
  app.get('/sin-autenticar', checkRole(ROLES.ADMINISTRADOR), ok);
  app.use(manejarErrores);
  return app;
}

const app = crearAppPrueba();

function get(ruta: string, usuario: UsuarioPrueba) {
  return request(app).get(ruta).set('Authorization', bearer(usuario));
}

describe('checkRole', () => {
  it('un Estudiante no puede acceder a una ruta de Administrador (403)', async () => {
    const res = await get('/solo-admin', USUARIOS.estudiante);

    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({
      codigo: 'ROL_INSUFICIENTE',
      mensaje: 'No tiene permisos para realizar esta acción.',
    });
  });

  it('un Administrador puede acceder a rutas de cualquier rol', async () => {
    const rutas = [
      '/solo-admin',
      '/solo-auditor',
      '/solo-docente',
      '/admin-o-encargado',
      '/laboratorios/99/recursos',
    ];

    for (const ruta of rutas) {
      const res = await get(ruta, USUARIOS.administrador);
      expect(res.status, ruta).toBe(200);
    }
  });

  it('admite rutas con varios roles permitidos (Admin y Encargado sí, Docente no)', async () => {
    expect((await get('/admin-o-encargado', USUARIOS.encargadoComputacion)).status).toBe(200);
    expect((await get('/admin-o-encargado', USUARIOS.docente)).status).toBe(403);
    expect((await get('/admin-o-encargado', USUARIOS.auditor)).status).toBe(403);
  });

  it('un usuario con doble rol (Estudiante + Docente) accede con cualquiera de sus roles', async () => {
    const res = await get('/solo-docente', USUARIOS.dobleRol);

    expect(res.status).toBe(200);
    expect(res.body.data.usuario).toEqual({
      id: USUARIOS.dobleRol.id,
      roles: ['ESTUDIANTE', 'DOCENTE'],
      laboratorios: [],
    });
    expect((await get('/solo-admin', USUARIOS.dobleRol)).status).toBe(403);
  });

  it('sin el middleware autenticar previo responde 401', async () => {
    const res = await request(app).get('/sin-autenticar');

    expect(res.status).toBe(401);
    expect(res.body.error.codigo).toBe('TOKEN_REQUERIDO');
  });

  it('exige al menos un rol al definir la ruta', () => {
    expect(() => checkRole()).toThrow('checkRole necesita al menos un rol.');
  });
});

describe('checkLaboratorio (alcance del Encargado, Conflicto 2)', () => {
  it('un Encargado de Laboratorio puede acceder a las rutas de su laboratorio', async () => {
    const res = await get('/laboratorios/1/recursos', USUARIOS.encargadoComputacion);

    expect(res.status).toBe(200);
    expect(res.body.data.usuario.laboratorios).toEqual([1]);
  });

  it('un Encargado no puede acceder a un laboratorio que no tiene asignado (403)', async () => {
    const res = await get('/laboratorios/2/recursos', USUARIOS.encargadoComputacion);

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('LABORATORIO_FUERA_DE_ALCANCE');
    expect((await get('/laboratorios/2/recursos', USUARIOS.encargadoElectronica)).status).toBe(
      200,
    );
  });

  it('otros roles no acceden a rutas de laboratorio aunque indiquen un id (403)', async () => {
    const res = await get('/laboratorios/1/recursos', USUARIOS.soporte);

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
  });

  it('valida que el parámetro sea un entero positivo (400)', async () => {
    const res = await get('/laboratorios/abc/recursos', USUARIOS.encargadoComputacion);

    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('PARAMETRO_INVALIDO');
  });

  it('tieneAlcanceLaboratorio exige el rol ENCARGADO_LAB además del laboratorio', () => {
    expect(tieneAlcanceLaboratorio({ roles: ['DOCENTE'], laboratorios: [1] }, 1)).toBe(false);
    expect(tieneAlcanceLaboratorio({ roles: ['ENCARGADO_LAB'], laboratorios: [1] }, 1)).toBe(true);
    expect(tieneAlcanceLaboratorio({ roles: ['ADMINISTRADOR'], laboratorios: [] }, 7)).toBe(true);
  });
});

describe('checkRoleEstricto (excepción de solicitar préstamo, preparada para E5.01)', () => {
  it('el Administrador NO pasa automáticamente; Estudiante y Docente sí', async () => {
    const admin = await request(app)
      .post('/prestamos')
      .set('Authorization', bearer(USUARIOS.administrador));
    const docente = await request(app)
      .post('/prestamos')
      .set('Authorization', bearer(USUARIOS.docente));

    expect(admin.status).toBe(403);
    expect(docente.status).toBe(200);
  });
});

describe('roles.constants', () => {
  it('ROLES y CODIGOS_ROL contienen exactamente los 6 roles del sistema', () => {
    expect(Object.keys(ROLES).sort()).toEqual([...CODIGOS_ROL].sort());
    for (const codigo of CODIGOS_ROL) {
      expect(ROLES[codigo]).toBe(codigo);
    }
    expect(CODIGOS_ROL).toHaveLength(6);
  });
});
