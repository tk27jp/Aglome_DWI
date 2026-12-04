package pe.edu.utp.aglome_tienda.model;

/** Cómo paga el cliente. */
public enum MetodoPago {
    TARJETA,   // tarjeta de crédito o débito (pago simulado en esta versión)
    YAPE,      // el cliente yapea y registra el número de operación
    PLIN,      // igual que Yape
    EFECTIVO   // paga al recibir o al recoger
}
