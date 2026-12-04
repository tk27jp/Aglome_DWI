import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AvisoWeb } from '../../core/models/api.models';
import { AvisosService } from '../../core/services/avisos.service';

/** Historial completo de avisos del usuario. */
@Component({
  selector: 'app-notificaciones',
  imports: [DatePipe],
  templateUrl: './notificaciones.html',
  styleUrl: './notificaciones.scss',
})
export class Notificaciones {
  private readonly router = inject(Router);
  protected readonly avisos = inject(AvisosService);

  constructor() {
    this.avisos.actualizar();
  }

  protected abrir(a: AvisoWeb): void {
    this.avisos.marcarLeida(a);
    if (a.enlace) this.router.navigateByUrl(a.enlace);
  }
}