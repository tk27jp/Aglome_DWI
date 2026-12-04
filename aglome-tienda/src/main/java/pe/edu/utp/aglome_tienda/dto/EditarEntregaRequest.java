package pe.edu.utp.aglome_tienda.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

/** Datos de entrega que la tienda puede corregir. Solo se cambian los campos que vienen en la petición. */
@Data
public class EditarEntregaRequest {

    @Size(max = 20, message = "El teléfono es demasiado largo") private String telefonoContacto;
    @Size(max = 120, message = "El nombre de quien recibe es demasiado largo") private String receptorNombre;
    @Size(max = 20, message = "El documento es demasiado largo") private String receptorDocumento;
    @Size(max = 80) private String sedeRecojo;
    @Size(max = 200, message = "La dirección es demasiado larga") private String direccionEntrega;
    @Size(max = 200, message = "La referencia es demasiado larga") private String referenciaEntrega;
    @Size(max = 80) private String distritoEntrega;
    @Size(max = 80) private String provinciaEntrega;
    @Size(max = 60) private String departamentoEntrega;
    @Size(max = 40) private String agencia;
    @Size(max = 120) private String agenciaSucursal;
    @Size(max = 300, message = "La nota es demasiado larga") private String notaCliente;
}