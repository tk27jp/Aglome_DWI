package pe.edu.utp.aglome_tienda.service;

import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import pe.edu.utp.aglome_tienda.dto.DetallePedidoDTO;
import pe.edu.utp.aglome_tienda.dto.PedidoDTO;

import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Envía los correos de la tienda (pago pendiente y comprobante). Se ejecuta en segundo plano:
 * si el correo falla, la compra no se ve afectada y el error queda en el log.
 * Sin MAIL_USUARIO configurado no envía nada y solo escribe en el log.
 */
@Slf4j
@Service
public class CorreoService {

    private static final DateTimeFormatter FECHA = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final ObjectProvider<JavaMailSender> remitente;
    private final String usuarioCorreo;
    private final String urlBase;
    private final String nombreTienda;

    public CorreoService(ObjectProvider<JavaMailSender> remitente,
                         @Value("${spring.mail.username:}") String usuarioCorreo,
                         @Value("${aglome.url-base:http://localhost:8080}") String urlBase,
                         @Value("${aglome.nombre:Aglome Perú}") String nombreTienda) {
        this.remitente = remitente;
        this.usuarioCorreo = usuarioCorreo;
        this.urlBase = urlBase.endsWith("/") ? urlBase.substring(0, urlBase.length() - 1) : urlBase;
        this.nombreTienda = nombreTienda;
    }

    @Async
    public void pagoPendiente(PedidoDTO p, String para, boolean esRecordatorio) {
        String codigo = codigo(p);
        String titulo = esRecordatorio ? "Recordatorio: te falta pagar tu pedido #" + codigo : "Te falta pagar tu pedido #" + codigo;
        String limite = p.getFechaLimitePago() != null
                ? "<p>Tienes hasta el <strong>" + FECHA.format(p.getFechaLimitePago()) + "</strong> para pagar; después el pedido se cancela y los productos vuelven al inventario.</p>" : "";
        String cuerpo = "<p>Hola " + esc(p.getClienteNombre()) + ", reservamos tus productos pero <strong>aún falta el pago</strong>.</p>"
                + limite + detalle(p)
                + boton(urlBase + "/pedido/" + p.getId() + "/pagar", "Pagar ahora");
        enviar(para, titulo, plantilla(titulo, cuerpo));
    }

    @Async
    public void comprobante(PedidoDTO p, String para) {
        String codigo = codigo(p);
        String titulo = "Pago confirmado · comprobante del pedido #" + codigo;
        String metodo = p.getPago() != null && p.getPago().getMetodo() != null ? p.getPago().getMetodo() : "";
        String cuerpo = "<p>Hola " + esc(p.getClienteNombre()) + ", ¡gracias por tu compra! <strong>Recibimos tu pago</strong>"
                + (metodo.isEmpty() ? "" : " (" + esc(metodo) + ")") + ".</p>"
                + detalle(p) + entrega(p)
                + "<p style=\"color:#667\">Este documento es un comprobante informativo del pedido y no reemplaza a una boleta o factura electrónica.</p>"
                + boton(urlBase + "/mis-pedidos", "Ver mi pedido");
        enviar(para, titulo, plantilla(titulo, cuerpo));
    }

