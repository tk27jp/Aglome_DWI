// Tipos que reflejan los DTO del back-end (paquete dto de Spring Boot).

export interface Variante {
  id: string;
  sku: string;
  precioVenta: number;
  stock: number;
  activa: boolean;
  atributos: Record<string, string>;
  imagenUrl: string | null;
}

export interface Producto {
  id: string;
  nombre: string;
  descripcion: string | null;
  marca: string | null;
  marcaId: number | null;
  imagenUrl: string | null;
  categoriaId: number | null;
  categoriaNombre: string | null;
  publicado: boolean;
  variantes: Variante[];
  fechaCreacion: string;
}

export interface Pagina<T> {
  contenido: T[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
  primera: boolean;
  ultima: boolean;
}

export interface Categoria {
  id: number;
  nombre: string;
  padreId: number | null;
  activa: boolean;
  imagenUrl: string | null;
}

export interface Marca {
  id: number;
  nombre: string;
  imagenUrl: string | null;
}

export interface OpcionesFiltro {
  categorias: Categoria[];
  marcas: Marca[];
  colores: string[];
  medidas: string[];
  precioMinimo: number | null;
  precioMaximo: number | null;
}

export interface FiltroProducto {
  texto?: string;
  categoriaId?: number;
  marcaId?: number;
  color?: string;
  medida?: string;
  precioMin?: number;
  precioMax?: number;
  disponible?: boolean;
  pagina?: number;
  tamano?: number;
  orden?: 'nombre' | 'marca';
  direccion?: 'asc' | 'desc';
}

/** Error uniforme del back (ApiError). */
export interface ApiError {
  timestamp?: string;
  status: number;
  error?: string;
  mensaje: string;
  path?: string;
  errores?: { campo: string; mensaje: string }[];
}

// ── Sesión, carrito y pedidos ───────────────────────────────────────
export type Rol = 'ADMIN' | 'VENDEDOR' | 'CLIENTE';

export interface AuthResponse {
  token: string;
  nombre: string;
  email: string;
  rol: Rol;
}

export interface Perfil {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
}

export interface CarritoItem {
  id: string;
  varianteId: string;
  productoNombre: string;
  sku: string;
  precioUnitario: number;
  cantidad: number;
  subtotal: number;
}

export interface Carrito {
  id: string;
  items: CarritoItem[];
  total: number;
}

export interface DetallePedido {
  productoNombre: string;
  sku: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export type EstadoPedido = 'PENDIENTE' | 'CONFIRMADO' | 'EN_PREPARACION' | 'ENVIADO' | 'ENTREGADO' | 'CANCELADO';

export type TipoEntrega = 'RECOJO' | 'CONTRAENTREGA' | 'DOMICILIO' | 'AGENCIA';

/** Cómo y a dónde se entrega un pedido, más lo que la tienda registra al despachar. */
export interface EntregaPedido {
  tipo: TipoEntrega;
  /** Fecha acordada de envío o entrega (AAAA-MM-DD). */
  fechaProgramada?: string | null;
  /** Por qué se movió la fecha cuando hubo un percance. */
  motivoReprogramacion?: string | null;
  telefonoContacto: string | null;
  receptorNombre: string | null;
  receptorDocumento: string | null;
  sedeRecojo: string | null;
  direccionEntrega: string | null;
  referenciaEntrega: string | null;
  departamentoEntrega: string | null;
  provinciaEntrega: string | null;
  distritoEntrega: string | null;
  agencia: string | null;
  agenciaSucursal: string | null;
  notaCliente: string | null;
  motorizado: string | null;
  motorizadoTelefono: string | null;
  guiaSeguimiento: string | null;
  entregadoA: string | null;
  fechaEnvio: string | null;
  fechaEntrega: string | null;
}

/** PENDIENTE: el cliente reservó el pedido y paga después. */
export type MetodoPago = 'TARJETA' | 'YAPE' | 'PLIN' | 'EFECTIVO' | 'PENDIENTE';
export type EstadoPago = 'POR_VERIFICAR' | 'PENDIENTE_COBRO' | 'PAGADO' | 'PENDIENTE_PAGO';

export interface PagoPedido {
  metodo: MetodoPago;
  estado: EstadoPago | null;
  /** N.º de operación (Yape/Plin) o tarjeta enmascarada. */
  referencia: string | null;
  fechaPago: string | null;
}

export interface EventoPedido {
  estado: EstadoPedido;
  fecha: string;
  detalle: string | null;
  responsable: string | null;
}

export interface Pedido {
  id: string;
  fecha: string;
  estado: EstadoPedido;
  total: number;
  detalles: DetallePedido[];
  siguientesEstados: EstadoPedido[];
  clienteNombre?: string | null;
  clienteEmail?: string | null;
  /** null en pedidos hechos antes de existir los tipos de entrega. */
  entrega?: EntregaPedido | null;
  historial?: EventoPedido[];
  pago?: PagoPedido | null;
  /** Costo de envío cuando el back lo informe; si falta, el comprobante lo deduce (total − productos). */
  costoEnvio?: number | null;
    /** La tienda detuvo el proceso del pedido; no avanza hasta reanudarlo. */
  enPausa?: boolean;
  motivoPausa?: string | null;
  /** El cliente aún no pagó (eligió «pagar después»). */
  pagoPendiente?: boolean;
  /** Hasta cuándo puede pagar; vencido, el pedido se cancela solo. */
  fechaLimitePago?: string | null;
}

/** Lo que el cliente indica al confirmar la compra. */
export interface DatosEntrega {
  tipoEntrega: TipoEntrega;
  telefonoContacto: string;
  receptorNombre?: string;
  receptorDocumento?: string;
  sedeRecojo?: string;
  direccionEntrega?: string;
  referenciaEntrega?: string;
  departamentoEntrega?: string;
  provinciaEntrega?: string;
  distritoEntrega?: string;
  agencia?: string;
  agenciaSucursal?: string;
  notaCliente?: string;
  metodoPago?: MetodoPago;
  referenciaPago?: string;
  /** Crea el pedido sin pagar; el cliente paga después. */
  pagarDespues?: boolean;
}

/** Lo que la tienda registra al enviar o entregar. */
export interface DatosDespacho {
  motorizado?: string;
  motorizadoTelefono?: string;
  guiaSeguimiento?: string;
  receptorNombre?: string;
  nota?: string;
}

export interface CategoriaArbol {
  id: number;
  nombre: string;
  imagenUrl: string | null;
  hijas: CategoriaArbol[];
}

// ── Panel de gestión (ADMIN y VENDEDOR) ─────────────────────────────
export interface VentaMes {
  mes: string;
  pedidos: number;
  total: number;
}

export interface ProductoMasVendido {
  productoId: string;
  nombre: string;
  unidades: number;
  ingresos: number;
}

export interface StockBajo {
  varianteId: string;
  sku: string;
  producto: string;
  stock: number;
}

export interface ResumenDashboard {
  ingresosTotales: number;
  pedidosValidos: number;
  ticketPromedio: number;
  pedidosPorEstado: Record<string, number>;
  variantesConStockBajo: number;
  ventasPorMes: VentaMes[];
  productosMasVendidos: ProductoMasVendido[];
  stockBajo: StockBajo[];
}

export type TipoMovimiento = 'STOCK_INICIAL' | 'VENTA' | 'CANCELACION' | 'AJUSTE';

export interface MovimientoStock {
  id: string;
  varianteId: string;
  sku: string;
  producto: string;
  tipo: TipoMovimiento;
  cantidad: number;
  stockAnterior: number;
  stockResultante: number;
  motivo: string | null;
  pedidoId: string | null;
  usuario: string | null;
  fecha: string;
}

export interface AjusteStock {
  varianteId: string;
  /** Con signo: positivo entra mercadería, negativo sale. */
  cantidad: number;
  motivo: string;
}

// ── Edición de la tienda (solo ADMIN) ───────────────────────────────
export interface ProductoRequest {
  nombre: string;
  descripcion: string | null;
  marcaId: number | null;
  imagenUrl: string | null;
  categoriaId: number;
  publicado: boolean;
}

export interface VarianteRequest {
  productoBaseId: string;
  sku: string;
  precioVenta: number;
  stock: number;
  imagenUrl: string | null;
  atributos: Record<string, string>;
}

export interface CategoriaRequest {
  nombre: string;
  padreId: number | null;
  imagenUrl: string | null;
}

export interface MarcaRequest {
  nombre: string;
  imagenUrl: string | null;
}

export interface CrearUsuarioRequest {
  nombre: string;
  email: string;
  password: string;
  rol: Rol;
}

export interface VentaCategoria {
  categoria: string;
  unidades: number;
}


/** Datos de entrega que la tienda puede corregir en un pedido que aún no terminó. */
export interface EdicionEntrega {
  telefonoContacto?: string;
  receptorNombre?: string;
  receptorDocumento?: string;
  sedeRecojo?: string;
  direccionEntrega?: string;
  referenciaEntrega?: string;
  distritoEntrega?: string;
  provinciaEntrega?: string;
  departamentoEntrega?: string;
  agencia?: string;
  agenciaSucursal?: string;
  notaCliente?: string;
}


/** Lo que el cliente envía al pagar un pedido que había dejado pendiente. */
export interface PagoPedidoRequest {
  metodoPago: MetodoPago;
  referenciaPago?: string;
}

/** Aviso dentro de la web (la campana). */
export interface AvisoWeb {
  id: number;
  tipo: string;
  titulo: string;
  mensaje: string;
  enlace: string | null;
  leida: boolean;
  fecha: string;
}