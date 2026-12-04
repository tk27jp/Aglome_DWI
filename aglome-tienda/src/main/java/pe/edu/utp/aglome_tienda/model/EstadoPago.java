package pe.edu.utp.aglome_tienda.model;

public enum EstadoPago {
    POR_VERIFICAR,    // Yape/Plin: la tienda debe confirmar que llegó el dinero
    PENDIENTE_COBRO,  // efectivo: se cobra al entregar
    PAGADO
}
