import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { negocio } from '../../../environments/negocio';
import { ApiError, DatosDespacho, EstadoPedido, Pedido } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { GestionService } from '../../core/services/gestion.service';
import { NotificacionService } from '../../core/services/notificacion.service';
import { AGENCIAS, DEPARTAMENTOS, SEDES_RECOJO, accionEstado, enlaceWhatsApp, mensajeReprogramacion, etiquetaEstado, mensajeAlCliente, resumenDestino, tituloEntrega } from '../../shared/entrega';
import { ETIQUETA_ESTADO, codigoCorto } from '../../shared/estados';
import { ETIQUETA_METODO, ETIQUETA_PAGO } from '../../shared/pago';
import { imprimirComprobante } from '../../shared/comprobante';
import { SeguimientoPedido } from '../../shared/seguimiento-pedido';

@Component({
  selector: 'app-pedidos-gestion',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, SeguimientoPedido],
  templateUrl: './pedidos-gestion.html',
  styleUrl: './pedidos-gestion.scss',
})
export class PedidosGestion {
  private readonly servicio = inject(GestionService);
  private readonly avisos = inject(NotificacionService);
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  protected readonly filtros: { valor: EstadoPedido | ''; texto: string }[] = [
    { valor: '', texto: 'Todos' },
    ...(['CONFIRMADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO', 'CANCELADO'] as EstadoPedido[]).map((e) => ({ valor: e, texto: ETIQUETA_ESTADO[e] })),
  ];
  protected readonly etiqueta = ETIQUETA_ESTADO;
  protected readonly codigo = codigoCorto;
  protected readonly etiquetaPedido = etiquetaEstado;
  protected readonly textoAccion = accionEstado;

  protected readonly filtro = signal<EstadoPedido | ''>('');
  /** Atajo del admin: solo los pedidos con un Yape/Plin/efectivo por verificar. */
  protected readonly soloPorVerificar = signal(false);
  protected readonly pedidos = signal<Pedido[] | null>(null);
  private readonly activos = computed(() => (this.pedidos() ?? []).filter((p) => p.estado !== 'CANCELADO'));
  protected readonly porVerificar = computed(() => this.activos().filter((p) => p.pago?.estado === 'POR_VERIFICAR').length);
  protected readonly porPreparar = computed(() => (this.pedidos() ?? []).filter((p) => p.estado === 'CONFIRMADO').length);
  protected readonly porDespachar = computed(() => (this.pedidos() ?? []).filter((p) => p.estado === 'EN_PREPARACION').length);
  /** Cantidad de pedidos por estado para los filtros. */
  protected readonly conteo = computed(() => {
    const c: Record<string, number> = { '': (this.pedidos() ?? []).length };
    for (const p of this.pedidos() ?? []) c[p.estado] = (c[p.estado] ?? 0) + 1;
    return c;
  });
  protected readonly error = signal<string | null>(null);
  /** Texto de la búsqueda: código del pedido, cliente, teléfono, guía, fecha (dd/mm/aaaa), producto o SKU. */
  protected readonly texto = signal('');
  protected readonly visibles = computed(() => {
    const q = this.texto().trim().toLowerCase().replace('#', '');
    let lista = this.pedidos() ?? [];
    const estado = this.filtro();
    if (estado) lista = lista.filter((p) => p.estado === estado);
    if (this.soloPorVerificar()) lista = lista.filter((p) => p.estado !== 'CANCELADO' && p.pago?.estado === 'POR_VERIFICAR');
    if (!q) return lista;
    return lista.filter((p) => {
      const f = new Date(p.fecha);
      const fecha = `${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')}/${f.getFullYear()}`;
      return codigoCorto(p.id).toLowerCase().includes(q) || fecha.includes(q) || (p.clienteNombre ?? '').toLowerCase().includes(q) || (p.clienteEmail ?? '').toLowerCase().includes(q) || (p.entrega?.guiaSeguimiento ?? '').toLowerCase().includes(q) || (p.entrega?.telefonoContacto ?? '').includes(q) || p.detalles.some((d) => d.productoNombre.toLowerCase().includes(q) || d.sku.toLowerCase().includes(q));
    });
  });
  protected readonly abierto = signal<string | null>(null);
  protected readonly cambiando = signal<string | null>(null);
  /** Pedido cuya cancelación espera una segunda confirmación. */
  protected readonly porCancelar = signal<string | null>(null);

