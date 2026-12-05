package pe.edu.utp.aglome_tienda.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.edu.utp.aglome_tienda.dto.CambioEstadoRequest;
import pe.edu.utp.aglome_tienda.dto.ConfirmarPedidoRequest;
import pe.edu.utp.aglome_tienda.dto.DetallePedidoDTO;
import pe.edu.utp.aglome_tienda.dto.EditarEntregaRequest;
import pe.edu.utp.aglome_tienda.dto.EntregaDTO;
import pe.edu.utp.aglome_tienda.dto.PagarPedidoRequest;
import pe.edu.utp.aglome_tienda.dto.PagoDTO;
import pe.edu.utp.aglome_tienda.dto.PedidoEventoDTO;
import pe.edu.utp.aglome_tienda.dto.PedidoDTO;
import pe.edu.utp.aglome_tienda.exception.ConflictoException;
import pe.edu.utp.aglome_tienda.exception.RecursoNoEncontradoException;
import pe.edu.utp.aglome_tienda.exception.ReglaNegocioException;
import pe.edu.utp.aglome_tienda.model.*;
import pe.edu.utp.aglome_tienda.repository.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PedidoService {

    private final PedidoRepository pedidoRepository;
    private final DetallePedidoRepository detallePedidoRepository;
    private final CarritoRepository carritoRepository;
    private final CarritoItemRepository carritoItemRepository;
    private final VarianteRepository varianteRepository;
    private final UsuarioRepository usuarioRepository;
    private final CarritoService carritoService;
    private final MovimientoStockService movimientoStockService;
    private final PedidoEventoRepository pedidoEventoRepository;
    private final NotificacionService notificaciones;
    private final CorreoService correos;

    /** Horas que tiene el cliente para pagar un pedido creado con «pagar después». */
    @org.springframework.beans.factory.annotation.Value("${aglome.pago.horas-limite:48}")
    private int horasLimitePago = 48;

    /** Compra sin datos de entrega (se conserva por compatibilidad). */
    @Transactional
    public PedidoDTO confirmarCompra(String email) {
        return confirmarCompra(email, null);
    }

    @Transactional
    public PedidoDTO confirmarCompra(String email, ConfirmarPedidoRequest entrega) {
        Usuario usuario = usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));

        Carrito carrito = carritoRepository.findByUsuarioId(usuario.getId())
                .orElseThrow(() -> new ReglaNegocioException("No tienes un carrito activo"));

        List<CarritoItem> items = carritoItemRepository.findByCarritoId(carrito.getId());

        if (items.isEmpty()) {
            throw new ReglaNegocioException("Tu carrito está vacío, no se puede confirmar la compra");
        }

        // valida stock de todo ANTES de descontar nada (evita descuentos parciales si algo falla)
        for (CarritoItem item : items) {
            Variante v = item.getVariante();
            if (Boolean.TRUE.equals(v.getEliminado())
                    || Boolean.TRUE.equals(v.getProductoBase().getEliminado())) {
                throw new ConflictoException("El producto ya no está disponible: " + v.getSku());
            }
            if (item.getVariante().getStock() < item.getCantidad()) {
                throw new ConflictoException("Stock insuficiente para: " + item.getVariante().getSku());
            }
        }

        validarEntrega(entrega);
        if (entrega != null) validarPago(entrega);

        Pedido pedido = new Pedido();
        aplicarEntrega(pedido, entrega, usuario);
        pedido.setUsuario(usuario);
        pedido.setFecha(LocalDateTime.now());
        pedido.setEstado(EstadoPedido.CONFIRMADO);
        pedido.setTotal(BigDecimal.ZERO); // se calcula abajo
        Pedido pedidoGuardado = pedidoRepository.save(pedido);

        BigDecimal total = BigDecimal.ZERO;

        for (CarritoItem item : items) {
            Variante variante = item.getVariante();
            BigDecimal subtotal = variante.getPrecioVenta().multiply(BigDecimal.valueOf(item.getCantidad()));

            DetallePedido detalle = new DetallePedido();
            detalle.setPedido(pedidoGuardado);
            detalle.setVariante(variante);
            detalle.setCantidad(item.getCantidad());
            detalle.setPrecioUnitario(variante.getPrecioVenta()); // "foto" del precio actual
            detalle.setSubtotal(subtotal);
            detallePedidoRepository.save(detalle);

            int stockAnterior = variante.getStock();
            variante.setStock(stockAnterior - item.getCantidad());
            varianteRepository.save(variante);
            movimientoStockService.registrar(variante, TipoMovimiento.VENTA,
                    stockAnterior, variante.getStock(), "Compra confirmada", pedidoGuardado.getId());

            total = total.add(subtotal);
        }

        BigDecimal envio = entrega == null ? BigDecimal.ZERO : costoEnvio(entrega.getTipoEntrega());
        pedidoGuardado.setCostoEnvio(envio);
        pedidoGuardado.setTotal(total.add(envio));
        pedidoRepository.save(pedidoGuardado);
        registrarEvento(pedidoGuardado, EstadoPedido.CONFIRMADO,
                "Pedido confirmado. " + (entrega == null ? "Stock reservado."
                        : "Entrega: " + etiquetaEntrega(entrega.getTipoEntrega()) + ". Stock reservado."),
                usuario.getEmail());

        carritoService.vaciarCarrito(carrito.getId());

        PedidoDTO dto = mapearADto(pedidoGuardado);
        avisarCompra(pedidoGuardado, dto);
        return dto;
    }

    /** Avisos al cliente (campana y correo) justo después de crear el pedido. */
    private void avisarCompra(Pedido p, PedidoDTO dto) {
        Usuario u = p.getUsuario();
        String cod = codigoCorto(p.getId());
        if (Boolean.TRUE.equals(p.getPagoPendiente())) {
            notificaciones.crear(u, "PAGO_PENDIENTE", "Te falta pagar tu pedido #" + cod,
                    "Reservamos tus productos. Paga antes del " + FECHA_AVISO.format(p.getFechaLimitePago()) + " o el pedido se cancelará.",
                    "/pedido/" + p.getId() + "/pagar");
            correos.pagoPendiente(dto, u.getEmail(), false);
        } else if (p.getEstadoPago() == EstadoPago.PAGADO) {
            notificaciones.crear(u, "PAGO_CONFIRMADO", "Pago confirmado · pedido #" + cod,
                    "Recibimos tu pago. Te avisaremos cuando prepararemos tu pedido.", "/mis-pedidos");
            correos.comprobante(dto, u.getEmail());
        } else {
            notificaciones.crear(u, "PEDIDO", "Recibimos tu pedido #" + cod,
                    p.getEstadoPago() == EstadoPago.POR_VERIFICAR
                            ? "Estamos verificando tu pago. Te avisaremos cuando lo confirmemos."
                            : "Pagarás en efectivo al recibir o recoger tu pedido.", "/mis-pedidos");
        }
    }

    private static final DateTimeFormatter FECHA_AVISO = DateTimeFormatter.ofPattern("dd/MM HH:mm");

    private static String codigoCorto(UUID id) {
        return id == null ? "" : id.toString().substring(0, 8).toUpperCase();
    }

    /** Tarifa fija de la movilidad de la tienda (domicilio y contraentrega). */
    public static final BigDecimal TARIFA_MOVILIDAD = new BigDecimal("10.00");

    /** Recojo es gratis; la agencia cobra el flete en destino (no entra en el total); domicilio y contraentrega llevan tarifa fija. */
    public static BigDecimal costoEnvio(TipoEntrega tipo) {
        return tipo == TipoEntrega.DOMICILIO || tipo == TipoEntrega.CONTRAENTREGA ? TARIFA_MOVILIDAD : BigDecimal.ZERO;
    }

    public List<PedidoDTO> misPedidos(String email) {
        Usuario usuario = usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));

        return pedidoRepository.findByUsuarioIdOrderByFechaDesc(usuario.getId())
                .stream().map(this::mapearADto).collect(Collectors.toList());
    }

    public List<PedidoDTO> misPedidosPorEstado(String email, EstadoPedido estado) {
        Usuario usuario = usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));

        return pedidoRepository.buscarPorUsuarioYEstado(usuario.getId(), estado)
                .stream().map(this::mapearADto).collect(Collectors.toList());
    }

    public PedidoDTO obtenerPorId(String email, UUID pedidoId) {
        Usuario usuario = usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));

        Pedido pedido = pedidoRepository.findById(pedidoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido no encontrado"));

        if (!pedido.getUsuario().getId().equals(usuario.getId())) {
            throw new AccessDeniedException("Este pedido no te pertenece");
        }

        return mapearADto(pedido);
    }

    /** El cliente cancela su propio pedido, solo mientras la tienda no empezó a prepararlo. */
    @Transactional
    public PedidoDTO cancelarMiPedido(String email, UUID pedidoId) {
        Usuario usuario = usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));

        Pedido pedido = pedidoRepository.findById(pedidoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido no encontrado"));

        if (!pedido.getUsuario().getId().equals(usuario.getId())) {
            throw new AccessDeniedException("Este pedido no te pertenece");
        }
        if (!pedido.getEstado().cancelablePorCliente()) {
            throw new ConflictoException("Este pedido ya no se puede cancelar porque está "
                    + pedido.getEstado() + ". Comunícate con la tienda");
        }

        return mapearADto(aplicarCambioDeEstado(pedido, EstadoPedido.CANCELADO,
                "Cancelado por el cliente. El stock volvió al inventario", email));
    }

    // ── para el panel admin ──────────────────────────────────────────
    /** Todos los pedidos, los más recientes primero; con estado solo los de ese estado. */
    public List<PedidoDTO> listarTodosAdmin(EstadoPedido estado) {
        List<Pedido> pedidos = estado == null
                ? pedidoRepository.findAllByOrderByFechaDesc()
                : pedidoRepository.findByEstadoOrderByFechaDesc(estado);
        return pedidos.stream().map(this::mapearADto).collect(Collectors.toList());
    }

    public PedidoDTO obtenerPorIdAdmin(UUID pedidoId) {
        return mapearADto(pedidoRepository.findById(pedidoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido no encontrado")));
    }

    @Transactional
    public PedidoDTO cambiarEstado(UUID pedidoId, EstadoPedido nuevoEstado) {
        return cambiarEstado(pedidoId, nuevoEstado, null, null);
    }

    /** Cambia el estado y guarda los datos del despacho (motorizado, guía, quién recibió) en el historial. */
    @Transactional
    public PedidoDTO cambiarEstado(UUID pedidoId, EstadoPedido nuevoEstado,
                                   CambioEstadoRequest datos, String responsable) {
        Pedido pedido = pedidoRepository.findById(pedidoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido no encontrado"));

        EstadoPedido actual = pedido.getEstado();
        if (Boolean.TRUE.equals(pedido.getEnPausa()) && nuevoEstado != EstadoPedido.CANCELADO) {
            throw new ConflictoException("El pedido está en pausa. Reanúdalo para poder avanzar");
        }
        if (Boolean.TRUE.equals(pedido.getPagoPendiente()) && nuevoEstado != EstadoPedido.CANCELADO) {
            throw new ConflictoException("El cliente aún no paga este pedido. Puedes recordárselo desde «Recordar pago»");
        }
        if (!actual.puedePasarA(nuevoEstado)) {
            throw new ConflictoException(mensajeTransicionInvalida(actual, nuevoEstado));
        }

        String detalle = aplicarDatosDeDespacho(pedido, nuevoEstado, datos);
        return mapearADto(aplicarCambioDeEstado(pedido, nuevoEstado, detalle, responsable));
    }

    /** La tienda detiene el proceso del pedido: no puede avanzar de estado hasta que se reanude. */
    @Transactional
    public PedidoDTO pausar(UUID pedidoId, String motivo, String responsable) {
        Pedido pedido = pedidoPorId(pedidoId);
        if (pedido.getEstado().esFinal()) {
            throw new ConflictoException("El pedido ya está " + pedido.getEstado() + " y no se puede pausar");
        }
        if (Boolean.TRUE.equals(pedido.getEnPausa())) {
            throw new ConflictoException("El pedido ya está en pausa");
        }
        pedido.setEnPausa(true);
        pedido.setMotivoPausa(limpio(motivo));
        Pedido guardado = pedidoRepository.save(pedido);
        registrarEvento(guardado, guardado.getEstado(),
                "Pedido en pausa." + (guardado.getMotivoPausa() != null ? " Motivo: " + guardado.getMotivoPausa() : ""), responsable);
        return mapearADto(guardado);
    }

    @Transactional
    public PedidoDTO reanudar(UUID pedidoId, String responsable) {
        Pedido pedido = pedidoPorId(pedidoId);
        if (!Boolean.TRUE.equals(pedido.getEnPausa())) {
            throw new ConflictoException("El pedido no está en pausa");
        }
        pedido.setEnPausa(false);
        pedido.setMotivoPausa(null);
        Pedido guardado = pedidoRepository.save(pedido);
        registrarEvento(guardado, guardado.getEstado(), "Pedido reanudado.", responsable);
        return mapearADto(guardado);
    }

    /** Corrige los datos de entrega de un pedido que aún no terminó (el tipo de entrega y el total no cambian). */
    @Transactional
    public PedidoDTO editarEntrega(UUID pedidoId, EditarEntregaRequest r, String responsable) {
        Pedido pedido = pedidoPorId(pedidoId);
        if (pedido.getEstado().esFinal()) {
            throw new ConflictoException("El pedido ya está " + pedido.getEstado() + " y no se puede modificar");
        }
        if (pedido.getTipoEntrega() == null) {
            throw new ReglaNegocioException("Este pedido es anterior a los tipos de entrega: no tiene datos de entrega que modificar");
        }
        List<String> cambios = new ArrayList<>();
        actualizar(pedido.getTelefonoContacto(), r.getTelefonoContacto(), pedido::setTelefonoContacto, "teléfono", cambios);
        actualizar(pedido.getReceptorNombre(), r.getReceptorNombre(), pedido::setReceptorNombre, "quién recibe", cambios);
        actualizar(pedido.getReceptorDocumento(), r.getReceptorDocumento(), pedido::setReceptorDocumento, "DNI", cambios);
        actualizar(pedido.getSedeRecojo(), r.getSedeRecojo(), pedido::setSedeRecojo, "sede de recojo", cambios);
        actualizar(pedido.getDireccionEntrega(), r.getDireccionEntrega(), pedido::setDireccionEntrega, "dirección", cambios);
        actualizar(pedido.getReferenciaEntrega(), r.getReferenciaEntrega(), pedido::setReferenciaEntrega, "referencia", cambios);
        actualizar(pedido.getDepartamentoEntrega(), r.getDepartamentoEntrega(), pedido::setDepartamentoEntrega, "departamento", cambios);
        actualizar(pedido.getProvinciaEntrega(), r.getProvinciaEntrega(), pedido::setProvinciaEntrega, "provincia", cambios);
        actualizar(pedido.getDistritoEntrega(), r.getDistritoEntrega(), pedido::setDistritoEntrega, "distrito", cambios);
        actualizar(pedido.getAgencia(), r.getAgencia(), pedido::setAgencia, "agencia", cambios);
        actualizar(pedido.getAgenciaSucursal(), r.getAgenciaSucursal(), pedido::setAgenciaSucursal, "sucursal", cambios);
        actualizar(pedido.getNotaCliente(), r.getNotaCliente(), pedido::setNotaCliente, "nota", cambios);
        if (cambios.isEmpty()) {
            throw new ReglaNegocioException("No hay cambios que guardar");
        }

        // lo que se exige según el tipo de entrega debe seguir completo después de editar
        ConfirmarPedidoRequest comoSolicitud = new ConfirmarPedidoRequest();
        comoSolicitud.setTipoEntrega(pedido.getTipoEntrega());
        comoSolicitud.setTelefonoContacto(pedido.getTelefonoContacto());
        comoSolicitud.setReceptorNombre(pedido.getReceptorNombre());
        comoSolicitud.setReceptorDocumento(pedido.getReceptorDocumento());
        comoSolicitud.setSedeRecojo(pedido.getSedeRecojo());
        comoSolicitud.setDireccionEntrega(pedido.getDireccionEntrega());
        comoSolicitud.setDistritoEntrega(pedido.getDistritoEntrega());
        comoSolicitud.setProvinciaEntrega(pedido.getProvinciaEntrega());
        comoSolicitud.setDepartamentoEntrega(pedido.getDepartamentoEntrega());
        comoSolicitud.setAgencia(pedido.getAgencia());
        comoSolicitud.setAgenciaSucursal(pedido.getAgenciaSucursal());
        validarEntrega(comoSolicitud);

        Pedido guardado = pedidoRepository.save(pedido);
        registrarEvento(guardado, guardado.getEstado(), "Datos de entrega modificados: " + String.join(", ", cambios) + ".", responsable);
        return mapearADto(guardado);
    }

    /**
     * Fija la fecha de envío o entrega acordada con el cliente. Si ya había una, es una reprogramación
     * (por un percance) y el motivo queda a la vista del cliente y en el historial.
     */
    @Transactional
    public PedidoDTO programarEntrega(UUID pedidoId, LocalDate fecha, String motivo, String responsable) {
        Pedido pedido = pedidoPorId(pedidoId);
        if (pedido.getEstado().esFinal()) {
            throw new ConflictoException("El pedido ya está " + pedido.getEstado() + " y no admite una nueva fecha");
        }
        if (pedido.getTipoEntrega() == null) {
            throw new ReglaNegocioException("Este pedido es anterior a los tipos de entrega: no tiene entrega que programar");
        }
        if (fecha.isBefore(LocalDate.now())) {
            throw new ReglaNegocioException("La fecha no puede ser anterior a hoy");
        }
        boolean reprogramacion = pedido.getFechaProgramada() != null;
        pedido.setFechaProgramada(fecha);
        pedido.setMotivoReprogramacion(limpio(motivo));
        Pedido guardado = pedidoRepository.save(pedido);
        registrarEvento(guardado, guardado.getEstado(),
                (reprogramacion ? "Entrega reprogramada" : "Entrega programada") + " para el "
                        + fecha.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) + "."
                        + (guardado.getMotivoReprogramacion() != null ? " Motivo: " + guardado.getMotivoReprogramacion() : ""),
                responsable);
        return mapearADto(guardado);
    }

    /** Borra un pedido cancelado y su historial. El stock ya volvió al cancelarlo y los movimientos de stock se conservan. */
    @Transactional
    public void eliminar(UUID pedidoId) {
        Pedido pedido = pedidoPorId(pedidoId);
        if (pedido.getEstado() != EstadoPedido.CANCELADO) {
            throw new ConflictoException("Solo se pueden eliminar pedidos cancelados. Cancélalo primero para devolver el stock");
        }
        detallePedidoRepository.deleteByPedidoId(pedidoId);
        pedidoEventoRepository.deleteByPedidoId(pedidoId);
        pedidoRepository.delete(pedido);
    }

    // ── helpers privados ─────────────────────────────────────────────
    private Pedido pedidoPorId(UUID pedidoId) {
        return pedidoRepository.findById(pedidoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido no encontrado"));
    }

    /** Si el campo llegó en la petición y cambió, lo aplica y anota qué se modificó. */
    private static void actualizar(String actual, String nuevo, Consumer<String> aplicar, String etiqueta, List<String> cambios) {
        if (nuevo == null) return;
        String valor = limpio(nuevo);
        if (Objects.equals(actual, valor)) return;
        aplicar.accept(valor);
        cambios.add(etiqueta);
    }

    private Pedido aplicarCambioDeEstado(Pedido pedido, EstadoPedido nuevoEstado) {
        return aplicarCambioDeEstado(pedido, nuevoEstado, null, null);
    }

    private Pedido aplicarCambioDeEstado(Pedido pedido, EstadoPedido nuevoEstado,
                                         String detalle, String responsable) {
        EstadoPedido anterior = pedido.getEstado();

        // Si se cancela, el stock vuelve al inventario. Un pedido PENDIENTE nunca descontó stock.
        if (nuevoEstado == EstadoPedido.CANCELADO && anterior != EstadoPedido.PENDIENTE) {
            for (DetallePedido d : detallePedidoRepository.findByPedidoId(pedido.getId())) {
                Variante v = d.getVariante();
                int stockAnterior = v.getStock();
                v.setStock(stockAnterior + d.getCantidad());
                varianteRepository.save(v);
                movimientoStockService.registrar(v, TipoMovimiento.CANCELACION,
                        stockAnterior, v.getStock(), "Pedido cancelado", pedido.getId());
            }
        }

        pedido.setEstado(nuevoEstado);
        if (nuevoEstado == EstadoPedido.CANCELADO) {
            pedido.setPagoPendiente(false);
            pedido.setFechaLimitePago(null);
        }
        if (nuevoEstado.esFinal()) {
            pedido.setEnPausa(false);
            pedido.setMotivoPausa(null);
        }
        Pedido guardado = pedidoRepository.save(pedido);
        registrarEvento(pedido, nuevoEstado,
                detalle != null ? detalle : textoPorDefecto(nuevoEstado, pedido.getTipoEntrega()),
                responsable);
        notificarEstado(guardado, nuevoEstado, detalle);
        return guardado;
    }

    /** Avisa al cliente en la campana cuando su pedido cambia de estado. */
    private void notificarEstado(Pedido p, EstadoPedido estado, String detalle) {
        if (estado == EstadoPedido.CONFIRMADO || estado == EstadoPedido.PENDIENTE) return;
        String cod = codigoCorto(p.getId());
        String titulo = switch (estado) {
            case EN_PREPARACION -> "Estamos preparando tu pedido #" + cod;
            case ENVIADO -> p.getTipoEntrega() == TipoEntrega.RECOJO ? "Tu pedido #" + cod + " está listo para recoger" : "Tu pedido #" + cod + " va en camino";
            case ENTREGADO -> "Pedido #" + cod + " entregado";
            case CANCELADO -> "Pedido #" + cod + " cancelado";
            default -> "Pedido #" + cod + " actualizado";
        };
        String mensaje = detalle != null && !detalle.isBlank() ? detalle : textoPorDefecto(estado, p.getTipoEntrega());
        notificaciones.crear(p.getUsuario(), "PEDIDO", titulo, mensaje, "/mis-pedidos");
    }

    private void registrarEvento(Pedido pedido, EstadoPedido estado, String detalle, String responsable) {
        PedidoEvento e = new PedidoEvento();
        e.setPedido(pedido);
        e.setEstado(estado.name());
        e.setFecha(LocalDateTime.now());
        e.setDetalle(recortar(detalle, 300));
        e.setResponsable(responsable);
        pedidoEventoRepository.save(e);
    }

    private String textoPorDefecto(EstadoPedido estado, TipoEntrega tipo) {
        return switch (estado) {
            case PENDIENTE -> "Pedido pendiente de confirmación";
            case CONFIRMADO -> "Pedido confirmado";
            case EN_PREPARACION -> "La tienda está preparando tu pedido";
            case ENVIADO -> tipo == TipoEntrega.RECOJO ? "Tu pedido está listo para recoger en tienda"
                    : "Tu pedido salió de la tienda";
            case ENTREGADO -> tipo == TipoEntrega.RECOJO ? "Pedido recogido por el cliente" : "Pedido entregado";
            case CANCELADO -> "Pedido cancelado. El stock volvió al inventario";
        };
    }

    private String etiquetaEntrega(TipoEntrega tipo) {
        if (tipo == null) return "sin definir";
        return switch (tipo) {
            case RECOJO -> "recojo en tienda";
            case CONTRAENTREGA -> "contraentrega";
            case DOMICILIO -> "entrega a domicilio";
            case AGENCIA -> "envío por agencia";
        };
    }

    /** Exige los datos mínimos según cómo quiere recibir el cliente su pedido. */
    private void validarEntrega(ConfirmarPedidoRequest r) {
        if (r == null) return;
        if (r.getTipoEntrega() == null) {
            throw new ReglaNegocioException("Elige cómo quieres recibir tu pedido");
        }
        if (vacio(r.getTelefonoContacto())) {
            throw new ReglaNegocioException("Indica un teléfono de contacto");
        }
        switch (r.getTipoEntrega()) {
            case RECOJO -> {
                if (vacio(r.getSedeRecojo())) throw new ReglaNegocioException("Elige la sede donde recogerás tu pedido");
            }
            case CONTRAENTREGA -> {
                if (vacio(r.getDireccionEntrega())) throw new ReglaNegocioException("Indica el lugar donde quieres recibir tu pedido");
                if (vacio(r.getDepartamentoEntrega())) throw new ReglaNegocioException("Indica el departamento del lugar de entrega");
                if (vacio(r.getProvinciaEntrega())) throw new ReglaNegocioException("Indica la provincia del lugar de entrega");
                if (vacio(r.getDistritoEntrega())) throw new ReglaNegocioException("Indica el distrito del lugar de entrega");
            }
            case DOMICILIO -> {
                if (vacio(r.getDireccionEntrega())) throw new ReglaNegocioException("Indica tu dirección de entrega");
                if (vacio(r.getDepartamentoEntrega())) throw new ReglaNegocioException("Indica el departamento de entrega");
                if (vacio(r.getProvinciaEntrega())) throw new ReglaNegocioException("Indica la provincia de entrega");
                if (vacio(r.getDistritoEntrega())) throw new ReglaNegocioException("Indica el distrito de entrega");
            }
            case AGENCIA -> {
                if (vacio(r.getDepartamentoEntrega())) throw new ReglaNegocioException("Indica el departamento de destino");
                if (vacio(r.getProvinciaEntrega())) throw new ReglaNegocioException("Indica la provincia de destino");
                if (vacio(r.getAgencia())) throw new ReglaNegocioException("Elige la empresa de transporte");
                if (vacio(r.getAgenciaSucursal())) throw new ReglaNegocioException("Indica la sucursal donde recogerás el envío");
                if (vacio(r.getReceptorNombre())) throw new ReglaNegocioException("Indica el nombre de quien recogerá el envío");
                if (vacio(r.getReceptorDocumento())) throw new ReglaNegocioException("Indica el DNI de quien recogerá el envío");
            }
        }
    }

    private void aplicarEntrega(Pedido pedido, ConfirmarPedidoRequest r, Usuario usuario) {
        if (r == null) return;
        aplicarPago(pedido, r);
        pedido.setTipoEntrega(r.getTipoEntrega());
        pedido.setTelefonoContacto(limpio(r.getTelefonoContacto()));
        pedido.setReceptorNombre(vacio(r.getReceptorNombre()) ? usuario.getNombre() : limpio(r.getReceptorNombre()));
        pedido.setReceptorDocumento(limpio(r.getReceptorDocumento()));
        pedido.setSedeRecojo(limpio(r.getSedeRecojo()));
        pedido.setDireccionEntrega(limpio(r.getDireccionEntrega()));
        pedido.setReferenciaEntrega(limpio(r.getReferenciaEntrega()));
        pedido.setDistritoEntrega(limpio(r.getDistritoEntrega()));
        pedido.setProvinciaEntrega(limpio(r.getProvinciaEntrega()));
        pedido.setDepartamentoEntrega(limpio(r.getDepartamentoEntrega()));
        pedido.setAgencia(limpio(r.getAgencia()));
        pedido.setAgenciaSucursal(limpio(r.getAgenciaSucursal()));
        pedido.setNotaCliente(limpio(r.getNotaCliente()));
    }

    /** Registra cómo paga el cliente y deja el pago en el estado que corresponde a ese método. */
    private void aplicarPago(Pedido pedido, ConfirmarPedidoRequest r) {
        if (Boolean.TRUE.equals(r.getPagarDespues())) {   // sin pago por ahora: el cliente paga desde «Mis pedidos»
            pedido.setPagoPendiente(true);
            pedido.setFechaLimitePago(LocalDateTime.now().plusHours(horasLimitePago));
            return;
        }
        MetodoPago m = r.getMetodoPago();
        if (m == null) return;
        fijarPago(pedido, m, r.getReferenciaPago());
    }

    private void fijarPago(Pedido pedido, MetodoPago m, String referencia) {
        pedido.setMetodoPago(m);
        pedido.setReferenciaPago(limpio(referencia));
        switch (m) {
            case TARJETA -> {   // pago simulado: se considera cobrado al instante
                pedido.setEstadoPago(EstadoPago.PAGADO);
                pedido.setFechaPago(LocalDateTime.now());
            }
            case YAPE, PLIN -> pedido.setEstadoPago(EstadoPago.POR_VERIFICAR);
            case EFECTIVO -> pedido.setEstadoPago(EstadoPago.PENDIENTE_COBRO);
        }
    }

    private void validarPago(ConfirmarPedidoRequest r) {
        if (Boolean.TRUE.equals(r.getPagarDespues())) return;
        MetodoPago m = r.getMetodoPago();
        if (m == null) return;
        if (m == MetodoPago.EFECTIVO && r.getTipoEntrega() == TipoEntrega.AGENCIA) {
            throw new ReglaNegocioException("En envíos a otra región el pedido debe pagarse antes de despacharlo");
        }
        if ((m == MetodoPago.YAPE || m == MetodoPago.PLIN) && vacio(r.getReferenciaPago())) {
            throw new ReglaNegocioException("Indica el número de operación de tu " + (m == MetodoPago.YAPE ? "Yape" : "Plin"));
        }
    }

    /** La tienda confirma que el Yape/Plin llegó (o que cobró en efectivo). */
    @Transactional
    public PedidoDTO verificarPago(UUID pedidoId, String responsable) {
        Pedido pedido = pedidoRepository.findById(pedidoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido no encontrado"));
        if (pedido.getMetodoPago() == null) {
            throw new ReglaNegocioException("Este pedido no tiene un pago registrado");
        }
        if (pedido.getEstado() == EstadoPedido.CANCELADO) {
            throw new ConflictoException("El pedido está cancelado");
        }
        if (pedido.getEstadoPago() == EstadoPago.PAGADO) {
            throw new ConflictoException("El pago de este pedido ya está confirmado");
        }
        pedido.setEstadoPago(EstadoPago.PAGADO);
        pedido.setFechaPago(LocalDateTime.now());
        Pedido guardado = pedidoRepository.save(pedido);
        registrarEvento(guardado, guardado.getEstado(),
                "Pago confirmado (" + pedido.getMetodoPago()
                        + (pedido.getReferenciaPago() != null ? ", " + pedido.getReferenciaPago() : "") + ")",
                responsable);
        PedidoDTO dto = mapearADto(guardado);
        avisarPagoConfirmado(guardado, dto);
        return dto;
    }

    private void avisarPagoConfirmado(Pedido p, PedidoDTO dto) {
        notificaciones.crear(p.getUsuario(), "PAGO_CONFIRMADO", "Pago confirmado · pedido #" + codigoCorto(p.getId()),
                "Recibimos tu pago. Ya puedes ver tu comprobante en «Mis pedidos».", "/mis-pedidos");
        correos.comprobante(dto, p.getUsuario().getEmail());
    }

    /** El cliente paga un pedido que había dejado pendiente de pago. */
    @Transactional
    public PedidoDTO pagarPedido(String email, UUID pedidoId, PagarPedidoRequest r) {
        Usuario usuario = usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));
        Pedido pedido = pedidoPorId(pedidoId);
        if (!pedido.getUsuario().getId().equals(usuario.getId())) {
            throw new AccessDeniedException("Este pedido no te pertenece");
        }
        if (pedido.getEstado() == EstadoPedido.CANCELADO) {
            throw new ConflictoException("El pedido está cancelado");
        }
        if (!Boolean.TRUE.equals(pedido.getPagoPendiente())) {
            throw new ConflictoException("Este pedido no tiene un pago pendiente");
        }
        MetodoPago m = r.getMetodoPago();
        if (m == MetodoPago.EFECTIVO && pedido.getTipoEntrega() == TipoEntrega.AGENCIA) {
            throw new ReglaNegocioException("En envíos a otra región el pedido debe pagarse antes de despacharlo");
        }
        if ((m == MetodoPago.YAPE || m == MetodoPago.PLIN) && vacio(r.getReferenciaPago())) {
            throw new ReglaNegocioException("Indica el número de operación de tu " + (m == MetodoPago.YAPE ? "Yape" : "Plin"));
        }
        pedido.setPagoPendiente(false);
        pedido.setFechaLimitePago(null);
        fijarPago(pedido, m, r.getReferenciaPago());
        Pedido guardado = pedidoRepository.save(pedido);
        registrarEvento(guardado, guardado.getEstado(), "El cliente registró su pago (" + m + ")", email);
        PedidoDTO dto = mapearADto(guardado);
        if (guardado.getEstadoPago() == EstadoPago.PAGADO) {
            avisarPagoConfirmado(guardado, dto);
        } else {
            notificaciones.crear(usuario, "PEDIDO", "Recibimos tu pago · pedido #" + codigoCorto(pedidoId),
                    m == MetodoPago.EFECTIVO ? "Pagarás en efectivo al recibir o recoger tu pedido."
                            : "Estamos verificando tu pago. Te avisaremos cuando lo confirmemos.", "/mis-pedidos");
        }
        return dto;
    }

    /** La tienda le recuerda al cliente, dentro de la web y por correo, que le falta pagar. */
    @Transactional
    public PedidoDTO recordarPago(UUID pedidoId, String responsable) {
        Pedido pedido = pedidoPorId(pedidoId);
        if (pedido.getEstado() == EstadoPedido.CANCELADO || !Boolean.TRUE.equals(pedido.getPagoPendiente())) {
            throw new ConflictoException("Este pedido no tiene un pago pendiente");
        }
        PedidoDTO dto = mapearADto(pedido);
        notificaciones.crear(pedido.getUsuario(), "PAGO_PENDIENTE", "Recordatorio: te falta pagar el pedido #" + codigoCorto(pedidoId),
                "Paga antes del " + FECHA_AVISO.format(pedido.getFechaLimitePago()) + " para no perder tu reserva.",
                "/pedido/" + pedidoId + "/pagar");
        correos.pagoPendiente(dto, pedido.getUsuario().getEmail(), true);
        registrarEvento(pedido, pedido.getEstado(), "Se recordó el pago al cliente.", responsable);
        return dto;
    }

    /** Cancela los pedidos sin pagar cuyo plazo venció (el stock vuelve al inventario). Lo llama una tarea programada. */
    @Transactional
    public int cancelarPagosVencidos() {
        List<Pedido> vencidos = pedidoRepository
                .findByPagoPendienteTrueAndFechaLimitePagoBeforeAndEstadoNot(LocalDateTime.now(), EstadoPedido.CANCELADO);
        for (Pedido p : vencidos) {
            aplicarCambioDeEstado(p, EstadoPedido.CANCELADO,
                    "Se canceló porque no se pagó a tiempo. Los productos volvieron al inventario", "Sistema");
        }
        return vencidos.size();
    }

    /**
     * Guarda en el pedido lo que la tienda informa al enviar o entregar y devuelve el texto
     * para el historial. Sin datos (llamada antigua) no exige nada.
     */
    private String aplicarDatosDeDespacho(Pedido pedido, EstadoPedido nuevo, CambioEstadoRequest d) {
        if (d == null) return null;
        TipoEntrega tipo = pedido.getTipoEntrega();
        String nota = vacio(d.getNota()) ? "" : " Nota: " + d.getNota().trim();

        if (nuevo == EstadoPedido.ENVIADO) {
            pedido.setFechaEnvio(LocalDateTime.now());
            if (tipo == TipoEntrega.AGENCIA) {
                if (vacio(d.getGuiaSeguimiento())) {
                    throw new ReglaNegocioException("Registra el número de guía de " + pedido.getAgencia());
                }
                pedido.setGuiaSeguimiento(d.getGuiaSeguimiento().trim());
                return "Enviado por " + pedido.getAgencia() + " a " + pedido.getProvinciaEntrega() + ", " + pedido.getDepartamentoEntrega()
                        + ". Guía " + pedido.getGuiaSeguimiento() + "." + nota;
            }
            if (tipo == TipoEntrega.DOMICILIO || tipo == TipoEntrega.CONTRAENTREGA) {
                if (vacio(d.getMotorizado())) {
                    throw new ReglaNegocioException("Indica qué motorizado llevará el pedido");
                }
                pedido.setMotorizado(d.getMotorizado().trim());
                pedido.setMotorizadoTelefono(limpio(d.getMotorizadoTelefono()));
                return "Salió con el motorizado " + pedido.getMotorizado() + "." + nota;
            }
            return "Listo para recoger en " + (pedido.getSedeRecojo() != null ? pedido.getSedeRecojo() : "tienda") + "." + nota;
        }

        if (nuevo == EstadoPedido.ENTREGADO) {
            pedido.setFechaEntrega(LocalDateTime.now());
            if (pedido.getEstadoPago() == EstadoPago.PENDIENTE_COBRO) {   // se cobró en mano al entregar
                pedido.setEstadoPago(EstadoPago.PAGADO);
                pedido.setFechaPago(LocalDateTime.now());
            }
            String quien = !vacio(d.getReceptorNombre()) ? d.getReceptorNombre().trim() : pedido.getReceptorNombre();
            pedido.setEntregadoA(quien);
            return (tipo == TipoEntrega.RECOJO ? "Recogido por " : "Recibido por ")
                    + (quien != null ? quien : "el cliente") + "." + nota;
        }

        return vacio(d.getNota()) ? null : d.getNota().trim();
    }

    private static boolean vacio(String s) {
        return s == null || s.isBlank();
    }

    private static String limpio(String s) {
        return vacio(s) ? null : s.trim();
    }

    private static String recortar(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }

    private EntregaDTO mapearEntrega(Pedido p) {
        if (p.getTipoEntrega() == null) return null;
        EntregaDTO e = new EntregaDTO();
        e.setTipo(p.getTipoEntrega().name());
        e.setFechaProgramada(p.getFechaProgramada());
        e.setMotivoReprogramacion(p.getMotivoReprogramacion());
        e.setTelefonoContacto(p.getTelefonoContacto());
        e.setReceptorNombre(p.getReceptorNombre());
        e.setReceptorDocumento(p.getReceptorDocumento());
        e.setSedeRecojo(p.getSedeRecojo());
        e.setDireccionEntrega(p.getDireccionEntrega());
        e.setReferenciaEntrega(p.getReferenciaEntrega());
        e.setDistritoEntrega(p.getDistritoEntrega());
        e.setProvinciaEntrega(p.getProvinciaEntrega());
        e.setDepartamentoEntrega(p.getDepartamentoEntrega());
        e.setAgencia(p.getAgencia());
        e.setAgenciaSucursal(p.getAgenciaSucursal());
        e.setNotaCliente(p.getNotaCliente());
        e.setMotorizado(p.getMotorizado());
        e.setMotorizadoTelefono(p.getMotorizadoTelefono());
        e.setGuiaSeguimiento(p.getGuiaSeguimiento());
        e.setEntregadoA(p.getEntregadoA());
        e.setFechaEnvio(p.getFechaEnvio());
        e.setFechaEntrega(p.getFechaEntrega());
        return e;
    }

    private String mensajeTransicionInvalida(EstadoPedido actual, EstadoPedido nuevo) {
        if (actual == EstadoPedido.CANCELADO) {
            return "El pedido ya está cancelado";
        }
        if (actual.esFinal()) {
            return "El pedido ya está " + actual + " y no admite más cambios";
        }
        String permitidos = actual.siguientes().stream().map(Enum::name).collect(Collectors.joining(", "));
        return "No se puede pasar un pedido de " + actual + " a " + nuevo
                + ". Estados permitidos: " + permitidos;
    }

    private PedidoDTO mapearADto(Pedido pedido) {
        List<DetallePedidoDTO> detalles = detallePedidoRepository.findByPedidoId(pedido.getId())
                .stream()
                .map(d -> new DetallePedidoDTO(
                        d.getVariante().getProductoBase().getNombre(),
                        d.getVariante().getSku(),
                        d.getCantidad(),
                        d.getPrecioUnitario(),
                        d.getSubtotal()
                ))
                .collect(Collectors.toList());

        List<String> siguientes = pedido.getEstado().siguientes().stream()
                .map(Enum::name).collect(Collectors.toList());

        List<PedidoEventoDTO> historial = pedidoEventoRepository
                .findByPedidoIdOrderByFechaAsc(pedido.getId())
                .stream()
                .map(e -> new PedidoEventoDTO(e.getEstado(), e.getFecha(), e.getDetalle(), e.getResponsable()))
                .collect(Collectors.toList());

        PedidoDTO dto = new PedidoDTO(pedido.getId(), pedido.getFecha(), pedido.getEstado().name(),
                pedido.getTotal(), detalles, siguientes);
        dto.setCostoEnvio(pedido.getCostoEnvio() != null ? pedido.getCostoEnvio() : BigDecimal.ZERO);
        dto.setEnPausa(Boolean.TRUE.equals(pedido.getEnPausa()));
        dto.setPagoPendiente(Boolean.TRUE.equals(pedido.getPagoPendiente()));
        dto.setFechaLimitePago(pedido.getFechaLimitePago());
        dto.setMotivoPausa(pedido.getMotivoPausa());
        dto.setClienteNombre(pedido.getUsuario().getNombre());
        dto.setClienteEmail(pedido.getUsuario().getEmail());
        dto.setEntrega(mapearEntrega(pedido));
        dto.setHistorial(historial);
        if (pedido.getMetodoPago() != null) {
            dto.setPago(new PagoDTO(pedido.getMetodoPago().name(),
                    pedido.getEstadoPago() != null ? pedido.getEstadoPago().name() : null,
                    pedido.getReferenciaPago(), pedido.getFechaPago()));
        } else if (Boolean.TRUE.equals(pedido.getPagoPendiente())) {
            dto.setPago(new PagoDTO("PENDIENTE", "PENDIENTE_PAGO", null, null));
        }
        return dto;
    }
}