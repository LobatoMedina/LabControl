import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { cambiarRoles } from '../api/usuarios.api';
import { AsignarRolModal } from '../components/usuarios/AsignarRolModal';
import { crearPerfil } from './fabricas';

vi.mock('../api/usuarios.api', () => ({
  cambiarRoles: vi.fn(),
}));

describe('AsignarRolModal', () => {
  it('no envía la petición si el usuario queda sin ningún rol', () => {
    const onGuardado = vi.fn();
    render(
      <AsignarRolModal usuario={crearPerfil({ roles: ['ESTUDIANTE'] })} onGuardado={onGuardado} onCerrar={vi.fn()} />,
    );

    fireEvent.click(screen.getByLabelText('Estudiante'));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar roles' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Debes asignar al menos un rol.');
    expect(cambiarRoles).not.toHaveBeenCalled();
    expect(onGuardado).not.toHaveBeenCalled();
  });

  it('reemplaza el conjunto de roles con los marcados', async () => {
    const actualizado = crearPerfil({ roles: ['ESTUDIANTE', 'DOCENTE'] });
    vi.mocked(cambiarRoles).mockResolvedValueOnce(actualizado);
    const onGuardado = vi.fn();
    render(
      <AsignarRolModal usuario={crearPerfil({ roles: ['ESTUDIANTE'] })} onGuardado={onGuardado} onCerrar={vi.fn()} />,
    );

    fireEvent.click(screen.getByLabelText('Docente'));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar roles' }));

    await waitFor(() => expect(onGuardado).toHaveBeenCalledWith(actualizado));
    expect(cambiarRoles).toHaveBeenCalledWith(1, ['ESTUDIANTE', 'DOCENTE']);
  });
});
