export type Rol = "admin" | "normal";
export type TipoEvento = "casa" | "cena" | "especial" | "salida";
export type EstadoEvento = "programado" | "en_curso" | "pinchado" | "cancelado";
export type Respuesta = "voy" | "no_voy" | "tal_vez";

export type Usuario = {
  id: string;
  grupo_id: string;
  nombre: string;
  apodo: string | null;
  color: string;
  /** Versión de la foto de perfil, o null si no tiene. */
  foto_version: number | null;
  telefono: string | null;
  cumple: string | null; // "AAAA-MM-DD"
  rol: Rol;
  activo: boolean;
  /** La misma persona en otros grupos tiene la misma cuenta_id. */
  cuenta_id?: string;
};

export type Evento = {
  id: string;
  tipo: TipoEvento;
  subtipo: string | null;
  titulo: string | null;
  lugar: string | null;
  hora_citada: Date;
  fecha_fin: Date | null;
  anfitrion_id: string | null;
  creado_por: string;
  usa_qr: boolean;
  qr_abierto_por: string | null;
  hora_pinche: Date | null;
  estado: EstadoEvento;
  es_retroactivo: boolean;
  /** Las respuestas no cuentan para los puntos (juntada de antes de la app). */
  sin_respuestas: boolean;
  /** Salidas: quién la organiza (null = el que la creó). */
  organizador_id: string | null;
  /** Salidas con previa: a qué hora van al boliche. */
  hora_boliche: Date | null;
  /** La canceló un admin cuando ya había terminado: al reactivarla vuelve a contar como terminada. */
  cancelada_ya_terminada: boolean;
  /** Salidas: cuándo se fueron de la previa y cuándo entraron al boliche. */
  fin_previa: Date | null;
  inicio_boliche: Date | null;
  notas: string | null;
};

export type Invitacion = {
  user_id: string;
  rsvp: Respuesta | null;
  respondido_at: Date | null;
};

export type CambioRsvp = {
  user_id: string;
  de: Respuesta | null;
  a: Respuesta;
  at: Date;
};

/** El grupo con su configuración. */
export type Configuracion = {
  /** Cuánto vale cada cosa en la tabla (los de fábrica si el grupo no los cambió). */
  puntos: import("./calculos/puntos").ValoresPuntos;
  /** true si el grupo cambió los puntos de fábrica. */
  puntos_propios: boolean;
  /** Desde cuándo cuenta el "conteo actual" (si se reinició), o null. */
  conteo_desde: Date | null;
  id: string;
  codigo: string;
  nombre_grupo: string;
  tolerancia_min: number;
  umbral_salida_min: number;
  horas_aviso_pinche: number;
  horas_ultimo_momento: number;
};

export function nombreCorto(u: Pick<Usuario, "nombre" | "apodo">): string {
  return u.apodo?.trim() || u.nombre;
}
