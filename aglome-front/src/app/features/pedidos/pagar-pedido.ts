import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { negocio } from '../../../environments/negocio';
import { ApiError, MetodoPago, Pedido } from '../../core/models/api.models';
import { AvisosService } from '../../core/services/avisos.service';
import { NotificacionService } from '../../core/services/notificacion.service';
import { PedidoService } from '../../core/services/pedido.service';
import { resumenDestino, textoEnvio, tituloEntrega } from '../../shared/entrega';
import { codigoCorto } from '../../shared/estados';
import { agruparTarjeta, marcaTarjeta } from '../../shared/pago';

/** Página para pagar un pedido que se dejó «pagar después»: muestra el detalle de lo comprado y el formulario de pago. */
@Component({
  selector: 'app-pagar-pedido',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './pagar-pedido.html',
  styleUrls: ['./checkout-pago.scss', './pagar-pedido.scss'],
})
export class PagarPedido {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly servicio = inject(PedidoService);
  private readonly avisos = inject(NotificacionService);
  private readonly avisosWeb = inject(AvisosService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly negocio = negocio;
  protected readonly codigo = codigoCorto;
  protected readonly pedido = signal<Pedido | null>(null);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly metodo = signal<MetodoPago>('TARJETA');
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly tarjeta = this.fb.nonNullable.group({ numero: [''], titular: [''], vence: [''], cvv: [''] });
  protected readonly operacion = this.fb.nonNullable.control('');
  protected readonly marca = signal('Tarjeta');

  protected readonly efectivoPermitido = computed(() => this.pedido()?.entrega?.tipo !== 'AGENCIA');
  protected readonly textoEfectivo = computed(() => (this.pedido()?.entrega?.tipo === 'RECOJO' ? 'Pagar al recoger' : 'Pagar al recibir'));
  protected readonly envio = (p: Pedido) => textoEnvio(p.entrega?.tipo, p.costoEnvio ?? 0);
  protected readonly titulo = tituloEntrega;
  protected readonly destino = resumenDestino;

  constructor() {
    this.servicio.obtener(this.id).subscribe({
      next: (p) => {
        if (!p.pagoPendiente || p.estado === 'CANCELADO') {
          this.avisos.mostrar(p.estado === 'CANCELADO' ? 'Este pedido está cancelado.' : 'Este pedido ya no tiene un pago pendiente.', 'info');
          this.router.navigate(['/mis-pedidos']);
          return;
        }
        this.pedido.set(p);
      },
      error: (e: ApiError) => this.errorCarga.set(e.mensaje),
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
    if (problema) return;
    const m = this.metodo();
    const referencia =
      m === 'TARJETA' ? `${this.marca()} ****${this.tarjeta.controls.numero.value.replace(/\D/g, '').slice(-4)}`
      : m === 'EFECTIVO' ? undefined
      : this.operacion.value.trim();
    this.enviando.set(true);
    this.servicio.pagar(this.id, { metodoPago: m, referenciaPago: referencia }).subscribe({
      next: () => {
        this.avisosWeb.actualizar();
        this.router.navigate(['/pedido-confirmado', this.id]);
      },
      error: (e: ApiError) => {
        this.enviando.set(false);
        this.error.set(e.mensaje);
        this.avisos.mostrar(e.mensaje);
      },
    });
  }
}