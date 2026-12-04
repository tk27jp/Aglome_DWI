package pe.edu.utp.aglome_tienda.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.edu.utp.aglome_tienda.model.PedidoEvento;

import java.util.List;
import java.util.UUID;

public interface PedidoEventoRepository extends JpaRepository<PedidoEvento, UUID> {

    List<PedidoEvento> findByPedidoIdOrderByFechaAsc(UUID pedidoId);
    void deleteByPedidoId(UUID pedidoId);
}
