package pe.edu.utp.aglome_tienda.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import pe.edu.utp.aglome_tienda.service.NotificacionService;

import java.util.Map;

@RestController
@RequestMapping("/api/notificaciones")
@RequiredArgsConstructor
public class NotificacionController {

    private final NotificacionService notificaciones;

    // GET /api/notificaciones → mis últimos avisos, los más recientes primero
    @GetMapping
    public ResponseEntity<?> listar(Authentication authentication) {
        return ResponseEntity.ok(notificaciones.listar(authentication.getName()));
    }

    // GET /api/notificaciones/no-leidas → cuántos me faltan por leer (para el globo de la campana)
    @GetMapping("/no-leidas")
    public ResponseEntity<?> noLeidas(Authentication authentication) {
        return ResponseEntity.ok(Map.of("cantidad", notificaciones.noLeidas(authentication.getName())));
    }

    // POST /api/notificaciones/leer-todas
    @PostMapping("/leer-todas")
    public ResponseEntity<Void> leerTodas(Authentication authentication) {
        notificaciones.marcarTodasLeidas(authentication.getName());
        return ResponseEntity.noContent().build();
    }

    // POST /api/notificaciones/{id}/leer
    @PostMapping("/{id}/leer")
    public ResponseEntity<Void> leer(Authentication authentication, @PathVariable Long id) {
        notificaciones.marcarLeida(authentication.getName(), id);
        return ResponseEntity.noContent().build();
    }
}