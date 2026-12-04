package pe.edu.utp.aglome_tienda.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;
import pe.edu.utp.aglome_tienda.model.MetodoPago;
import pe.edu.utp.aglome_tienda.model.TipoEntrega;

/** Cómo quiere recibir el cliente su compra. Los campos que se exigen dependen del tipo. */
@Data
public class ConfirmarPedidoRequest {

    @NotNull(message = "Elige cómo quieres recibir tu pedido")
    private TipoEntrega tipoEntrega;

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

    /** True: crea el pedido sin pagar; el cliente paga después desde «Mis pedidos». */
    private Boolean pagarDespues;

    private MetodoPago metodoPago;
    @Size(max = 60, message = "La referencia de pago es demasiado larga") private String referenciaPago;
}