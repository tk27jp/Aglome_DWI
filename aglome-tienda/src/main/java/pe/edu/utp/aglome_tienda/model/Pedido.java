package pe.edu.utp.aglome_tienda.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "pedido")
@Data
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(callSuper = false)
public class Pedido extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(nullable = false)
    private LocalDateTime fecha;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EstadoPedido estado;

    @Column(nullable = false)
    private BigDecimal total;
    /** Envío incluido en el total. Nulo en pedidos anteriores a las tarifas de envío. */
    private BigDecimal costoEnvio;

    /** Pausa operativa: mientras esté activa, la tienda no puede avanzar el pedido (sí cancelarlo). */
    private Boolean enPausa;

    @Column(length = 300)
    private String motivoPausa;

    /** Fecha acordada de envío o entrega; la tienda la fija y la cambia si hay un percance. */
    private LocalDate fechaProgramada;

    @Column(length = 300)
    private String motivoReprogramacion;

    // ── entrega (todo opcional: los pedidos antiguos no lo tienen) ──
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private TipoEntrega tipoEntrega;

    @Column(length = 20)
    private String telefonoContacto;

    @Column(length = 120)
    private String receptorNombre;

    @Column(length = 20)
    private String receptorDocumento;

    @Column(length = 80)
    private String sedeRecojo;

    @Column(length = 200)
    private String direccionEntrega;

    @Column(length = 200)
    private String referenciaEntrega;

    @Column(length = 80)
    private String distritoEntrega;

    
    @Column(length = 80)
    private String provinciaEntrega;

    @Column(length = 60)
    private String departamentoEntrega;

    @Column(length = 40)
    private String agencia;

    @Column(length = 120)
    private String agenciaSucursal;

    @Column(length = 300)
    private String notaCliente;

    @Column(length = 120)
    private String motorizado;

    @Column(length = 20)
    private String motorizadoTelefono;

    @Column(length = 60)
    private String guiaSeguimiento;

    @Column(length = 120)
    private String entregadoA;

    private LocalDateTime fechaEnvio;

    private LocalDateTime fechaEntrega;

    // ── pago (opcional: los pedidos antiguos no lo tienen) ──
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private MetodoPago metodoPago;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private EstadoPago estadoPago;

    @Column(length = 60)
    private String referenciaPago;

    private LocalDateTime fechaPago;

    // ── pago pendiente: el cliente eligió «pagar después» ──
    /** True mientras el cliente no haya pagado. Sin método de pago hasta que lo registre. */
    private Boolean pagoPendiente;

    /** Hora límite para pagar; vencida, el pedido se cancela solo y el stock vuelve. */
    private LocalDateTime fechaLimitePago;
}