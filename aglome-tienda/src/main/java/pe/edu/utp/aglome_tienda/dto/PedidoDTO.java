package pe.edu.utp.aglome_tienda.dto;

import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PedidoDTO {
    private UUID id;
    private LocalDateTime fecha;
    private String estado;
    private BigDecimal total;
    private List<DetallePedidoDTO> detalles;
    private List<String> siguientesEstados;   // a qué estados se puede pasar desde el actual
    private String clienteNombre;
    private String clienteEmail;
    private EntregaDTO entrega;               // null en pedidos antiguos
    private List<PedidoEventoDTO> historial;  // línea de tiempo del pedido
    private PagoDTO pago;      // null en pedidos antiguos
    private BigDecimal costoEnvio;            // envío incluido en el total (0 si no tiene)
    private Boolean enPausa;                  // la tienda detuvo el proceso del pedido
    private String motivoPausa;
    private Boolean pagoPendiente;           // el cliente aún no paga
    private LocalDateTime fechaLimitePago;   // hasta cuándo puede pagar

    
    /** Versión corta (sin cliente, entrega ni historial). */
    public PedidoDTO(UUID id, LocalDateTime fecha, String estado, BigDecimal total,
                     List<DetallePedidoDTO> detalles, List<String> siguientesEstados) {
        this.id = id;
        this.fecha = fecha;
        this.estado = estado;
        this.total = total;
        this.detalles = detalles;
        this.siguientesEstados = siguientesEstados;
    }
}