import { CurrencyPipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { negocio } from '../../../environments/negocio';
import { ApiError, MetodoPago } from '../../core/models/api.models';
import { AvisosService } from '../../core/services/avisos.service';
import { CarritoService } from '../../core/services/carrito.service';
import { CheckoutService } from '../../core/services/checkout.service';
import { NotificacionService } from '../../core/services/notificacion.service';
import { PasosCompra } from '../../shared/pasos-compra';
import { agruparTarjeta, marcaTarjeta } from '../../shared/pago';
import { ResumenCompra } from '../../shared/resumen-compra';

/** Paso 3 de la compra: método de pago. El cobro es una simulación: los datos de la tarjeta no salen del navegador. */
@Component({
  selector: 'app-checkout-pago',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, PasosCompra, ResumenCompra],
  templateUrl: './checkout-pago.html',
  styleUrl: './checkout-pago.scss',
})
export class CheckoutPago {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly avisos = inject(NotificacionService);
  protected readonly carrito = inject(CarritoService);
  protected readonly checkout = inject(CheckoutService);
  private readonly avisosWeb = inject(AvisosService);

  protected readonly negocio = negocio;
  protected readonly metodo = this.checkout.metodo;
  protected readonly confirmando = signal(false);
  protected readonly error = signal<string | null>(null);

  /** En un envío a otra región el pedido sale pagado; en los demás se puede pagar en mano. */
  protected readonly efectivoPermitido = computed(() => this.checkout.entrega()?.tipoEntrega !== 'AGENCIA');
  protected readonly textoEfectivo = computed(() => (this.checkout.entrega()?.tipoEntrega === 'RECOJO' ? 'Pagar al recoger' : 'Pagar al recibir'));

  protected readonly tarjeta = this.fb.nonNullable.group({ numero: [''], titular: [''], vence: [''], cvv: [''] });
  protected readonly operacion = this.fb.nonNullable.control('');
  protected readonly marca = signal('Tarjeta');

  constructor() {
    effect(() => {
      if (this.confirmando()) return; // al confirmar, el carrito se vacía a propósito
      if (this.carrito.carrito() !== null && this.carrito.vacio()) this.router.navigate(['/carrito']);
      else if (!this.checkout.entregaLista()) this.router.navigate(['/pedido/entrega']);
    });
    effect(() => {
      if (!this.efectivoPermitido() && this.metodo() === 'EFECTIVO') this.metodo.set('TARJETA');
    });
  }

  protected elegir(m: MetodoPago): void {
    this.metodo.set(m);
    this.error.set(null);
  }

  protected escribirNumero(valor: string): void {
    const n = agruparTarjeta(valor);
    this.tarjeta.controls.numero.setValue(n);
    this.marca.set(marcaTarjeta(n));
  }

  protected escribirVence(valor: string): void {
    const d = valor.replace(/\D/g, '').slice(0, 4);
    this.tarjeta.controls.vence.setValue(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
  }

  protected tarjetaDePrueba(): void {
    this.escribirNumero('4242424242424242');
    this.tarjeta.patchValue({ titular: 'CLIENTE DE PRUEBA', vence: '12/30', cvv: '123' });
  }

  protected numeroVisible(): string {
    return this.tarjeta.controls.numero.value || '•••• •••• •••• ••••';
  }

  private validar(): string | null {
    const m = this.metodo();
    if (m === 'TARJETA') {
      const v = this.tarjeta.getRawValue();
      const digitos = v.numero.replace(/\D/g, '');
      if (digitos.length < 13 || digitos.length > 19) return 'El número de tarjeta debe tener entre 13 y 19 dígitos.';
      if (v.titular.trim().length < 3) return 'Escribe el nombre que aparece en la tarjeta.';
      const f = /^(\d{2})\/(\d{2})$/.exec(v.vence);
      if (!f || +f[1] < 1 || +f[1] > 12) return 'La fecha de vencimiento debe ser MM/AA.';
      const hoy = new Date();
      if (2000 + +f[2] < hoy.getFullYear() || (2000 + +f[2] === hoy.getFullYear() && +f[1] < hoy.getMonth() + 1)) return 'La tarjeta está vencida.';
      if (!/^\d{3,4}$/.test(v.cvv)) return 'El CVV tiene 3 o 4 dígitos.';
    }
    if ((m === 'YAPE' || m === 'PLIN') && !/^\d{6,12}$/.test(this.operacion.value.trim())) {
      return `Escribe el número de operación de tu ${m === 'YAPE' ? 'Yape' : 'Plin'} (de 6 a 12 dígitos).`;
    }
    return null;
  }

  protected pagar(): void {
    const problema = this.validar();
    this.error.set(problema);
    const entrega = this.checkout.entrega();
    if (problema || !entrega) return;
    const m = this.metodo();
    // Solo se envía una referencia: el n.º de operación o la tarjeta enmascarada. Nunca el número completo ni el CVV.
    const referencia =
      m === 'TARJETA' ? `${this.marca()} ****${this.tarjeta.controls.numero.value.replace(/\D/g, '').slice(-4)}`
      : m === 'EFECTIVO' || m === 'PENDIENTE' ? undefined
      : this.operacion.value.trim();
    this.confirmando.set(true);
    const datos = m === 'PENDIENTE' ? { ...entrega, pagarDespues: true } : { ...entrega, metodoPago: m, referenciaPago: referencia };
    this.carrito.confirmar(datos).subscribe({
      next: (pedido) => {
        this.avisosWeb.actualizar();
        this.checkout.reiniciar();
        this.router.navigate(['/pedido-confirmado', pedido.id]);
      },
      error: (e: ApiError) => {
        this.confirmando.set(false);
        this.error.set(e.mensaje);
        this.avisos.mostrar(e.mensaje);
        this.carrito.cargar().subscribe({ error: () => undefined });
      },
    });
  }
}