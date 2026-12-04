package pe.edu.utp.aglome_tienda.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

/** Una línea del historial de un pedido: a qué estado pasó, cuándo, quién y con qué detalle. */
@Entity
@Table(name = "pedido_evento")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PedidoEvento {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "pedido_id", nullable = false)
    private Pedido pedido;

    // texto (no enum) para que ninguna restricción CHECK de la base falle si se agregan estados
    @Column(nullable = false, length = 30)
    private String estado;

    @Column(nullable = false)
    private LocalDateTime fecha;

    @Column(length = 300)
    private String detalle;

    @Column(length = 150)
    private String responsable;
}