  constructor() {
    this.cargar();
  }

  protected elegirFiltro(valor: EstadoPedido | ''): void {
    this.filtro.set(valor);
    this.soloPorVerificar.set(false);
  }

  /** Atajo de los contadores: filtra por estado y/o por pagos pendientes de verificar. */
  protected atajo(estado: EstadoPedido | '', porVerificar = false): void {
    this.filtro.set(estado);
    this.soloPorVerificar.set(porVerificar);
  }

  protected cargar(): void {
    this.pedidos.set(null);
    this.error.set(null);
    this.servicio.pedidos().subscribe({
      next: (lista) => this.pedidos.set(lista),
      error: (e: ApiError) => this.error.set(e.mensaje),
    });
  }

  protected alternar(id: string): void {
    this.abierto.update((a) => (a === id ? null : id));
    this.porCancelar.set(null);
  }

  /** Formulario de despacho: se abre al enviar o entregar un pedido. */
  protected readonly despachando = signal<{ id: string; estado: EstadoPedido } | null>(null);
  protected readonly errorDespacho = signal<string | null>(null);
  protected readonly despacho = this.fb.nonNullable.group({ motorizado: [''], motorizadoTelefono: [''], guiaSeguimiento: [''], receptorNombre: [''], nota: [''] });

  protected readonly metodos = ETIQUETA_METODO;
  protected readonly estadosPago = ETIQUETA_PAGO;
  protected readonly destino = resumenDestino;
  protected readonly tituloEntrega = tituloEntrega;

  protected mover(p: Pedido, estado: EstadoPedido): void {
    if (estado === 'CANCELADO' && this.porCancelar() !== p.id) {
      this.porCancelar.set(p.id);
      return;
    }
    this.porCancelar.set(null);
    // Pasar a preparación exige la lista de armado: cada producto debe estar listo.
    if (estado === 'EN_PREPARACION') {
      this.armados.set(new Set());
      this.errorDespacho.set(null);
      this.despachando.set(null);
      this.armando.set({ id: p.id, estado });
      return;
    }
    // Enviar y entregar piden datos (motorizado, guía, quién recibe): se llenan antes de guardar.
    if (estado === 'ENVIADO' || estado === 'ENTREGADO') {
      this.despacho.reset({ receptorNombre: estado === 'ENTREGADO' ? (p.entrega?.receptorNombre ?? p.clienteNombre ?? '') : '' });
      this.errorDespacho.set(null);
      this.armando.set(null);
      this.despachando.set({ id: p.id, estado });
      return;
    }
    this.guardarEstado(p, estado);
  }

  /** Lista de armado: SKU ya marcados como listos del pedido que se está preparando. */
  protected readonly armando = signal<{ id: string; estado: EstadoPedido } | null>(null);

  
  // ── pausar, modificar y eliminar (el admin puede detener o corregir un pedido) ──
  protected readonly esAdmin = computed(() => this.auth.tieneRol('ADMIN'));
  protected readonly sedes = SEDES_RECOJO;
  protected readonly agencias = AGENCIAS;
  protected readonly departamentos = DEPARTAMENTOS;
  protected readonly pausando = signal<string | null>(null);
  protected readonly motivo = this.fb.nonNullable.control('');
  protected readonly editando = signal<string | null>(null);
  protected readonly errorEdicion = signal<string | null>(null);
  protected readonly edicion = this.fb.nonNullable.group({
    receptorNombre: [''], telefonoContacto: [''], receptorDocumento: [''], sedeRecojo: [''],
    direccionEntrega: [''], referenciaEntrega: [''], departamentoEntrega: [''], provinciaEntrega: [''], distritoEntrega: [''],
    agencia: [''], agenciaSucursal: [''], notaCliente: [''],
  });
  protected readonly porEliminar = signal<string | null>(null);

  
  /** Fecha acordada de envío o entrega; con motivo cuando hubo un percance. */
  protected readonly programando = signal<string | null>(null);
  protected readonly errorFecha = signal<string | null>(null);
  protected readonly programacion = this.fb.nonNullable.group({ fecha: [''], motivo: [''] });
  /** Hoy en formato AAAA-MM-DD, para no dejar elegir fechas pasadas. */
  protected readonly hoy = new Date().toLocaleDateString('en-CA');

