/**
 * Parsea un costo en pesos CLP enteros.
 *
 * Acepta enteros y separadores de miles (punto o coma). Rechaza decimales
 * ambiguos para evitar que "1.5" se convierta silenciosamente en "15".
 */
export function parseCostInput(raw: string): number | null | 'invalid' {
  const value = raw.trim();
  if (!value) return null;

  // Entero simple: "1500"
  if (/^\d+$/.test(value)) return Number(value);

  // Miles con separador consistente: "1.500", "1,500", "1.500.000"
  const match = value.match(/^(\d{1,3})([.,])(\d{3}(?:\2\d{3})*)$/);
  if (match) {
    return Number(value.replace(/[.,]/g, ''));
  }

  return 'invalid';
}

export function formatCostInput(cost: number | null | undefined): string {
  if (cost == null) return '';
  return String(cost);
}
