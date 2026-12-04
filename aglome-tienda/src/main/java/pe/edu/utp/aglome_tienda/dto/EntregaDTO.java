package pe.edu.utp.aglome_tienda.dto;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** Datos de entrega y despacho de un pedido, tal como los ve el front. */
@Data
@NoArgsConstructor
public class EntregaDTO {
    private String tipo;
    private LocalDate fechaProgramada;        // fecha acordada de envío o entrega
    private String motivoReprogramacion;      // por qué se movió la fecha (percance)
    private String telefonoContacto;
    private String receptorNombre;
    private String receptorDocumento;
    private String sedeRecojo;
    private String direccionEntrega;
    private String referenciaEntrega;
    private String distritoEntrega;
    private String provinciaEntrega;
    private String departamentoEntrega;
    private String agencia;
    private String agenciaSucursal;
    private String notaCliente;
    private String motorizado;
    private String motorizadoTelefono;
    private String guiaSeguimiento;
    private String entregadoA;
    private LocalDateTime fechaEnvio;
    private LocalDateTime fechaEntrega;
}