  protected abrirProgramacion(p: Pedido): void {
    this.programacion.reset({ fecha: p.entrega?.fechaProgramada ?? '', motivo: '' });
    this.errorFecha.set(null);
    this.pausando.set(null);
    this.editando.set(null);
    this.programando.set(p.id);
  }

  protected guardarProgramacion(p: Pedido): void {
    const { fecha, motivo } = this.programacion.getRawValue();
    if (!fecha) return void this.errorFecha.set('Elige la fecha.');
    if (fecha < this.hoy) return void this.errorFecha.set('La fecha no puede ser anterior a hoy.');
    this.cambiando.set(p.id);
    this.errorFecha.set(null);
    this.servicio.programarEntrega(p.id, fecha, motivo.trim()).subscribe({
      next: (n) => {
        this.cambiando.set(null);
        this.programando.set(null);
        this.reemplazar(n);
        this.avisos.ok(`Pedido ${codigoCorto(n.id)}: fecha guardada. Avisa al cliente por WhatsApp.`);
      },
      error: (e: ApiError) => {
        this.cambiando.set(null);
        this.errorFecha.set(e.mensaje);
      },
    });
  }

  protected whatsappReprogramacion(p: Pedido): string | null {
    return enlaceWhatsApp(p.entrega?.telefonoContacto, mensajeReprogramacion(p));
  }

  protected enCurso(p: Pedido): boolean {
    return p.estado !== 'ENTREGADO' && p.estado !== 'CANCELADO';
  }

  private reemplazar(nuevo: Pedido): void {
    this.pedidos.update((l) => (l ?? []).map((x) => (x.id === nuevo.id ? nuevo : x)));
  }

  protected abrirPausa(p: Pedido): void {
    this.motivo.reset('');
    this.editando.set(null);
    this.pausando.set(p.id);
  }

  protected confirmarPausa(p: Pedido): void {
    this.cambiando.set(p.id);
    this.servicio.pausarPedido(p.id, this.motivo.value.trim()).subscribe({
      next: (n) => {
        this.cambiando.set(null);
        this.pausando.set(null);
        this.reemplazar(n);
        this.avisos.ok(`Pedido ${codigoCorto(n.id)} en pausa.`);
      },
      error: (e: ApiError) => {
        this.cambiando.set(null);
        this.avisos.mostrar(e.mensaje);
      },
    });
  }

  protected reanudar(p: Pedido): void {
    this.cambiando.set(p.id);
    this.servicio.reanudarPedido(p.id).subscribe({
      next: (n) => {
        this.cambiando.set(null);
        this.reemplazar(n);
        this.avisos.ok(`Pedido ${codigoCorto(n.id)} reanudado.`);
      },
      error: (e: ApiError) => {
        this.cambiando.set(null);
        this.avisos.mostrar(e.mensaje);
      },
    });
  }

  protected abrirEdicion(p: Pedido): void {
    const e = p.entrega;
    if (!e) return;
    this.edicion.reset({
      receptorNombre: e.receptorNombre ?? '', telefonoContacto: e.telefonoContacto ?? '', receptorDocumento: e.receptorDocumento ?? '',
      sedeRecojo: e.sedeRecojo ?? '', direccionEntrega: e.direccionEntrega ?? '', referenciaEntrega: e.referenciaEntrega ?? '',
      departamentoEntrega: e.departamentoEntrega ?? '', provinciaEntrega: e.provinciaEntrega ?? '', distritoEntrega: e.distritoEntrega ?? '',
      agencia: e.agencia ?? '', agenciaSucursal: e.agenciaSucursal ?? '', notaCliente: e.notaCliente ?? '',
    });
    this.errorEdicion.set(null);
    this.pausando.set(null);
    this.editando.set(p.id);
  }

  protected guardarEdicion(p: Pedido): void {
    this.cambiando.set(p.id);
    this.errorEdicion.set(null);
    this.servicio.editarEntrega(p.id, this.edicion.getRawValue()).subscribe({
      next: (n) => {
        this.cambiando.set(null);
        this.editando.set(null);
        this.reemplazar(n);
        this.avisos.ok(`Pedido ${codigoCorto(n.id)}: datos de entrega actualizados.`);
      },
      error: (e: ApiError) => {
        this.cambiando.set(null);
        this.errorEdicion.set(e.mensaje);
      },
    });
  }

