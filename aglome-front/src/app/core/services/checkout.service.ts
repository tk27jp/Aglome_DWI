import { Injectable, computed, inject, signal } from '@angular/core';
import { DatosEntrega, MetodoPago, TipoEntrega } from '../models/api.models';
import { costoEnvio } from '../../shared/entrega';
import { CarritoService } from './carrito.service';

/** Lo que el cliente va completando entre los pasos de la compra (se pierde al recargar la página). */
@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly carrito = inject(CarritoService);
  readonly tipo = signal<TipoEntrega>('RECOJO');
  /** Datos del paso 2; null mientras no lo haya completado. */
  readonly entrega = signal<DatosEntrega | null>(null);
  readonly metodo = signal<MetodoPago>('TARJETA');

  readonly entregaLista = computed(() => this.entrega() !== null);
  /** Envío que se suma al total según la entrega elegida (0 mientras no haya elegido). */
  readonly envio = computed(() => costoEnvio(this.entrega()?.tipoEntrega));
  /** Lo que realmente paga el cliente: productos más envío. */
  readonly totalFinal = computed(() => this.carrito.total() + this.envio());

  guardarEntrega(datos: DatosEntrega): void {
    this.entrega.set(datos);
    this.tipo.set(datos.tipoEntrega);
  }

  reiniciar(): void {
    this.entrega.set(null);
    this.tipo.set('RECOJO');
    this.metodo.set('TARJETA');
  }
}