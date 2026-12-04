import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError, Pedido } from '../../core/models/api.models';
import { PedidoService } from '../../core/services/pedido.service';
import { imprimirComprobante, tituloComprobante } from '../../shared/comprobante';
import { codigoCorto } from '../../shared/estados';
import { SeguimientoPedido } from '../../shared/seguimiento-pedido';
import { textoEnvio } from '../../shared/entrega';

/** Pantalla que ve el cliente justo después de confirmar su compra. */
@Component({
  selector: 'app-pedido-confirmado',
  imports: [CurrencyPipe, DatePipe, RouterLink, SeguimientoPedido],
  templateUrl: './pedido-confirmado.html',
  styleUrl: './pedido-confirmado.scss',
})
export class PedidoConfirmado {
  private readonly pedidos = inject(PedidoService);
  readonly id = input.required<string>();

  protected readonly pedido = signal<Pedido | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly codigo = codigoCorto;
  protected readonly tituloComprobante = tituloComprobante;
  protected readonly bloqueado = signal(false);

  
  protected envio(p: Pedido): string {
    return textoEnvio(p.entrega?.tipo, p.costoEnvio ?? 0);
  }

  protected imprimir(p: Pedido): void {
    this.bloqueado.set(!imprimirComprobante(p));
  }

  constructor() {
    effect(() => {
      this.pedidos.obtener(this.id()).subscribe({
        next: (p) => this.pedido.set(p),
        error: (e: ApiError) => this.error.set(e.mensaje),
      });
    });
  }
}