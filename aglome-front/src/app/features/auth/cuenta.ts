import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError, Perfil } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { DatosGuardadosService } from '../../core/services/datos-guardados.service';
import { NotificacionService } from '../../core/services/notificacion.service';
import { DEPARTAMENTOS } from '../../shared/entrega';
import { igualA, letrasYNumeros, mensajeDeError } from '../../shared/formularios';
import { enlazarUbigeo } from '../../shared/ubigeo';

const ROLES: Record<string, string> = { ADMIN: 'Administrador', VENDEDOR: 'Vendedor', CLIENTE: 'Cliente' };

@Component({
  selector: 'app-cuenta',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './cuenta.html',
  styleUrl: './cuenta.scss',
})
export class Cuenta {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(NotificacionService);
  private readonly guardados = inject(DatosGuardadosService);
  protected readonly departamentos = DEPARTAMENTOS;
  protected readonly datosGuardados = signal(false);

  protected readonly perfil = signal<Perfil | null>(null);
  protected readonly errorPerfil = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = mensajeDeError;
  protected readonly etiquetaRol = (r: string) => ROLES[r] ?? r;

  protected readonly form = this.fb.nonNullable.group({
    actual: ['', [Validators.required]],
    nueva: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72), letrasYNumeros]],
    repetir: ['', [Validators.required, igualA('nueva')]],
  });

  /** Datos que se rellenan solos al comprar. */
  protected readonly datos = this.fb.nonNullable.group({
    telefonoContacto: ['', [Validators.pattern(/^(\+?[\d\s-]{9,15})?$/)]],
    receptorNombre: [''],
    receptorDocumento: ['', [Validators.pattern(/^(\d{8})?$/)]],
    direccionEntrega: [''],
    departamentoEntrega: [''],
    provinciaEntrega: [''],
    distritoEntrega: [''],
    referenciaEntrega: [''],
  });

  /** Listas de provincias y distritos que cambian solas al elegir el departamento. */
  protected readonly ubigeo = enlazarUbigeo(this.datos);

  protected iniciales(nombre: string): string {
    return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');
  }

  constructor() {
    this.datos.patchValue(this.guardados.leer());
    this.ubigeo.actualizar();
    this.datosGuardados.set(Object.values(this.guardados.leer()).some((v) => v));
    this.auth.perfil().subscribe({
      next: (p) => this.perfil.set(p),
      error: (e: ApiError) => this.errorPerfil.set(e.mensaje),
    });
    this.form.controls.nueva.valueChanges.subscribe(() => this.form.controls.repetir.updateValueAndValidity());
  }

  protected guardarDatos(): void {
    if (this.datos.invalid) {
      this.datos.markAllAsTouched();
      return;
    }
    const v = this.datos.getRawValue();
    this.guardados.reemplazar(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()])) as typeof v);
    this.datosGuardados.set(Object.values(v).some((x) => x.trim()));
    this.avisos.ok('Datos guardados. Se rellenarán solos en tu próxima compra.');
  }

  protected olvidarDatos(): void {
    this.guardados.olvidar();
    this.datos.reset();
    this.datosGuardados.set(false);
    this.avisos.ok('Borramos tus datos guardados.');
  }

  protected enviar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { actual, nueva } = this.form.getRawValue();
    if (actual === nueva) {
      this.form.controls.nueva.setErrors({ distintaDeLaActual: true });
      this.form.controls.nueva.markAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.auth.cambiarContrasena(actual, nueva).subscribe({
      next: () => {
        this.enviando.set(false);
        this.form.reset();
        this.avisos.ok('Contraseña actualizada.');
      },
      error: (e: ApiError) => {
        this.enviando.set(false);
        this.error.set(e.mensaje);
      },
    });
  }
}