  /** El admin puede eliminar cualquier pedido que aún no salió de la tienda (si está activo, primero se cancela). */
  protected puedeEliminar(p: Pedido): boolean {
    return p.estado !== 'ENVIADO' && p.estado !== 'ENTREGADO';
  }

  /** Avisa al cliente, dentro de la web y por correo, que le falta pagar. */
  protected recordarPago(p: Pedido): void {
    this.cambiando.set(p.id);
    this.servicio.recordarPago(p.id).subscribe({
      next: () => {
        this.cambiando.set(null);
        this.avisos.ok(`Pedido ${codigoCorto(p.id)}: le recordamos el pago al cliente.`);
      },
      error: (e: ApiError) => {
        this.cambiando.set(null);
        this.avisos.mostrar(e.mensaje);
      },
    });
  }

  protected eliminar(p: Pedido): void {
    this.cambiando.set(p.id);
    const fallo = (e: ApiError) => {
      this.cambiando.set(null);
      this.porEliminar.set(null);
      this.avisos.mostrar(e.mensaje);
    };
    const borrar = () =>
      this.servicio.eliminarPedido(p.id).subscribe({
        next: () => {
          this.cambiando.set(null);
          this.porEliminar.set(null);
          this.abierto.set(null);
          this.pedidos.update((l) => (l ?? []).filter((x) => x.id !== p.id));
          this.avisos.ok(`Pedido ${codigoCorto(p.id)} eliminado.`);
        },
        error: fallo,
      });
    if (p.estado === 'CANCELADO') borrar();
    else this.servicio.cambiarEstado(p.id, 'CANCELADO').subscribe({ next: borrar, error: fallo });
  }
  protected readonly armados = signal<ReadonlySet<string>>(new Set());
  protected readonly responsable = this.auth.nombre;

  protected marcarArmado(sku: string): void {
    this.armados.update((a) => {
      const n = new Set(a);
      if (n.has(sku)) n.delete(sku);
      else n.add(sku);
      return n;
    });
  }

  protected marcarTodos(p: Pedido): void {
    this.armados.update((a) => (a.size === p.detalles.length ? new Set() : new Set(p.detalles.map((d) => d.sku))));
  }

  protected armadoCompleto(p: Pedido): boolean {
    return p.detalles.every((d) => this.armados().has(d.sku));
  }

  protected cancelarArmado(): void {
    this.armando.set(null);
  }

  protected confirmarArmado(p: Pedido): void {
    if (!this.armadoCompleto(p)) return;
    const quien = this.responsable();
    const nota = `Armado por ${quien || 'el equipo'}: ${p.detalles.length} ${p.detalles.length === 1 ? 'producto verificado' : 'productos verificados'} (${this.unidades(p)} u.).`;
    this.guardarEstado(p, 'EN_PREPARACION', { nota });
  }

  protected comprobante(p: Pedido): void {
    if (!imprimirComprobante(p)) this.avisos.mostrar('Tu navegador bloqueó la ventana. Permite las ventanas emergentes para imprimir.');
  }

