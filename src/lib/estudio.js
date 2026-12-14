import { supabase } from "./supabaseClient.js";

// "Mi Estudio" -- ver supabase/schema.sql (tablas miembros_estudio,
// invitaciones_estudio, miembro_clientes_cartera) para el esquema y las
// politicas RLS reales. Este archivo solo arma las llamadas; quien puede
// escribir que (solo un owner administra miembros/permisos) se decide en
// la base de datos, no aca.

const genCodigo = () => {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O/1/I para dictarlo sin ambiguedad
  let c = "";
  for (let i = 0; i < 10; i++) c += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  return c;
};

// auth.users no es accesible directo desde el cliente -- listar_miembros_estudio()
// es una funcion SECURITY DEFINER (ver schema.sql) que expone el email de
// cada miembro, pero solo dentro del estudio del propio usuario que llama.
export async function listarMiembros() {
  const { data, error } = await supabase.rpc("listar_miembros_estudio");
  if (error) { console.error("[estudio] listarMiembros", error); return []; }
  return data || [];
}

export async function listarInvitacionesEstudio(estudioId) {
  const { data, error } = await supabase
    .from("invitaciones_estudio")
    .select("id,codigo,activo,usado_por,created_at")
    .eq("estudio_id", estudioId)
    .order("created_at", { ascending: false });
  if (error) { console.error("[estudio] listarInvitacionesEstudio", error); return []; }
  return data || [];
}

export async function crearInvitacionEstudio(estudioId, creadoPor) {
  const codigo = genCodigo();
  const { data, error } = await supabase
    .from("invitaciones_estudio")
    .insert({ estudio_id: estudioId, codigo, creado_por: creadoPor })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function revocarInvitacionEstudio(id) {
  const { error } = await supabase.from("invitaciones_estudio").update({ activo: false }).eq("id", id);
  if (error) throw error;
}

export async function canjearInvitacionEstudio(codigo) {
  const { data, error } = await supabase.rpc("canjear_invitacion_estudio", { p_codigo: codigo.trim().toUpperCase() });
  if (error) throw error;
  return data;
}

export async function eliminarMiembro(estudioId, userId) {
  const { error } = await supabase.from("miembros_estudio").delete().eq("estudio_id", estudioId).eq("user_id", userId);
  if (error) throw error;
}

export async function setAccesoCarteraRestringido(estudioId, userId, restringido) {
  const { error } = await supabase
    .from("miembros_estudio")
    .update({ acceso_cartera_restringido: restringido })
    .eq("estudio_id", estudioId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function listarClientesAsignados(estudioId, userId) {
  const { data, error } = await supabase
    .from("miembro_clientes_cartera")
    .select("cartera_cliente_id")
    .eq("estudio_id", estudioId)
    .eq("user_id", userId);
  if (error) { console.error("[estudio] listarClientesAsignados", error); return []; }
  return (data || []).map((r) => r.cartera_cliente_id);
}

export async function asignarClienteCartera(estudioId, userId, clienteId) {
  const { error } = await supabase
    .from("miembro_clientes_cartera")
    .insert({ estudio_id: estudioId, user_id: userId, cartera_cliente_id: clienteId });
  if (error) throw error;
}

export async function quitarClienteCartera(estudioId, userId, clienteId) {
  const { error } = await supabase
    .from("miembro_clientes_cartera")
    .delete()
    .eq("estudio_id", estudioId)
    .eq("user_id", userId)
    .eq("cartera_cliente_id", clienteId);
  if (error) throw error;
}
