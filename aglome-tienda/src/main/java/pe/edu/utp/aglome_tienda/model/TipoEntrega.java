package pe.edu.utp.aglome_tienda.model;

/** Cómo recibe el cliente su pedido. */
public enum TipoEntrega {
    RECOJO,          // recoge en una sede de la tienda
    CONTRAENTREGA,   // la tienda lleva el pedido a un lugar acordado y cobra al entregar
    DOMICILIO,       // motorizado de la tienda lleva el pedido a la dirección del cliente
    AGENCIA          // envío por empresa de transporte (Shalom, Olva…) a otra ciudad o departamento
}