  /** Hoja para el almacén: qué sacar, cuánto y con casillas para ir marcando. */
  protected imprimirPreparacion(p: Pedido): void {
    const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
    const e = p.entrega;
    const items = p.detalles.map((d) => `<tr><td class="ck"><span></span></td><td class="n">${d.cantidad}</td><td>${esc(d.productoNombre)}</td><td>${esc(d.sku)}</td></tr>`).join('');
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Hoja de preparación · ${esc(negocio.nombre)}</title>
<style>body{font:14px/1.4 Arial,sans-serif;color:#111;margin:2rem auto;max-width:720px}h1{font-size:22px;margin:0}header{display:flex;justify-content:space-between;border-bottom:3px solid #0049af;padding-bottom:.6rem}header small{display:block;color:#555}
h2{font-size:16px;margin:1.2rem 0 .4rem}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:.45rem .55rem;text-align:left}th{background:#f1f3f7}.n{text-align:right;width:4.5rem;font-weight:bold;font-size:16px}.ck{width:2.5rem;text-align:center}.ck span{display:inline-block;width:16px;height:16px;border:2px solid #111;border-radius:3px}
.firmas{display:flex;gap:3rem;margin-top:3.5rem}.firmas div{flex:1;border-top:1px solid #111;padding-top:.3rem;text-align:center;font-size:12px}@media print{button{display:none}}</style></head><body>
<header><div><h1>Hoja de preparación</h1><small>${esc(negocio.razonSocial)}</small></div><div style="text-align:right"><strong>Pedido #${codigoCorto(p.id)}</strong><small>${esc(p.clienteNombre ?? '')}</small><small>${new Date().toLocaleDateString('es-PE')}</small></div></header>
<h2>Entrega: ${esc(e ? tituloEntrega(e.tipo) : 'Sin datos')}</h2>
<table><thead><tr><th class="ck">✓</th><th class="n">Cant.</th><th>Producto</th><th>Código (SKU)</th></tr></thead><tbody>${items}</tbody></table>
<p>Total de unidades: <strong>${this.unidades(p)}</strong></p>
<div class="firmas"><div>Armado por: ${esc(this.responsable())}</div><div>Revisado por</div></div>
<p><button onclick="print()">Imprimir</button></p><script>onload=()=>setTimeout(print,300)</script></body></html>`;
    const w = window.open('', '_blank');
    if (!w) return void this.avisos.mostrar('Tu navegador bloqueó la ventana. Permite las ventanas emergentes para imprimir.');
    w.document.write(html);
    w.document.close();
  }

  protected cancelarDespacho(): void {
    this.despachando.set(null);
    this.errorDespacho.set(null);
  }

  protected confirmarDespacho(p: Pedido): void {
    const d = this.despachando();
    if (!d) return;
    const v = this.despacho.getRawValue();
    const tipo = p.entrega?.tipo;
    if (d.estado === 'ENVIADO') {
      if (tipo === 'AGENCIA' && !v.guiaSeguimiento.trim()) return this.errorDespacho.set(`Registra el número de guía de ${p.entrega?.agencia ?? 'la agencia'}.`);
      if ((tipo === 'DOMICILIO' || tipo === 'CONTRAENTREGA') && !v.motorizado.trim()) return this.errorDespacho.set('Indica qué motorizado llevará el pedido.');
    }
    const datos: DatosDespacho = {};
    for (const [k, valor] of Object.entries(v)) if (valor.trim()) (datos as Record<string, string>)[k] = valor.trim();
    this.guardarEstado(p, d.estado, datos);
  }

  protected verificarPago(p: Pedido): void {
    this.cambiando.set(p.id);
    this.servicio.verificarPago(p.id).subscribe({
      next: (nuevo) => {
        this.cambiando.set(null);
        this.pedidos.update((l) => (l ?? []).map((x) => (x.id === nuevo.id ? nuevo : x)));
        this.avisos.ok(`Pedido ${codigoCorto(nuevo.id)}: pago confirmado.`);
      },
      error: (e: ApiError) => {
        this.cambiando.set(null);
        this.avisos.mostrar(e.mensaje);
      },
    });
  }

  protected whatsapp(p: Pedido): string | null {
    return enlaceWhatsApp(p.entrega?.telefonoContacto, mensajeAlCliente(p));
  }

  /** Abre una hoja lista para imprimir: guía de despacho (antes de entregar) o constancia de entrega. */
  protected imprimir(p: Pedido, documento: 'despacho' | 'constancia'): void {
    const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
    const e = p.entrega;
    const titulo = documento === 'despacho' ? 'Guía de despacho' : 'Constancia de entrega';
    const fila = (k: string, v: unknown) => (v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : '');
    const items = p.detalles.map((d) => `<tr><td class="n">${d.cantidad}</td><td>${esc(d.productoNombre)}</td><td>${esc(d.sku)}</td><td class="n">S/ ${d.subtotal.toFixed(2)}</td></tr>`).join('');
    const cobrar = p.pago && p.pago.estado !== 'PAGADO' ? `<p class="cobro">Cobrar al entregar: <strong>S/ ${p.total.toFixed(2)}</strong></p>` : p.pago ? '<p class="cobro">Pedido <strong>pagado</strong>: no cobrar.</p>' : '';
    const firmas = documento === 'despacho'
      ? '<div class="firmas"><div>Despachado por</div><div>Recibe conforme (nombre, DNI y firma)</div></div>'
      : `<p>Recibió: <strong>${esc(e?.entregadoA ?? e?.receptorNombre ?? '')}</strong></p><div class="firmas"><div>Entregado por</div><div>Firma y DNI del que recibe</div></div>`;
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo} #${codigoCorto(p.id)}</title>
<style>body{font:14px/1.4 Arial,sans-serif;color:#111;margin:2rem auto;max-width:720px}h1{font-size:22px;margin:0}h2{font-size:16px;margin:1.2rem 0 .4rem}
header{display:flex;justify-content:space-between;border-bottom:3px solid #0049af;padding-bottom:.6rem}header small{display:block;color:#555}
table{width:100%;border-collapse:collapse;margin:.4rem 0}th,td{border:1px solid #bbb;padding:.35rem .5rem;text-align:left}th{width:9rem;background:#f1f3f7}.lista th{width:auto}.n{text-align:right;width:5rem}
.cobro{font-size:16px;margin:.8rem 0}.firmas{display:flex;gap:3rem;margin-top:4rem}.firmas div{flex:1;border-top:1px solid #111;padding-top:.3rem;text-align:center;font-size:12px}
@media print{button{display:none}}</style></head><body>
<header><div><h1>${esc(negocio.razonSocial)}</h1><small>${esc(negocio.ciudad)} · WhatsApp ${esc(negocio.telefono)}</small></div><div style="text-align:right"><strong>${titulo}</strong><small>Pedido #${codigoCorto(p.id)}</small><small>${new Date().toLocaleDateString('es-PE')}</small></div></header>
<h2>Cliente y entrega</h2><table>${fila('Cliente', p.clienteNombre)}${fila('Entrega', e ? tituloEntrega(e.tipo) : 'Sin datos')}${fila('Destino', e ? resumenDestino(e) : '')}${fila('Referencia', e?.referenciaEntrega)}${fila('Recibe', e?.receptorNombre)}${fila('DNI', e?.receptorDocumento)}${fila('Teléfono', e?.telefonoContacto)}${fila('Agencia', e?.agencia)}${fila('N.º de guía', e?.guiaSeguimiento)}${fila('Motorizado', e?.motorizado)}${fila('Pago', p.pago ? ETIQUETA_METODO[p.pago.metodo] + ' · ' + (p.pago.estado ? ETIQUETA_PAGO[p.pago.estado] : '') : '')}${fila('Nota del cliente', e?.notaCliente)}</table>
<h2>Productos</h2><table class="lista"><thead><tr><th class="n">Cant.</th><th>Producto</th><th>SKU</th><th class="n">Subtotal</th></tr></thead><tbody>${items}</tbody></table>
<p style="text-align:right">Total del pedido: <strong>S/ ${p.total.toFixed(2)}</strong></p>${cobrar}${firmas}
<p><button onclick="print()">Imprimir</button></p><script>onload=()=>setTimeout(print,300)</script></body></html>`;
    const w = window.open('', '_blank');
    if (!w) return void this.avisos.mostrar('Tu navegador bloqueó la ventana. Permite las ventanas emergentes para imprimir.');
    w.document.write(html);
    w.document.close();
  }

  private guardarEstado(p: Pedido, estado: EstadoPedido, datos?: DatosDespacho): void {
    this.cambiando.set(p.id);
    this.servicio.cambiarEstado(p.id, estado, datos).subscribe({
      next: (nuevo) => {
        this.cambiando.set(null);
        this.despachando.set(null);
        this.armando.set(null);
        this.pedidos.update((l) => (l ?? []).map((x) => (x.id === nuevo.id ? nuevo : x)));
        this.avisos.ok(`Pedido ${codigoCorto(nuevo.id)}: ${etiquetaEstado(nuevo.estado, nuevo.entrega?.tipo)}.`);
      },
      error: (e: ApiError) => {
        this.cambiando.set(null);
        this.errorDespacho.set(this.despachando() || this.armando() ? e.mensaje : null);
        this.avisos.mostrar(e.mensaje);
      },
    });
  }

  protected unidades(p: Pedido): number {
    return p.detalles.reduce((s, d) => s + d.cantidad, 0);
  }
}