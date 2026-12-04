import { negocio } from '../../environments/negocio';
import { EntregaPedido, EstadoPedido, Pedido, TipoEntrega } from '../core/models/api.models';
import { ETIQUETA_ESTADO, codigoCorto } from './estados';

export interface OpcionEntrega {
  valor: TipoEntrega;
  titulo: string;
  descripcion: string;
  /** Aviso sobre cuándo se paga y quién asume el transporte. */
  condicion: string;
}

export const OPCIONES_ENTREGA: OpcionEntrega[] = [
  { valor: 'RECOJO', titulo: 'Recojo en tienda', descripcion: 'Pasas por una de nuestras sedes cuando el pedido esté listo.', condicion: 'Sin costo de envío. Pagas al recoger.' },
  { valor: 'CONTRAENTREGA', titulo: 'Contraentrega', descripcion: 'Acordamos un lugar en Chimbote y pagas cuando recibes.', condicion: 'Pagas al recibir. El costo del traslado se coordina por WhatsApp.' },
  { valor: 'DOMICILIO', titulo: 'Entrega a domicilio', descripcion: 'Un motorizado de la tienda lleva tu pedido a tu dirección.', condicion: 'Cobertura en Chimbote y Nuevo Chimbote. El costo se coordina por WhatsApp.' },
  { valor: 'AGENCIA', titulo: 'Envío a otra región', descripcion: 'Despachamos por Shalom, Olva y otras empresas a todo el Perú.', condicion: 'El flete lo paga el cliente en destino. Te enviamos el número de guía.' },
];

export const AGENCIAS = ['Shalom', 'Olva Courier', 'Marvisur', 'Cruz del Sur Cargo', 'Otra empresa'];

export const DEPARTAMENTOS = [
  'Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco',
  'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima', 'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura',
  'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali',
];

export const SEDES_RECOJO: string[] = negocio.sedes.map((s) => `${s.nombre} (${s.distrito})`);

export function tituloEntrega(tipo: TipoEntrega | null | undefined): string {
  return OPCIONES_ENTREGA.find((o) => o.valor === tipo)?.titulo ?? 'Sin definir';
}

/** El nombre del estado depende de cómo se entrega: «Listo para recoger» no tiene sentido en un envío. */
export function etiquetaEstado(estado: EstadoPedido, tipo?: TipoEntrega | null): string {
  if (estado === 'ENVIADO') {
    if (tipo === 'RECOJO') return 'Listo para recoger';
    if (tipo === 'AGENCIA') return 'Enviado por agencia';
    if (tipo === 'DOMICILIO' || tipo === 'CONTRAENTREGA') return 'En camino';
  }
  if (estado === 'ENTREGADO' && tipo === 'RECOJO') return 'Recogido';
  return ETIQUETA_ESTADO[estado];
}

/** Texto del botón del administrador para pasar al estado indicado. */
export function accionEstado(estado: EstadoPedido, tipo?: TipoEntrega | null): string {
  switch (estado) {
    case 'CONFIRMADO': return 'Confirmar';
    case 'EN_PREPARACION': return 'Pasar a preparación';
    case 'ENVIADO':
      return tipo === 'RECOJO' ? 'Avisar: listo para recoger' : tipo === 'AGENCIA' ? 'Despachar por agencia' : tipo ? 'Enviar con motorizado' : 'Marcar como enviado';
    case 'ENTREGADO': return tipo === 'RECOJO' ? 'Registrar recojo' : 'Registrar entrega';
    case 'CANCELADO': return 'Cancelar pedido';
    default: return 'Dejar pendiente';
  }
}

export function resumenDestino(e: EntregaPedido | null | undefined): string {
  if (!e) return 'Sin datos de entrega (pedido anterior)';
  switch (e.tipo) {
    case 'RECOJO': return `Recoge en sede ${e.sedeRecojo ?? ''}`.trim();
    case 'AGENCIA': return `${e.agencia ?? 'Agencia'} · ${[e.agenciaSucursal, e.provinciaEntrega, e.departamentoEntrega].filter(Boolean).join(', ')}`;
    default: return [e.direccionEntrega, e.distritoEntrega, e.provinciaEntrega, e.departamentoEntrega].filter(Boolean).join(', ');
  }
}

