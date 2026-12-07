export interface Usuario {
  id: string;
  cooperativaId: string;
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
  estado: 'pendiente' | 'preparado';
  creado_en: string;
  preparado_en: string | null;
  productos: ProductoEnPedido[];
}

export interface PedidoActualizado {
  id: string;
  estado: 'pendiente' | 'preparado';
  creado_en: string;
  preparado_en: string | null;
}
