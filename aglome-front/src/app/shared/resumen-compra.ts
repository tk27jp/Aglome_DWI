import { CurrencyPipe } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarritoService } from '../core/services/carrito.service';
import { CheckoutService } from '../core/services/checkout.service';
import { textoEnvio, tituloEntrega } from './entrega';

/** Resumen de la compra que acompaña a los 3 pasos: productos, cantidades, total y lo ya elegido. */
@Component({
  selector: 'app-resumen-compra',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './resumen-compra.html',
  styleUrl: './resumen-compra.scss',
})
export class ResumenCompra {
  protected readonly carrito = inject(CarritoService);
  protected readonly checkout = inject(CheckoutService);
  /** Si es true, muestra la entrega y el pago elegidos. */
  readonly detalle = input(false);

  protected readonly tituloEntrega = tituloEntrega;

  
  protected textoEnvio(): string {
    const e = this.checkout.entrega();
    return e ? textoEnvio(e.tipoEntrega, this.checkout.envio()) : 'Se calcula al elegir la entrega';
  }

  protected destino(): string {
    const e = this.checkout.entrega();
    if (!e) return '';
    if (e.tipoEntrega === 'RECOJO') return `Sede ${e.sedeRecojo ?? ''}`;
    if (e.tipoEntrega === 'AGENCIA') return `${e.agencia} · ${[e.agenciaSucursal, e.provinciaEntrega, e.departamentoEntrega].filter(Boolean).join(', ')}`;
      return [e.direccionEntrega, e.distritoEntrega, e.provinciaEntrega, e.departamentoEntrega].filter(Boolean).join(', ');
  }
}
