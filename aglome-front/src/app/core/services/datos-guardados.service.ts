import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';

/** Datos de contacto y entrega que «Mi cuenta» recuerda para no escribirlos en cada compra. */
export interface DatosGuardados {
  telefonoContacto: string;
  receptorNombre: string;
  receptorDocumento: string;
  direccionEntrega: string;
  departamentoEntrega: string;
  provinciaEntrega: string;
  distritoEntrega: string;
  referenciaEntrega: string;
}

const VACIOS: DatosGuardados = {
  telefonoContacto: '',
  receptorNombre: '',
  receptorDocumento: '',
  direccionEntrega: '',
  departamentoEntrega: '',
  provinciaEntrega: '',
  distritoEntrega: '',
  referenciaEntrega: '',

};

/** Se guardan en este navegador, separados por usuario (clave con su correo). */
@Injectable({ providedIn: 'root' })
export class DatosGuardadosService {
  private readonly auth = inject(AuthService);

  private clave(): string | null {
    const email = this.auth.sesion()?.email;
    return email ? `aglome.datos.${email.toLowerCase()}` : null;
  }

  leer(): DatosGuardados {
    try {
      const k = this.clave();
      const crudo = k ? localStorage.getItem(k) : null;
      return crudo ? { ...VACIOS, ...(JSON.parse(crudo) as Partial<DatosGuardados>) } : { ...VACIOS };
    } catch {
      return { ...VACIOS };
    }
  }

  /** Mezcla los datos nuevos con los ya guardados; los campos vacíos no borran lo que había. */
  guardar(nuevos: Partial<DatosGuardados>): void {
    try {
      const k = this.clave();
      if (!k) return;
      const limpios = Object.fromEntries(Object.entries(nuevos).filter(([, v]) => typeof v === 'string' && v.trim())) as Partial<DatosGuardados>;
      localStorage.setItem(k, JSON.stringify({ ...this.leer(), ...limpios }));
    } catch {
      /* sin almacenamiento disponible: simplemente no se recuerdan */
    }
  }

  /** Reemplaza todo lo guardado (lo usa el formulario de «Mi cuenta», donde se puede vaciar un campo). */
  reemplazar(datos: DatosGuardados): void {
    try {
      const k = this.clave();
      if (k) localStorage.setItem(k, JSON.stringify(datos));
    } catch {
      /* ignorar */
    }
  }

  olvidar(): void {
    try {
      const k = this.clave();
      if (k) localStorage.removeItem(k);
    } catch {
      /* ignorar */
    }
  }
}