import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService } from '../core/services/avisos.service';
import { VistaService } from '../core/services/vista.service';
import { codigoCorto } from '../shared/estados';

/** Barra bajo la cabecera: avisa al cliente que tiene pedidos sin pagar y lo lleva a pagarlos. */
@Component({
  selector: 'app-aviso-pago',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './aviso-pago.html',
  styleUrl: './aviso-pago.scss',
})
export class AvisoPago {
  private readonly avisos = inject(AvisosService);
  private readonly vista = inject(VistaService);
  protected readonly codigo = codigoCorto;
  protected readonly lista = this.avisos.porPagar;
  protected readonly visible = computed(() => !this.vista.panel() && this.lista().length > 0);
  protected readonly primero = computed(() => this.lista()[0]);
}