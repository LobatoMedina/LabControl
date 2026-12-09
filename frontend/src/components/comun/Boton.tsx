import type { ButtonHTMLAttributes } from 'react';

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: 'primario' | 'secundario' | 'peligro';
}

const CLASES: Record<NonNullable<BotonProps['variante']>, string> = {
  primario: 'btn-primario',
  secundario: 'btn-secundario',
  peligro: 'btn-peligro',
};

/** Botón con las variantes del sistema de diseño. Por defecto es `type="button"`. */
export function Boton({ variante = 'primario', type = 'button', className = '', ...resto }: BotonProps) {
  return <button type={type} className={`${CLASES[variante]} ${className}`} {...resto} />;
}
