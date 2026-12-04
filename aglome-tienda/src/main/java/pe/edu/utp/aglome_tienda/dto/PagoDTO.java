package pe.edu.utp.aglome_tienda.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PagoDTO {
    private String metodo;
    private String estado;
    private String referencia;     // n.º de operación (Yape/Plin) o tarjeta enmascarada
    private LocalDateTime fechaPago;
}
