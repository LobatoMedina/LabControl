/**
 * UniHelp — Controlador de reportes (Tarea F6.01).
 * Sin lógica de negocio: valida la query con los DTOs, llama a reporte.service y responde en JSON
 * (`{ data, meta }`) o como archivo CSV descargable (`?formato=csv`).
 */
import type { Request, Response } from 'express';
import {
  reporteInventarioDto,
  reportePrestamosDto,
  reporteVencidosDto,
} from '../dto/reporte.dto';
import { obtenerUsuarioAutenticado } from '../middleware/auth.middleware';
import * as reporteService from '../services/reporte.service';

/** Envía un CSV como descarga (UTF-8 con BOM; el nombre lleva la fecha del reporte). */
function enviarCsv(res: Response, nombreArchivo: string, contenido: string): void {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(contenido);
}

/** GET /api/reportes/inventario?laboratorioId&categoriaId&estado&incluirBajas&formato&separador */
export async function reporteInventario(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const filtros = reporteInventarioDto.parse(req.query);
  const { filas, meta } = await reporteService.reporteInventario(usuario, filtros);
  if (filtros.formato === 'csv') {
    enviarCsv(
      res,
      reporteService.nombreArchivoReporte('inventario', meta.generadoEn),
      reporteService.inventarioCsv(filas, filtros.separador),
    );
    return;
  }
  res.json({ data: filas, meta });
}

/** GET /api/reportes/prestamos?laboratorioId&estado&desde&hasta&formato&separador */
export async function reportePrestamos(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const filtros = reportePrestamosDto.parse(req.query);
  const { filas, meta } = await reporteService.reportePrestamos(usuario, filtros);
  if (filtros.formato === 'csv') {
    enviarCsv(
      res,
      reporteService.nombreArchivoReporte('prestamos', meta.generadoEn),
      reporteService.prestamosCsv(filas, filtros.separador),
    );
    return;
  }
  res.json({ data: filas, meta });
}

/** GET /api/reportes/vencidos?laboratorioId&desde&hasta&formato&separador */
export async function reporteVencidos(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const filtros = reporteVencidosDto.parse(req.query);
  const { filas, meta } = await reporteService.reporteVencidos(usuario, filtros);
  if (filtros.formato === 'csv') {
    enviarCsv(
      res,
      reporteService.nombreArchivoReporte('vencidos', meta.generadoEn),
      reporteService.vencidosCsv(filas, filtros.separador),
    );
    return;
  }
  res.json({ data: filas, meta });
}
