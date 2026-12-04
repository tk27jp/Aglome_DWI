import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { EstadoPedido, EventoPedido, Pedido } from '../core/models/api.models';
import { etiquetaEstado, resumenDestino, tituloEntrega } from './entrega';
import { PASOS_PEDIDO, pasoActual } from './estados';
import { ETIQUETA_METODO, ETIQUETA_PAGO, mensajePago } from './pago';

/** Línea de avance, datos de entrega e historial de un pedido. La usan el cliente y la tienda. */
@Component({
  selector: 'app-seguimiento-pedido',
  imports: [DatePipe],
  templateUrl: './seguimiento-pedido.html',
  styleUrl: './seguimiento-pedido.scss',
})
export class SeguimientoPedido {
  readonly pedido = input.required<Pedido>();

  protected readonly tipo = computed(() => this.pedido().entrega?.tipo ?? null);
  protected readonly pasos = computed(() =>
    PASOS_PEDIDO.map((estado) => ({
      estado,
      texto: etiquetaEstado(estado, this.tipo()),
      fecha: this.fechaDe(estado),
    })),
  );
  protected readonly actual = computed(() => pasoActual(this.pedido().estado));
  protected readonly historial = computed(() => [...(this.pedido().historial ?? [])].reverse());
  protected readonly destino = computed(() => resumenDestino(this.pedido().entrega));
  protected readonly titulo = computed(() => tituloEntrega(this.tipo()));

  protected readonly metodos = ETIQUETA_METODO;
  protected readonly estadosPago = ETIQUETA_PAGO;

  protected readonly mensajePago = mensajePago;

  protected etiquetaEvento(e: EventoPedido): string {
    return etiquetaEstado(e.estado, this.tipo());
  }

  private fechaDe(estado: EstadoPedido): string | null {
    const h = this.pedido().historial ?? [];
    return h.find((e) => e.estado === estado)?.fecha ?? null;
  }
}
