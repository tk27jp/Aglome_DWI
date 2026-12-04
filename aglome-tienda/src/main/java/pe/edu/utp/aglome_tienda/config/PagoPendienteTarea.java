package pe.edu.utp.aglome_tienda.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import pe.edu.utp.aglome_tienda.service.PedidoService;

/** Cada 10 minutos cancela los pedidos que siguen sin pagar pasado su plazo. */
@Slf4j
@Component
@RequiredArgsConstructor
public class PagoPendienteTarea {

    private final PedidoService pedidoService;

    @Scheduled(initialDelay = 60_000, fixedDelay = 600_000)
    public void cancelarVencidos() {
        try {
            int n = pedidoService.cancelarPagosVencidos();
            if (n > 0) log.info("Se cancelaron {} pedidos por falta de pago", n);
        } catch (RuntimeException e) {
            log.warn("No se pudieron revisar los pagos vencidos: {}", e.getMessage());
        }
    }
}