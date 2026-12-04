package pe.edu.utp.aglome_tienda.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.edu.utp.aglome_tienda.dto.NotificacionDTO;
import pe.edu.utp.aglome_tienda.exception.RecursoNoEncontradoException;
import pe.edu.utp.aglome_tienda.model.Notificacion;
import pe.edu.utp.aglome_tienda.model.Usuario;
import pe.edu.utp.aglome_tienda.repository.NotificacionRepository;
import pe.edu.utp.aglome_tienda.repository.UsuarioRepository;

import java.util.List;
import java.util.stream.Collectors;

/** Avisos dentro de la web: la campana y la página de notificaciones. */
@Service
@RequiredArgsConstructor
public class NotificacionService {

    private final NotificacionRepository repo;
    private final UsuarioRepository usuarioRepository;

    /** Crea un aviso para un usuario. Si falla, no debe romper la operación que lo originó. */
    public void crear(Usuario usuario, String tipo, String titulo, String mensaje, String enlace) {
        try {
            Notificacion n = new Notificacion();
            n.setUsuario(usuario);
            n.setTipo(tipo);
            n.setTitulo(recortar(titulo, 120));
            n.setMensaje(recortar(mensaje, 400));
            n.setEnlace(enlace);
            repo.save(n);
        } catch (RuntimeException e) {
            // un aviso perdido no debe cancelar una compra
        }
    }

    @Transactional(readOnly = true)
    public List<NotificacionDTO> listar(String email) {
        return repo.findTop50ByUsuarioIdOrderByFechaDesc(usuario(email).getId())
                .stream().map(this::aDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public long noLeidas(String email) {
        return repo.countByUsuarioIdAndLeidaFalse(usuario(email).getId());
    }

    @Transactional
    public void marcarLeida(String email, Long id) {
        Notificacion n = repo.findByIdAndUsuarioId(id, usuario(email).getId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Notificación no encontrada"));
        n.setLeida(true);
        repo.save(n);
    }

    @Transactional
    public void marcarTodasLeidas(String email) {
        repo.marcarTodasLeidas(usuario(email).getId());
    }

    private Usuario usuario(String email) {
        return usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));
    }

    private NotificacionDTO aDto(Notificacion n) {
        return new NotificacionDTO(n.getId(), n.getTipo(), n.getTitulo(), n.getMensaje(), n.getEnlace(), n.isLeida(), n.getFecha());
    }

    private static String recortar(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }
}