import { Router } from 'express';
import { ROLES } from '../constants/roles.constants';
import * as categoriaController from '../controllers/categoria.controller';
import { autenticar } from '../middleware/auth.middleware';
import { checkRole } from '../middleware/role.middleware';

// /api/categorias — todas las rutas requieren sesión (Tarea D4.01).
// Leer: cualquier rol autenticado. Crear, editar y desactivar: solo ADMINISTRADOR.
export const categoriaRouter = Router();

categoriaRouter.use(autenticar);

const soloAdministrador = checkRole(ROLES.ADMINISTRADOR);

categoriaRouter.get('/', categoriaController.listarCategorias);
categoriaRouter.get('/:id', categoriaController.obtenerCategoria);
categoriaRouter.post('/', soloAdministrador, categoriaController.crearCategoria);
categoriaRouter.put('/:id', soloAdministrador, categoriaController.actualizarCategoria);
categoriaRouter.delete('/:id', soloAdministrador, categoriaController.desactivarCategoria);
