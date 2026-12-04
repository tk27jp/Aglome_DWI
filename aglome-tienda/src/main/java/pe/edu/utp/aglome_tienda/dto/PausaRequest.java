package pe.edu.utp.aglome_tienda.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

/** Motivo con el que la tienda pausa un pedido (opcional). */
@Data
public class PausaRequest {

    @Size(max = 300, message = "El motivo es demasiado largo") private String motivo;
}