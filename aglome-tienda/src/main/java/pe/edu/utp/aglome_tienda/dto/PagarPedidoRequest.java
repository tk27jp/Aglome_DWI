package pe.edu.utp.aglome_tienda.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;
import pe.edu.utp.aglome_tienda.model.MetodoPago;

/** El cliente paga un pedido que quedó pendiente de pago. */
@Data
public class PagarPedidoRequest {

    @NotNull(message = "Elige cómo vas a pagar")
    private MetodoPago metodoPago;

    @Size(max = 60, message = "La referencia de pago es demasiado larga")
    private String referenciaPago;
}