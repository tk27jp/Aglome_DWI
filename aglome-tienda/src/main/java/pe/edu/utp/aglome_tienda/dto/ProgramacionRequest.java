package pe.edu.utp.aglome_tienda.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

/** Fecha de envío o entrega que acuerda la tienda con el cliente, y el motivo si se está reprogramando. */
@Data
public class ProgramacionRequest {

    @NotNull(message = "Indica la fecha")
    private LocalDate fecha;

    @Size(max = 300, message = "El motivo es demasiado largo")
    private String motivo;
}