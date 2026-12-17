export type RolUsuario = 'cooperativa' | 'comprador';

export interface Usuario {
  id: string;
  rol: RolUsuario;
  cooperativaId: string | null;
}

export interface ProductoCatalogo {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: string;
  cantidad_disponible: number;
  cooperativa_id: string;
  cooperativa_nombre: string;
}

export interface ProductoGestion {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: string;
  cantidad_disponible: number;
  activo: boolean;
  creado_en: string;
}

export interface ProductoEntrada {
  nombre: string;
  descripcion: string | null;
  precio: number;
  cantidad_disponible: number;
}

export type CambiosProducto = Partial<ProductoEntrada> & {
  activo?: boolean;
};

export interface ProductoEnPedido {
  producto_id: string;
  nombre: string;
  cantidad: number;
  precio_unitario: string;
}

export interface PedidoGestion {
  id: string;
  estado: 'pendiente' | 'preparado' | 'entregado';
  creado_en: string;
  preparado_en: string | null;
  productos: ProductoEnPedido[];
}

export interface PedidoActualizado {
  id: string;
  estado: 'pendiente' | 'preparado' | 'entregado';
  creado_en: string;
  preparado_en: string | null;
}

export interface Ventas {
  ventas_por_producto: Array<{
    producto_id: string;
    nombre: string;
    cantidad_vendida: string;
  }>;
  ventas_por_mes: Array<{
    mes: string;
    total_ventas: string;
  }>;
}