/** Número peruano listo para wa.me: solo dígitos y con 51 delante. */
export function telefonoWhatsApp(telefono: string | null | undefined): string | null {
  const d = (telefono ?? '').replace(/\D/g, '');
  if (d.length < 9) return null;
  return d.length === 9 ? '51' + d : d;
}

/** Mensaje que la tienda le envía al cliente según el estado del pedido. */
export function mensajeAlCliente(p: Pedido): string {
  const e = p.entrega;
  const nombre = (p.clienteNombre ?? e?.receptorNombre ?? '').split(' ')[0];
  const cod = codigoCorto(p.id);
  const saludo = `Hola${nombre ? ' ' + nombre : ''}, te escribimos de ${negocio.nombre}.`;
  switch (p.estado) {
    case 'CONFIRMADO': return `${saludo} Recibimos tu pedido #${cod}. Estamos revisando el stock y lo prepararemos pronto.`;
    case 'EN_PREPARACION': return `${saludo} Tu pedido #${cod} ya está en preparación.`;
    case 'ENVIADO':
      if (e?.tipo === 'RECOJO') return `${saludo} Tu pedido #${cod} está listo para recoger en la sede ${e.sedeRecojo}. Te esperamos.`;
      if (e?.tipo === 'AGENCIA') return `${saludo} Tu pedido #${cod} salió por ${e.agencia} hacia ${[e.provinciaEntrega, e.departamentoEntrega].filter(Boolean).join(', ')}. Número de guía: ${e.guiaSeguimiento}. Recógelo en ${e.agenciaSucursal} con tu DNI.`;      return `${saludo} Tu pedido #${cod} va en camino con ${e?.motorizado ?? 'nuestro motorizado'}${e?.motorizadoTelefono ? ' (cel. ' + e.motorizadoTelefono + ')' : ''}. Total a pagar: S/ ${p.total.toFixed(2)}${e?.tipo === 'CONTRAENTREGA' ? ' (pago contraentrega)' : ''}.`;
    case 'ENTREGADO': return `${saludo} Registramos la entrega de tu pedido #${cod}. ¡Gracias por tu compra!`;
    case 'CANCELADO': return `${saludo} Tu pedido #${cod} fue cancelado. Escríbenos si necesitas ayuda.`;
    default: return `${saludo} Sobre tu pedido #${cod}:`;
  }
}

/** Aviso al cliente cuando hubo un percance y la entrega se mueve a otra fecha. */
export function mensajeReprogramacion(p: Pedido): string {
  const e = p.entrega;
  const nombre = (p.clienteNombre ?? e?.receptorNombre ?? '').split(' ')[0];
  const cod = codigoCorto(p.id);
  const fecha = e?.fechaProgramada
    ? new Date(e.fechaProgramada + 'T00:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
    : null;
  const accion = e?.tipo === 'AGENCIA' ? 'el envío' : e?.tipo === 'RECOJO' ? 'el recojo' : 'la entrega';
  return `Hola${nombre ? ' ' + nombre : ''}, te escribimos de ${negocio.nombre}. Tuvimos un inconveniente con tu pedido #${cod}${e?.motivoReprogramacion ? ' (' + e.motivoReprogramacion + ')' : ''}. `
    + (fecha ? `Reprogramamos ${accion} para el ${fecha}. ¿Te parece bien? ` : `Queremos coordinar contigo una nueva fecha para ${accion}. `)
    + 'Si esa fecha no te acomoda, respóndenos por aquí y la ajustamos. Disculpa las molestias.';
}

export function enlaceWhatsApp(telefono: string | null | undefined, texto: string): string | null {
  const n = telefonoWhatsApp(telefono);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : null;
}

/** Tarifa fija de la movilidad de la tienda. Debe coincidir con PedidoService.TARIFA_MOVILIDAD del back. */
export const TARIFA_MOVILIDAD = 10;

/** Envío que se suma al total: recojo y agencia (flete en destino) no suman. */
export function costoEnvio(tipo: TipoEntrega | null | undefined): number {
  return tipo === 'DOMICILIO' || tipo === 'CONTRAENTREGA' ? TARIFA_MOVILIDAD : 0;
}

/** Texto del envío para mostrar junto al total. */
export function textoEnvio(tipo: TipoEntrega | null | undefined, costo: number): string {
  if (tipo === 'AGENCIA') return 'Flete en destino';
  return costo > 0 ? `S/ ${costo.toFixed(2)}` : 'Gratis';
}