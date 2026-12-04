package pe.edu.utp.aglome_tienda.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class NotificacionDTO {
    private Long id;
    private String tipo;       // PAGO_PENDIENTE, PAGO_CONFIRMADO, PEDIDO, ...
    private String titulo;
    private String mensaje;
    private String enlace;     // ruta del front a la que lleva el aviso
    private boolean leida;
    private LocalDateTime fecha;
}