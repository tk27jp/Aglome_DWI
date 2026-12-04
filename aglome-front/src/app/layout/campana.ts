import { DatePipe } from '@angular/common';
import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AvisoWeb } from '../core/models/api.models';
import { AvisosService } from '../core/services/avisos.service';

/** Campana de la cabecera: globo con los avisos sin leer y lista de los últimos. */
@Component({
  selector: 'app-campana',
  imports: [DatePipe, RouterLink],
  templateUrl: './campana.html',
  styleUrl: './campana.scss',
})
export class Campana {
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  protected readonly avisos = inject(AvisosService);
  protected readonly abierta = signal(false);

  protected alternar(): void {
    this.abierta.set(!this.abierta());
    if (this.abierta()) this.avisos.actualizar();
  }

  protected abrir(a: AvisoWeb): void {
    this.avisos.marcarLeida(a);
    this.abierta.set(false);
    if (a.enlace) this.router.navigateByUrl(a.enlace);
  }

  @HostListener('document:click', ['$event'])
  protected cerrarSiClicFuera(e: Event): void {
    if (!this.elemento.nativeElement.contains(e.target as Node)) this.abierta.set(false);
  }

  @HostListener('document:keydown.escape')
  protected cerrarConEscape(): void {
    this.abierta.set(false);
  }
}