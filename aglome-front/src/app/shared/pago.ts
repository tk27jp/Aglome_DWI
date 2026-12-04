import { EstadoPago, MetodoPago, PagoPedido, TipoEntrega } from '../core/models/api.models';

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  TARJETA: 'Tarjeta',
  YAPE: 'Yape',
  PLIN: 'Plin',
  EFECTIVO: 'Efectivo',
  PENDIENTE: 'Pago pendiente',
};

export const ETIQUETA_PAGO: Record<EstadoPago, string> = {
  POR_VERIFICAR: 'Por verificar',
  PENDIENTE_COBRO: 'Se cobra al entregar',
  PAGADO: 'Pagado',
  PENDIENTE_PAGO: 'Falta pagar',
};

/** Marca de la tarjeta según sus primeros dígitos. */
export function marcaTarjeta(numero: string): string {
  const d = numero.replace(/\D/g, '');
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^3[47]/.test(d)) return 'American Express';
  return 'Tarjeta';
}

/** «1234567890123456» → «1234 5678 9012 3456». */
export function agruparTarjeta(numero: string): string {
  return numero.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
}


/** Qué le explicamos al cliente cuando su pago aún no está confirmado. Null si no hay nada que explicar. */
export function mensajePago(pago: PagoPedido | null | undefined, tipo: TipoEntrega | null | undefined, total: number): string | null {
  if (!pago) return null;
  if (pago.estado === 'PENDIENTE_PAGO') {
    return `Reservamos tu pedido, pero todavía falta el pago de S/ ${total.toFixed(2)}. Págalo desde «Mis pedidos» antes de que venza el plazo para que lo preparemos.`;
  }
  if (pago.estado === 'POR_VERIFICAR') {
    return `Estamos verificando tu pago por ${ETIQUETA_METODO[pago.metodo]}. Te avisaremos cuando lo confirmemos; mientras tanto tu pedido queda reservado.`;
  }
  if (pago.estado === 'PENDIENTE_COBRO') {
    return `Pagarás S/ ${total.toFixed(2)} en efectivo ${tipo === 'RECOJO' ? 'al recoger tu pedido en la tienda' : 'al recibir tu pedido'}.`;
  }
  return null;
}