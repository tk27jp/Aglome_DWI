import{a as t$1,i as o}from"./chunk-27vkd7Rb.js";import{c as R,s as O}from"./chunk-DvAUjsOh.js";import{c as r,p as t$2}from"./main-SVWBPB3V.js";var t=o=>String(o??``).replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]??e);function E(o){return o.pago?.estado===`PAGADO`?`Comprobante de pago`:`Comprobante de compra`}function z(o$1){let e=o$1.entrega,d=E(o$1),l=o$1.detalles.reduce((n,i)=>n+i.subtotal,0),c=o$1.costoEnvio??Math.max(0,o$1.total-l),x=new Date(o$1.fecha).toLocaleString(`es-PE`,{dateStyle:`long`,timeStyle:`short`}),a=(n,i)=>i?`<div class="par"><span>${n}</span><strong>${t(i)}</strong></div>`:``,$=o$1.detalles.map((n,i)=>`<tr><td class="c">${i+1}</td><td>${t(n.productoNombre)}<small>SKU ${t(n.sku)}</small></td><td class="n">${n.cantidad}</td><td class="n">S/ ${n.precioUnitario.toFixed(2)}</td><td class="n">S/ ${n.subtotal.toFixed(2)}</td></tr>`).join(``),y=o$1.pago?t$1[o$1.pago.metodo]:``,p=o$1.pago?.estado?o[o$1.pago.estado]:``,m=r.sedes[0],v=`${location.origin}/logo-aglome.png`,w=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${d} \xB7 ${t(r.nombre)}</title>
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
  <div class="marca"><img src="${v}" alt=""><div><h1>${t(r.nombre)}</h1><p>${t(r.lema)}</p><small>${t(r.razonSocial)} \xB7 ${t(r.ciudad)}</small></div></div>
  <div class="doc"><h2>${d}</h2><p>Pedido N.\xBA ${t$2(o$1.id)}</p><p>${t(x)}</p>${o$1.pago?`<span class="estado ${o$1.pago.estado===`PAGADO`?`ok`:``}">${t(p)}</span>`:``}</div>
</header>
<div class="bloques">
  <section class="bloque"><h3>Cliente</h3>${a(`Nombre`,o$1.clienteNombre)}${a(`Correo`,o$1.clienteEmail)}${a(`Teléfono`,e?.telefonoContacto)}</section>
  <section class="bloque"><h3>Entrega</h3>${a(`Forma`,e?O(e.tipo):``)}${a(`Destino`,e?R(e):``)}${a(`Referencia`,e?.referenciaEntrega)}${a(e?.tipo===`AGENCIA`?`Recoge`:`Recibe`,e?.receptorNombre)}${a(`DNI`,e?.receptorDocumento)}${a(`N.º de guía`,e?.guiaSeguimiento)}</section>
</div>
${o$1.pago?`<section class="bloque" style="margin-bottom:1rem"><h3>Pago</h3>${a(`Método`,y)}${a(`Referencia`,o$1.pago.referencia)}${a(`Estado`,p)}</section>`:``}
<table><thead><tr><th></th><th>Producto</th><th class="n">Cant.</th><th class="n">P. unit.</th><th class="n">Subtotal</th></tr></thead><tbody>${$}</tbody></table>
<div class="totales"><div><span>Productos</span><span>S/ ${l.toFixed(2)}</span></div><div><span>Env\xEDo</span><span>${e?.tipo===`AGENCIA`?`Flete en destino`:c>0?`S/ `+c.toFixed(2):`Gratis`}</span></div><div class="g"><span>Total</span><span>S/ ${o$1.total.toFixed(2)}</span></div></div>
<p class="nota">Gracias por tu compra en ${t(r.nombre)}. ${t(m.direccion)} (${t(m.distrito)}) \xB7 WhatsApp ${t(r.telefono)} \xB7 ${t(r.correo)}<br>Este documento es un comprobante informativo del pedido y no reemplaza a una boleta o factura electr\xF3nica.</p>
<p style="text-align:center"><button onclick="print()">Imprimir</button></p>
</div><script>onload=()=>setTimeout(print,300)<\/script></body></html>`,s=window.open(``,`_blank`);return s?(s.document.write(w),s.document.close(),!0):!1}export{z as n,E as t};