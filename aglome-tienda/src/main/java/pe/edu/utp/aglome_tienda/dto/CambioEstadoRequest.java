package pe.edu.utp.aglome_tienda.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

/** Datos que acompañan un cambio de estado (al enviar o al entregar). Todo es opcional salvo lo que exija el tipo de entrega. */
@Data
public class CambioEstadoRequest {

    @Size(max = 120) private String motorizado;
    @Size(max = 20) private String motorizadoTelefono;
    @Size(max = 60) private String guiaSeguimiento;
    @Size(max = 120) private String receptorNombre;      // quién recibió (al entregar)
    @Size(max = 300) private String nota;
}