    // ── armado del HTML ──────────────────────────────────────────────
    private String detalle(PedidoDTO p) {
        StringBuilder filas = new StringBuilder();
        BigDecimal productos = BigDecimal.ZERO;
        if (p.getDetalles() != null) {
            for (DetallePedidoDTO d : p.getDetalles()) {
                productos = productos.add(d.getSubtotal());
                filas.append("<tr><td style=\"padding:6px 8px;border-bottom:1px solid #e5e8ef\">").append(esc(d.getProductoNombre()))
                        .append("<br><small style=\"color:#667\">").append(esc(d.getSku())).append("</small></td>")
                        .append("<td align=\"center\" style=\"padding:6px 8px;border-bottom:1px solid #e5e8ef\">").append(d.getCantidad()).append("</td>")
                        .append("<td align=\"right\" style=\"padding:6px 8px;border-bottom:1px solid #e5e8ef\">").append(soles(d.getSubtotal())).append("</td></tr>");
            }
        }
        BigDecimal envio = p.getCostoEnvio() == null ? BigDecimal.ZERO : p.getCostoEnvio();
        return "<table width=\"100%\" cellspacing=\"0\" style=\"border-collapse:collapse;font-size:14px;margin:12px 0\">"
                + "<tr style=\"background:#f1f4fa\"><th align=\"left\" style=\"padding:6px 8px\">Producto</th><th style=\"padding:6px 8px\">Cant.</th><th align=\"right\" style=\"padding:6px 8px\">Subtotal</th></tr>"
                + filas
                + "<tr><td colspan=\"2\" align=\"right\" style=\"padding:6px 8px\">Productos</td><td align=\"right\" style=\"padding:6px 8px\">" + soles(productos) + "</td></tr>"
                + "<tr><td colspan=\"2\" align=\"right\" style=\"padding:6px 8px\">Envío</td><td align=\"right\" style=\"padding:6px 8px\">" + (envio.signum() == 0 ? "Sin costo / en destino" : soles(envio)) + "</td></tr>"
                + "<tr><td colspan=\"2\" align=\"right\" style=\"padding:6px 8px\"><strong>Total</strong></td><td align=\"right\" style=\"padding:6px 8px\"><strong>" + soles(p.getTotal()) + "</strong></td></tr>"
                + "</table>";
    }

    private String entrega(PedidoDTO p) {
        if (p.getEntrega() == null) return "";
        var e = p.getEntrega();
        String donde = switch (e.getTipo() == null ? "" : e.getTipo()) {
            case "RECOJO" -> "Recojo en tienda: " + nz(e.getSedeRecojo());
            case "AGENCIA" -> "Envío por " + nz(e.getAgencia()) + " (" + nz(e.getAgenciaSucursal()) + "), " + nz(e.getProvinciaEntrega()) + ", " + nz(e.getDepartamentoEntrega());
            default -> nz(e.getDireccionEntrega()) + ", " + nz(e.getDistritoEntrega()) + ", " + nz(e.getProvinciaEntrega()) + ", " + nz(e.getDepartamentoEntrega());
        };
        return "<p><strong>Entrega:</strong> " + esc(donde) + "<br><strong>Recibe:</strong> " + esc(nz(e.getReceptorNombre())) + " · " + esc(nz(e.getTelefonoContacto())) + "</p>";
    }

    private String plantilla(String titulo, String cuerpo) {
        return "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1c2333\">"
                + "<div style=\"background:#0050b3;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0\"><strong style=\"font-size:20px\">" + esc(nombreTienda) + "</strong></div>"
                + "<div style=\"border:1px solid #e5e8ef;border-top:0;padding:20px;border-radius:0 0 8px 8px\">"
                + "<h2 style=\"margin-top:0;font-size:18px\">" + esc(titulo) + "</h2>" + cuerpo + "</div></div>";
    }

    private String boton(String url, String texto) {
        return "<p style=\"margin:20px 0\"><a href=\"" + esc(url) + "\" style=\"background:#0050b3;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold\">" + esc(texto) + "</a></p>";
    }

    // ── envío ────────────────────────────────────────────────────────
    private void enviar(String para, String asunto, String html) {
        JavaMailSender sender = remitente.getIfAvailable();
        if (sender == null || usuarioCorreo == null || usuarioCorreo.isBlank()) {
            log.info("Correo NO enviado (falta configurar MAIL_USUARIO). Para: {} · Asunto: {}", para, asunto);
            return;
        }
        try {
            MimeMessage msg = sender.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, "UTF-8");
            h.setFrom(usuarioCorreo, nombreTienda);
            h.setTo(para);
            h.setSubject(asunto);
            h.setText(html, true);
            sender.send(msg);
            log.info("Correo enviado a {}: {}", para, asunto);
        } catch (Exception e) {
            log.warn("No se pudo enviar el correo a {}: {}", para, e.getMessage());
        }
    }

    private static String codigo(PedidoDTO p) {
        return p.getId().toString().substring(0, 8).toUpperCase(Locale.ROOT);
    }

    private static String soles(BigDecimal v) {
        return "S/ " + (v == null ? "0.00" : v.setScale(2, java.math.RoundingMode.HALF_UP).toPlainString());
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }

    private static String esc(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
}