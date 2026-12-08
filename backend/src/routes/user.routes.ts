import { Router } from 'express';
import { ROLES, ROLES_EDITAN_PERFIL_PROPIO } from '../constants/roles.constants';
import * as usuarioController from '../controllers/user.controller';
import { autenticar } from '../middleware/auth.middleware';
import { checkRole } from '../middleware/role.middleware';

// /api/usuarios — todas las rutas requieren sesión (Tarea C3.03).
// Las rutas /me van ANTES que /:id para que "me" no se interprete como un id.
export const usuarioRouter = Router();

usuarioRouter.use(autenticar);

// Perfil propio. Leer: cualquier rol. Editar: todos menos el AUDITOR (matriz_actores.md §3).
usuarioRouter.get('/me', usuarioController.obtenerPerfilPropio);
usuarioRouter.put(
  '/me',
  checkRole(...ROLES_EDITAN_PERFIL_PROPIO),
  usuarioController.actualizarPerfilPropio,
);

// Administración de usuarios y roles: solo ADMINISTRADOR (matriz_actores.md §2.4).
const soloAdministrador = checkRole(ROLES.ADMINISTRADOR);

usuarioRouter.get('/', soloAdministrador, usuarioController.listarUsuarios);
usuarioRouter.post('/', soloAdministrador, usuarioController.crearUsuario);
usuarioRouter.get('/:id', soloAdministrador, usuarioController.obtenerUsuario);
usuarioRouter.put('/:id', soloAdministrador, usuarioController.actualizarUsuario);
usuarioRouter.put('/:id/rol', soloAdministrador, usuarioController.cambiarRoles);
usuarioRouter.patch('/:id/estado', soloAdministrador, usuarioController.cambiarEstado);
