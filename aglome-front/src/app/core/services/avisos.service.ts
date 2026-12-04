import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AvisoWeb, Pedido } from '../models/api.models';
import { AuthService } from './auth.service';

/**
 * Avisos dentro de la web (la campana) y pedidos que esperan pago (la barra de aviso).
 * Se actualiza solo cada 30 segundos mientras haya sesión.
 */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly api = environment.apiUrl;

  readonly avisos = signal<AvisoWeb[]>([]);
  readonly noLeidas = computed(() => this.avisos().filter((a) => !a.leida).length);
  /** Pedidos del cliente que siguen sin pagar, el que vence primero va primero. */
  readonly porPagar = signal<Pedido[]>([]);

  constructor() {
    effect((onCleanup) => {
      if (!this.auth.autenticado()) {
        untracked(() => {
          this.avisos.set([]);
          this.porPagar.set([]);
        });
        return;
      }
      untracked(() => this.actualizar());
      const t = setInterval(() => this.actualizar(), 30_000);
      onCleanup(() => clearInterval(t));
    });
  }

  actualizar(): void {
    if (!this.auth.autenticado()) return;
    this.http.get<AvisoWeb[]>(`${this.api}/notificaciones`).subscribe({ next: (l) => this.avisos.set(l), error: () => undefined });
    if (this.auth.rol() === 'CLIENTE') {
      this.http.get<Pedido[]>(`${this.api}/pedidos`).subscribe({
        next: (l) =>
          this.porPagar.set(
            l.filter((p) => p.pagoPendiente && p.estado !== 'CANCELADO').sort((a, b) => (a.fechaLimitePago ?? '').localeCompare(b.fechaLimitePago ?? '')),
          ),
        error: () => undefined,
      });
    } else {
      this.porPagar.set([]);
    }
  }

  marcarLeida(a: AvisoWeb): void {
    if (a.leida) return;
    this.avisos.update((l) => l.map((x) => (x.id === a.id ? { ...x, leida: true } : x)));
    this.http.post<void>(`${this.api}/notificaciones/${a.id}/leer`, null).subscribe({ error: () => undefined });
  }

  leerTodas(): void {
    this.avisos.update((l) => l.map((x) => ({ ...x, leida: true })));
    this.http.post<void>(`${this.api}/notificaciones/leer-todas`, null).subscribe({ error: () => undefined });
  }
}