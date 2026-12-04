import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/models/api.models';
import { CarritoService } from '../../core/services/carrito.service';
import { PasosCompra } from '../../shared/pasos-compra';
import { ResumenCompra } from '../../shared/resumen-compra';

/** Paso 1 de la compra: revisar los productos y las cantidades. */
@Component({
  selector: 'app-carrito',
  imports: [CurrencyPipe, RouterLink, PasosCompra, ResumenCompra],
  templateUrl: './carrito.html',
  styleUrl: './carrito.scss',
})
export class Carrito {
  protected readonly carrito = inject(CarritoService);
  protected readonly error = signal<string | null>(null);

  protected cambiar(itemId: string, cantidad: number): void {
    this.error.set(null);
    if (cantidad < 1) return this.quitar(itemId);
    this.carrito.cambiarCantidad(itemId, cantidad).subscribe({ error: (e: ApiError) => this.error.set(e.mensaje) });
  }

  protected quitar(itemId: string): void {
    this.carrito.quitar(itemId).subscribe({ error: (e: ApiError) => this.error.set(e.mensaje) });
  }
}
