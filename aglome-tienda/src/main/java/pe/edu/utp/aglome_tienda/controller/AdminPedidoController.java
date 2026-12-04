package pe.edu.utp.aglome_tienda.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import pe.edu.utp.aglome_tienda.dto.CambioEstadoRequest;
import pe.edu.utp.aglome_tienda.dto.EditarEntregaRequest;
import pe.edu.utp.aglome_tienda.dto.PausaRequest;
import pe.edu.utp.aglome_tienda.dto.ProgramacionRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import pe.edu.utp.aglome_tienda.model.EstadoPedido;
import pe.edu.utp.aglome_tienda.service.PedidoService;

import java.util.UUID;

@RestController
@RequestMapping("/api/admin/pedidos")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'VENDEDOR')")
public class AdminPedidoController {

    private final PedidoService pedidoService;

    // GET /api/admin/pedidos              → todos, los más recientes primero
    // GET /api/admin/pedidos?estado=ENVIADO → solo los de ese estado
    @GetMapping
    public ResponseEntity<?> listarTodos(@RequestParam(required = false) EstadoPedido estado) {
        return ResponseEntity.ok(pedidoService.listarTodosAdmin(estado));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> obtener(@PathVariable UUID id) {
        return ResponseEntity.ok(pedidoService.obtenerPorIdAdmin(id));
    }

    // PATCH /api/admin/pedidos/{id}/pago → la tienda confirma que el pago llegó
    @PatchMapping("/{id}/pago")
    public ResponseEntity<?> verificarPago(@PathVariable UUID id, Authentication authentication) {
        return ResponseEntity.ok(pedidoService.verificarPago(id, authentication.getName()));
    }

    // POST /api/admin/pedidos/{id}/recordar-pago → avisa al cliente (campana + correo) que le falta pagar
    @PostMapping("/{id}/recordar-pago")
    public ResponseEntity<?> recordarPago(@PathVariable UUID id, Authentication authentication) {
        return ResponseEntity.ok(pedidoService.recordarPago(id, authentication.getName()));
    }

    // PATCH /api/admin/pedidos/{id}/pausa → detiene el proceso del pedido (motivo opcional)
    @PatchMapping("/{id}/pausa")
    public ResponseEntity<?> pausar(@PathVariable UUID id,
                                    @Valid @RequestBody(required = false) PausaRequest datos,
                                    Authentication authentication) {
        return ResponseEntity.ok(pedidoService.pausar(id, datos == null ? null : datos.getMotivo(), authentication.getName()));
    }

    // DELETE /api/admin/pedidos/{id}/pausa → reanuda el pedido
    @DeleteMapping("/{id}/pausa")
    public ResponseEntity<?> reanudar(@PathVariable UUID id, Authentication authentication) {
        return ResponseEntity.ok(pedidoService.reanudar(id, authentication.getName()));
    }

    // PUT /api/admin/pedidos/{id}/entrega → corrige datos de entrega (pedido no finalizado)
    @PutMapping("/{id}/entrega")
    public ResponseEntity<?> editarEntrega(@PathVariable UUID id,
                                           @Valid @RequestBody EditarEntregaRequest datos,
                                           Authentication authentication) {
        return ResponseEntity.ok(pedidoService.editarEntrega(id, datos, authentication.getName()));
    }

    // PUT /api/admin/pedidos/{id}/programacion → fija o cambia la fecha de envío/entrega (motivo si es por un percance)
    @PutMapping("/{id}/programacion")
    public ResponseEntity<?> programar(@PathVariable UUID id,
                                       @Valid @RequestBody ProgramacionRequest datos,
                                       Authentication authentication) {
        return ResponseEntity.ok(pedidoService.programarEntrega(id, datos.getFecha(), datos.getMotivo(), authentication.getName()));
    }

    // DELETE /api/admin/pedidos/{id} → borra un pedido CANCELADO (solo ADMIN)
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> eliminar(@PathVariable UUID id) {
        pedidoService.eliminar(id);
        return ResponseEntity.noContent().build();
    }

    // PATCH /api/admin/pedidos/{id}/estado?estado=EN_PREPARACION (solo transiciones válidas, si no → 409)
    @PatchMapping("/{id}/estado")
    public ResponseEntity<?> cambiarEstado(@PathVariable UUID id,
                                           @RequestParam EstadoPedido estado,
                                           @Valid @RequestBody(required = false) CambioEstadoRequest datos,
                                           Authentication authentication) {
        if (datos == null) {
            return ResponseEntity.ok(pedidoService.cambiarEstado(id, estado));
        }
        return ResponseEntity.ok(pedidoService.cambiarEstado(id, estado, datos, authentication.getName()));
    }
}