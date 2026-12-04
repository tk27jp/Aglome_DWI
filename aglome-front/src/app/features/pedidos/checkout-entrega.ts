import { Component, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DatosEntrega, TipoEntrega } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CarritoService } from '../../core/services/carrito.service';
import { CheckoutService } from '../../core/services/checkout.service';
import { DatosGuardadosService } from '../../core/services/datos-guardados.service';
import { enlazarUbigeo } from '../../shared/ubigeo';
import { AGENCIAS, DEPARTAMENTOS, OPCIONES_ENTREGA, SEDES_RECOJO } from '../../shared/entrega';
import { PasosCompra } from '../../shared/pasos-compra';
import { ResumenCompra } from '../../shared/resumen-compra';

/** Paso 2 de la compra: cómo quiere recibir el cliente su pedido. */
@Component({
  selector: 'app-checkout-entrega',
  imports: [ReactiveFormsModule, RouterLink, PasosCompra, ResumenCompra],
  templateUrl: './checkout-entrega.html',
  styleUrl: './checkout-entrega.scss',
})
export class CheckoutEntrega {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly carrito = inject(CarritoService);
  private readonly guardados = inject(DatosGuardadosService);
  protected readonly checkout = inject(CheckoutService);

  protected readonly opciones = OPCIONES_ENTREGA;
  protected readonly sedes = SEDES_RECOJO;
  protected readonly agencias = AGENCIAS;
  protected readonly departamentos = DEPARTAMENTOS;

  protected readonly tipo = signal<TipoEntrega>(this.checkout.tipo());
  protected readonly error = signal<string | null>(null);
  /** Si es true, al continuar se guardan estos datos en «Mi cuenta» para la próxima compra. */
  protected readonly recordar = signal(true);
  /** True cuando el formulario se rellenó con datos guardados. */
  protected readonly conDatosGuardados = signal(false);
  protected readonly form = this.fb.nonNullable.group({
    telefonoContacto: [''],
    receptorNombre: [this.auth.nombre()],
    receptorDocumento: [''],
    sedeRecojo: [SEDES_RECOJO[0] ?? ''],
    direccionEntrega: [''],
    referenciaEntrega: [''],
    departamentoEntrega: [''],
    provinciaEntrega: [''],
    distritoEntrega: [''],
    agencia: [AGENCIAS[0]],
    agenciaSucursal: [''],
    notaCliente: [''],
  });

  protected readonly ubigeo = enlazarUbigeo(this.form);

  constructor() {
    // Si ya había completado este paso y vuelve, se muestran sus datos.
    const previo = this.checkout.entrega();
    if (previo) this.form.patchValue({ ...previo, receptorNombre: previo.receptorNombre ?? '' } as never);
    else this.rellenarConGuardados();
    // Sin productos no hay compra: se vuelve al carrito.
    effect(() => {
      if (this.carrito.carrito() !== null && this.carrito.vacio()) this.router.navigate(['/carrito']);
    });
  }

  /** Usa lo que el cliente guardó en «Mi cuenta»; lo que falte queda en blanco para escribirlo. */
  private rellenarConGuardados(): void {
    const g = this.guardados.leer();
    const llenos = Object.fromEntries(Object.entries(g).filter(([, v]) => v));
    if (!Object.keys(llenos).length) return;
    this.form.patchValue(llenos);
    this.conDatosGuardados.set(true);
  }

  protected elegirTipo(t: TipoEntrega): void {
    this.tipo.set(t);
    this.error.set(null);
  }

  private validar(): string | null {
    const v = this.form.getRawValue();
    const falta = (s: string) => !s.trim();
    if (falta(v.telefonoContacto)) return 'Indica un teléfono de contacto para coordinar la entrega.';
    if (!/^\+?[\d\s-]{9,15}$/.test(v.telefonoContacto.trim())) return 'El teléfono debe tener al menos 9 dígitos.';
    switch (this.tipo()) {
      case 'RECOJO':
        return falta(v.sedeRecojo) ? 'Elige la sede donde recogerás tu pedido.' : null;
      case 'CONTRAENTREGA':
        if (falta(v.direccionEntrega)) return 'Indica el lugar donde quieres recibir tu pedido.';
        if (falta(v.departamentoEntrega)) return 'Elige el departamento del lugar de entrega.';
        if (falta(v.provinciaEntrega)) return 'Indica la provincia del lugar de entrega.';
        return falta(v.distritoEntrega) ? 'Indica el distrito del lugar de entrega.' : null;
      case 'DOMICILIO':
        if (falta(v.direccionEntrega)) return 'Indica tu dirección de entrega.';
        if (falta(v.departamentoEntrega)) return 'Elige el departamento de entrega.';
        if (falta(v.provinciaEntrega)) return 'Indica la provincia de entrega.';
        return falta(v.distritoEntrega) ? 'Indica el distrito de entrega.' : null;
      case 'AGENCIA':
        if (falta(v.departamentoEntrega)) return 'Elige el departamento de destino.';
        if (falta(v.provinciaEntrega)) return 'Indica la provincia de destino.';
        if (falta(v.agenciaSucursal)) return 'Indica la sucursal de la empresa donde recogerás el envío.';
        if (falta(v.receptorNombre)) return 'Indica el nombre de quien recogerá el envío.';
        if (!/^\d{8}$/.test(v.receptorDocumento.trim())) return 'El DNI de quien recoge debe tener 8 dígitos.';
        return null;
    }
  }

  private datos(): DatosEntrega {
    const v = this.form.getRawValue();
    const t = this.tipo();
    const d: DatosEntrega = { tipoEntrega: t, telefonoContacto: v.telefonoContacto.trim(), receptorNombre: v.receptorNombre.trim(), notaCliente: v.notaCliente.trim() };
    if (t === 'RECOJO') d.sedeRecojo = v.sedeRecojo;
    if (t === 'CONTRAENTREGA' || t === 'DOMICILIO') {
      d.direccionEntrega = v.direccionEntrega.trim();
      d.departamentoEntrega = v.departamentoEntrega;
      d.provinciaEntrega = v.provinciaEntrega.trim();
      d.distritoEntrega = v.distritoEntrega.trim();
      d.referenciaEntrega = v.referenciaEntrega.trim();
    }
    if (t === 'AGENCIA') {
      d.departamentoEntrega = v.departamentoEntrega;
      d.provinciaEntrega = v.provinciaEntrega.trim();
      d.agencia = v.agencia;
      d.agenciaSucursal = v.agenciaSucursal.trim();
      d.receptorDocumento = v.receptorDocumento.trim();
    }
    return d;
  }

  protected siguiente(): void {
    const problema = this.validar();
    this.error.set(problema);
    if (problema) return;
    if (this.recordar()) {
      const v = this.form.getRawValue();
      const t = this.tipo();
      this.guardados.guardar({
        telefonoContacto: v.telefonoContacto,
        receptorNombre: v.receptorNombre,
        receptorDocumento: t === 'AGENCIA' ? v.receptorDocumento : '',
        ...(t === 'CONTRAENTREGA' || t === 'DOMICILIO' ? { direccionEntrega: v.direccionEntrega, distritoEntrega: v.distritoEntrega, referenciaEntrega: v.referenciaEntrega } : {}),
        departamentoEntrega: t === 'RECOJO' ? '' : v.departamentoEntrega,
        provinciaEntrega: t === 'RECOJO' ? '' : v.provinciaEntrega,
      });
    }
    this.checkout.guardarEntrega(this.datos());
    this.router.navigate(['/pedido/pago']);
  }
}