import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Barra de progreso de la compra: Carrito → Entrega → Pago. */
@Component({
  selector: 'app-pasos-compra',
  imports: [RouterLink],
  template: `
    <ol class="pasos" aria-label="Pasos de la compra">
      @for (p of pasos; track p.ruta; let i = $index) {
        <li [class.hecho]="i + 1 < actual()" [class.actual]="i + 1 === actual()">
          @if (i + 1 < actual()) {
            <a [routerLink]="p.ruta"><span class="num">✓</span>{{ p.texto }}</a>
          } @else {
            <span class="paso"><span class="num">{{ i + 1 }}</span>{{ p.texto }}</span>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    @use 'variables' as v;
    .pasos { display: flex; gap: 0.5rem; list-style: none; margin: 0 0 1.5rem; padding: 0; flex-wrap: wrap; }
    li { display: flex; align-items: center; gap: 0.5rem; color: v.$color-texto-suave; font-weight: 600; }
    li + li::before { content: ''; width: 2.5rem; height: 2px; background: v.$color-borde; }
    a, .paso { display: inline-flex; align-items: center; gap: 0.45rem; color: inherit; text-decoration: none; }
    .num { display: inline-grid; place-items: center; width: 1.7rem; height: 1.7rem; border-radius: 50%; background: v.$color-borde; color: v.$color-texto; font-size: 0.85rem; }
    .hecho { color: v.$color-primario; .num { background: v.$color-primario; color: #fff; } &::before { background: v.$color-primario; } }
    .actual { color: v.$color-texto; .num { background: v.$color-primario; color: #fff; box-shadow: 0 0 0 4px rgb(0 73 175 / 20%); } }
  `,
})
export class PasosCompra {
  readonly actual = input.required<1 | 2 | 3>();
  protected readonly pasos = [
    { ruta: '/carrito', texto: 'Carrito' },
    { ruta: '/pedido/entrega', texto: 'Entrega' },
    { ruta: '/pedido/pago', texto: 'Pago' },
  ];
}
