import { negocio } from '../../environments/negocio';
import { Pedido } from '../core/models/api.models';
import { resumenDestino, tituloEntrega } from './entrega';
import { codigoCorto } from './estados';
import { ETIQUETA_METODO, ETIQUETA_PAGO } from './pago';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

/** «Comprobante de pago» si ya se pagó; «Comprobante de compra» si el pago está pendiente (efectivo, Yape o Plin por verificar). */
export function tituloComprobante(p: Pedido): string {
  return p.pago?.estado === 'PAGADO' ? 'Comprobante de pago' : 'Comprobante de compra';
}

/** Abre una ventana con el comprobante del pedido lista para imprimir o guardar como PDF. Devuelve false si el navegador bloqueó la ventana. */
export function imprimirComprobante(p: Pedido): boolean {
  const e = p.entrega;
  const titulo = tituloComprobante(p);
  const productos = p.detalles.reduce((s, d) => s + d.subtotal, 0);
  const envio = p.costoEnvio ?? Math.max(0, p.total - productos);
  const fecha = new Date(p.fecha).toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short' });
  const par = (k: string, v: unknown) => (v ? `<div class="par"><span>${k}</span><strong>${esc(v)}</strong></div>` : '');
  const items = p.detalles
    .map((d, i) => `<tr><td class="c">${i + 1}</td><td>${esc(d.productoNombre)}<small>SKU ${esc(d.sku)}</small></td><td class="n">${d.cantidad}</td><td class="n">S/ ${d.precioUnitario.toFixed(2)}</td><td class="n">S/ ${d.subtotal.toFixed(2)}</td></tr>`)
    .join('');
  const metodo = p.pago ? ETIQUETA_METODO[p.pago.metodo] : '';
  const estadoPago = p.pago?.estado ? ETIQUETA_PAGO[p.pago.estado] : '';
  const sede = negocio.sedes[0];
  const logo = `${location.origin}/logo-aglome.png`;

  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo} · ${esc(negocio.nombre)}</title>
<style>
*{box-sizing:border-box}body{font:13.5px/1.45 Arial,Helvetica,sans-serif;color:#1b2430;margin:0;padding:2rem}
.hoja{max-width:760px;margin:0 auto}
header{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding-bottom:1rem;border-bottom:3px solid #0049af}
.marca{display:flex;align-items:center;gap:.8rem}.marca img{width:64px;height:64px}
.marca h1{font-size:24px;margin:0;color:#0049af;letter-spacing:.01em}.marca p{margin:.1rem 0 0;color:#566}
.marca small{display:block;color:#566;font-size:12px}
.doc{text-align:right}.doc h2{margin:0;font-size:20px}.doc p{margin:.2rem 0 0;color:#566}
.estado{display:inline-block;margin-top:.4rem;padding:.15rem .6rem;border-radius:999px;font-size:12px;font-weight:bold;background:#fdf0d5;color:#8a5a00}.estado.ok{background:#e1f3e6;color:#1d6b34}
.bloques{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin:1.2rem 0}
.bloque{border:1px solid #d5dae3;border-radius:6px;padding:.7rem .9rem}.bloque h3{margin:0 0 .5rem;font-size:12px;text-transform:none;color:#0049af;letter-spacing:.02em}
.par{display:flex;justify-content:space-between;gap:1rem;padding:.2rem 0;border-top:1px solid #eef0f4}.par:first-of-type{border-top:0}.par span{color:#566}.par strong{text-align:right;font-weight:600}
table{width:100%;border-collapse:collapse}thead th{background:#0049af;color:#fff;text-align:left;padding:.45rem .6rem;font-size:12px}
td{padding:.5rem .6rem;border-bottom:1px solid #e3e6ec;vertical-align:top}td small{display:block;color:#788;font-size:11px}
.n{text-align:right;white-space:nowrap}.c{width:2rem;color:#788}thead th.n{text-align:right}
.totales{margin:.8rem 0 0 auto;width:15rem}.totales div{display:flex;justify-content:space-between;padding:.25rem 0}
.totales .g{margin-top:.3rem;padding-top:.5rem;border-top:2px solid #0049af;font-size:17px;font-weight:bold;color:#0049af}
.nota{margin-top:1.5rem;padding-top:.8rem;border-top:1px solid #d5dae3;color:#566;font-size:11.5px;text-align:center}
button{margin-top:1rem;padding:.6rem 1.2rem;font:inherit;background:#0049af;color:#fff;border:0;border-radius:4px;cursor:pointer}
@media print{body{padding:0}button{display:none}}
</style></head><body><div class="hoja">
<header>
  <div class="marca"><img src="${logo}" alt=""><div><h1>${esc(negocio.nombre)}</h1><p>${esc(negocio.lema)}</p><small>${esc(negocio.razonSocial)} · ${esc(negocio.ciudad)}</small></div></div>
  <div class="doc"><h2>${titulo}</h2><p>Pedido N.º ${codigoCorto(p.id)}</p><p>${esc(fecha)}</p>${p.pago ? `<span class="estado ${p.pago.estado === 'PAGADO' ? 'ok' : ''}">${esc(estadoPago)}</span>` : ''}</div>
</header>
<div class="bloques">
  <section class="bloque"><h3>Cliente</h3>${par('Nombre', p.clienteNombre)}${par('Correo', p.clienteEmail)}${par('Teléfono', e?.telefonoContacto)}</section>
  <section class="bloque"><h3>Entrega</h3>${par('Forma', e ? tituloEntrega(e.tipo) : '')}${par('Destino', e ? resumenDestino(e) : '')}${par('Referencia', e?.referenciaEntrega)}${par(e?.tipo === 'AGENCIA' ? 'Recoge' : 'Recibe', e?.receptorNombre)}${par('DNI', e?.receptorDocumento)}${par('N.º de guía', e?.guiaSeguimiento)}</section>
</div>
${p.pago ? `<section class="bloque" style="margin-bottom:1rem"><h3>Pago</h3>${par('Método', metodo)}${par('Referencia', p.pago.referencia)}${par('Estado', estadoPago)}</section>` : ''}
<table><thead><tr><th></th><th>Producto</th><th class="n">Cant.</th><th class="n">P. unit.</th><th class="n">Subtotal</th></tr></thead><tbody>${items}</tbody></table>
<div class="totales"><div><span>Productos</span><span>S/ ${productos.toFixed(2)}</span></div><div><span>Envío</span><span>${e?.tipo === 'AGENCIA' ? 'Flete en destino' : envio > 0 ? 'S/ ' + envio.toFixed(2) : 'Gratis'}</span></div><div class="g"><span>Total</span><span>S/ ${p.total.toFixed(2)}</span></div></div>
<p class="nota">Gracias por tu compra en ${esc(negocio.nombre)}. ${esc(sede.direccion)} (${esc(sede.distrito)}) · WhatsApp ${esc(negocio.telefono)} · ${esc(negocio.correo)}<br>Este documento es un comprobante informativo del pedido y no reemplaza a una boleta o factura electrónica.</p>
<p style="text-align:center"><button onclick="print()">Imprimir</button></p>
</div><script>onload=()=>setTimeout(print,300)</script></body></html>`;

  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(html);
  w.document.close();
  return true;
}