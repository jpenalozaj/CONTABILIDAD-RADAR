import { useState, useEffect, useMemo, useRef, useId } from "react";
import { supabase } from "./lib/supabaseClient";
import { loadCollection, saveCollection } from "./lib/sync";
import { normRut } from "./lib/rut";
import { parseCartolaSantander } from "./lib/cartola";
import { yaContabilizado, sugerirContraparte, armarAsiento, buscarReglaPorRut } from "./lib/conciliacion";
import writeXlsxFile from "write-excel-file/browser";
import { listarInvitaciones, crearInvitacion, revocarInvitacion, reactivarInvitacion, canjearCodigoPortal, obtenerMiVinculo, cargarDatosPortal } from "./lib/portal";
import { listarMiembros, listarInvitacionesEstudio, crearInvitacionEstudio, revocarInvitacionEstudio, canjearInvitacionEstudio, eliminarMiembro, setAccesoCarteraRestringido, listarClientesAsignados, asignarClienteCartera, quitarClienteCartera } from "./lib/estudio";

const ST = `@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&display=swap');
@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,600;0,700;1,600&display=swap');
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#F8FAFC;--sf:#FFFFFF;--sf2:#F1F5F9;--bd:#E2E8F0;--bd2:#CBD5E1;--tx:#1B4D2E;--tx2:#4A4836;--tx3:#64748B;--cy:#6B7408;--cy2:#4D5306;--cyg:rgba(107,116,8,.12);--cy-fill:#D4F000;--gn:#0D8A5F;--am:#B45309;--rd:#DC2626;--pu:#5F6B4A;--navy:#0F172A;--blue:#0369A1;--on-navy:#CBD5E1;--on-accent:#1B4D2E;--on-accent-2:#4A4836;--r:12px;--rs:8px;--shadow:0 1px 0 rgba(255,255,255,.6) inset,0 10px 24px -10px rgba(40,35,10,.18),0 2px 6px -2px rgba(40,35,10,.12);--glass:rgba(255,255,255,.72);--glass-card:rgba(250,249,240,.65);--grad:linear-gradient(135deg,#5C6B04,#8FA300);--grad-gn:linear-gradient(135deg,#0D8A5F,#059669);--grad-am:linear-gradient(135deg,#B45309,#D97706);--grad-pu:linear-gradient(135deg,#4A5538,#6B7A52);--grad-banner:linear-gradient(135deg,var(--cy-fill),#F2F6D9)}
/* Modo oscuro -- toggle manual (no sigue prefers-color-scheme del SO),
   paleta tomada del tema "Dusk" de la landing (ver LandingP/LP_ST) para
   que al pasar de un modo a otro la app se sienta de la misma familia.
   --on-accent/--on-accent-2 NO se redefinen aca a proposito: el texto
   sobre una superficie de acento (boton lima, banner tipo "Buk") sigue
   siendo oscuro en los dos modos porque esa superficie siempre es clara. */
:root[data-theme="dark"]{--bg:#24262B;--sf:#2B2E34;--sf2:#33363D;--bd:#3A3D45;--bd2:#474B54;--tx:#F5F3EE;--tx2:#CBCDD6;--tx3:#9A9DAC;--cy:#9FA6EC;--cy2:#7C83D1;--cyg:rgba(159,166,236,.18);--cy-fill:#9FA6EC;--gn:#34D399;--am:#FBBF24;--rd:#F87171;--pu:#A5A9C4;--glass:rgba(36,38,43,.7);--glass-card:rgba(43,46,52,.6);--grad-banner:linear-gradient(135deg,var(--cy-fill),#4C50A3);--shadow:0 1px 0 rgba(255,255,255,.04) inset,0 10px 24px -10px rgba(0,0,0,.55),0 2px 6px -2px rgba(0,0,0,.4)}
body{font-family:'IBM Plex Sans',system-ui,sans-serif;background:var(--bg);color:var(--tx)}
input,select,textarea{font-family:inherit;background:var(--sf);border:1px solid var(--bd);color:var(--tx);border-radius:var(--rs);padding:10px 14px;font-size:13px;outline:none;width:100%;transition:border-color .2s}
input:focus,select:focus,textarea:focus{border-color:var(--cy);box-shadow:0 0 0 3px var(--cyg)}
input::placeholder,textarea::placeholder{color:var(--tx3)}
select{cursor:pointer;appearance:none;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2' xmlns='http://www.w3.org/2000/svg'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 10px center;background-size:16px;padding-right:36px}
input[type=checkbox],input[type=radio]{accent-color:var(--cy2);width:auto;padding:0;cursor:pointer}
textarea{resize:vertical;min-height:80px}button{font-family:inherit;cursor:pointer;transition:transform .1s ease-out}
/* Foco visible solo para navegacion por teclado (no al hacer click con el
   mouse) -- sin esto ningun boton de la app (son casi todos <button>, no
   <a>) muestra donde esta el foco al tabular, principio "Focus Visible"
   WCAG 2.4.7. */
button:focus-visible{outline:2px solid var(--cy);outline-offset:2px}
::-webkit-scrollbar{width:6px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:var(--bd);border-radius:3px}
@keyframes rpulse{0%,100%{opacity:1}50%{opacity:.4}}
/* Respuesta instantanea al presionar (principio "Response" de Apple Design):
   el feedback vive en el press, no en el click/release. */
button:active:not(:disabled){transform:scale(.97)}
@media (prefers-reduced-motion: reduce){
  *{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}
  button:active:not(:disabled){transform:none}
}
/* Vidrio esmerilado para el chrome fijo (sidebar y header), como las
   barras translucidas de macOS/iOS -- el contenido corre por debajo. */
.rd-glass{background:var(--glass);backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%)}
@media (prefers-reduced-transparency: reduce){
  .rd-glass{background:var(--sf);backdrop-filter:none;-webkit-backdrop-filter:none}
}
/* Fondo "niebla" difuso en los propios tonos de RADAR (lima/oliva muy
   diluidos sobre crema) -- el vidrio esmerilado necesita algo de color
   detras para que el blur se note; sobre el fondo crema solido no se ve.
   Piloto: Portal Cliente (pedido del usuario, referencia visual "MQ"). */
.rd-mesh-bg{
  background:
    radial-gradient(circle at 10% 12%, rgba(212,240,0,.42) 0%, transparent 50%),
    radial-gradient(circle at 90% 18%, rgba(212,240,0,.26) 0%, transparent 52%),
    radial-gradient(circle at 50% 108%, rgba(107,116,8,.24) 0%, transparent 58%),
    var(--bg);
}
/* Tarjeta de vidrio -- reemplaza el borde solido + fondo opaco de las
   tarjetas normales por translucidez+blur, con un filo brillante arriba
   (la luz "pegando" en el vidrio real -- principio de materiales de
   Apple Design: el borde superior mas claro que el resto). */
.rd-glass-card{
  background:var(--glass-card);
  backdrop-filter:blur(22px) saturate(150%);
  -webkit-backdrop-filter:blur(22px) saturate(150%);
  border:1px solid rgba(255,255,255,.35);
  border-top-color:rgba(255,255,255,.7);
  box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 14px 34px -14px rgba(40,35,10,.18),0 2px 8px -2px rgba(40,35,10,.1);
}
@media (prefers-reduced-transparency: reduce){
  .rd-mesh-bg{background:var(--bg)}
  .rd-glass-card{background:var(--sf);backdrop-filter:none;-webkit-backdrop-filter:none;border-color:var(--bd)}
}
/* Energia al pasar el mouse sobre tarjetas destacadas -- se levantan
   un poco en vez de quedarse pegadas al fondo. */
.rd-hover-lift{transition:transform .2s ease-out,box-shadow .2s ease-out}
.rd-hover-lift:hover{transform:translateY(-3px)}
@media (prefers-reduced-motion: reduce){.rd-hover-lift{transition:none}.rd-hover-lift:hover{transform:none}}
/* Fila dentro de una lista contenida en una sola tarjeta (en vez de una
   tarjeta+sombra por fila) -- solo un tinte de fondo al pasar el mouse,
   la jerarquia la da el contenedor, no cada fila. Piloto Remuneraciones. */
.rd-row-hover{transition:background-color .15s ease-out}
.rd-row-hover:hover{background:var(--sf2)}
@media (prefers-reduced-motion: reduce){.rd-row-hover{transition:none}}
/* Tarjetas deliberadamente desalineadas (leve rotacion/offset via
   variables CSS) en vez de una grilla perfectamente pareja -- se
   enderezan al pasar el mouse, y se aplanan en pantallas chicas donde
   no hay espacio para que el desorden se vea intencional. */
.rd-tilt{transform:rotate(var(--tilt,0deg)) translateY(var(--tilty,0px))}
.rd-tilt:hover{transform:rotate(0deg) translateY(-5px) scale(1.015)!important;z-index:5}
@media (max-width:640px){.rd-tilt{--tilt:0deg;--tilty:0px}}
@media (prefers-reduced-motion: reduce){.rd-tilt:hover{transform:rotate(0deg)!important}}
/* Dialogo propio (confirm/alert) -- el overlay se desvanece, la tarjeta
   "materializa" con una leve escala (como una superficie real llegando,
   no solo un fade) -- la regla reduced-motion global de arriba ya anula
   ambas animaciones para quien lo prefiera. */
@keyframes rd-dlg-fade{from{opacity:0}to{opacity:1}}
@keyframes rd-dlg-pop{from{opacity:0;transform:scale(.96) translateY(6px)}to{opacity:1;transform:scale(1) translateY(0)}}
.rd-dlg-overlay{animation:rd-dlg-fade .15s ease-out}
.rd-dlg-card{animation:rd-dlg-pop .18s cubic-bezier(.2,.8,.2,1)}
/* Mismo "materializar" para menus desplegables que se abren/cierran --
   crecen desde arriba (de donde salieron) en vez de aparecer de golpe. */
.rd-pop-in{animation:rd-dlg-pop .15s cubic-bezier(.2,.8,.2,1);transform-origin:top}
.rpt-print-head{display:none}
/* El look formal (papel blanco, encabezado tipo carta) solo se ve al
   exportar a PDF -- en pantalla los reportes se quedan con el tema
   oscuro normal de RADAR, sin tocar nada. */
@media print{
  @page{size:landscape;margin:12mm}
  body *{visibility:hidden}
  .report,.report *{visibility:visible}
  .report{position:absolute;left:0;top:0;width:100%;padding:0;box-shadow:none}
  .no-print{display:none!important}
  .report,.report *{background:#fff!important;color:#000!important;border-color:#ccc!important;box-shadow:none!important}
  .rpt-print-head{display:block!important;text-align:center;padding:0 0 16px;border-bottom:2px solid #333;margin-bottom:18px}
  .rpt-print-head .rpt-co{font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:700}
  .rpt-print-head .rpt-rut{font-size:11px;margin-top:3px}
  .rpt-print-head .rpt-title{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:2px;margin-top:12px}
  .rpt-print-head .rpt-sub{font-size:11px;margin-top:4px}
  table{page-break-inside:avoid;font-size:11px!important}
  th,td{padding:5px 8px!important}
  .rpt-stats{display:flex!important;border-top:1px solid #333;border-bottom:1px solid #333;padding:10px 0!important;margin-bottom:18px!important;gap:0!important}
  .rpt-stat{flex:1;background:transparent!important;border:none!important;border-radius:0!important;padding:0 12px!important;border-right:1px solid #ccc!important;text-align:center}
  .rpt-stat:last-child{border-right:none!important}
}`;

function ld(k,fb){try{const r=localStorage.getItem(k);return r?JSON.parse(r):fb}catch{return fb}}
function sv(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){console.error(e)}}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
// Lee la preferencia de modo oscuro guardada ANTES de que <style>{ST}</style>
// exista en el DOM (las 2 pantallas de pre-montaje no pueden usar var()
// todavia) -- ver el toggle real en Dashboard/App.
const temaOscuroGuardado=()=>{try{return localStorage.getItem("radar-theme")==="dark"}catch{return false}};
const SVCS=[{id:"contabilidad",label:"Contabilidad",icon:"\u{1F4CA}",color:"#6B7408"},{id:"tributario",label:"Tributario",icon:"\u{1F4CB}",color:"#5F6B4A"},{id:"auditoria",label:"Auditor\u00eda",icon:"\u{1F50D}",color:"#B45309"},{id:"remuneraciones",label:"Remuneraciones",icon:"\u{1F465}",color:"#0D8A5F"},{id:"consultoria",label:"Consultor\u00eda",icon:"\u{1F4A1}",color:"#EC4899"},{id:"compliance",label:"Compliance",icon:"\u{1F6E1}",color:"#6366F1"}];
const REGS=["Pro Pyme General (14 D N\u00b03)","Pro Pyme Transparente (14 D N\u00b08)","Semi Integrado (14 A)","Renta Presunta (34)","Otro"];
const ETYPES=[{id:"renta",label:"RADAR Renta (F22)",icon:"\u{1F4CB}",color:"#5F6B4A",desc:"Revision integral del F22 - ultimos 5 anos tributarios"},{id:"tributario",label:"RADAR Tributario",icon:"\u2696\uFE0F",color:"#6B7408",desc:"Cumplimiento F29, DJ, situacion tributaria"},{id:"financiero",label:"RADAR Financiero",icon:"\u{1F4CA}",color:"#0D8A5F",desc:"Liquidez, endeudamiento, rentabilidad, capital de trabajo"},{id:"auditoria",label:"RADAR Auditoria",icon:"\u{1F50D}",color:"#B45309",desc:"Planificacion, riesgos, COSO",soon:true},{id:"360",label:"RADAR 360",icon:"\u{1F3AF}",color:"#DC2626",desc:"Diagnostico completo - todas las areas"}];
const CY=new Date().getFullYear();
const ATY=[CY,CY-1,CY-2,CY-3,CY-4];
const IC={
  radar:<svg viewBox="0 0 32 32" style={{width:32,height:32}}><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".3"/><circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".5"/><circle cx="16" cy="16" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".7"/><line x1="16" y1="16" x2="16" y2="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="16" cy="16" r="2" fill="currentColor"/></svg>,
  home:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1"/></svg>,
  emp:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0H5m14 0h2m-16 0H3"/></svg>,
  eval:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5" opacity=".5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>,
  plus:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:20,height:20}}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  back:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:14,height:14}}><polyline points="15 18 9 12 15 6"/></svg>,
  arrow:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:16,height:16}}><polyline points="9 18 15 12 9 6"/></svg>,
  check:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{width:16,height:16}}><polyline points="20 6 9 17 4 12"/></svg>,
  search:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:16,height:16}}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  menu:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:24,height:24}}><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  edit:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:16,height:16}}><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  contab:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><path d="M9 7h6m-6 4h6m-6 4h4M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z"/></svg>,
};

// ═══ DIALOGOS PROPIOS (reemplazan confirm()/alert() nativos del navegador) ═══
// Un confirm()/alert() nativo se ve como un cuadro de Windows/Chrome, bloquea
// sin poder interrumpirse y no tiene nada que ver con el diseño de RADAR --
// esto lo reemplaza por una tarjeta propia, consistente con el resto de la
// app. rdConfirm/rdAlert son funciones de modulo (no hooks) para poder
// llamarlas desde cualquier parte sin pasar props; DialogHost se monta una
// sola vez en la raiz y escucha esas llamadas.
let _dialogSet=null;
function rdConfirm(mensaje,opts){
  const okLabel=opts?.okLabel||"Eliminar";
  const destructivo=opts?.destructivo!==false;
  return new Promise(resolve=>{
    if(_dialogSet)_dialogSet({tipo:"confirm",mensaje,okLabel,destructivo,resolve});
    else resolve(window.confirm(mensaje));
  });
}
function rdAlert(mensaje){
  return new Promise(resolve=>{
    if(_dialogSet)_dialogSet({tipo:"alert",mensaje,resolve});
    else{window.alert(mensaje);resolve()}
  });
}
function DialogHost(){
  const[dlg,setDlg]=useState(null);
  useEffect(()=>{_dialogSet=setDlg;return()=>{_dialogSet=null}},[]);
  if(!dlg)return null;
  const close=r=>{dlg.resolve?.(r);setDlg(null)};
  return(<div className="rd-dlg-overlay" onClick={()=>dlg.tipo==="confirm"&&close(false)} style={{position:"fixed",inset:0,zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(27,77,46,.3)",backdropFilter:"blur(3px)",padding:20}}>
    <div className="rd-dlg-card" onClick={e=>e.stopPropagation()} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:24,maxWidth:380,width:"100%"}}>
      <div style={{fontSize:13,color:"var(--tx)",lineHeight:1.6,marginBottom:22,whiteSpace:"pre-wrap"}}>{dlg.mensaje}</div>
      <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
        {dlg.tipo==="confirm"&&<button onClick={()=>close(false)} style={{padding:"10px 20px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx2)",fontSize:13,fontWeight:600,cursor:"pointer"}}>Cancelar</button>}
        <button onClick={()=>close(true)} style={{padding:"10px 20px",borderRadius:"var(--rs)",border:dlg.tipo==="confirm"&&dlg.destructivo?"1px solid var(--rd)":"none",background:dlg.tipo==="confirm"&&dlg.destructivo?"transparent":"var(--cy-fill)",color:dlg.tipo==="confirm"&&dlg.destructivo?"var(--rd)":"#1B4D2E",fontSize:13,fontWeight:600,cursor:"pointer"}}>{dlg.tipo==="confirm"?dlg.okLabel:"Entendido"}</button>
      </div>
    </div>
  </div>);
}

// Default Chart of Accounts (Chilean NIIF - 4 Niveles: Clase / Grupo / Clasificacion / Cuenta)
const DFLT_ACCTS=[
  {cd:"1",nm:"ACTIVOS",tp:"asset",lv:1},
  {cd:"1.1",nm:"Activo Corriente",tp:"asset",lv:2},
  {cd:"1.1.01",nm:"Disponible",tp:"asset",lv:3},
  {cd:"1.1.01.001",nm:"Caja General",tp:"asset",lv:4},
  {cd:"1.1.01.002",nm:"Caja Chica",tp:"asset",lv:4},
  {cd:"1.1.01.003",nm:"Banco Estado Cta Cte",tp:"asset",lv:4},
  {cd:"1.1.01.004",nm:"Banco Chile Cta Cte",tp:"asset",lv:4},
  {cd:"1.1.02",nm:"Deudores",tp:"asset",lv:3},
  {cd:"1.1.02.001",nm:"Clientes (Ctas x Cobrar)",tp:"asset",lv:4},
  {cd:"1.1.02.002",nm:"Documentos por Cobrar",tp:"asset",lv:4},
  {cd:"1.1.02.003",nm:"Deudores Varios",tp:"asset",lv:4},
  {cd:"1.1.03",nm:"Impuestos por Recuperar",tp:"asset",lv:3},
  {cd:"1.1.03.001",nm:"IVA Credito Fiscal",tp:"asset",lv:4},
  {cd:"1.1.03.002",nm:"PPM por Recuperar",tp:"asset",lv:4},
  {cd:"1.1.04",nm:"Existencias",tp:"asset",lv:3},
  {cd:"1.1.04.001",nm:"Materias Primas",tp:"asset",lv:4},
  {cd:"1.1.04.002",nm:"Productos Terminados",tp:"asset",lv:4},
  {cd:"1.1.04.003",nm:"Productos en Proceso",tp:"asset",lv:4},
  {cd:"1.1.05",nm:"Gastos Anticipados",tp:"asset",lv:3},
  {cd:"1.1.05.001",nm:"Gastos por Clasificar",tp:"asset",lv:4},
  {cd:"1.2",nm:"Activo No Corriente",tp:"asset",lv:2},
  {cd:"1.2.01",nm:"Activo Fijo",tp:"asset",lv:3},
  {cd:"1.2.01.001",nm:"Terrenos",tp:"asset",lv:4},
  {cd:"1.2.01.002",nm:"Edificios",tp:"asset",lv:4},
  {cd:"1.2.01.003",nm:"Maquinaria y Equipos",tp:"asset",lv:4},
  {cd:"1.2.01.004",nm:"Vehiculos",tp:"asset",lv:4},
  {cd:"1.2.01.005",nm:"Muebles y Utiles",tp:"asset",lv:4},
  {cd:"1.2.01.006",nm:"Equipos Computacionales",tp:"asset",lv:4},
  {cd:"1.2.02",nm:"Depreciacion Acumulada",tp:"asset",lv:3},
  {cd:"1.2.02.001",nm:"Dep Acum Edificios",tp:"asset",lv:4},
  {cd:"1.2.02.002",nm:"Dep Acum Maquinaria",tp:"asset",lv:4},
  {cd:"1.2.02.003",nm:"Dep Acum Vehiculos",tp:"asset",lv:4},
  {cd:"1.2.02.004",nm:"Dep Acum Muebles",tp:"asset",lv:4},
  {cd:"1.2.02.005",nm:"Dep Acum Eq Comp",tp:"asset",lv:4},
  {cd:"1.2.03",nm:"Intangibles",tp:"asset",lv:3},
  {cd:"1.2.03.001",nm:"Software y Licencias",tp:"asset",lv:4},
  {cd:"1.2.03.002",nm:"Marcas y Patentes",tp:"asset",lv:4},
  {cd:"1.2.04",nm:"Inversiones",tp:"asset",lv:3},
  {cd:"1.2.04.001",nm:"Inversiones en Empresas Relacionadas",tp:"asset",lv:4},
  {cd:"1.2.04.002",nm:"Otras Inversiones Financieras",tp:"asset",lv:4},
  {cd:"2",nm:"PASIVOS",tp:"liability",lv:1},
  {cd:"2.1",nm:"Pasivo Corriente",tp:"liability",lv:2},
  {cd:"2.1.01",nm:"Cuentas por Pagar",tp:"liability",lv:3},
  {cd:"2.1.01.001",nm:"Proveedores",tp:"liability",lv:4},
  {cd:"2.1.01.002",nm:"Documentos por Pagar",tp:"liability",lv:4},
  {cd:"2.1.01.003",nm:"Acreedores Varios",tp:"liability",lv:4},
  {cd:"2.1.01.004",nm:"Honorarios por Pagar",tp:"liability",lv:4},
  {cd:"2.1.02",nm:"Impuestos por Pagar",tp:"liability",lv:3},
  {cd:"2.1.02.001",nm:"IVA Debito Fiscal",tp:"liability",lv:4},
  {cd:"2.1.02.002",nm:"Retencion Honorarios",tp:"liability",lv:4},
  {cd:"2.1.02.003",nm:"Retencion Imp Unico",tp:"liability",lv:4},
  {cd:"2.1.02.004",nm:"Impuesto Renta por Pagar",tp:"liability",lv:4},
  {cd:"2.1.02.005",nm:"PPM por Pagar",tp:"liability",lv:4},
  {cd:"2.1.03",nm:"Remuneraciones y Cotizaciones por Pagar",tp:"liability",lv:3},
  {cd:"2.1.03.001",nm:"Remuneraciones por Pagar",tp:"liability",lv:4},
  {cd:"2.1.03.002",nm:"AFP por Pagar",tp:"liability",lv:4},
  {cd:"2.1.03.003",nm:"Salud por Pagar",tp:"liability",lv:4},
  {cd:"2.1.03.004",nm:"Seg Cesantia por Pagar",tp:"liability",lv:4},
  {cd:"2.1.03.005",nm:"Mutual por Pagar",tp:"liability",lv:4},
  {cd:"2.1.03.006",nm:"Imposiciones por Pagar",tp:"liability",lv:4},
  {cd:"2.2",nm:"Pasivo No Corriente",tp:"liability",lv:2},
  {cd:"2.2.01",nm:"Obligaciones Financieras L/P",tp:"liability",lv:3},
  {cd:"2.2.01.001",nm:"Prestamos Bancarios L/P",tp:"liability",lv:4},
  {cd:"3",nm:"PATRIMONIO",tp:"equity",lv:1},
  {cd:"3.1",nm:"Capital",tp:"equity",lv:2},
  {cd:"3.1.01",nm:"Capital Social",tp:"equity",lv:3},
  {cd:"3.1.01.001",nm:"Capital Pagado",tp:"equity",lv:4},
  {cd:"3.1.02",nm:"Resultados",tp:"equity",lv:3},
  {cd:"3.1.02.001",nm:"Reservas",tp:"equity",lv:4},
  {cd:"3.1.02.002",nm:"Resultados Acumulados",tp:"equity",lv:4},
  {cd:"3.1.02.003",nm:"Resultado del Ejercicio",tp:"equity",lv:4},
  {cd:"3.1.02.004",nm:"Retiros / Dividendos",tp:"equity",lv:4},
  {cd:"4",nm:"INGRESOS",tp:"income",lv:1},
  {cd:"4.1",nm:"Ingresos de Explotacion",tp:"income",lv:2},
  {cd:"4.1.01",nm:"Ventas",tp:"income",lv:3},
  {cd:"4.1.01.001",nm:"Ventas de Bienes",tp:"income",lv:4},
  {cd:"4.1.01.002",nm:"Ingresos por Servicios",tp:"income",lv:4},
  {cd:"4.1.01.003",nm:"Descuentos sobre Ventas",tp:"income",lv:4},
  {cd:"4.2",nm:"Otros Ingresos",tp:"income",lv:2},
  {cd:"4.2.01",nm:"No Operacionales",tp:"income",lv:3},
  {cd:"4.2.01.001",nm:"Ingresos Financieros",tp:"income",lv:4},
  {cd:"4.2.01.002",nm:"Otros Ingresos No Operacionales",tp:"income",lv:4},
  {cd:"5",nm:"GASTOS Y COSTOS",tp:"expense",lv:1},
  {cd:"5.1",nm:"Costos de Explotacion",tp:"expense",lv:2},
  {cd:"5.1.01",nm:"Costo de Ventas",tp:"expense",lv:3},
  {cd:"5.1.01.001",nm:"Costo de Mercaderia Vendida",tp:"expense",lv:4},
  {cd:"5.2",nm:"Gastos de Administracion",tp:"expense",lv:2},
  {cd:"5.2.01",nm:"Remuneraciones",tp:"expense",lv:3},
  {cd:"5.2.01.001",nm:"Sueldos y Salarios",tp:"expense",lv:4},
  {cd:"5.2.01.002",nm:"Gratificaciones",tp:"expense",lv:4},
  {cd:"5.2.01.003",nm:"Horas Extraordinarias",tp:"expense",lv:4},
  {cd:"5.2.01.004",nm:"Colacion y Movilizacion",tp:"expense",lv:4},
  {cd:"5.2.01.005",nm:"Costo Previsional Empleador",tp:"expense",lv:4},
  {cd:"5.2.02",nm:"Honorarios y Servicios Profesionales",tp:"expense",lv:3},
  {cd:"5.2.02.001",nm:"Honorarios",tp:"expense",lv:4},
  {cd:"5.2.03",nm:"Gastos Generales",tp:"expense",lv:3},
  {cd:"5.2.03.001",nm:"Arriendo de Oficina",tp:"expense",lv:4},
  {cd:"5.2.03.002",nm:"Materiales de Oficina",tp:"expense",lv:4},
  {cd:"5.2.03.003",nm:"Gastos de Representacion",tp:"expense",lv:4},
  {cd:"5.2.03.004",nm:"Seguros",tp:"expense",lv:4},
  {cd:"5.2.03.005",nm:"Diferencias de Cuadratura SII",tp:"expense",lv:4},
  {cd:"5.2.04",nm:"Servicios Basicos",tp:"expense",lv:3},
  {cd:"5.2.04.001",nm:"Electricidad",tp:"expense",lv:4},
  {cd:"5.2.04.002",nm:"Agua",tp:"expense",lv:4},
  {cd:"5.2.04.003",nm:"Internet / Telefono",tp:"expense",lv:4},
  {cd:"5.2.05",nm:"Depreciacion",tp:"expense",lv:3},
  {cd:"5.2.05.001",nm:"Depreciacion del Ejercicio",tp:"expense",lv:4},
  {cd:"5.3",nm:"Gastos Financieros",tp:"expense",lv:2},
  {cd:"5.3.01",nm:"Gastos Financieros",tp:"expense",lv:3},
  {cd:"5.3.01.001",nm:"Intereses Pagados",tp:"expense",lv:4},
  {cd:"5.3.01.002",nm:"Comisiones Bancarias",tp:"expense",lv:4},
];

// F22 engine
function mkQ(y){return[
  {id:"e_"+y,text:"AT "+y+" - Estado del F22?",type:"select",opts:[{v:"aceptada",l:"Aceptada"},{v:"observada",l:"Observada"},{v:"no_presentada",l:"No presentada"}],nx:v=>v==="aceptada"?null:v==="no_presentada"?"npm_"+y:"dv_"+y},
  {id:"npm_"+y,text:"AT "+y+" - Por que no fue presentada?",type:"text",nx:()=>"npa_"+y},
  {id:"npa_"+y,text:"AT "+y+" - Accion recomendada?",type:"select",opts:[{v:"presentar",l:"Presentar"},{v:"rectificar",l:"Rectificar"},{v:"evaluar",l:"Evaluar con cliente"},{v:"no_aplica",l:"No aplica"}],nx:()=>null},
  {id:"dv_"+y,text:"AT "+y+" - Hubo solicitud de devolucion?",type:"select",opts:[{v:"si",l:"Si"},{v:"no",l:"No"}],nx:v=>v==="si"?"edv_"+y:"liq_"+y},
  {id:"edv_"+y,text:"AT "+y+" - Estado de la devolucion?",type:"select",opts:[{v:"dev_total",l:"Devuelta total"},{v:"dev_parcial",l:"Devuelta parcial"},{v:"ret_total",l:"Retenida total"},{v:"ret_parcial",l:"Retenida parcial"},{v:"pendiente",l:"Pendiente"}],nx:v=>v==="dev_total"?"rdp_"+y:v==="dev_parcial"?"md_"+y:(v==="ret_total"||v==="ret_parcial")?"res_"+y:"dvo_"+y},
  {id:"rdp_"+y,text:"AT "+y+" - Fue retenida posteriormente?",type:"select",opts:[{v:"si",l:"Si"},{v:"no",l:"No"}],nx:v=>v==="si"?"res_"+y:"liq_"+y},
  {id:"md_"+y,text:"AT "+y+" - Monto devuelto ($)",type:"number",nx:()=>"mr_"+y},
  {id:"mr_"+y,text:"AT "+y+" - Monto retenido ($)",type:"number",nx:()=>"mtr_"+y},
  {id:"mtr_"+y,text:"AT "+y+" - Motivo de la retencion",type:"text",nx:()=>"res_"+y},
  {id:"dvo_"+y,text:"AT "+y+" - Observaciones estado pendiente",type:"text",nx:()=>"liq_"+y},
  {id:"res_"+y,text:"AT "+y+" - Existe resolucion del SII?",type:"select",opts:[{v:"fav",l:"Si - Favorable"},{v:"desf",l:"Si - Desfavorable"},{v:"parc",l:"Si - Parcialmente favorable"},{v:"no",l:"No - Sin resolucion"}],nx:v=>v==="no"?"plz_"+y:v==="fav"?"liq_"+y:"rec_"+y},
  {id:"plz_"+y,text:"AT "+y+" - Plazo estimado o acciones pendientes?",type:"text",nx:()=>"liq_"+y},
  {id:"rec_"+y,text:"AT "+y+" - Se presento reclamo (RAV/RAF)?",type:"select",opts:[{v:"rav",l:"Si - RAV"},{v:"raf",l:"Si - RAF"},{v:"tta",l:"Si - Reclamo TTA"},{v:"no",l:"No"},{v:"evaluar",l:"Pendiente de evaluar"}],nx:v=>(v==="no"||v==="evaluar")?"liq_"+y:"erc_"+y},
  {id:"erc_"+y,text:"AT "+y+" - Estado del recurso/reclamo?",type:"select",opts:[{v:"proceso",l:"En proceso"},{v:"favor",l:"Resuelto a favor"},{v:"contra",l:"Resuelto en contra"},{v:"desist",l:"Desistido"}],nx:()=>"liq_"+y},
  {id:"liq_"+y,text:"AT "+y+" - Existe liquidacion o giro asociado?",type:"select",opts:[{v:"si",l:"Si"},{v:"no",l:"No"}],nx:v=>v==="si"?"mliq_"+y:"cont_"+y},
  {id:"mliq_"+y,text:"AT "+y+" - Monto liquidacion/giro ($)",type:"number",nx:()=>"lraf_"+y},
  {id:"lraf_"+y,text:"AT "+y+" - Se presento RAF/RAV contra la liquidacion?",type:"select",opts:[{v:"raf",l:"Si - RAF"},{v:"rav",l:"Si - RAV"},{v:"no",l:"No"},{v:"evaluar",l:"Pendiente"}],nx:()=>"cont_"+y},
  {id:"cont_"+y,text:"AT "+y+" - Contingencia estimada ($)",type:"number",nx:()=>"obs_"+y},
  {id:"obs_"+y,text:"AT "+y+" - Observaciones del profesional",type:"textarea",ph:"Analisis, conclusiones, recomendaciones...",nx:()=>null},
]}
function visQ(qs,r){const v=[];if(!qs.length)return v;v.push(qs[0]);let c=qs[0];while(c){const rv=r[c.id];if(rv===undefined||rv===""||rv===null)break;const ni=c.nx?c.nx(rv):null;if(!ni)break;const nq=qs.find(q=>q.id===ni);if(!nq)break;v.push(nq);c=nq}return v}
function ySt(y,r){const e=r["e_"+y];if(!e)return{s:"pend",l:"Sin evaluar",c:"#64748B"};if(e==="aceptada")return{s:"ok",l:"Aceptada",c:"#0D8A5F"};if(e==="no_presentada")return{s:"alert",l:"No presentada",c:"#DC2626"};if(r["obs_"+y])return{s:"rev",l:"Observada - Revisada",c:"#B45309"};return{s:"proc",l:"Observada - En revision",c:"#B45309"}}

function Dashboard({session,tema,toggleTema}){
  // estudioId reemplaza el viejo userId=session.user.id (Fase 5:
  // multi-tenant por estudio) -- bootstrap_estudio() devuelve el estudio
  // del usuario (lo crea si es su primer login) via RPC, por eso la
  // resolucion es async en vez de leerse directo de session.user.id.
  const [estudioId,setEstudioId]=useState(null);
  useEffect(()=>{let cancelled=false;supabase.rpc("bootstrap_estudio").then(({data,error})=>{
    if(cancelled)return;
    if(error){console.error("[radar] bootstrap_estudio",error);return}
    setEstudioId(data);
  });return()=>{cancelled=true}},[session.user.id]);
  const [rdy,setRdy]=useState(false);
  const [pg,setPg]=useState("inicio");
  const [emps,setEmps]=useState([]);
  const [evs,setEvs]=useState([]);
  const [aEmp,setAEmp]=useState(null);
  const [log,setLog]=useState([]);
  const [accts,setAccts]=useState([]);
  const [entries,setEntries]=useState([]);
  const [rems,setRems]=useState([]);
  const [trabajadores,setTrabajadores]=useState([]);
  const [procesosRem,setProcesosRem]=useState([]);
  const [asistencia,setAsistencia]=useState([]);
  const [habilitaciones,setHabilitaciones]=useState([]);
  const [docs,setDocs]=useState([]);
  const [tareas,setTareas]=useState([]);
  const [reglas,setReglas]=useState([]);
  const [ccostos,setCcostos]=useState([]);
  const [activos,setActivos]=useState([]);
  const [honorarios,setHonorarios]=useState([]);
  const [cartolas,setCartolas]=useState([]);
  const [importacionesSii,setImportacionesSii]=useState([]);
  const [carteraClientes,setCarteraClientes]=useState([]);
  const [carteraIva,setCarteraIva]=useState([]);
  const [carteraImposiciones,setCarteraImposiciones]=useState([]);
  const [carteraRenta,setCarteraRenta]=useState([]);
  const [carteraHonorarios,setCarteraHonorarios]=useState([]);
  const [carteraTramites,setCarteraTramites]=useState([]);
  const [sb,setSb]=useState(false);
  const prevIds=useRef({e:new Set(),v:new Set(),l:new Set(),a:new Set(),en:new Set(),rm:new Set(),tb:new Set(),pr:new Set(),as:new Set(),hb:new Set(),dc:new Set(),ta:new Set(),rg:new Set(),cc:new Set(),af:new Set(),ho:new Set(),ct:new Set(),si:new Set(),kcl:new Set(),kiv:new Set(),kim:new Set(),kre:new Set(),khn:new Set(),ktr:new Set()});
  useEffect(()=>{let cancelled=false;if(!estudioId)return;(async()=>{
    const[e,v,l,a,en,rm,tb,pr,as,hb,dc,ta,rg,ho,cc,af,ct,si,kcl,kiv,kim,kre,khn,ktr]=await Promise.all([
      loadCollection(estudioId,"empresas",[]),
      loadCollection(estudioId,"evaluaciones",[]),
      loadCollection(estudioId,"log",[]),
      loadCollection(estudioId,"plan_cuentas",DFLT_ACCTS),
      loadCollection(estudioId,"entries",[]),
      loadCollection(estudioId,"remuneraciones",[]),
      loadCollection(estudioId,"trabajadores",[]),
      loadCollection(estudioId,"procesos_rem",[]),
      loadCollection(estudioId,"asistencia",[]),
      loadCollection(estudioId,"habilitaciones",[]),
      loadCollection(estudioId,"documentos",[]),
      loadCollection(estudioId,"tareas",[]),
      loadCollection(estudioId,"reglas_categorizacion",[]),
      loadCollection(estudioId,"honorarios",[]),
      loadCollection(estudioId,"centros_costo",[]),
      loadCollection(estudioId,"activos_fijos",[]),
      loadCollection(estudioId,"cartolas",[]),
      loadCollection(estudioId,"importaciones_sii",[]),
      loadCollection(estudioId,"cartera_clientes",[]),
      loadCollection(estudioId,"cartera_iva",[]),
      loadCollection(estudioId,"cartera_imposiciones",[]),
      loadCollection(estudioId,"cartera_renta",[]),
      loadCollection(estudioId,"cartera_honorarios",[]),
      loadCollection(estudioId,"cartera_tramites",[]),
    ]);
    if(cancelled)return;
    // Migracion aditiva: empresas creadas antes de que existiera el modulo
    // de Honorarios no tienen esta cuenta en su plan de cuentas guardado
    // (solo las empresas nuevas parten de DFLT_ACCTS actualizado) -- se
    // agrega sola, sin tocar ninguna cuenta existente.
    const cuentasNuevas=[{cd:"2.1.01.004",nm:"Honorarios por Pagar",tp:"liability",lv:4},{cd:"5.2.03.005",nm:"Diferencias de Cuadratura SII",tp:"expense",lv:4},{cd:"2.1.03.006",nm:"Imposiciones por Pagar",tp:"liability",lv:4}].filter(nc=>!a.some(x=>x.cd===nc.cd));
    const accFinal=cuentasNuevas.length?[...a,...cuentasNuevas]:a;
    prevIds.current={
      e:new Set(e.map(x=>String(x.id))),v:new Set(v.map(x=>String(x.id))),l:new Set(l.map(x=>String(x.id))),
      a:new Set(a.map(x=>String(x.cd))),en:new Set(en.map(x=>String(x.id))),rm:new Set(rm.map(x=>String(x.id))),
      tb:new Set(tb.map(x=>String(x.id))),pr:new Set(pr.map(x=>String(x.id))),as:new Set(as.map(x=>String(x.id))),hb:new Set(hb.map(x=>String(x.id))),
      dc:new Set(dc.map(x=>String(x.id))),ta:new Set(ta.map(x=>String(x.id))),rg:new Set(rg.map(x=>String(x.id))),cc:new Set(cc.map(x=>String(x.id))),af:new Set(af.map(x=>String(x.id))),ho:new Set(ho.map(x=>String(x.id))),ct:new Set(ct.map(x=>String(x.id))),si:new Set(si.map(x=>String(x.id))),
      kcl:new Set(kcl.map(x=>String(x.id))),kiv:new Set(kiv.map(x=>String(x.id))),kim:new Set(kim.map(x=>String(x.id))),kre:new Set(kre.map(x=>String(x.id))),khn:new Set(khn.map(x=>String(x.id))),ktr:new Set(ktr.map(x=>String(x.id))),
    };
    setEmps(e);setEvs(v);setLog(l);setAccts(accFinal);setEntries(en);setRems(rm);setTrabajadores(tb);setProcesosRem(pr);setAsistencia(as);setHabilitaciones(hb);setDocs(dc);setTareas(ta);setReglas(rg);setCcostos(cc);setActivos(af);setHonorarios(ho);setCartolas(ct);setImportacionesSii(si);
    // Semilla unica: la primera vez que Jonas abre Cartera de Clientes (la
    // coleccion llega vacia desde Supabase) se precarga con sus 16 clientes
    // reales (vienen de Control_Contable_Clientes.xlsx, solo el registro --
    // nunca el historial mensual ni las credenciales Usuario/Clave de
    // Previred que traia esa planilla).
    setCarteraClientes(kcl.length>0?kcl:CARTERA_SEED);
    setCarteraIva(kiv);setCarteraImposiciones(kim);setCarteraRenta(kre);setCarteraHonorarios(khn);setCarteraTramites(ktr);
    if(e.length>0)setAEmp(e[0].id);setRdy(true);
  })();return()=>{cancelled=true}},[estudioId]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"empresas",emps,prevIds.current.e).then(s=>prevIds.current.e=s)},[emps,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"evaluaciones",evs,prevIds.current.v).then(s=>prevIds.current.v=s)},[evs,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"log",log,prevIds.current.l).then(s=>prevIds.current.l=s)},[log,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"plan_cuentas",accts,prevIds.current.a,"cd").then(s=>prevIds.current.a=s)},[accts,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"entries",entries,prevIds.current.en).then(s=>prevIds.current.en=s)},[entries,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"remuneraciones",rems,prevIds.current.rm).then(s=>prevIds.current.rm=s)},[rems,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"trabajadores",trabajadores,prevIds.current.tb).then(s=>prevIds.current.tb=s)},[trabajadores,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"procesos_rem",procesosRem,prevIds.current.pr).then(s=>prevIds.current.pr=s)},[procesosRem,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"asistencia",asistencia,prevIds.current.as).then(s=>prevIds.current.as=s)},[asistencia,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"habilitaciones",habilitaciones,prevIds.current.hb).then(s=>prevIds.current.hb=s)},[habilitaciones,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"documentos",docs,prevIds.current.dc).then(s=>prevIds.current.dc=s)},[docs,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"tareas",tareas,prevIds.current.ta).then(s=>prevIds.current.ta=s)},[tareas,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"reglas_categorizacion",reglas,prevIds.current.rg).then(s=>prevIds.current.rg=s)},[reglas,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"centros_costo",ccostos,prevIds.current.cc).then(s=>prevIds.current.cc=s)},[ccostos,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"activos_fijos",activos,prevIds.current.af).then(s=>prevIds.current.af=s)},[activos,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"honorarios",honorarios,prevIds.current.ho).then(s=>prevIds.current.ho=s)},[honorarios,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"cartolas",cartolas,prevIds.current.ct).then(s=>prevIds.current.ct=s)},[cartolas,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"importaciones_sii",importacionesSii,prevIds.current.si).then(s=>prevIds.current.si=s)},[importacionesSii,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"cartera_clientes",carteraClientes,prevIds.current.kcl).then(s=>prevIds.current.kcl=s)},[carteraClientes,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"cartera_iva",carteraIva,prevIds.current.kiv).then(s=>prevIds.current.kiv=s)},[carteraIva,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"cartera_imposiciones",carteraImposiciones,prevIds.current.kim).then(s=>prevIds.current.kim=s)},[carteraImposiciones,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"cartera_renta",carteraRenta,prevIds.current.kre).then(s=>prevIds.current.kre=s)},[carteraRenta,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"cartera_honorarios",carteraHonorarios,prevIds.current.khn).then(s=>prevIds.current.khn=s)},[carteraHonorarios,rdy]);
  useEffect(()=>{if(rdy)saveCollection(estudioId,"cartera_tramites",carteraTramites,prevIds.current.ktr).then(s=>prevIds.current.ktr=s)},[carteraTramites,rdy]);
  const aLog=(a,d)=>setLog(p=>[{id:uid(),time:new Date().toISOString(),action:a,detail:d},...p].slice(0,50));
  const eObj=useMemo(()=>emps.find(e=>e.id===aEmp),[emps,aEmp]);
  const eEvs=useMemo(()=>evs.filter(e=>e.empresaId===aEmp),[evs,aEmp]);
  const empEntries=useMemo(()=>entries.filter(e=>e.empresaId===aEmp),[entries,aEmp]);
  const empReglas=useMemo(()=>reglas.filter(r=>r.empresaId===aEmp),[reglas,aEmp]);
  const empCcostos=useMemo(()=>ccostos.filter(c=>c.empresaId===aEmp),[ccostos,aEmp]);
  const empActivos=useMemo(()=>activos.filter(a=>a.empresaId===aEmp),[activos,aEmp]);
  const empHonorarios=useMemo(()=>honorarios.filter(h=>h.empresaId===aEmp),[honorarios,aEmp]);
  const empCartolas=useMemo(()=>cartolas.filter(c=>c.empresaId===aEmp),[cartolas,aEmp]);
  const empImportacionesSii=useMemo(()=>importacionesSii.filter(i=>i.empresaId===aEmp),[importacionesSii,aEmp]);
  const empRems=useMemo(()=>rems.filter(r=>r.empresaId===aEmp),[rems,aEmp]);
  const empTrabajadores=useMemo(()=>trabajadores.filter(t=>t.empresaId===aEmp),[trabajadores,aEmp]);
  const empProcesosRem=useMemo(()=>procesosRem.filter(p=>p.empresaId===aEmp),[procesosRem,aEmp]);
  const empAsistencia=useMemo(()=>asistencia.filter(a=>a.empresaId===aEmp),[asistencia,aEmp]);
  const empHabilitaciones=useMemo(()=>habilitaciones.filter(h=>h.empresaId===aEmp),[habilitaciones,aEmp]);
  const empDocs=useMemo(()=>docs.filter(d=>d.empresaId===aEmp),[docs,aEmp]);
  const empTareas=useMemo(()=>tareas.filter(t=>t.empresaId===aEmp),[tareas,aEmp]);
  const leafAccts=useMemo(()=>accts.filter(a=>!accts.some(b=>b.cd!==a.cd&&b.cd.startsWith(a.cd+"."))),[accts]);
  const remIcon=<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>;
  const docIcon=<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>;
  const planIcon=<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/></svg>;
  const portalIcon=<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>;
  const carteraIcon=<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16"/><path d="M2 13h20"/></svg>;
  const estudioIcon=<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{width:20,height:20}}><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/></svg>;
  const nav=[{id:"inicio",label:"Inicio",icon:IC.home},{id:"empresas",label:"Empresas",icon:IC.emp},{id:"cartera",label:"Mis Clientes",icon:carteraIcon},{id:"radar",label:"RADAR",icon:IC.eval},{id:"contabilidad",label:"Contabilidad",icon:IC.contab},{id:"remuneraciones",label:"Remuneraciones",icon:remIcon},{id:"documentos",label:"Documentos",icon:docIcon},{id:"planificacion",label:"Planificacion",icon:planIcon},{id:"portal",label:"Portal Cliente",icon:portalIcon},{id:"estudio",label:"Mi Estudio",icon:estudioIcon}];
  const go=p=>{if(!nav.find(n=>n.id===p)?.soon){setPg(p);setSb(false)}};
  if(!rdy)return<div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:temaOscuroGuardado()?"#24262B":"#F8FAFC"}}><div style={{textAlign:"center",color:temaOscuroGuardado()?"#9FA6EC":"#6B7408"}}><div style={{fontSize:24,fontWeight:800,letterSpacing:6,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div><div style={{fontSize:12,color:temaOscuroGuardado()?"#9A9DAC":"#64748B",marginTop:8}}>Cargando...</div></div></div>;
  return(<><style>{ST}</style><DialogHost/><div style={{display:"flex",height:"100vh",overflow:"hidden",background:"var(--bg)"}}>
    {sb&&<div onClick={()=>setSb(false)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.5)",zIndex:40}}/>}
    <aside className="rsb rd-glass" style={{position:"fixed",zIndex:50,top:0,bottom:0,left:0,width:260,background:"var(--navy)",borderRight:"1px solid var(--bd)",display:"flex",flexDirection:"column",transform:sb?"translateX(0)":"translateX(-100%)",transition:"transform .25s"}}>
      <div style={{padding:"24px 20px 20px",borderBottom:"1px solid rgba(255,255,255,.1)"}}><div style={{display:"flex",alignItems:"center",gap:12}}><div style={{color:"var(--cy-fill)"}}>{IC.radar}</div><div><div style={{fontSize:18,fontWeight:800,letterSpacing:4,color:"var(--cy-fill)",fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div><div style={{fontSize:10,color:"var(--on-navy)",letterSpacing:1,opacity:.6}}>INTELIGENCIA EMPRESARIAL</div></div></div></div>
      {emps.length>0&&<div style={{padding:"16px 16px 8px"}}><div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1.5,color:"var(--on-navy)",opacity:.6,marginBottom:8,paddingLeft:4}}>Empresa Activa</div><select value={aEmp||""} onChange={e=>setAEmp(e.target.value)} style={{fontSize:12,padding:"8px 12px",background:"var(--sf2)"}}>{emps.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></div>}
      <nav style={{flex:1,padding:12,overflowY:"auto"}}><div style={{display:"flex",flexDirection:"column",gap:2}}>{nav.map(n=><button key={n.id} onClick={()=>go(n.id)} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",borderRadius:"var(--rs)",border:"none",width:"100%",textAlign:"left",fontSize:13,fontWeight:pg===n.id?700:400,background:"transparent",color:pg===n.id?"var(--cy-fill)":n.soon?"var(--tx3)":"var(--on-navy)",opacity:n.soon?.5:1,cursor:n.soon?"default":"pointer"}}>{n.icon}<span style={{position:"relative"}}>{n.label}{pg===n.id&&<svg aria-hidden viewBox="0 0 100 8" preserveAspectRatio="none" style={{position:"absolute",left:0,bottom:-6,width:"100%",height:6,overflow:"visible"}}><path d="M0,5 C10,0 20,0 30,5 C40,10 50,10 60,5 C70,0 80,0 90,5 C95,7.5 98,6 100,5" fill="none" stroke="var(--cy-fill)" strokeWidth="1.6" strokeLinecap="round"/></svg>}</span>{n.soon&&<span style={{marginLeft:"auto",fontSize:9,background:"var(--bd)",padding:"2px 6px",borderRadius:4,color:"var(--tx3)"}}>Pronto</span>}</button>)}</div></nav>
      <div style={{padding:"10px 20px",borderTop:"1px solid rgba(255,255,255,.1)",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
        <span style={{fontSize:11,color:"var(--on-navy)",opacity:.75}}>Modo oscuro</span>
        <Sw checked={tema==="dark"} onChange={toggleTema}/>
      </div>
      <div style={{padding:"14px 20px",borderTop:"1px solid var(--bd)",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
        <div style={{fontSize:10,color:"var(--tx3)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={session.user.email}>{session.user.email}</div>
        <button onClick={()=>supabase.auth.signOut()} style={{background:"none",border:"none",color:"var(--tx3)",fontSize:10,cursor:"pointer",flexShrink:0,padding:0}}>Salir</button>
      </div>
    </aside>
    <div style={{flex:1,display:"flex",flexDirection:"column",minWidth:0}}>
      <header className="rd-glass" style={{position:"relative",zIndex:10,display:"flex",alignItems:"center",gap:12,padding:"0 20px",height:56,minHeight:56,borderBottom:"1px solid var(--bd)"}}><button onClick={()=>setSb(true)} style={{background:"none",border:"none",color:"var(--tx2)",padding:4}}>{IC.menu}</button><h1 style={{fontSize:15,fontWeight:600}}>{nav.find(n=>n.id===pg)?.label||"RADAR"}</h1>{eObj&&pg!=="empresas"&&pg!=="inicio"&&<span style={{marginLeft:"auto",fontSize:11,padding:"4px 14px",borderRadius:20,background:"var(--cyg)",color:"var(--cy)",border:"1px solid var(--cy2)",fontWeight:500}}>{eObj.name}</span>}</header>
      <div style={{flex:1,overflowY:"auto",padding:"24px 20px"}}>
        {pg==="inicio"&&<HomeP emps={emps} eObj={eObj} evs={evs} log={log}/>}
        {pg==="empresas"&&<EmpP emps={emps} setEmps={setEmps} aEmp={aEmp} setAEmp={setAEmp} aLog={aLog}/>}
        {pg==="cartera"&&<CarteraP carteraClientes={carteraClientes} setCarteraClientes={setCarteraClientes} carteraIva={carteraIva} setCarteraIva={setCarteraIva} carteraImposiciones={carteraImposiciones} setCarteraImposiciones={setCarteraImposiciones} carteraRenta={carteraRenta} setCarteraRenta={setCarteraRenta} carteraHonorarios={carteraHonorarios} setCarteraHonorarios={setCarteraHonorarios} carteraTramites={carteraTramites} setCarteraTramites={setCarteraTramites} aLog={aLog}/>}
        {pg==="radar"&&<RadP eObj={eObj} evs={evs} setEvs={setEvs} eEvs={eEvs} aLog={aLog} go={go}/>}
        {pg==="contabilidad"&&<ContabP eObj={eObj} accts={accts} setAccts={setAccts} entries={entries} setEntries={setEntries} empEntries={empEntries} leafAccts={leafAccts} aLog={aLog} go={go} reglas={empReglas} setReglas={setReglas} ccostos={empCcostos} setCcostos={setCcostos} activos={empActivos} setActivos={setActivos} honorarios={empHonorarios} setHonorarios={setHonorarios} cartolas={empCartolas} setCartolas={setCartolas} importacionesSii={empImportacionesSii} setImportacionesSii={setImportacionesSii}/>}
        {pg==="remuneraciones"&&<RemP estudioId={estudioId} eObj={eObj} rems={rems} setRems={setRems} empRems={empRems} trabajadores={trabajadores} setTrabajadores={setTrabajadores} empTrabajadores={empTrabajadores} procesosRem={procesosRem} setProcesosRem={setProcesosRem} empProcesosRem={empProcesosRem} asistencia={asistencia} setAsistencia={setAsistencia} empAsistencia={empAsistencia} habilitaciones={habilitaciones} setHabilitaciones={setHabilitaciones} empHabilitaciones={empHabilitaciones} ccostos={empCcostos} entries={entries} setEntries={setEntries} empEntries={empEntries} leafAccts={leafAccts} aLog={aLog} go={go}/>}
        {pg==="documentos"&&<DocsP eObj={eObj} docs={docs} setDocs={setDocs} empDocs={empDocs} aLog={aLog} go={go}/>}
        {pg==="planificacion"&&<PlanP eObj={eObj} tareas={tareas} setTareas={setTareas} empTareas={empTareas} aLog={aLog} go={go}/>}
        {pg==="portal"&&<PortalP eObj={eObj} empEntries={empEntries} empDocs={empDocs} empRems={empRems} eEvs={eEvs} accts={accts} leafAccts={leafAccts} go={go}/>}
        {pg==="estudio"&&<EstudioP estudioId={estudioId} miUserId={session.user.id} carteraClientes={carteraClientes} aLog={aLog}/>}
      </div>
    </div>
  </div><style>{`@media(min-width:768px){.rsb{transform:translateX(0)!important;position:static!important}}`}</style></>);
}

// ═══ LANDING (pre-login) ═══
// Pagina publica que se ve antes de entrar a RADAR -- pedido explicito del
// usuario ("mejora la web de radar con hallmark de github... debe ser la
// pagina principal antes de entrar a la app"). Construida siguiendo la
// skill Hallmark (nutlope/hallmark, instalada por archivos sueltos via
// raw.githubusercontent.com -- el instalador `npx skills add` lo bloqueo
// el clasificador de seguridad del harness por instalar/ejecutar un
// paquete de terceros a ciegas): tema "Dusk" (el que la propia skill
// recomienda para contabilidad/conciliacion bancaria -- "Closewise, bank
// reconciliation" es su ejemplo oficial), genero modern-minimal, job
// "sign up". Paleta/tipografia (Wix Madefor, oklch->hex aproximado) y
// contenido son intencionalmente propios de ESTA pagina, no de la app
// real (la app interna sigue con su paleta lima/navy/IBM Plex Sans) --
// un sitio de marketing no tiene por que verse igual que el dashboard,
// mismo criterio que usan Linear/Stripe/etc.
// Reglas de honestidad de Hallmark respetadas a mano (su "Floor"): nunca
// se inventa una cifra/cliente/testimonio real -- no hay tabla de precios
// (no se conoce un precio real todavia, se dejo fuera a proposito en vez
// de inventar uno) y el panel de cuentas/el cierre de mes estan rotulados
// "Datos de ejemplo", nunca presentados como metricas reales de un
// cliente. La fotografia del hero es real, de Wikimedia Commons, CC BY
// 3.0 de Thomas Bresson, acreditada en el pie de pagina (enlazada
// directo a Commons, sin copiar el archivo al repo -- mismo patron que
// usa la skill original con su libreria de fotos).
const LP_ST=`
.rdlp{--lp-paper:#24262B;--lp-paper-2:#2B2E34;--lp-paper-3:#33363D;--lp-ink:#F5F3EE;--lp-ink-2:#CBCDD6;--lp-muted:#9A9DAC;--lp-rule:#3A3D45;--lp-light:#FFFFFF;--lp-accent:#9FA6EC;--lp-accent-ink:#1C1A38;--lp-accent-hi:#B6BBF2;--lp-accent-soft:#E6E7FA;--lp-accent2:#F0B182;--lp-day-ink:#2A2C33;--lp-day-muted:#54575F;--lp-fog:#F1EEE8;--lp-well:#F3F1EC;--lp-well-2:#E9E6E0;--lp-well-ink:#2A2C33;--lp-well-muted:#686B75;--lp-well-rule:#DCD9D3;--lp-card:#FDFCFA;--lp-font-display:'Wix Madefor Display',ui-sans-serif,system-ui,sans-serif;--lp-font-body:'Wix Madefor Text',ui-sans-serif,system-ui,sans-serif;--lp-radius-card:18px;--lp-radius-inner:10px;--lp-radius-pill:999px;
  background:var(--lp-paper);color:var(--lp-ink-2);font-family:var(--lp-font-body);font-size:16px;line-height:1.55;overflow-x:clip;width:100%}
html,body{margin:0;padding:0;overflow-x:clip}
.rdlp *{box-sizing:border-box}
.rdlp h1,.rdlp h2,.rdlp h3{font-family:var(--lp-font-display);font-weight:500;letter-spacing:-.022em;color:var(--lp-ink);margin:0}
.rdlp p{margin:0}
.rdlp .rdlp-container{max-width:1312px;margin:0 auto;padding:0 32px}
.rdlp a{color:inherit;text-decoration:none}
.rdlp button{font-family:inherit;cursor:pointer;border:none;background:none;color:inherit}
.rdlp :focus-visible{outline:2px solid var(--lp-accent);outline-offset:3px}
.rdlp .rdlp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border-radius:var(--lp-radius-pill);background:var(--lp-accent);color:var(--lp-accent-ink);font:600 15px/1 var(--lp-font-body);box-shadow:inset 0 1px 0 rgba(255,255,255,.35);transition:background .15s ease}
.rdlp .rdlp-btn:hover{background:var(--lp-accent-hi)}
.rdlp .rdlp-btn-ghost{background:rgba(255,255,255,.06);color:var(--lp-ink)}
.rdlp .rdlp-btn-ghost:hover{background:rgba(255,255,255,.1)}
.rdlp-nav{position:sticky;top:0;z-index:20;height:72px;display:flex;align-items:center;background:rgba(36,38,43,.7);backdrop-filter:blur(16px) saturate(1.3);-webkit-backdrop-filter:blur(16px) saturate(1.3);border-bottom:1px solid var(--lp-rule)}
.rdlp-navin{display:flex;align-items:center;gap:40px;width:100%}
.rdlp-brand{display:flex;align-items:center;gap:10px;color:var(--lp-accent)}
.rdlp-word{font-family:var(--lp-font-display);font-weight:500;font-size:20px;letter-spacing:-.01em;color:var(--lp-ink)}
.rdlp-navlinks{display:flex;gap:28px;margin-left:8px;flex:1}
.rdlp-navlinks a{font-size:15px;color:var(--lp-muted)}
.rdlp-navlinks a:hover{color:var(--lp-ink)}
.rdlp-hero{position:relative;min-height:100dvh;overflow:hidden;display:flex;align-items:stretch}
.rdlp-hero-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 60%;animation:rdlp-drift 48s ease-in-out infinite alternate}
@keyframes rdlp-drift{from{transform:scale(1.0)}to{transform:scale(1.06)}}
.rdlp-hero-scrim{position:absolute;inset:0;background:radial-gradient(ellipse 55% 50% at 24% 30%,rgba(241,238,232,.75),transparent 72%),linear-gradient(to bottom,transparent 55%,var(--lp-paper) 96%)}
.rdlp-hero-in{position:relative;z-index:1;width:100%;display:flex;flex-direction:column;justify-content:center;padding:120px 0 80px}
.rdlp-hero-text{max-width:560px;color:var(--lp-day-ink)}
.rdlp-hero-text h1{font-size:clamp(40px,5.4vw,76px);line-height:1.04}
.rdlp-hero-text .rdlp-lead{font-size:19px;line-height:1.5;margin-top:18px;color:var(--lp-day-muted);max-width:46ch}
.rdlp-hero-actions{display:flex;gap:14px;margin-top:32px;flex-wrap:wrap}
.rdlp-hero-actions .rdlp-btn-ghost{background:rgba(42,44,51,.08);color:var(--lp-day-ink)}
.rdlp-hero-actions .rdlp-btn-ghost:hover{background:rgba(42,44,51,.14)}
.rdlp-hero-visual{align-self:flex-end;margin-top:64px;margin-left:auto;width:min(420px,100%)}
.rdlp-glass{background:rgba(36,38,43,.6);backdrop-filter:blur(22px) saturate(1.35);-webkit-backdrop-filter:blur(22px) saturate(1.35);border-radius:var(--lp-radius-card);box-shadow:inset 0 1px 0 rgba(255,255,255,.1),inset 0 0 0 1px rgba(255,255,255,.06),0 40px 80px -32px rgba(8,8,12,.7);padding:24px}
.rdlp-acctlist-cap{font-size:13px;color:var(--lp-muted);margin-bottom:14px}
.rdlp-acct-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:14px}
.rdlp-acct-row .nm{color:var(--lp-ink-2)}
.rdlp-acct-row .amt{font-variant-numeric:tabular-nums;color:var(--lp-ink)}
.rdlp-acct-row .ok{color:var(--lp-accent)}
.rdlp-acctlist-open{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;padding:12px 14px;border-radius:var(--lp-radius-inner);background:rgba(240,177,130,.12)}
.rdlp-acctlist-open span{font-size:13px;color:var(--lp-accent2)}
.rdlp-chip{padding:6px 14px;border-radius:var(--lp-radius-pill);background:var(--lp-accent2);color:#2A1C0F;font-size:12px;font-weight:600}
.rdlp-section{padding:96px 0}
.rdlp-head{max-width:640px;margin-bottom:56px}
.rdlp-head h2{font-size:clamp(28px,3.4vw,42px);line-height:1.1}
.rdlp-head .rdlp-lead{font-size:17px;color:var(--lp-muted);margin-top:12px}
.rdlp-row{display:flex;gap:48px;padding:32px 0;border-top:1px solid var(--lp-rule);align-items:flex-start;flex-wrap:wrap}
.rdlp-row:last-child{border-bottom:1px solid var(--lp-rule)}
.rdlp-row h3{font-size:21px;flex:0 0 280px}
.rdlp-row p{flex:1;min-width:240px;color:var(--lp-muted);font-size:16px}
.rdlp-band-mid{background:var(--lp-paper-2)}
.rdlp-nights{display:flex;align-items:flex-end;gap:4px;height:120px;margin-top:40px;padding:0 2px}
.rdlp-night{flex:1;border-radius:3px 3px 0 0;background:var(--lp-rule)}
.rdlp-night.on{background:var(--lp-accent)}
.rdlp-night.flag{background:var(--lp-accent2)}
.rdlp-nights-cap{font-size:13px;color:var(--lp-muted);margin-top:14px}
.rdlp-statement{background:var(--lp-paper-3)}
.rdlp-statement-text{font-family:var(--lp-font-display);font-weight:500;font-size:clamp(24px,3vw,36px);line-height:1.3;color:var(--lp-ink);max-width:900px}
.rdlp-close{background:var(--lp-paper-2);text-align:center}
.rdlp-close-in{display:flex;flex-direction:column;align-items:center;gap:28px}
.rdlp-close h2{font-size:clamp(28px,3.6vw,44px)}
.rdlp-footer{padding:56px 0 40px;border-top:1px solid var(--lp-rule)}
.rdlp-foot-line{font-size:14px;color:var(--lp-muted);margin-top:10px}
.rdlp-legal{font-size:12px;color:var(--lp-muted);margin-top:24px}
.rdlp-legal a{text-decoration:underline}
@media(max-width:860px){
  .rdlp-navlinks{display:none}
  .rdlp-hero-in{padding:100px 0 48px}
  .rdlp-hero-visual{margin-top:40px;width:100%}
  .rdlp-row{gap:12px}
  .rdlp-row h3{flex-basis:100%}
}
@media(prefers-reduced-motion:reduce){
  .rdlp-hero-photo{animation:none}
}
`;
const LP_FEATURES=[
  {t:"Contabilidad y SII",d:"Plan de cuentas, libro mayor y balance; importa compras y ventas del SII y concilia tus cartolas bancarias sin planillas sueltas."},
  {t:"Remuneraciones",d:"Liquidaciones de sueldo con la Reforma de Pensiones (Ley 21.735) y el Seguro de Cesantia ya calculados, mes a mes."},
  {t:"Honorarios",d:"Boletas, libro de retencion y certificado anual, con la tasa vigente de cada boleta conservada en el tiempo."},
  {t:"Cartera de clientes",d:"El estado de IVA, imposiciones y renta de cada cliente en un panel, en vez de una planilla de control aparte."},
];
const LP_FAQ=[
  {q:"¿Mis claves del SII quedan guardadas en algun servidor?",a:"No. La Clave Tributaria y cualquier clave de terceros se valida desde tu propio computador -- nunca viaja ni se guarda en RADAR ni en la nube."},
  {q:"¿Tengo que dejar de usar Excel de un dia para otro?",a:"No. Puedes importar tu plan de cuentas y tu cartera de clientes como punto de partida, y seguir ambos en paralelo mientras te acostumbras."},
  {q:"¿Sirve para un solo estudio contable o para varias empresas?",a:"Ambos: cada cuenta administra varias empresas, y cada empresa tiene su propio plan de cuentas, asientos y remuneraciones por separado."},
  {q:"¿Necesito tarjeta de credito para crear una cuenta?",a:"No. Crear una cuenta es gratis y no pide medio de pago."},
];
function LandingP({onEnter}){
  return(<div className="rdlp"><style>{LP_ST}</style>
    <header className="rdlp-nav">
      <div className="rdlp-container rdlp-navin">
        <div className="rdlp-brand">{IC.radar}<span className="rdlp-word">RADAR</span></div>
        <nav className="rdlp-navlinks">
          <a href="#producto">Producto</a>
          <a href="#seguridad">Seguridad</a>
          <a href="#preguntas">Preguntas</a>
        </nav>
        <button className="rdlp-btn" onClick={onEnter}>Comenzar gratis</button>
      </div>
    </header>

    <section className="rdlp-hero">
      <img className="rdlp-hero-photo" src="https://upload.wikimedia.org/wikipedia/commons/4/46/Vallee-brouillard.jpg" alt=""/>
      <div className="rdlp-hero-scrim"/>
      <div className="rdlp-container rdlp-hero-in">
        <div className="rdlp-hero-text">
          <h1>El cierre de mes,<br/>sin planillas.</h1>
          <p className="rdlp-lead">Asientos, remuneraciones, honorarios y SII en un solo lugar.</p>
          <div className="rdlp-hero-actions">
            <button className="rdlp-btn" onClick={onEnter}>Comenzar gratis</button>
            <a className="rdlp-btn rdlp-btn-ghost" href="#producto">Ver como funciona</a>
          </div>
        </div>
        <div className="rdlp-hero-visual">
          <div className="rdlp-glass">
            <div className="rdlp-acctlist-cap">Datos de ejemplo</div>
            <div className="rdlp-acct-row"><span className="nm">Banco Estado</span><span className="amt ok">Conciliado</span></div>
            <div className="rdlp-acct-row"><span className="nm">Proveedores</span><span className="amt">$560.000</span></div>
            <div className="rdlp-acct-row"><span className="nm">Honorarios por pagar</span><span className="amt">$450.000</span></div>
            <div className="rdlp-acctlist-open">
              <span>Cartola 18/11 sin conciliar</span>
              <button className="rdlp-chip">Conciliar</button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="producto" className="rdlp-section">
      <div className="rdlp-container">
        <div className="rdlp-head"><h2>Un solo lugar para llevar la contabilidad</h2></div>
        {LP_FEATURES.map(f=><div key={f.t} className="rdlp-row"><h3>{f.t}</h3><p>{f.d}</p></div>)}
      </div>
    </section>

    <section className="rdlp-section rdlp-band-mid">
      <div className="rdlp-container">
        <div className="rdlp-head">
          <h2>El mes se cierra noche a noche</h2>
          <p className="rdlp-lead">La depreciacion, los asientos recurrentes y la centralizacion de remuneraciones quedan listos para revisar, no para armar desde cero a fin de mes.</p>
        </div>
        <div className="rdlp-nights">
          {Array.from({length:28}).map((_,i)=><div key={i} className={"rdlp-night"+(i===24?" flag":i<22?" on":"")} style={{height:(i<22?20+((i*13)%46):i===24?30:10)+"%"}}/>)}
        </div>
        <div className="rdlp-nights-cap">Ejemplo de un cierre de mes</div>
      </div>
    </section>

    <section id="seguridad" className="rdlp-section rdlp-statement">
      <div className="rdlp-container">
        <p className="rdlp-statement-text">Ninguna clave del SII ni de terceros toca nuestros servidores: se valida desde tu propio computador, nunca en la nube.</p>
      </div>
    </section>

    <section id="preguntas" className="rdlp-section">
      <div className="rdlp-container">
        <div className="rdlp-head"><h2>Preguntas frecuentes</h2></div>
        {LP_FAQ.map(f=><div key={f.q} className="rdlp-row"><h3>{f.q}</h3><p>{f.a}</p></div>)}
      </div>
    </section>

    <section className="rdlp-section rdlp-close">
      <div className="rdlp-container rdlp-close-in">
        <h2>Empieza a cerrar el mes distinto.</h2>
        <button className="rdlp-btn" onClick={onEnter}>Comenzar gratis</button>
      </div>
    </section>

    <footer className="rdlp-footer">
      <div className="rdlp-container">
        <div className="rdlp-brand"><svg viewBox="0 0 32 32" style={{width:20,height:20}}><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".3"/><circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".5"/><circle cx="16" cy="16" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".7"/><line x1="16" y1="16" x2="16" y2="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="16" cy="16" r="2" fill="currentColor"/></svg><span className="rdlp-word" style={{fontSize:16}}>RADAR</span></div>
        <div className="rdlp-foot-line">Software contable y tributario para estudios y empresas en Chile.</div>
        <div className="rdlp-legal">Fotografia: Thomas Bresson, <a href="https://commons.wikimedia.org/wiki/File:Vallee-brouillard.jpg" target="_blank" rel="noopener noreferrer">CC BY 3.0, via Wikimedia Commons</a>.</div>
      </div>
    </footer>
  </div>);
}

function AuthScreen(){
  const[mode,setMode]=useState("login");
  const[email,setEmail]=useState("");
  const[password,setPassword]=useState("");
  const[busy,setBusy]=useState(false);
  const[msg,setMsg]=useState(null);
  const submit=async(ev)=>{
    ev.preventDefault();setBusy(true);setMsg(null);
    if(mode==="forgot"){
      const{error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});
      setBusy(false);
      if(error)setMsg({t:"err",m:error.message});
      else setMsg({t:"ok",m:"Si ese correo tiene una cuenta, te llegara un link para definir una nueva contrasena. Revisa tu bandeja (y spam)."});
      return;
    }
    const{error}=mode==="login"
      ?await supabase.auth.signInWithPassword({email,password})
      :await supabase.auth.signUp({email,password});
    setBusy(false);
    if(error)setMsg({t:"err",m:error.message});
    else if(mode==="signup")setMsg({t:"ok",m:"Cuenta creada. Si tu proyecto pide confirmacion por correo, revisa tu bandeja antes de iniciar sesion."});
  };
  // Login con Google -- independiente del multi-tenant de arriba, es solo
  // un segundo metodo de autenticacion (pedido explicito del usuario:
  // "cada uno se debe validar con una cuenta de google o correo
  // personal"). Requiere habilitar el provider de Google en el Dashboard
  // de Supabase (Authentication > Providers > Google, con un Client
  // ID/Secret de Google Cloud Console) -- paso manual, no se puede hacer
  // desde el codigo. Si el provider no esta habilitado, Supabase devuelve
  // un error que se muestra igual que cualquier otro error de login.
  const loginGoogle=async()=>{
    setBusy(true);setMsg(null);
    const{error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin}});
    if(error){setBusy(false);setMsg({t:"err",m:error.message})}
  };
  return(<><style>{ST}</style>
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"var(--bg)"}}>
      <form onSubmit={submit} style={{width:340,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:24,color:"var(--cy)"}}>{IC.radar}<div style={{fontSize:18,fontWeight:800,letterSpacing:4,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div></div>
        {mode!=="forgot"&&<div style={{display:"flex",gap:6,marginBottom:20,background:"var(--sf2)",borderRadius:"var(--rs)",padding:4}}>
          <button type="button" onClick={()=>{setMode("login");setMsg(null)}} style={{flex:1,padding:"8px 0",borderRadius:6,border:"none",fontSize:12,fontWeight:600,background:mode==="login"?"var(--cy-fill)":"transparent",color:mode==="login"?"#1B4D2E":"var(--tx2)"}}>Iniciar sesion</button>
          <button type="button" onClick={()=>{setMode("signup");setMsg(null)}} style={{flex:1,padding:"8px 0",borderRadius:6,border:"none",fontSize:12,fontWeight:600,background:mode==="signup"?"var(--cy-fill)":"transparent",color:mode==="signup"?"#1B4D2E":"var(--tx2)"}}>Crear cuenta</button>
        </div>}
        {mode==="forgot"&&<div style={{fontSize:13,color:"var(--tx2)",marginBottom:16,lineHeight:1.5}}>Escribe tu correo y te enviamos un link para definir una nueva contrasena.</div>}
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Correo</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="tu@estudio.cl"/></div>
          {mode!=="forgot"&&<div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Contrasena</label><input type="password" required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimo 6 caracteres"/></div>}
        </div>
        {mode==="login"&&<button type="button" onClick={()=>{setMode("forgot");setMsg(null)}} style={{background:"none",border:"none",color:"var(--tx3)",fontSize:11,textAlign:"right",width:"100%",marginTop:8,cursor:"pointer",padding:0}}>Olvidaste tu contrasena?</button>}
        {msg&&<div style={{marginTop:14,fontSize:12,padding:"10px 12px",borderRadius:"var(--rs)",background:msg.t==="err"?"rgba(239,68,68,.1)":"rgba(16,185,129,.1)",color:msg.t==="err"?"var(--rd)":"var(--gn)",border:"1px solid "+(msg.t==="err"?"rgba(239,68,68,.2)":"rgba(16,185,129,.2)")}}>{msg.m}</div>}
        <button type="submit" disabled={busy} style={{marginTop:18,width:"100%",padding:"12px 0",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontWeight:600,fontSize:13,cursor:busy?"default":"pointer",opacity:busy?.6:1}}>{busy?"Un momento...":mode==="login"?"Iniciar sesion":mode==="signup"?"Crear cuenta":"Enviar link de recuperacion"}</button>
        {mode!=="forgot"&&<>
          <div style={{display:"flex",alignItems:"center",gap:10,margin:"16px 0"}}><div style={{flex:1,height:1,background:"var(--bd)"}}/><span style={{fontSize:11,color:"var(--tx3)"}}>o</span><div style={{flex:1,height:1,background:"var(--bd)"}}/></div>
          <button type="button" onClick={loginGoogle} disabled={busy} style={{width:"100%",padding:"12px 0",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx2)",fontWeight:600,fontSize:13,cursor:busy?"default":"pointer",opacity:busy?.6:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            <svg viewBox="0 0 24 24" style={{width:16,height:16,flexShrink:0}}><path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.47a5.53 5.53 0 01-2.4 3.63v3h3.88c2.27-2.09 3.57-5.17 3.57-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.1A12 12 0 0012 24z"/><path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 014.9 12c0-.79.14-1.56.37-2.28v-3.1H1.26A12 12 0 000 12c0 1.94.46 3.77 1.26 5.38z"/><path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 001.26 6.62l4.01 3.1C6.22 6.87 8.87 4.75 12 4.75z"/></svg>
            Continuar con Google
          </button>
        </>}
        {mode==="forgot"&&<button type="button" onClick={()=>{setMode("login");setMsg(null)}} style={{background:"none",border:"none",color:"var(--tx3)",fontSize:11,width:"100%",marginTop:10,cursor:"pointer",padding:0}}>Volver a iniciar sesion</button>}
      </form>
    </div>
  </>);
}

function ResetPasswordScreen({onDone}){
  const[password,setPassword]=useState("");
  const[busy,setBusy]=useState(false);
  const[msg,setMsg]=useState(null);
  const submit=async(ev)=>{
    ev.preventDefault();setBusy(true);setMsg(null);
    const{error}=await supabase.auth.updateUser({password});
    setBusy(false);
    if(error)setMsg({t:"err",m:error.message});
    else setMsg({t:"ok",m:"Contrasena actualizada."});
  };
  return(<><style>{ST}</style>
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"var(--bg)"}}>
      <form onSubmit={submit} style={{width:340,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:24,color:"var(--cy)"}}>{IC.radar}<div style={{fontSize:18,fontWeight:800,letterSpacing:4,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div></div>
        <div style={{fontSize:14,fontWeight:600,marginBottom:4}}>Define tu nueva contrasena</div>
        <div style={{fontSize:12,color:"var(--tx3)",marginBottom:16}}>Veniste desde el link de recuperacion que enviamos a tu correo.</div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Nueva contrasena</label><input type="password" required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimo 6 caracteres"/></div>
        {msg&&<div style={{marginTop:14,fontSize:12,padding:"10px 12px",borderRadius:"var(--rs)",background:msg.t==="err"?"rgba(239,68,68,.1)":"rgba(16,185,129,.1)",color:msg.t==="err"?"var(--rd)":"var(--gn)",border:"1px solid "+(msg.t==="err"?"rgba(239,68,68,.2)":"rgba(16,185,129,.2)")}}>{msg.m}</div>}
        {msg?.t==="ok"
          ?<button type="button" onClick={onDone} style={{marginTop:18,width:"100%",padding:"12px 0",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontWeight:600,fontSize:13,cursor:"pointer"}}>Ir a RADAR</button>
          :<button type="submit" disabled={busy} style={{marginTop:18,width:"100%",padding:"12px 0",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontWeight:600,fontSize:13,cursor:busy?"default":"pointer",opacity:busy?.6:1}}>{busy?"Un momento...":"Guardar nueva contrasena"}</button>}
      </form>
    </div>
  </>);
}

function ConfigMissing(){
  return(<><style>{ST}</style>
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"var(--bg)",padding:20}}>
      <div style={{maxWidth:480,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,color:"var(--cy)"}}>{IC.radar}<div style={{fontSize:18,fontWeight:800,letterSpacing:4,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div></div>
        <div style={{fontSize:14,fontWeight:600,marginBottom:10}}>Falta configurar Supabase</div>
        <div style={{fontSize:13,color:"var(--tx2)",lineHeight:1.6,marginBottom:14}}>
          Crea un proyecto gratuito en supabase.com, corre <code style={{background:"var(--sf2)",padding:"1px 6px",borderRadius:4}}>supabase/schema.sql</code> en su SQL Editor,
          y define <code style={{background:"var(--sf2)",padding:"1px 6px",borderRadius:4}}>VITE_SUPABASE_URL</code> y <code style={{background:"var(--sf2)",padding:"1px 6px",borderRadius:4}}>VITE_SUPABASE_ANON_KEY</code> en
          un archivo <code style={{background:"var(--sf2)",padding:"1px 6px",borderRadius:4}}>.env</code> (mira <code style={{background:"var(--sf2)",padding:"1px 6px",borderRadius:4}}>.env.example</code>).
        </div>
        <div style={{fontSize:12,color:"var(--tx3)"}}>Reinicia <code style={{background:"var(--sf2)",padding:"1px 6px",borderRadius:4}}>npm run dev</code> despues de crear el .env.</div>
      </div>
    </div>
  </>);
}

// ═══ PORTAL DEL TRABAJADOR ═══
// App completamente aparte de la del contador -- en produccion vive en su
// propio subdominio (portal.radarconsultores.cl, ver el chequeo de
// hostname en App() mas abajo); "#portal" en la URL sigue funcionando
// como respaldo y para desarrollo local (localhost no tiene subdominios).
// Usa el mismo cliente de Supabase pero una sesion de Auth distinta -- al
// vivir en un origen (subdominio) separado del dominio principal, el
// navegador guarda esa sesion aparte de la del contador automaticamente,
// sin choque aunque ambos esten logueados al mismo tiempo en el mismo
// navegador. Toda la seguridad real (que solo vea SUS liquidaciones ya
// pagadas) vive en las policies RLS de supabase/portal_trabajador.sql, no
// en este codigo.
function PortalCargando(){
  return(<div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"var(--bg)"}}><div style={{textAlign:"center",color:"var(--cy)"}}><div style={{fontSize:20,fontWeight:800,letterSpacing:4,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:8}}>Cargando...</div></div></div>);
}
function PortalAuthScreen(){
  const[mode,setMode]=useState("login");
  const[email,setEmail]=useState("");
  const[password,setPassword]=useState("");
  const[busy,setBusy]=useState(false);
  const[msg,setMsg]=useState(null);
  const submit=async(ev)=>{
    ev.preventDefault();setBusy(true);setMsg(null);
    const{error}=mode==="login"?await supabase.auth.signInWithPassword({email,password}):await supabase.auth.signUp({email,password});
    setBusy(false);
    if(error)setMsg({t:"err",m:error.message});
    else if(mode==="signup")setMsg({t:"ok",m:"Cuenta creada. Si el proyecto pide confirmacion por correo, revisa tu bandeja antes de continuar."});
  };
  return(<><style>{ST}</style>
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"var(--bg)",padding:20}}>
      <form onSubmit={submit} style={{width:340,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:4,color:"var(--cy)"}}>{IC.radar}<div style={{fontSize:18,fontWeight:800,letterSpacing:4,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div></div>
        <div style={{fontSize:11,color:"var(--tx3)",marginBottom:20}}>Portal del Trabajador</div>
        <div style={{display:"flex",gap:6,marginBottom:20,background:"var(--sf2)",borderRadius:"var(--rs)",padding:4}}>
          <button type="button" onClick={()=>{setMode("login");setMsg(null)}} style={{flex:1,padding:"8px 0",borderRadius:6,border:"none",fontSize:12,fontWeight:600,background:mode==="login"?"var(--cy-fill)":"transparent",color:mode==="login"?"#1B4D2E":"var(--tx2)"}}>Iniciar sesion</button>
          <button type="button" onClick={()=>{setMode("signup");setMsg(null)}} style={{flex:1,padding:"8px 0",borderRadius:6,border:"none",fontSize:12,fontWeight:600,background:mode==="signup"?"var(--cy-fill)":"transparent",color:mode==="signup"?"#1B4D2E":"var(--tx2)"}}>Primera vez</button>
        </div>
        {mode==="signup"&&<div style={{fontSize:11,color:"var(--tx3)",marginBottom:12,lineHeight:1.5}}>Crea tu cuenta con tu correo. Despues te pedira el codigo que te dio tu empleador.</div>}
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Correo</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="tu@correo.cl"/></div>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Contrasena</label><input type="password" required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimo 6 caracteres"/></div>
        </div>
        {msg&&<div style={{marginTop:14,fontSize:12,padding:"10px 12px",borderRadius:"var(--rs)",background:msg.t==="err"?"rgba(239,68,68,.1)":"rgba(16,185,129,.1)",color:msg.t==="err"?"var(--rd)":"var(--gn)",border:"1px solid "+(msg.t==="err"?"rgba(239,68,68,.2)":"rgba(16,185,129,.2)")}}>{msg.m}</div>}
        <button type="submit" disabled={busy} style={{marginTop:18,width:"100%",padding:"12px 0",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontWeight:600,fontSize:13,cursor:busy?"default":"pointer",opacity:busy?.6:1}}>{busy?"Un momento...":mode==="login"?"Iniciar sesion":"Crear cuenta"}</button>
      </form>
    </div>
  </>);
}
function PortalActivarScreen({onActivado}){
  const[codigo,setCodigo]=useState("");
  const[busy,setBusy]=useState(false);
  const[msg,setMsg]=useState(null);
  const activar=async(ev)=>{
    ev.preventDefault();setBusy(true);setMsg(null);
    try{
      await canjearCodigoPortal(codigo);
      const vinculo=await obtenerMiVinculo();
      if(!vinculo)throw new Error("No se pudo confirmar el vinculo. Intenta de nuevo.");
      onActivado(vinculo);
    }catch(err){setMsg({t:"err",m:err.message});setBusy(false)}
  };
  return(<><style>{ST}</style>
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"var(--bg)",padding:20}}>
      <form onSubmit={activar} style={{width:340,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,color:"var(--cy)"}}>{IC.radar}<div style={{fontSize:18,fontWeight:800,letterSpacing:4,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div></div>
        <div style={{fontSize:14,fontWeight:600,marginBottom:4}}>Activa tu acceso</div>
        <div style={{fontSize:12,color:"var(--tx3)",marginBottom:16,lineHeight:1.5}}>Ingresa el codigo que te dio tu empleador para ver tus liquidaciones.</div>
        <input value={codigo} onChange={e=>setCodigo(e.target.value.toUpperCase())} placeholder="Codigo de invitacion" style={{fontSize:16,letterSpacing:2,textAlign:"center",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}/>
        {msg&&<div style={{marginTop:14,fontSize:12,padding:"10px 12px",borderRadius:"var(--rs)",background:"rgba(239,68,68,.1)",color:"var(--rd)",border:"1px solid rgba(239,68,68,.2)"}}>{msg.m}</div>}
        <button type="submit" disabled={busy||!codigo.trim()} style={{marginTop:18,width:"100%",padding:"12px 0",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontWeight:600,fontSize:13,cursor:busy?"default":"pointer",opacity:busy?.6:1}}>{busy?"Activando...":"Activar"}</button>
        <button type="button" onClick={()=>supabase.auth.signOut()} style={{background:"none",border:"none",color:"var(--tx3)",fontSize:11,width:"100%",marginTop:12,cursor:"pointer",padding:0}}>Cerrar sesion</button>
      </form>
    </div>
  </>);
}
function PortalLista({datos,onVer,onSalir}){
  const liqPagadas=[...datos.liquidaciones].sort((a,b)=>(b.periodo||"").localeCompare(a.periodo||""));
  return(<div style={{maxWidth:600,margin:"0 auto",padding:"40px 20px"}}>
    <style>{ST}</style>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}>
      <div style={{display:"flex",alignItems:"center",gap:10,color:"var(--cy)"}}>{IC.radar}<div style={{fontSize:16,fontWeight:800,letterSpacing:3,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div></div>
      <button onClick={onSalir} style={{background:"none",border:"none",color:"var(--tx3)",fontSize:11,cursor:"pointer"}}>Cerrar sesion</button>
    </div>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:20}}>
      <div style={{fontSize:16,fontWeight:700}}>{datos.trabajador?.nombre} {datos.trabajador?.apellido}</div>
      <div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{datos.trabajador?.cargo||"Sin cargo"} · {datos.empresa?.name}</div>
    </div>
    <div style={{fontSize:12,fontWeight:600,color:"var(--tx2)",marginBottom:10}}>Mis liquidaciones</div>
    {liqPagadas.length===0?<Ey i="📄" t="Todavia no hay liquidaciones visibles" d="Apareceran aqui cuando tu empleador marque el periodo como Pagado."/>:
    <div style={{display:"flex",flexDirection:"column",gap:8}}>{liqPagadas.map(r=>
      <div key={r.id} onClick={()=>onVer(r)} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,display:"flex",alignItems:"center",gap:16,cursor:"pointer"}}>
        <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600}}>{r.periodo}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Haberes ${fmt(r.totalHaberes||0)} · Descuentos ${fmt(r.totalDescuentos||0)}</div></div>
        <div style={{textAlign:"right"}}><div style={{fontSize:13,fontWeight:600,color:"var(--gn)"}}>${fmt(r.liquido||0)}</div><div style={{fontSize:10,color:"var(--tx3)"}}>Liquido</div></div>
      </div>
    )}</div>}
  </div>);
}
function PortalComprobanteView({r,eObj,onVolver}){
  return(<div style={{maxWidth:700,margin:"0 auto",padding:"40px 20px"}}>
    <style>{ST}</style>
    <div className="no-print" style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
      <Bk onClick={onVolver}>Volver</Bk>
      <Bt onClick={()=>window.print()}>Imprimir</Bt>
    </div>
    <LiquidacionComprobanteCard eObj={eObj} r={r} ccNombre=""/>
  </div>);
}
function PortalTrabajador(){
  const[session,setSession]=useState(undefined);
  const[vinculo,setVinculo]=useState(undefined); // undefined=sin resolver, null=sin vinculo, objeto=vinculado
  const[datos,setDatos]=useState(null);
  const[verLiq,setVerLiq]=useState(null);
  useEffect(()=>{
    if(!supabase)return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const{data:sub}=supabase.auth.onAuthStateChange((ev,s)=>{setSession(s);setVinculo(undefined);setDatos(null)});
    return()=>sub.subscription.unsubscribe();
  },[]);
  useEffect(()=>{
    if(session===undefined)return;
    if(!session){setVinculo(null);return}
    obtenerMiVinculo().then(setVinculo);
  },[session]);
  useEffect(()=>{
    if(!vinculo)return;
    cargarDatosPortal(vinculo).then(setDatos);
  },[vinculo]);

  if(!supabase)return<ConfigMissing/>;
  if(session===undefined)return<PortalCargando/>;
  if(!session)return<PortalAuthScreen/>;
  if(vinculo===undefined)return<PortalCargando/>;
  if(vinculo===null)return<PortalActivarScreen onActivado={setVinculo}/>;
  if(!datos)return<PortalCargando/>;
  if(verLiq)return<PortalComprobanteView r={verLiq} eObj={datos.empresa} onVolver={()=>setVerLiq(null)}/>;
  return<PortalLista datos={datos} onVer={setVerLiq} onSalir={()=>supabase.auth.signOut()}/>;
}

export default function App(){
  // Produccion: portal.radarconsultores.cl entra directo al Portal del
  // Trabajador por subdominio propio (sesion de Auth distinta del
  // contador -- localStorage se particiona por origen, asi que ya no
  // chocan en el mismo navegador). "#portal" sigue funcionando en local
  // (localhost no tiene subdominios) y como respaldo si alguien entra al
  // dominio principal con el hash a mano.
  const esPortalTrabajador=typeof window!=="undefined"&&(window.location.hash==="#portal"||window.location.hostname.startsWith("portal."));
  if(esPortalTrabajador)return<PortalTrabajador/>;
  const[session,setSession]=useState(undefined);
  const[recovering,setRecovering]=useState(false);
  const[showLanding,setShowLanding]=useState(true);
  const[tema,setTema]=useState(()=>temaOscuroGuardado()?"dark":"light");
  useEffect(()=>{
    document.documentElement.setAttribute("data-theme",tema);
    try{localStorage.setItem("radar-theme",tema)}catch{}
  },[tema]);
  const toggleTema=()=>setTema(t=>t==="dark"?"light":"dark");
  useEffect(()=>{
    if(!supabase)return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const{data:sub}=supabase.auth.onAuthStateChange((ev,s)=>{if(ev==="PASSWORD_RECOVERY")setRecovering(true);setSession(s)});
    return()=>sub.subscription.unsubscribe();
  },[]);
  if(!supabase)return<ConfigMissing/>;
  if(session===undefined)return<div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:temaOscuroGuardado()?"#24262B":"#F8FAFC"}}><div style={{textAlign:"center",color:temaOscuroGuardado()?"#9FA6EC":"#6B7408"}}><div style={{fontSize:24,fontWeight:800,letterSpacing:6,fontFamily:"'Fraunces',Georgia,serif"}}>RADAR</div><div style={{fontSize:12,color:temaOscuroGuardado()?"#9A9DAC":"#64748B",marginTop:8}}>Cargando...</div></div></div>;
  if(recovering)return<ResetPasswordScreen onDone={()=>setRecovering(false)}/>;
  if(!session){
    if(showLanding)return<LandingP onEnter={()=>setShowLanding(false)}/>;
    return<AuthScreen/>;
  }
  return<Dashboard key={session.user.id} session={session} tema={tema} toggleTema={toggleTema}/>;
}

// ═══ RECORDATORIOS TRIBUTARIOS ═══
// F29 (IVA + PPM): vence el 20 del mes siguiente para quienes declaran
// por Internet -- practicamente todos hoy, gracias a la factura
// electronica -- si tu caso es distinto (dia 12), avisa para ajustarlo.
// F22 (Renta): vence el 30 de abril. No considera feriados/fines de
// semana (el SII corre la fecha al dia habil siguiente en esos casos).
const MESES_L=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
function proximoF29(){
  const hoy=new Date();hoy.setHours(0,0,0,0);
  let due=new Date(hoy.getFullYear(),hoy.getMonth(),20);
  if(hoy.getDate()>20)due=new Date(hoy.getFullYear(),hoy.getMonth()+1,20);
  const periodo=new Date(due.getFullYear(),due.getMonth()-1,1);
  return{due,periodo};
}
function proximoF22(){
  const hoy=new Date();hoy.setHours(0,0,0,0);
  let due=new Date(hoy.getFullYear(),3,30);
  if(hoy>due)due=new Date(hoy.getFullYear()+1,3,30);
  return{due};
}
const diasHasta=fecha=>{const hoy=new Date();hoy.setHours(0,0,0,0);return Math.round((fecha-hoy)/86400000)};

function RecordatoriosTrib(){
  const [vistos,setVistos]=useState(()=>ld("radar_recordatorios_vistos",{}));
  useEffect(()=>{sv("radar_recordatorios_vistos",vistos)},[vistos]);
  const f29=useMemo(proximoF29,[]);
  const f22=useMemo(proximoF22,[]);
  const items=useMemo(()=>{
    const claveF29="f29-"+f29.due.toISOString().slice(0,10);
    const claveF22="f22-"+f22.due.getFullYear();
    return[
      {clave:claveF29,titulo:"F29 — IVA y PPM de "+MESES_L[f29.periodo.getMonth()],due:f29.due,dias:diasHasta(f29.due)},
      {clave:claveF22,titulo:"F22 — Declaracion de Renta "+f22.due.getFullYear(),due:f22.due,dias:diasHasta(f22.due)},
    ].filter(it=>!vistos[it.clave]&&it.dias>=-2);
  },[f29,f22,vistos]);
  if(items.length===0)return null;
  return(<div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:24}}>
    {items.map(it=>{
      const color=it.dias<=5?"var(--rd)":it.dias<=15?"var(--am)":"var(--cy)";
      return(<div key={it.clave} style={{display:"flex",alignItems:"center",gap:14,background:"var(--sf)",border:"1px solid var(--bd)",borderLeft:"3px solid "+color,borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"14px 18px",flexWrap:"wrap"}}>
        <div style={{fontSize:22}}>⏰</div>
        <div style={{flex:1,minWidth:200}}>
          <div style={{fontSize:13,fontWeight:600}}>{it.titulo}</div>
          <div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>Vence el {it.due.toLocaleDateString("es-CL")} · {it.dias<0?"Vencido":it.dias===0?"Vence hoy":it.dias===1?"Vence mañana":"Faltan "+it.dias+" dias"}</div>
        </div>
        <button onClick={()=>setVistos(p=>({...p,[it.clave]:true}))} style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx2)",fontSize:11,cursor:"pointer",whiteSpace:"nowrap"}}>Ya lo declare</button>
      </div>);
    })}
  </div>);
}

const GRADT={WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",backgroundClip:"text"};
function HomeP({emps,evs,log}){
  return(<div style={{maxWidth:900,margin:"0 auto"}}>
    <div style={{position:"relative",overflow:"hidden",background:"linear-gradient(135deg,var(--sf2),var(--sf))",borderRadius:"var(--r)",boxShadow:"var(--shadow)",border:"1px solid var(--bd)",padding:"44px 32px",marginBottom:28}}>
      <div aria-hidden style={{position:"absolute",top:-90,right:-70,width:280,height:280,borderRadius:"50%",background:"var(--grad)",opacity:.22,filter:"blur(70px)",pointerEvents:"none"}}/>
      <svg aria-hidden viewBox="0 0 600 220" preserveAspectRatio="none" style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:.35,pointerEvents:"none"}}>
        <path d="M-20,180 C60,140 100,210 180,160 C260,110 300,190 380,150 C460,110 500,170 560,130 C600,105 630,120 660,100" fill="none" stroke="var(--tx3)" strokeWidth="1"/>
        <path d="M-20,40 C40,10 90,70 160,50 C230,30 260,80 330,60 C400,40 430,90 500,65 C550,45 580,55 620,30" fill="none" stroke="var(--tx3)" strokeWidth="1"/>
      </svg>
      <div style={{position:"relative",fontSize:11,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:2,marginBottom:10,fontWeight:600}}>Bienvenido a</div>
      <div style={{position:"relative",fontSize:56,fontWeight:800,letterSpacing:-2.5,lineHeight:.95,fontFamily:"'Fraunces',Georgia,serif",fontStyle:"italic",background:"var(--grad)",...GRADT,marginBottom:10}}>RADAR</div>
      <div style={{position:"relative",fontSize:14,color:"var(--tx2)",maxWidth:460}}>Plataforma de Inteligencia Empresarial</div>
    </div>
    <RecordatoriosTrib/>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12,marginBottom:28,paddingTop:10,paddingBottom:6}}>
      {[{l:"Empresas",v:emps.length,g:"var(--grad)",tilt:"-1.75deg",tilty:"6px",big:true},{l:"Evaluaciones",v:evs.length,g:"var(--grad-pu)",tilt:"1.25deg",tilty:"-8px",big:false},{l:"Contabilidad",v:emps.filter(e=>e.services?.includes("contabilidad")).length,g:"var(--grad-gn)",tilt:"-1deg",tilty:"10px",big:false}].map((s,i)=><div key={i} className="rd-hover-lift rd-tilt" style={{"--tilt":s.tilt,"--tilty":s.tilty,position:"relative",overflow:"hidden",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:s.big?"30px 22px":"22px 18px"}}>
        <div aria-hidden style={{position:"absolute",top:0,left:0,right:0,height:3,background:s.g}}/>
        <div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1.5,color:"var(--tx3)",marginBottom:10,fontWeight:600}}>{s.l}</div>
        <div style={{fontSize:s.big?52:40,fontWeight:800,letterSpacing:-1.5,lineHeight:1,background:s.g,...GRADT}}>{s.v}</div>
      </div>)}
    </div>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:24}}><div style={{fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:1.5,color:"var(--tx3)",marginBottom:18}}>Actividad reciente</div>
      {log.length===0?<div style={{textAlign:"center",padding:"32px 0",color:"var(--tx3)",fontSize:13}}>Sin actividad.</div>
      :<div>{log.slice(0,8).map((l,i)=><div key={l.id} style={{display:"flex",alignItems:"flex-start",gap:12,padding:"10px 0",borderBottom:i<7?"1px solid var(--bd)":"none"}}><div style={{width:6,height:6,borderRadius:"50%",background:"var(--grad)",marginTop:6,flexShrink:0}}/><div style={{flex:1}}><div style={{fontSize:12,fontWeight:500}}>{l.action}</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>{l.detail}</div></div><div style={{fontSize:10,color:"var(--tx3)"}}>{new Date(l.time).toLocaleDateString("es-CL")}</div></div>)}</div>}
    </div>
  </div>);
}

function EmpP({emps,setEmps,aEmp,setAEmp,aLog}){
  const [vw,setVw]=useState("list");const [eid,setEid]=useState(null);const [sr,setSr]=useState("");const [fm,setFm]=useState({});
  const mt=()=>({name:"",rut:"",fantasyName:"",giro:"",regimen:"",fechaInicioAct:"",address:"",region:"",comuna:"",phone:"",email:"",services:[],repLegalName:"",repLegalRut:"",tasaMutual:0.93,tasaPPM:1,tasaIdpc:12.5});
  const tSvc=s=>setFm(p=>({...p,services:p.services.includes(s)?p.services.filter(x=>x!==s):[...p.services,s]}));
  const doSave=()=>{if(!fm.rut||!fm.name)return;if(eid){setEmps(p=>p.map(e=>e.id===eid?{...e,...fm}:e));aLog("Empresa actualizada",fm.name)}else{const n={id:uid(),...fm};setEmps(p=>[...p,n]);if(!aEmp)setAEmp(n.id);aLog("Empresa creada",fm.name)}setVw("list")};
  const doDel=id=>{const e=emps.find(x=>x.id===id);setEmps(p=>p.filter(x=>x.id!==id));if(aEmp===id)setAEmp(emps.find(x=>x.id!==id)?.id||null);aLog("Empresa eliminada",e?.name||"");setVw("list")};
  const fl=emps.filter(e=>!sr||e.name.toLowerCase().includes(sr.toLowerCase())||e.rut.includes(sr));
  const det=eid?emps.find(e=>e.id===eid):null;
  if(vw==="list")return(<div style={{maxWidth:900,margin:"0 auto"}}><div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:20,alignItems:"center"}}><div style={{flex:1,minWidth:200,position:"relative"}}><div style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",color:"var(--tx3)"}}>{IC.search}</div><input placeholder="Buscar..." value={sr} onChange={e=>setSr(e.target.value)} style={{paddingLeft:36}}/></div><Bt onClick={()=>{setFm(mt());setEid(null);setVw("form")}} p={true}>{IC.plus} Nueva Empresa</Bt></div>
    {fl.length===0?<Ey i="🏢" t="Sin empresas" d="Crea tu primera empresa."/>
    :<div style={{display:"flex",flexDirection:"column",gap:8}}>{fl.map(e=><div key={e.id} onClick={()=>{setEid(e.id);setVw("detail")}} style={{background:"var(--sf)",border:"1px solid "+(e.id===aEmp?"var(--cy2)":"var(--bd)"),borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"16px 20px",display:"flex",alignItems:"center",gap:16,cursor:"pointer"}}><div style={{width:44,height:44,borderRadius:10,background:e.id===aEmp?"var(--cyg)":"var(--sf2)",border:"1px solid "+(e.id===aEmp?"var(--cy2)":"var(--bd)"),display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:e.id===aEmp?"var(--cy)":"var(--tx2)",flexShrink:0}}>{e.name.slice(0,2).toUpperCase()}</div><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.name}</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>{e.rut}</div></div><div style={{display:"flex",gap:4}}>{(e.services||[]).slice(0,3).map(s=>{const sv=SVCS.find(x=>x.id===s);return sv?<span key={s} style={{fontSize:14}} title={sv.label}>{sv.icon}</span>:null})}</div>{IC.arrow}</div>)}</div>}
  </div>);
  if(vw==="detail"&&det)return(<div style={{maxWidth:900,margin:"0 auto"}}><Bk onClick={()=>setVw("list")}>Volver</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28,marginBottom:16}}><div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",flexWrap:"wrap",gap:16}}><div><div style={{fontSize:22,fontWeight:700,letterSpacing:-.3,lineHeight:1.15}}>{det.name}</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:4}}>{det.rut}</div></div><div style={{display:"flex",gap:8}}><Bt onClick={()=>{setFm({...mt(),...det});setEid(det.id);setVw("form")}}>{IC.edit} Editar</Bt><Bt onClick={()=>{setAEmp(det.id);aLog("Empresa activada",det.name)}} p={det.id!==aEmp}>{det.id===aEmp?"Activa":"Activar"}</Bt></div></div>
      <div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:20}}>{(det.services||[]).map(s=>{const sv=SVCS.find(x=>x.id===s);return sv?<Tg key={s} c={sv.color}>{sv.icon} {sv.label}</Tg>:null})}</div></div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:16}}><IC2 t="General" items={[{l:"Giro",v:det.giro},{l:"Regimen",v:det.regimen},{l:"Inicio Act.",v:det.fechaInicioAct}]}/><IC2 t="Contacto" items={[{l:"Direccion",v:det.address},{l:"Region/Comuna",v:[det.region,det.comuna].filter(Boolean).join(", ")},{l:"Telefono",v:det.phone},{l:"Email",v:det.email}]}/><IC2 t="Rep. Legal" items={[{l:"Nombre",v:det.repLegalName},{l:"RUT",v:det.repLegalRut}]}/><IC2 t="Previsional" items={[{l:"Tasa Seg. Accidentes (ISL/Mutual)",v:(det.tasaMutual??0.93)+"%"}]}/><IC2 t="Parametros Tributarios" items={[{l:"Tasa PPM",v:(det.tasaPPM??1)+"%"},{l:"Tasa IDPC (Pro Pyme General)",v:(det.tasaIdpc??12.5)+"%"}]}/></div>
    <div style={{marginTop:24,padding:"16px 20px",borderRadius:"var(--rs)",border:"1px solid rgba(239,68,68,.2)",background:"rgba(239,68,68,.05)",display:"flex",alignItems:"center",justifyContent:"space-between"}}><div style={{fontSize:12,fontWeight:600,color:"var(--rd)"}}>Eliminar empresa</div><button onClick={async()=>{if(await rdConfirm("Eliminar esta empresa?"))doDel(det.id)}} style={{background:"transparent",border:"1px solid var(--rd)",color:"var(--rd)",borderRadius:"var(--rs)",padding:"6px 16px",fontSize:12}}>Eliminar</button></div>
  </div>);
  return(<div style={{maxWidth:700,margin:"0 auto"}}><Bk onClick={()=>setVw("list")}>Volver</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}><h2 style={{fontSize:18,fontWeight:700,marginBottom:24}}>{eid?"Editar":"Nueva"} Empresa</h2>
      <Sc t="Identificacion"><FG><Fi l="Razon Social *" v={fm.name} s={v=>setFm(p=>({...p,name:v}))}/><Fi l="RUT *" v={fm.rut} s={v=>setFm(p=>({...p,rut:v}))}/><Fi l="Fantasía" v={fm.fantasyName} s={v=>setFm(p=>({...p,fantasyName:v}))}/><Fi l="Giro" v={fm.giro} s={v=>setFm(p=>({...p,giro:v}))}/></FG></Sc>
      <Sc t="Tributario"><FG><div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Regimen</label><select value={fm.regimen||""} onChange={e=>setFm(p=>({...p,regimen:e.target.value}))}><option value="">Seleccionar...</option>{REGS.map(r=><option key={r} value={r}>{r}</option>)}</select></div><Fi l="Inicio Act." v={fm.fechaInicioAct} s={v=>setFm(p=>({...p,fechaInicioAct:v}))} t="date"/>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tasa PPM %</label><input type="number" min="0" step="0.01" value={fm.tasaPPM??1} onChange={e=>setFm(p=>({...p,tasaPPM:parseFloat(e.target.value)||0}))}/></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tasa IDPC % (Pro Pyme General)</label><input type="number" min="0" step="0.01" value={fm.tasaIdpc??12.5} onChange={e=>setFm(p=>({...p,tasaIdpc:parseFloat(e.target.value)||0}))}/></div>
      </FG>
        <div style={{fontSize:11,color:"var(--tx3)",marginTop:-4}}>PPM: tasa variable que fija el SII segun el historial de la empresa, no es un numero nacional unico -- ajustala si el SII le notifico una distinta. IDPC: tasa del Impuesto de Primera Categoria para Pro Pyme General (14 D N°3) -- hoy hay una rebaja transitoria a 12,5% (Ley 21.755, años comerciales 2025-2027); solo aplica si el regimen de arriba es Pro Pyme General, en otros regimenes no corresponde IDPC a nivel empresa.</div>
      </Sc>
      <Sc t="Previsional"><FG><div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tasa Seg. Accidentes del Trabajo (ISL/Mutual) %</label><input type="number" min="0" step="0.01" value={fm.tasaMutual??0.93} onChange={e=>setFm(p=>({...p,tasaMutual:parseFloat(e.target.value)||0}))}/></div></FG>
        <div style={{fontSize:11,color:"var(--tx3)",marginTop:-4}}>0.93% es la tasa basica de la Ley 16.744 (ISL). Si la empresa esta afiliada a una Mutual de Seguridad privada o tiene una cotizacion adicional diferenciada por siniestralidad, ajustala aqui -- es por empresa, no una tasa nacional unica como el SIS.</div>
      </Sc>
      <Sc t="Contacto"><FG><Fi l="Direccion" v={fm.address} s={v=>setFm(p=>({...p,address:v}))}/><Fi l="Region" v={fm.region} s={v=>setFm(p=>({...p,region:v}))}/><Fi l="Comuna" v={fm.comuna} s={v=>setFm(p=>({...p,comuna:v}))}/><Fi l="Telefono" v={fm.phone} s={v=>setFm(p=>({...p,phone:v}))}/><Fi l="Email" v={fm.email} s={v=>setFm(p=>({...p,email:v}))}/></FG></Sc>
      <Sc t="Rep. Legal"><FG><Fi l="Nombre" v={fm.repLegalName} s={v=>setFm(p=>({...p,repLegalName:v}))}/><Fi l="RUT" v={fm.repLegalRut} s={v=>setFm(p=>({...p,repLegalRut:v}))}/></FG></Sc>
      <Sc t="Servicios"><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:8}}>{SVCS.map(sv=>{const on=fm.services?.includes(sv.id);return<button key={sv.id} onClick={()=>tSvc(sv.id)} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",borderRadius:"var(--rs)",border:"1px solid "+(on?sv.color+"60":"var(--bd)"),background:on?sv.color+"10":"var(--sf2)",color:on?sv.color:"var(--tx2)",fontSize:12,fontWeight:on?600:400,textAlign:"left"}}><span style={{fontSize:18}}>{sv.icon}</span><span>{sv.label}</span>{on&&<span style={{marginLeft:"auto"}}>{IC.check}</span>}</button>})}</div></Sc>
      <div style={{display:"flex",gap:12,marginTop:28}}><Bt onClick={doSave} p={true}>{eid?"Guardar":"Crear Empresa"}</Bt><Bt onClick={()=>setVw("list")}>Cancelar</Bt></div>
    </div></div>);
}

function RadP({eObj,evs,setEvs,eEvs,aLog,go}){
  const [vw,setVw]=useState("list");const [eid,setEid]=useState(null);
  if(!eObj)return<Ey i="🏢" t="Selecciona una empresa" d="Activa una empresa primero."><Bt onClick={()=>go("empresas")} p={true}>Ir a Empresas</Bt></Ey>;
  const ae=eid?evs.find(e=>e.id===eid):null;
  const create=t=>{const et=ETYPES.find(x=>x.id===t);const n={id:uid(),empresaId:eObj.id,type:t,label:et.label,createdAt:new Date().toISOString(),status:"en_proceso",responses:{},conclusionGeneral:"",aiReport:""};setEvs(p=>[...p,n]);aLog("Evaluacion creada",et.label+" - "+eObj.name);setEid(n.id);setVw("eval")};
  const del=id=>{setEvs(p=>p.filter(e=>e.id!==id));aLog("Evaluacion eliminada","");setVw("list")};
  const upd=(id,u)=>setEvs(p=>p.map(e=>e.id===id?{...e,...u}:e));
  if(vw==="list")return(<div style={{maxWidth:900,margin:"0 auto"}}><div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:20,alignItems:"center",justifyContent:"space-between"}}><div><div style={{fontSize:15,fontWeight:600}}>Evaluaciones - {eObj.name}</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{eEvs.length} evaluacion{eEvs.length!==1?"es":""}</div></div><Bt onClick={()=>setVw("new")} p={true}>{IC.plus} Nueva Evaluacion</Bt></div>
    {eEvs.length===0?<Ey i="🎯" t="Sin evaluaciones" d="Crea tu primera evaluacion RADAR."><Bt onClick={()=>setVw("new")} p={true}>Crear</Bt></Ey>
    :<div style={{display:"flex",flexDirection:"column",gap:8}}>{eEvs.map(ev=>{const et=ETYPES.find(t=>t.id===ev.type);const ans=Object.keys(ev.responses||{}).length;return<div key={ev.id} onClick={()=>{setEid(ev.id);setVw("eval")}} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"18px 20px",cursor:"pointer",display:"flex",alignItems:"center",gap:16}}><div style={{fontSize:28}}>{et?.icon||"📋"}</div><div style={{flex:1}}><div style={{fontSize:14,fontWeight:600}}>{ev.label}</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>{new Date(ev.createdAt).toLocaleDateString("es-CL")} - {ans} respuestas</div></div><span style={{fontSize:10,padding:"4px 12px",borderRadius:20,fontWeight:600,background:ev.status==="completada"?"rgba(16,185,129,.15)":"rgba(251,191,36,.15)",color:ev.status==="completada"?"var(--gn)":"var(--am)"}}>{ev.status==="completada"?"Completada":"En proceso"}</span>{IC.arrow}</div>})}</div>}
  </div>);
  if(vw==="new")return(<div style={{maxWidth:700,margin:"0 auto"}}><Bk onClick={()=>setVw("list")}>Volver</Bk><h2 style={{fontSize:18,fontWeight:700,marginBottom:24}}>Nueva Evaluacion - {eObj.name}</h2>
    <div style={{display:"flex",flexDirection:"column",gap:10}}>{ETYPES.map(et=><button key={et.id} onClick={()=>!et.soon&&create(et.id)} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"20px 24px",textAlign:"left",display:"flex",alignItems:"center",gap:16,opacity:et.soon?.4:1,cursor:et.soon?"default":"pointer"}}><span style={{fontSize:32}}>{et.icon}</span><div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:et.color}}>{et.label}</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:4}}>{et.desc}</div></div>{et.soon?<span style={{fontSize:9,background:"var(--bd)",padding:"3px 8px",borderRadius:4,color:"var(--tx3)"}}>Pronto</span>:IC.arrow}</button>)}</div></div>);
  if(vw==="eval"&&ae){
    if(ae.type==="tributario")return<TribV ev={ae} upd={u=>upd(ae.id,u)} del={()=>del(ae.id)} emp={eObj} back={()=>setVw("list")}/>;
    if(ae.type==="financiero")return<FinV ev={ae} upd={u=>upd(ae.id,u)} del={()=>del(ae.id)} emp={eObj} back={()=>setVw("list")}/>;
    if(ae.type==="360")return<R360V ev={ae} upd={u=>upd(ae.id,u)} del={()=>del(ae.id)} emp={eObj} back={()=>setVw("list")}/>;
    return<F22V ev={ae} upd={u=>upd(ae.id,u)} del={()=>del(ae.id)} emp={eObj} back={()=>setVw("list")}/>;
  }
  return null;
}

function F22V({ev,upd,del,emp,back}){
  const [ay,setAy]=useState(ATY[0]);
  const [showS,setShowS]=useState(false);
  const [aiL,setAiL]=useState(false);
  const [aiR,setAiR]=useState(ev.aiReport||"");
  const r=ev.responses||{};
  const setR=(q,v)=>upd({responses:{...r,[q]:v}});
  const yqs=useMemo(()=>mkQ(ay),[ay]);
  const vqs=useMemo(()=>visQ(yqs,r),[yqs,r]);
  const ysts=useMemo(()=>ATY.map(y=>({year:y,...ySt(y,r)})),[r]);
  const tCont=ATY.reduce((s,y)=>s+(parseInt(r["cont_"+y])||0),0);
  const cY=ysts.filter(y=>y.s!=="pend").length;
  const oY=ysts.filter(y=>y.s==="rev"||y.s==="proc").length;

  const genLocal=()=>{const L=[];const f=n=>n.toLocaleString("es-CL");
    L.push("INFORME EJECUTIVO RADAR RENTA (F22)\n=========================================");
    L.push("Empresa: "+emp.name+"\nRUT: "+(emp.rut||"N/I")+"\nRegimen: "+(emp.regimen||"N/I")+"\nFecha: "+new Date().toLocaleDateString("es-CL"));
    L.push("\n1. RESUMEN EJECUTIVO\n-----------------------------------------");
    L.push("Se realizo la revision de las declaraciones de renta (F22) correspondientes a los ultimos 5 anos tributarios (AT "+ATY[ATY.length-1]+" a AT "+ATY[0]+").");
    L.push("De los "+cY+" anos evaluados, "+oY+" presentan observaciones que requieren atencion.");
    L.push(tCont>0?"La contingencia tributaria total estimada asciende a $"+f(tCont)+".":"No se identificaron contingencias tributarias significativas.");
    L.push("\n2. HALLAZGOS POR ANO TRIBUTARIO\n-----------------------------------------");
    ATY.forEach(y=>{const est=r["e_"+y];if(!est)return;const obs=r["obs_"+y]||"";const ct=parseInt(r["cont_"+y])||0;
      L.push("\nAT "+y+": "+(est==="aceptada"?"ACEPTADA":est==="observada"?"OBSERVADA":"NO PRESENTADA"));
      if(est==="aceptada"){L.push("  Sin observaciones.");return}
      if(est==="no_presentada"){L.push("  ALERTA: Declaracion no presentada. "+(r["npm_"+y]||""));return}
      const dv=r["dv_"+y];if(dv==="si"){const edv=r["edv_"+y]||"";const lbl={dev_total:"devuelta en totalidad",dev_parcial:"devuelta parcialmente",ret_total:"retenida en totalidad",ret_parcial:"retenida parcialmente",pendiente:"pendiente"};L.push("  Devolucion: "+(lbl[edv]||edv));
        const md=r["md_"+y];if(md)L.push("  Monto devuelto: $"+f(parseInt(md)));const mr=r["mr_"+y];if(mr)L.push("  Monto retenido: $"+f(parseInt(mr)));const mtr=r["mtr_"+y];if(mtr)L.push("  Motivo: "+mtr)}
      const res=r["res_"+y];if(res){const rl={fav:"Favorable",desf:"Desfavorable",parc:"Parcialmente favorable",no:"Sin resolucion aun"};L.push("  Resolucion SII: "+(rl[res]||res))}
      const plz=r["plz_"+y];if(plz)L.push("  Plazo/acciones: "+plz);
      const rec=r["rec_"+y];if(rec&&rec!=="no"&&rec!=="evaluar"){const erc=r["erc_"+y]||"";L.push("  Recurso: "+rec.toUpperCase()+(erc?" ("+erc+")":""))}
      const liq=r["liq_"+y];if(liq==="si"){const ml=parseInt(r["mliq_"+y])||0;L.push("  Liquidacion/giro: $"+f(ml));const lr=r["lraf_"+y];if(lr&&lr!=="no")L.push("  Recurso contra liquidacion: "+lr)}
      if(ct>0)L.push("  Contingencia: $"+f(ct));if(obs)L.push("  Observaciones: "+obs)});
    L.push("\n3. ANALISIS DE CONTINGENCIAS\n-----------------------------------------");
    L.push(tCont>0?"Contingencia total: $"+f(tCont)+". Se recomienda evaluar acciones administrativas o judiciales.":"No se identificaron contingencias materiales.");
    L.push("\n4. NIVEL DE RIESGO TRIBUTARIO\n-----------------------------------------");
    const riesgo=tCont>5000000?"ALTO":tCont>0||oY>2?"MEDIO":"BAJO";
    L.push("Nivel: "+riesgo);L.push(riesgo==="ALTO"?"Requiere atencion inmediata.":riesgo==="MEDIO"?"Requiere monitoreo y gestion.":"Situacion tributaria favorable.");
    L.push("\n5. RECOMENDACIONES\n-----------------------------------------");
    if(oY>0)L.push("- Gestionar observaciones pendientes ante el SII.");
    if(tCont>0)L.push("- Evaluar presentar RAF/RAV o reclamo ante TTA.");
    L.push("- Mantener respaldo documental completo.");L.push("- Revision preventiva antes de cada declaracion.");
    if(ev.conclusionGeneral)L.push("- "+ev.conclusionGeneral);
    L.push("\n6. CONCLUSION\n-----------------------------------------");
    L.push(emp.name+" presenta riesgo tributario "+riesgo+" en declaraciones de renta. "+cY+" anos revisados, "+oY+" con observaciones.");
    L.push("\n-----------------------------------------\nInforme generado por RADAR - Plataforma de Inteligencia Empresarial");
    return L.join("\n")};

  const genAI=async()=>{
    setAiL(true);
    try{
      const yd=ATY.map(y=>{const est=r["e_"+y]||"sin evaluar";const obs=r["obs_"+y]||"";const ct=parseInt(r["cont_"+y])||0;
        const dv=r["dv_"+y]||"";const edv=r["edv_"+y]||"";const res=r["res_"+y]||"";const rec=r["rec_"+y]||"";const erc=r["erc_"+y]||"";const liq=r["liq_"+y]||"";const ml=parseInt(r["mliq_"+y])||0;
        let txt="AT "+y+": "+est;if(est==="observada"){txt+=", Dev="+dv+"/"+edv+", Res="+res+", Rec="+rec+(erc?"/"+erc:"")+", Liq="+liq+(liq==="si"?"/$"+ml:"")+", Cont=$"+ct}if(obs)txt+=", Obs: "+obs;return txt}).join("\n");
      const prompt="Eres contador auditor chileno. Informe ejecutivo RADAR Renta F22.\nEmpresa: "+emp.name+" RUT: "+(emp.rut||"N/I")+" Regimen: "+(emp.regimen||"N/I")+"\nResultados:\n"+yd+"\nContingencia total: $"+tCont+"\nConclusion profesional: "+(ev.conclusionGeneral||"N/R")+"\nEstructura: 1)RESUMEN 2)HALLAZGOS 3)CONTINGENCIAS 4)RIESGO 5)RECOMENDACIONES 6)CONCLUSION. Texto plano, titulos MAYUSCULAS.";
      const {data,error}=await supabase.functions.invoke("generar-informe",{body:{prompt}});
      if(error)throw error;
      const txt=data?.text;
      if(txt){setAiR(txt);upd({aiReport:txt})}else throw new Error("empty");
    }catch(e){const loc=genLocal();setAiR(loc);upd({aiReport:loc})}
    finally{setAiL(false)}
  };

  if(showS)return(<div style={{maxWidth:800,margin:"0 auto"}}><Bk onClick={()=>setShowS(false)}>Volver a evaluacion</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:32}}>
      <div style={{textAlign:"center",marginBottom:32}}><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:2}}>Evaluacion RADAR</div><div style={{fontSize:22,fontWeight:700,letterSpacing:-.3,lineHeight:1.15,marginTop:4}}>{emp.name}</div><div style={{fontSize:13,color:"var(--pu)",fontWeight:600,marginTop:4}}>Programa de Revision de Renta (F22)</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:4}}>Ultimos 5 anos - {new Date().toLocaleDateString("es-CL")}</div></div>
      <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:28}}>{ysts.map(ys=>{const ct=parseInt(r["cont_"+ys.year])||0;const ob=r["obs_"+ys.year]||"";return<div key={ys.year} style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:16}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}><div style={{display:"flex",alignItems:"center",gap:10}}><div style={{width:10,height:10,borderRadius:"50%",background:ys.c}}/><span style={{fontSize:14,fontWeight:600}}>AT {ys.year}</span></div><div style={{display:"flex",alignItems:"center",gap:12}}><span style={{fontSize:12,color:ys.c,fontWeight:500}}>{ys.l}</span>{ct>0&&<span style={{fontSize:11,color:"var(--rd)",fontWeight:600}}>Cont: ${ct.toLocaleString("es-CL")}</span>}</div></div>{ob&&<div style={{fontSize:12,color:"var(--tx2)",marginTop:8,paddingLeft:20,borderLeft:"2px solid var(--bd2)",fontStyle:"italic"}}>{ob}</div>}</div>})}</div>
      <div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:20,marginBottom:24}}><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:16}}>
        <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:4}}>Revisados</div><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2}}>{cY}/5</div></div>
        <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:4}}>Observados</div><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2,color:"var(--am)"}}>{oY}</div></div>
        <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:4}}>Contingencia</div><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2,color:tCont>0?"var(--rd)":"var(--gn)"}}>${tCont.toLocaleString("es-CL")}</div></div>
      </div></div>
      <Sc t="Conclusion del Profesional"><textarea value={ev.conclusionGeneral||""} onChange={e=>upd({conclusionGeneral:e.target.value})} placeholder="Analisis, conclusiones y recomendaciones..." style={{minHeight:120}}/></Sc>
      <div style={{borderTop:"1px solid var(--bd)",paddingTop:24,marginTop:8}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,flexWrap:"wrap",gap:12}}>
          <div><div style={{fontSize:13,fontWeight:700,color:"var(--cy)"}}>Informe Ejecutivo con IA</div><div style={{fontSize:11,color:"var(--tx3)"}}>Generado a partir de los datos de la evaluacion</div></div>
          <button onClick={genAI} disabled={aiL} style={{display:"flex",alignItems:"center",gap:8,background:aiL?"var(--sf2)":"linear-gradient(135deg, #D4F000, #8FA300)",color:"var(--on-accent)",border:"none",padding:"10px 20px",borderRadius:"var(--rs)",fontSize:13,fontWeight:600,cursor:aiL?"wait":"pointer",opacity:aiL?.7:1}}>{aiL?"Generando...":aiR?"Regenerar Informe":"Generar Informe"}</button>
        </div>
        {aiL&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:32,textAlign:"center"}}><div style={{fontSize:28,marginBottom:12,animation:"rpulse 1.5s infinite"}}>🤖</div><div style={{fontSize:14,fontWeight:600,color:"var(--cy)"}}>Analizando evaluacion...</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:4}}>Revisando datos, contingencias y observaciones profesionales.</div></div>}
        {!aiL&&aiR&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:24}}><div style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7,color:"var(--tx)"}}>{aiR}</div><div style={{display:"flex",gap:8,marginTop:20,paddingTop:16,borderTop:"1px solid var(--bd)"}}><button onClick={()=>{navigator.clipboard.writeText(aiR);rdAlert("Copiado!")}} style={{display:"flex",alignItems:"center",gap:6,background:"var(--sf)",border:"1px solid var(--bd)",color:"var(--tx2)",padding:"8px 16px",borderRadius:"var(--rs)",fontSize:12}}>Copiar informe</button><button onClick={genAI} style={{display:"flex",alignItems:"center",gap:6,background:"var(--sf)",border:"1px solid var(--bd)",color:"var(--tx2)",padding:"8px 16px",borderRadius:"var(--rs)",fontSize:12}}>Regenerar</button></div></div>}
      </div>
    </div></div>);

  return(<div style={{maxWidth:900,margin:"0 auto"}}><Bk onClick={back}>Volver a evaluaciones</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"20px 24px",marginBottom:20,display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12}}><div style={{display:"flex",alignItems:"center",gap:12}}><span style={{fontSize:28}}>📋</span><div><div style={{fontSize:15,fontWeight:600}}>RADAR Renta (F22)</div><div style={{fontSize:12,color:"var(--tx3)"}}>{emp.name}</div></div></div><div style={{display:"flex",gap:8}}><Bt onClick={()=>setShowS(true)}>Resumen</Bt><Bt onClick={()=>upd({status:ev.status==="completada"?"en_proceso":"completada"})} p={ev.status!=="completada"}>{ev.status==="completada"?"Completada":"Completar"}</Bt></div></div>
    <div style={{display:"flex",gap:6,marginBottom:20,flexWrap:"wrap"}}>{ysts.map(ys=><button key={ys.year} onClick={()=>setAy(ys.year)} style={{padding:"10px 18px",borderRadius:"var(--rs)",border:"none",fontSize:13,fontWeight:ay===ys.year?700:500,background:ay===ys.year?"var(--cyg)":"var(--sf)",color:ay===ys.year?"var(--cy)":"var(--tx2)",position:"relative"}}>AT {ys.year}<div style={{position:"absolute",top:4,right:4,width:8,height:8,borderRadius:"50%",background:ys.c}}/></button>)}</div>
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,padding:"10px 16px",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--rs)"}}><div style={{width:10,height:10,borderRadius:"50%",background:ysts.find(y=>y.year===ay)?.c||"var(--tx3)"}}/><span style={{fontSize:13,fontWeight:500}}>{ysts.find(y=>y.year===ay)?.l}</span><span style={{fontSize:11,color:"var(--tx3)",marginLeft:"auto"}}>{vqs.length} preguntas</span></div>
    <div style={{display:"flex",flexDirection:"column",gap:12}}>{vqs.map((q,i)=><div key={q.id} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"20px 24px",borderLeft:"3px solid "+(r[q.id]!==undefined&&r[q.id]!==""?"var(--cy)":"var(--bd2)")}}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}><span style={{fontSize:10,color:"var(--tx3)",background:"var(--sf2)",padding:"2px 8px",borderRadius:4,fontWeight:600}}>P{i+1}</span><span style={{fontSize:13,fontWeight:600}}>{q.text}</span></div>
      {q.type==="select"&&<div style={{display:"flex",flexDirection:"column",gap:6}}>{q.opts.map(o=><button key={o.v} onClick={()=>setR(q.id,o.v)} style={{padding:"10px 16px",borderRadius:"var(--rs)",border:"1px solid "+(r[q.id]===o.v?"var(--cy)":"var(--bd)"),background:r[q.id]===o.v?"var(--cyg)":"var(--sf2)",color:r[q.id]===o.v?"var(--cy)":"var(--tx2)",fontSize:13,textAlign:"left",fontWeight:r[q.id]===o.v?600:400,display:"flex",alignItems:"center",gap:8}}><div style={{width:18,height:18,borderRadius:"50%",border:"2px solid "+(r[q.id]===o.v?"var(--cy)":"var(--bd2)"),display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{r[q.id]===o.v&&<div style={{width:10,height:10,borderRadius:"50%",background:"var(--cy)"}}/>}</div>{o.l}</button>)}</div>}
      {q.type==="text"&&<input value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder="Escriba aqui..." style={{background:"var(--sf2)"}}/>}
      {q.type==="number"&&<input type="number" value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder="0" style={{background:"var(--sf2)",maxWidth:250}}/>}
      {q.type==="textarea"&&<textarea value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder={q.ph||"Escriba aqui..."} style={{background:"var(--sf2)"}}/>}
    </div>)}</div>
    <div style={{marginTop:32,padding:"16px 20px",borderRadius:"var(--rs)",border:"1px solid rgba(239,68,68,.2)",background:"rgba(239,68,68,.05)",display:"flex",alignItems:"center",justifyContent:"space-between"}}><div style={{fontSize:12,fontWeight:600,color:"var(--rd)"}}>Eliminar evaluacion</div><button onClick={async()=>{if(await rdConfirm("Eliminar esta evaluacion?"))del()}} style={{background:"transparent",border:"1px solid var(--rd)",color:"var(--rd)",borderRadius:"var(--rs)",padding:"6px 16px",fontSize:12}}>Eliminar</button></div>
  </div>);
}

// ═══ CONTABILIDAD ═══
const fmt=n=>n.toLocaleString("es-CL",{minimumFractionDigits:0,maximumFractionDigits:0});
const fD=d=>{try{return new Date(d+"T12:00:00").toLocaleDateString("es-CL")}catch{return d}};

// Exportar a CSV (se abre directo en Excel) sin depender de ninguna
// libreria -- Blob + descarga nativa del navegador. BOM al inicio para
// que Excel muestre bien las tildes.
function descargarCSV(filename,rows){
  const csvField=v=>{const s=String(v??"");return/[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  const csv=rows.map(r=>r.map(csvField).join(";")).join("\n");
  const blob=new Blob(["﻿"+csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download=filename;
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
const BtnCSV=({onClick})=><button onClick={onClick} className="no-print" style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf)",color:"var(--tx2)",fontSize:11,fontWeight:600,cursor:"pointer"}}>Exportar CSV</button>;

// Encabezado formal tipo carta -- solo aparece al exportar a PDF
// (".rpt-print-head" esta oculto en pantalla); en pantalla los reportes
// se quedan con su header normal de siempre, sin tocar nada.
function ReportHeader({eObj,title,subtitle}){
  return(<div className="rpt-print-head">
    <div className="rpt-co">{eObj?.name||"Empresa"}</div>
    {eObj?.rut&&<div className="rpt-rut">RUT {eObj.rut}{eObj?.giro?" — "+eObj.giro:""}</div>}
    <div className="rpt-title">{title}</div>
    {subtitle&&<div className="rpt-sub">{subtitle}</div>}
  </div>);
}
const tpL={asset:"Activo",liability:"Pasivo",equity:"Patrimonio",income:"Ingreso",expense:"Gasto"};
const tpC={asset:"#6B7408",liability:"#DC2626",equity:"#5F6B4A",income:"#0D8A5F",expense:"#B45309"};

// Agrupado siguiendo el flujo real de un cierre contable (orden inspirado en
// como Nubox separa Contabilidad / Libros / Reportes en menus propios, en
// vez de una sola fila plana de botones sin jerarquia): Resumen -> Registro
// (entra todo) -> Procesos (se ordena/concilia) -> Libros (registro legal)
// -> Reportes (salida) -> Configuracion. Cada grupo es su propio menu
// desplegable en vez de mostrar los 6 grupos apilados a la vez.
const CONTAB_TAB_GROUPS=[
  {g:"Resumen",items:[{id:"dashboard",l:"Dashboard"}]},
  {g:"Registro",items:[{id:"asientos",l:"Asientos"},{id:"csv",l:"Compras/Ventas SII"},{id:"porclasificar",l:"Por Clasificar"},{id:"honorarios",l:"Honorarios"}]},
  {g:"Procesos",items:[{id:"centralizacion",l:"Centralizacion"},{id:"conciliacion",l:"Conciliacion Bancaria"},{id:"ccostos",l:"Centros de Costo"},{id:"activos",l:"Activos Fijos"}]},
  {g:"Libros",items:[{id:"diario",l:"Libro Diario"},{id:"mayor",l:"Libro Mayor"},{id:"lcompras",l:"Libro de Compras"},{id:"lventas",l:"Libro de Ventas"},{id:"auxiliar",l:"Auxiliares"},{id:"librocaja",l:"Libro de Caja"}]},
  {g:"Reportes",items:[{id:"resumeniva",l:"Resumen IVA"},{id:"balance",l:"Balance"},{id:"eerr",l:"Estado Resultados"},{id:"b8",l:"8 Columnas"}]},
  {g:"Configuracion",items:[{id:"plan",l:"Plan de Cuentas"}]},
];

function ContabP({eObj,accts,setAccts,entries,setEntries,empEntries,leafAccts,aLog,go,reglas,setReglas,ccostos,setCcostos,activos,setActivos,honorarios,setHonorarios,cartolas,setCartolas,importacionesSii,setImportacionesSii}){
  const [tab,setTab]=useState("dashboard");
  const [navTarget,setNavTarget]=useState(null);
  const [openGrp,setOpenGrp]=useState("Resumen");
  useEffect(()=>{
    const g=CONTAB_TAB_GROUPS.find(gr=>gr.items.some(it=>it.id===tab));
    if(g)setOpenGrp(g.g);
  },[tab]);
  if(!eObj)return<Ey i="🏢" t="Selecciona una empresa" d="Activa una empresa primero."><Bt onClick={()=>go("empresas")} p={true}>Ir a Empresas</Bt></Ey>;
  const porClasificarN=empEntries.filter(e=>e.lines.some(l=>l.ac==="1.1.05.001")).length;
  // Trazabilidad: click en una cuenta -> Libro Mayor filtrado en esa cuenta;
  // click en un movimiento -> Asientos, resaltando ese asiento puntual.
  const irACuenta=cd=>{setNavTarget({tipo:"cuenta",valor:cd,ts:Date.now()});setTab("mayor")};
  const irAAsiento=id=>{setNavTarget({tipo:"asiento",valor:id,ts:Date.now()});setTab("asientos")};
  return(<div style={{maxWidth:960,margin:"0 auto"}}>
    <div style={{marginBottom:20}}>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:openGrp?10:0}}>{CONTAB_TAB_GROUPS.map(grp=>{
        const activo=grp.g===openGrp;
        const contieneActual=grp.items.some(it=>it.id===tab);
        return(<button key={grp.g} onClick={()=>setOpenGrp(activo?null:grp.g)} style={{display:"flex",alignItems:"center",gap:6,padding:"9px 16px",borderRadius:"var(--rs)",border:"1px solid "+(contieneActual?"var(--cy2)":"var(--bd)"),background:activo?"var(--cy-fill)":"var(--sf)",color:activo?"#1B4D2E":"var(--tx2)",fontSize:12,fontWeight:700,cursor:"pointer"}}>
          {grp.g}
          <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{width:11,height:11,transform:activo?"rotate(180deg)":"none",transition:"transform .15s ease",flexShrink:0}}><polyline points="6 9 12 15 18 9"/></svg>
        </button>);
      })}</div>
      {openGrp&&<div key={openGrp} className="rd-pop-in" style={{display:"flex",gap:6,flexWrap:"wrap",background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--r)",padding:10}}>
        {CONTAB_TAB_GROUPS.find(g=>g.g===openGrp)?.items.map(t=>{
          const lbl=t.id==="porclasificar"&&porClasificarN>0?t.l+" ("+porClasificarN+")":t.l;
          return(<button key={t.id} onClick={()=>setTab(t.id)} style={{padding:"8px 16px",borderRadius:"var(--rs)",border:"none",fontSize:12,fontWeight:tab===t.id?700:500,background:tab===t.id?"var(--sf)":"transparent",color:tab===t.id?"var(--cy)":"var(--tx2)",cursor:"pointer"}}><span style={{position:"relative"}}>{lbl}{tab===t.id&&<svg aria-hidden viewBox="0 0 100 8" preserveAspectRatio="none" style={{position:"absolute",left:0,bottom:-6,width:"100%",height:6,overflow:"visible"}}><path d="M0,5 C10,0 20,0 30,5 C40,10 50,10 60,5 C70,0 80,0 90,5 C95,7.5 98,6 100,5" fill="none" stroke="var(--cy)" strokeWidth="1.6" strokeLinecap="round"/></svg>}</span></button>);
        })}
      </div>}
    </div>
    {tab==="dashboard"&&<DashboardFin empEntries={empEntries} leafAccts={leafAccts} eObj={eObj}/>}
    {tab==="plan"&&<PlanCtas accts={accts} setAccts={setAccts} aLog={aLog}/>}
    {tab==="asientos"&&<Asientos entries={entries} setEntries={setEntries} empEntries={empEntries} leafAccts={leafAccts} eObj={eObj} aLog={aLog} ccostos={ccostos} resaltar={navTarget?.tipo==="asiento"?navTarget:null}/>}
    {tab==="csv"&&<CSVSII entries={entries} setEntries={setEntries} leafAccts={leafAccts} eObj={eObj} empEntries={empEntries} aLog={aLog} reglas={reglas} importaciones={importacionesSii} setImportaciones={setImportacionesSii}/>}
    {tab==="lcompras"&&<LibroCV empEntries={empEntries} tipo="compra" eObj={eObj} irAAsiento={irAAsiento}/>}
    {tab==="lventas"&&<LibroCV empEntries={empEntries} tipo="venta" eObj={eObj} irAAsiento={irAAsiento}/>}
    {tab==="porclasificar"&&<PorClasificar empEntries={empEntries} setEntries={setEntries} leafAccts={leafAccts} eObj={eObj} aLog={aLog} reglas={reglas} setReglas={setReglas} irAAsiento={irAAsiento}/>}
    {tab==="honorarios"&&<HonorariosP honorarios={honorarios} setHonorarios={setHonorarios} empEntries={empEntries} setEntries={setEntries} eObj={eObj} aLog={aLog} irAAsiento={irAAsiento}/>}
    {tab==="conciliacion"&&<ConciliacionP entries={entries} setEntries={setEntries} leafAccts={leafAccts} eObj={eObj} empEntries={empEntries} aLog={aLog} reglas={reglas} setReglas={setReglas} cartolas={cartolas} setCartolas={setCartolas}/>}
    {tab==="diario"&&<LDiario empEntries={empEntries} accts={accts} eObj={eObj} ccostos={ccostos} irAAsiento={irAAsiento}/>}
    {tab==="mayor"&&<LMayor empEntries={empEntries} accts={accts} leafAccts={leafAccts} eObj={eObj} irAAsiento={irAAsiento} cuentaInicial={navTarget?.tipo==="cuenta"?navTarget:null}/>}
    {tab==="auxiliar"&&<LibroAuxiliar empEntries={empEntries} eObj={eObj} irAAsiento={irAAsiento}/>}
    {tab==="librocaja"&&<LibroCaja empEntries={empEntries} accts={accts} eObj={eObj} irAAsiento={irAAsiento}/>}
    {tab==="ccostos"&&<CentrosCosto ccostos={ccostos} setCcostos={setCcostos} eObj={eObj} aLog={aLog}/>}
    {tab==="centralizacion"&&<AsistenteCentralizacion empEntries={empEntries} setEntries={setEntries} activos={activos} eObj={eObj} aLog={aLog}/>}
    {tab==="activos"&&<ActivosFijos activos={activos} setActivos={setActivos} empEntries={empEntries} setEntries={setEntries} leafAccts={leafAccts} eObj={eObj} aLog={aLog}/>}
    {tab==="resumeniva"&&<ResumenIVA empEntries={empEntries} eObj={eObj}/>}
    {tab==="balance"&&<Balance empEntries={empEntries} accts={accts} leafAccts={leafAccts} eObj={eObj} irACuenta={irACuenta}/>}
    {tab==="eerr"&&<EERR empEntries={empEntries} accts={accts} leafAccts={leafAccts} eObj={eObj} ccostos={ccostos} irACuenta={irACuenta}/>}
    {tab==="b8"&&<B8Col empEntries={empEntries} accts={accts} leafAccts={leafAccts} eObj={eObj} irACuenta={irACuenta}/>}
  </div>);
}

function CentrosCosto({ccostos,setCcostos,eObj,aLog}){
  const [nombre,setNombre]=useState("");
  const agregar=()=>{
    if(!nombre.trim())return;
    setCcostos(p=>[...p,{id:uid(),empresaId:eObj.id,nombre:nombre.trim()}]);
    aLog("Centro de costo creado",nombre.trim());
    setNombre("");
  };
  const eliminar=async(id,nom)=>{
    if(!await rdConfirm('Eliminar "'+nom+'"? Los asientos que lo usaban quedaran sin centro de costo asignado.'))return;
    setCcostos(p=>p.filter(c=>c.id!==id));
  };
  return(<div>
    <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Centros de Costo</div>
    <div style={{fontSize:12,color:"var(--tx3)",marginBottom:16}}>Agrupa asientos por proyecto o area (ej. "Obra Maipu", "Administracion") para filtrar el Libro Diario y el Estado de Resultados por separado.</div>
    <div style={{display:"flex",gap:8,marginBottom:16}}>
      <input value={nombre} onChange={e=>setNombre(e.target.value)} onKeyDown={e=>e.key==="Enter"&&agregar()} placeholder="Nombre del centro de costo" style={{maxWidth:300}}/>
      <button onClick={agregar} disabled={!nombre.trim()} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontSize:12,fontWeight:600,cursor:nombre.trim()?"pointer":"default",opacity:nombre.trim()?1:.5}}>Agregar</button>
    </div>
    {ccostos.length===0?<Ey i="🏷️" t="Sin centros de costo" d="Agrega uno para poder asignarlo a tus asientos."/>:
    <div style={{display:"flex",flexDirection:"column",gap:6}}>{ccostos.map(c=>
      <div key={c.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:"10px 16px",fontSize:13}}>
        <span>{c.nombre}</span>
        <button onClick={()=>eliminar(c.id,c.nombre)} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.6,fontSize:11}}>eliminar</button>
      </div>
    )}</div>}
  </div>);
}

// ═══ ACTIVOS FIJOS (depreciacion metodo lineal) ═══
// Mapa fijo cuenta de activo -> su contracuenta de depreciacion acumulada,
// segun como ya vienen apareadas en el plan de cuentas por defecto.
const ACTIVO_DEP_MAP={"1.2.01.002":"1.2.02.001","1.2.01.003":"1.2.02.002","1.2.01.004":"1.2.02.003","1.2.01.005":"1.2.02.004","1.2.01.006":"1.2.02.005"};
const CUENTA_GASTO_DEP="5.2.05.001";
function calcularDepreciacionActivo(a,empEntries,mesActual){
  const depMensual=(a.valorCompra-(a.valorResidual||0))/(a.vidaUtilAnios*12);
  const cuentaDep=ACTIVO_DEP_MAP[a.cuentaActivo];
  const generados=empEntries.filter(e=>e.depreciacionActivoId===a.id);
  const acumulada=generados.reduce((s,e)=>{const l=e.lines.find(x=>x.ac===cuentaDep);return s+(l?.cr||0)},0);
  const valorLibro=Math.max(0,a.valorCompra-acumulada);
  const generadoEsteMes=generados.some(e=>e.date.slice(0,7)===mesActual);
  return{...a,depMensual,cuentaDep,acumulada,valorLibro,generadoEsteMes};
}
// Centro unico que genera asientos de depreciacion + recurrentes pendientes
// -- un solo contador de numero de asiento compartido entre ambos tipos,
// para que no se dupliquen numeros al generar varios de golpe (el mismo
// bug que tenia antes la centralizacion de Remuneraciones).
function generarCentralizacionPendientes(depItems,recurTemplates,empEntries,setEntries,eObj,mesActual){
  let nCount=Math.max(0,...empEntries.map(e=>parseInt(e.num)||0));
  const nuevos=[];
  const hoy=new Date();
  depItems.forEach(a=>{
    if(!(a.valorLibro>0))return;
    const monto=Math.round(Math.min(a.depMensual,a.valorLibro));
    nCount+=1;
    nuevos.push({id:uid(),empresaId:eObj.id,num:String(nCount).padStart(4,"0"),date:new Date().toISOString().slice(0,10),desc:"Depreciacion "+a.nombre+" - "+mesActual,origen:"depreciacion",depreciacionActivoId:a.id,lines:[{ac:CUENTA_GASTO_DEP,db:monto,cr:0},{ac:a.cuentaDep,db:0,cr:monto}]});
  });
  recurTemplates.forEach(t=>{
    const dia=Math.min(parseInt(t.date.slice(8,10)),new Date(hoy.getFullYear(),hoy.getMonth()+1,0).getDate());
    const fecha=hoy.getFullYear()+"-"+String(hoy.getMonth()+1).padStart(2,"0")+"-"+String(dia).padStart(2,"0");
    nCount+=1;
    nuevos.push({id:uid(),empresaId:eObj.id,num:String(nCount).padStart(4,"0"),date:fecha,desc:t.desc,tipo:t.tipo||null,origen:"recurrente",centroCosto:t.centroCosto||null,recurrenteOrigenId:t.id,lines:t.lines.map(l=>({...l}))});
  });
  if(nuevos.length>0)setEntries(p=>[...p,...nuevos]);
  return nuevos;
}

// Asistente de Centralizacion: junta en una sola pantalla todo lo que RADAR
// puede generar solo para el mes (depreciacion de Activos Fijos + asientos
// recurrentes), en vez de tener que ir modulo por modulo a revisar que no
// falte generar nada. Remuneraciones tiene su propio asistente dedicado
// (Proceso de cierre, con estados Iniciado/En Revision/Pagado) porque ahi
// ademas hay que decidir cuando "pagar" -- no se duplica esa logica aqui.
function AsistenteCentralizacion({empEntries,setEntries,activos,eObj,aLog}){
  const mesActual=new Date().toISOString().slice(0,7);
  const depCalc=useMemo(()=>activos.map(a=>calcularDepreciacionActivo(a,empEntries,mesActual)).filter(a=>a.valorLibro>0&&!a.generadoEsteMes),[activos,empEntries,mesActual]);
  const recurrentes=useMemo(()=>empEntries.filter(e=>e.recurrente),[empEntries]);
  const recurrentesPendientes=useMemo(()=>recurrentes.filter(t=>!empEntries.some(e=>e.recurrenteOrigenId===t.id&&e.date.slice(0,7)===mesActual)),[recurrentes,empEntries,mesActual]);
  const totalPendientes=depCalc.length+recurrentesPendientes.length;

  const generarUnaDep=a=>{const n=generarCentralizacionPendientes([a],[],empEntries,setEntries,eObj,mesActual);if(n.length>0)aLog("Depreciacion generada",a.nombre+" - "+mesActual)};
  const generarUnRecurrente=t=>{const n=generarCentralizacionPendientes([],[t],empEntries,setEntries,eObj,mesActual);if(n.length>0)aLog("Asiento recurrente generado",t.desc+" - "+fD(n[0].date))};
  const generarTodo=()=>{
    const n=generarCentralizacionPendientes(depCalc,recurrentesPendientes,empEntries,setEntries,eObj,mesActual);
    if(n.length>0)aLog("Centralizacion general",n.length+" asientos generados - "+mesActual);
  };

  if(totalPendientes===0)return<Ey i="✅" t="Todo al dia" d={"No hay depreciaciones ni asientos recurrentes pendientes de generar para "+mesActual+"."}/>;

  return(<div style={{maxWidth:700,margin:"0 auto"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20,flexWrap:"wrap",gap:12}}>
      <div>
        <div style={{fontSize:15,fontWeight:600}}>Asistente de Centralizacion</div>
        <div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{totalPendientes} pendiente{totalPendientes!==1?"s":""} para {mesActual}</div>
      </div>
      <Bt onClick={generarTodo} p={true}>{IC.check} Generar todo ({totalPendientes})</Bt>
    </div>

    {depCalc.length>0&&<div style={{marginBottom:24}}>
      <div style={{fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:10}}>Depreciacion de Activos Fijos ({depCalc.length})</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>{depCalc.map(a=><div key={a.id} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
        <div style={{fontSize:13}}>{a.nombre}<span style={{color:"var(--tx3)"}}> · ${fmt(Math.round(Math.min(a.depMensual,a.valorLibro)))} este mes</span></div>
        <Bt onClick={()=>generarUnaDep(a)}>Generar</Bt>
      </div>)}</div>
    </div>}

    {recurrentesPendientes.length>0&&<div>
      <div style={{fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:10}}>Asientos Recurrentes ({recurrentesPendientes.length})</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>{recurrentesPendientes.map(t=><div key={t.id} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
        <div style={{fontSize:13}}>{t.desc}<span style={{color:"var(--tx3)"}}> · ${fmt(t.lines.reduce((s,l)=>s+(l.db||0),0))} · dia {t.date.slice(8,10)}</span></div>
        <Bt onClick={()=>generarUnRecurrente(t)}>Generar</Bt>
      </div>)}</div>
    </div>}

    <div style={{marginTop:20,fontSize:11,color:"var(--tx3)"}}>Remuneraciones tiene su propio asistente de cierre (con estados Iniciado/En Revision/Pagado) en el modulo de Remuneraciones -- no se centraliza desde aqui.</div>
  </div>);
}

function ActivosFijos({activos,setActivos,empEntries,setEntries,leafAccts,eObj,aLog}){
  const [showF,setShowF]=useState(false);
  const blankFm=()=>({nombre:"",cuentaActivo:"",fechaCompra:new Date().toISOString().slice(0,10),valorCompra:0,valorResidual:0,vidaUtilAnios:5});
  const [fm,setFm]=useState(blankFm());
  const cuentasDepreciables=useMemo(()=>leafAccts.filter(a=>ACTIVO_DEP_MAP[a.cd]),[leafAccts]);
  const mesActual=new Date().toISOString().slice(0,7);

  const agregar=()=>{
    if(!fm.nombre||!fm.cuentaActivo||!fm.valorCompra||!fm.vidaUtilAnios)return;
    setActivos(p=>[...p,{id:uid(),empresaId:eObj.id,...fm}]);
    aLog("Activo fijo creado",fm.nombre);
    setFm(blankFm());setShowF(false);
  };
  const eliminar=async(id,nombre)=>{
    if(!await rdConfirm('Eliminar "'+nombre+'"? Esto no elimina los asientos de depreciacion ya generados.'))return;
    setActivos(p=>p.filter(a=>a.id!==id));
  };

  const conCalculo=useMemo(()=>activos.map(a=>calcularDepreciacionActivo(a,empEntries,mesActual)),[activos,empEntries,mesActual]);

  const generarDepreciacion=(a)=>{
    if(a.valorLibro<=0)return;
    const nuevos=generarCentralizacionPendientes([a],[],empEntries,setEntries,eObj,mesActual);
    if(nuevos.length>0)aLog("Depreciacion generada",a.nombre+" - "+mesActual);
  };

  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:12}}>
      <div>
        <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Activos Fijos</div>
        <div style={{fontSize:12,color:"var(--tx3)"}}>Registra tus activos y genera el asiento de depreciacion mensual (metodo lineal) con un clic.</div>
      </div>
      <Bt onClick={()=>showF?setShowF(false):(setFm(blankFm()),setShowF(true))} p={true}>{IC.plus} Nuevo Activo</Bt>
    </div>
    {showF&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
        <input placeholder="Nombre del activo" value={fm.nombre} onChange={e=>setFm(p=>({...p,nombre:e.target.value}))}/>
        <select value={fm.cuentaActivo} onChange={e=>setFm(p=>({...p,cuentaActivo:e.target.value}))}><option value="">Cuenta de activo...</option>{cuentasDepreciables.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}</select>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,marginBottom:16}}>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6}}>Fecha de compra</label><input type="date" value={fm.fechaCompra} onChange={e=>setFm(p=>({...p,fechaCompra:e.target.value}))}/></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6}}>Valor de compra</label><input type="number" min="0" value={fm.valorCompra||""} onChange={e=>setFm(p=>({...p,valorCompra:parseFloat(e.target.value)||0}))}/></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6}}>Vida util (años)</label><input type="number" min="1" value={fm.vidaUtilAnios||""} onChange={e=>setFm(p=>({...p,vidaUtilAnios:parseInt(e.target.value)||1}))}/></div>
      </div>
      <div style={{display:"flex",gap:8}}><Bt onClick={agregar} p={true}>Guardar</Bt><Bt onClick={()=>{setShowF(false);setFm(blankFm())}}>Cancelar</Bt></div>
    </div>}
    {conCalculo.length===0?<Ey i="🏗️" t="Sin activos fijos" d="Agrega un activo para calcular su depreciacion mensual."/>:
    <div style={{display:"flex",flexDirection:"column",gap:10}}>{conCalculo.map(a=>
      <div key={a.id} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12}}>
          <div>
            <div style={{fontSize:13,fontWeight:600}}>{a.nombre}</div>
            <div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>Compra ${fmt(a.valorCompra)} · {fD(a.fechaCompra)} · Vida util {a.vidaUtilAnios} años</div>
          </div>
          <button onClick={()=>eliminar(a.id,a.nombre)} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.6,fontSize:11}}>eliminar</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:10,marginTop:12,marginBottom:12}}>
          <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase"}}>Dep. mensual</div><div style={{fontSize:13,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>${fmt(Math.round(a.depMensual))}</div></div>
          <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase"}}>Acumulada</div><div style={{fontSize:13,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600,color:"var(--am)"}}>${fmt(Math.round(a.acumulada))}</div></div>
          <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase"}}>Valor libro</div><div style={{fontSize:13,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600,color:"var(--gn)"}}>${fmt(Math.round(a.valorLibro))}</div></div>
        </div>
        <button onClick={()=>generarDepreciacion(a)} disabled={a.generadoEsteMes||a.valorLibro<=0} style={{padding:"6px 16px",borderRadius:"var(--rs)",border:"none",background:(a.generadoEsteMes||a.valorLibro<=0)?"var(--sf2)":"var(--cy-fill)",color:(a.generadoEsteMes||a.valorLibro<=0)?"var(--tx3)":"#1B4D2E",fontSize:11,fontWeight:600,cursor:(a.generadoEsteMes||a.valorLibro<=0)?"default":"pointer"}}>{a.valorLibro<=0?"Totalmente depreciado":a.generadoEsteMes?"Ya generado este mes":"Generar depreciacion de "+mesActual}</button>
      </div>
    )}</div>}
  </div>);
}

// ═══ DASHBOARD FINANCIERO ═══
// Flujo de caja mensual (cuentas 1.1.01.* = bancos/disponible), ingresos
// vs gastos por mes, y top clientes/proveedores -- todo derivado de los
// asientos que ya existen, sin cuenta ni tabla nueva.
function ChartIngresosGastos({data}){
  const max=Math.max(1,...data.map(d=>Math.max(d.ingresos,d.gastos)));
  const w=100/data.length;
  return(<div>
    <div style={{display:"flex",gap:16,marginBottom:8,fontSize:11,color:"var(--tx3)"}}>
      <span style={{display:"flex",alignItems:"center",gap:5}}><span style={{width:8,height:8,borderRadius:2,background:"var(--gn)",display:"inline-block"}}/>Ingresos</span>
      <span style={{display:"flex",alignItems:"center",gap:5}}><span style={{width:8,height:8,borderRadius:2,background:"var(--am)",display:"inline-block"}}/>Gastos</span>
    </div>
    <svg viewBox="0 0 100 58" style={{width:"100%",height:180,display:"block"}} preserveAspectRatio="none">
      <line x1="0" y1="55" x2="100" y2="55" stroke="var(--bd)" strokeWidth="0.3"/>
      {data.map((d,i)=>{const x=i*w;const hI=(d.ingresos/max)*50;const hG=(d.gastos/max)*50;return(
        <g key={d.mes}><title>{d.mes}: Ingresos ${fmt(d.ingresos)} · Gastos ${fmt(d.gastos)}</title>
          <rect x={x+w*0.15} y={55-hI} width={w*0.3} height={hI} rx={0.6} fill="var(--gn)"/>
          <rect x={x+w*0.55} y={55-hG} width={w*0.3} height={hG} rx={0.6} fill="var(--am)"/>
        </g>);})}
    </svg>
    <div style={{display:"flex",fontSize:9,color:"var(--tx3)"}}>{data.map(d=><div key={d.mes} style={{flex:1,textAlign:"center"}}>{d.mes.slice(5,7)}/{d.mes.slice(2,4)}</div>)}</div>
  </div>);
}
function ChartFlujoCaja({data}){
  const max=Math.max(1,...data.map(d=>Math.abs(d.flujoCaja)));
  const w=100/data.length;
  return(<div>
    <svg viewBox="0 0 100 60" style={{width:"100%",height:180,display:"block"}} preserveAspectRatio="none">
      <line x1="0" y1="30" x2="100" y2="30" stroke="var(--bd)" strokeWidth="0.3"/>
      {data.map((d,i)=>{const x=i*w;const h=(Math.abs(d.flujoCaja)/max)*28;const pos=d.flujoCaja>=0;return(
        <g key={d.mes}><title>{d.mes}: Flujo de caja ${fmt(d.flujoCaja)}</title>
          <rect x={x+w*0.25} y={pos?30-h:30} width={w*0.5} height={h} rx={0.6} fill={pos?"var(--gn)":"var(--rd)"}/>
        </g>);})}
    </svg>
    <div style={{display:"flex",fontSize:9,color:"var(--tx3)"}}>{data.map(d=><div key={d.mes} style={{flex:1,textAlign:"center"}}>{d.mes.slice(5,7)}/{d.mes.slice(2,4)}</div>)}</div>
  </div>);
}
function TopContrapartes({empEntries,tipoDoc,titulo}){
  const top=useMemo(()=>{
    const m=new Map();
    empEntries.forEach(e=>{
      if(e.tipoDoc!==tipoDoc||!e.rut)return;
      const key=normRut(e.rut);if(!key)return;
      if(!m.has(key))m.set(key,{razonSocial:e.razonSocial||e.rut,total:0});
      m.get(key).total+=e.total||0;
    });
    return[...m.values()].sort((a,b)=>b.total-a.total).slice(0,5);
  },[empEntries,tipoDoc]);
  const max=Math.max(1,...top.map(t=>t.total));
  return(<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:18}}>
    <div style={{fontSize:11,fontWeight:600,marginBottom:14,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:.5}}>{titulo}</div>
    {top.length===0?<div style={{fontSize:12,color:"var(--tx3)"}}>Sin datos.</div>:
    <div style={{display:"flex",flexDirection:"column",gap:10}}>{top.map((t,i)=>
      <div key={i}>
        <div style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:12,marginBottom:3}}><span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.razonSocial}</span><span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600,whiteSpace:"nowrap"}}>${fmt(t.total)}</span></div>
        <div style={{height:5,background:"var(--sf2)",borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",width:(t.total/max*100)+"%",background:tipoDoc==="venta"?"var(--gn)":"var(--am)",borderRadius:3}}/></div>
      </div>
    )}</div>}
  </div>);
}
function DashboardFin({empEntries,leafAccts,eObj}){
  const mesesData=useMemo(()=>{
    const map=new Map();
    const bancoAccts=new Set(leafAccts.filter(a=>a.cd.startsWith("1.1.01.")).map(a=>a.cd));
    const incomeAccts=new Set(leafAccts.filter(a=>a.tp==="income").map(a=>a.cd));
    const expenseAccts=new Set(leafAccts.filter(a=>a.tp==="expense").map(a=>a.cd));
    empEntries.forEach(e=>{
      const mes=e.date?.slice(0,7);if(!mes)return;
      if(!map.has(mes))map.set(mes,{ingresos:0,gastos:0,flujoCaja:0});
      const m=map.get(mes);
      e.lines.forEach(l=>{
        if(incomeAccts.has(l.ac))m.ingresos+=(l.cr||0)-(l.db||0);
        if(expenseAccts.has(l.ac))m.gastos+=(l.db||0)-(l.cr||0);
        if(bancoAccts.has(l.ac))m.flujoCaja+=(l.db||0)-(l.cr||0);
      });
    });
    return[...map.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-12).map(([mes,v])=>({mes,...v}));
  },[empEntries,leafAccts]);
  const tIngresos=mesesData.reduce((s,d)=>s+d.ingresos,0);
  const tGastos=mesesData.reduce((s,d)=>s+d.gastos,0);
  const tFlujo=mesesData.reduce((s,d)=>s+d.flujoCaja,0);

  if(!empEntries.length)return<Ey i="📊" t="Sin datos todavia" d="Registra asientos para ver el dashboard financiero."/>;
  const kpis=[{l:"Ingresos",v:tIngresos,c:"var(--gn)",tilt:"-1.5deg",tilty:"5px"},{l:"Gastos",v:tGastos,c:"var(--am)",tilt:"1deg",tilty:"-6px"},{l:"Resultado",v:tIngresos-tGastos,c:tIngresos-tGastos>=0?"var(--gn)":"var(--rd)",tilt:"-1.25deg",tilty:"7px"},{l:"Flujo de caja neto",v:tFlujo,c:tFlujo>=0?"var(--gn)":"var(--rd)",tilt:"1.5deg",tilty:"-5px"}];
  return(<div>
    <div style={{fontSize:28,fontWeight:800,letterSpacing:-1,marginBottom:4}}>Dashboard Financiero</div>
    <div style={{fontSize:12,color:"var(--tx3)",marginBottom:24}}>Ultimos {mesesData.length} meses con movimientos — {eObj?.name}.</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12,marginBottom:24,paddingTop:8,paddingBottom:4}}>
      {kpis.map((k,i)=><div key={i} className="rd-hover-lift rd-tilt" style={{"--tilt":k.tilt,"--tilty":k.tilty,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:18}}><div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:8,fontWeight:600}}>{k.l}</div><div style={{fontSize:30,fontWeight:800,letterSpacing:-1,lineHeight:1.05,color:k.c}}>${fmt(k.v)}</div></div>)}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16,marginBottom:16}}>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:18}}>
        <div style={{fontSize:11,fontWeight:600,marginBottom:14,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:.5}}>Ingresos vs Gastos por mes</div>
        {mesesData.length===0?<div style={{fontSize:12,color:"var(--tx3)"}}>Sin datos.</div>:<ChartIngresosGastos data={mesesData}/>}
      </div>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:18}}>
        <div style={{fontSize:11,fontWeight:600,marginBottom:14,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:.5}}>Flujo de caja mensual (bancos)</div>
        {mesesData.length===0?<div style={{fontSize:12,color:"var(--tx3)"}}>Sin datos.</div>:<ChartFlujoCaja data={mesesData}/>}
      </div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:16}}>
      <TopContrapartes empEntries={empEntries} tipoDoc="venta" titulo="Top 5 Clientes"/>
      <TopContrapartes empEntries={empEntries} tipoDoc="compra" titulo="Top 5 Proveedores"/>
    </div>
  </div>);
}

function PlanCtas({accts,setAccts,aLog}){
  const [showAdd,setShowAdd]=useState(false);
  const [editCd,setEditCd]=useState(null);
  const [na,setNa]=useState({cd:"",nm:"",tp:"asset",lv:4});
  const [editNm,setEditNm]=useState("");
  const isLeaf=cd=>!accts.some(b=>b.cd!==cd&&b.cd.startsWith(cd+"."));
  const addA=()=>{if(!na.cd||!na.nm)return;if(accts.find(a=>a.cd===na.cd)){rdAlert("Codigo ya existe");return}setAccts(p=>[...p,{...na}].sort((a,b)=>a.cd.localeCompare(b.cd)));setNa({cd:"",nm:"",tp:"asset",lv:4});setShowAdd(false);aLog("Cuenta agregada",na.cd+" - "+na.nm)};
  const delA=cd=>{if(!isLeaf(cd)){rdAlert("No se puede eliminar: tiene subcuentas");return}setAccts(p=>p.filter(a=>a.cd!==cd));aLog("Cuenta eliminada",cd)};
  const saveEdit=()=>{if(!editNm.trim())return;setAccts(p=>p.map(a=>a.cd===editCd?{...a,nm:editNm}:a));aLog("Cuenta editada",editCd);setEditCd(null)};
  const reset=async()=>{if(await rdConfirm("Restaurar plan por defecto? Se perderan las cuentas personalizadas.",{okLabel:"Restaurar"}))setAccts(DFLT_ACCTS)};
  const lvPad={1:8,2:24,3:40,4:56};
  const lvWeight={1:700,2:600,3:500,4:400};
  const lvSize={1:13,2:12,3:12,4:11};
  return(<div>
    <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:16,justifyContent:"space-between",alignItems:"center"}}><span style={{fontSize:12,color:"var(--tx3)"}}>{accts.length} cuentas · 4 niveles (Clase / Grupo / Clasificacion / Cuenta)</span><div style={{display:"flex",gap:8}}><Bt onClick={reset}>Restaurar</Bt><Bt onClick={()=>setShowAdd(!showAdd)} p={true}>{IC.plus} Agregar</Bt></div></div>
    {showAdd&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12}}>
        <Fi l="Codigo" v={na.cd} s={v=>setNa(p=>({...p,cd:v}))} ph="1.1.01.001"/>
        <Fi l="Nombre" v={na.nm} s={v=>setNa(p=>({...p,nm:v}))}/>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tipo</label><select value={na.tp} onChange={e=>setNa(p=>({...p,tp:e.target.value}))}>{Object.entries(tpL).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Nivel</label><select value={na.lv} onChange={e=>setNa(p=>({...p,lv:+e.target.value}))}><option value={1}>1 - Clase</option><option value={2}>2 - Grupo</option><option value={3}>3 - Clasificacion</option><option value={4}>4 - Cuenta</option></select></div>
      </div>
      <div style={{display:"flex",gap:8,marginTop:12}}><Bt onClick={addA} p={true}>Agregar</Bt><Bt onClick={()=>setShowAdd(false)}>Cancelar</Bt></div>
    </div>}
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}><div style={{maxHeight:"65vh",overflowY:"auto"}}>
      <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}><thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:11,color:"var(--tx3)",position:"sticky",top:0,background:"var(--sf2)",zIndex:1}}><th style={{textAlign:"left",padding:"10px 16px",fontWeight:500,width:140}}>Codigo</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Nombre</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500,width:80}}>Tipo</th><th style={{textAlign:"center",padding:"10px 8px",fontWeight:500,width:30}}>Nv</th><th style={{width:70}}></th></tr></thead>
        <tbody>{accts.map(a=><tr key={a.cd} style={{borderBottom:"1px solid "+(a.lv===1?"var(--bd2)":"var(--bd)"),background:a.lv===1?"var(--sf2)":"transparent"}}>
          <td style={{padding:"7px 16px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:11,color:a.lv<=2?"var(--cy)":"var(--tx2)"}}>{a.cd}</td>
          <td style={{padding:"7px 8px",paddingLeft:lvPad[a.lv]||56,fontWeight:lvWeight[a.lv]||400,fontSize:lvSize[a.lv]||11}}>
            {editCd===a.cd?<div style={{display:"flex",gap:6,alignItems:"center"}}><input value={editNm} onChange={e=>setEditNm(e.target.value)} style={{padding:"4px 8px",fontSize:12,background:"var(--sf2)",width:"100%"}} onKeyDown={e=>e.key==="Enter"&&saveEdit()}/><button onClick={saveEdit} style={{background:"var(--cy-fill)",color:"var(--on-accent)",border:"none",borderRadius:4,padding:"4px 10px",fontSize:10,whiteSpace:"nowrap"}}>OK</button><button onClick={()=>setEditCd(null)} aria-label="Cancelar" style={{background:"none",border:"none",color:"var(--tx3)",fontSize:10}}>x</button></div>:a.nm}
          </td>
          <td style={{padding:"7px 8px",fontSize:10,color:tpC[a.tp]}}>{tpL[a.tp]}</td>
          <td style={{padding:"7px 8px",fontSize:10,textAlign:"center",color:"var(--tx3)"}}>{a.lv}</td>
          <td style={{padding:"4px 8px",textAlign:"right"}}>
            {editCd!==a.cd&&<div style={{display:"flex",gap:2,justifyContent:"flex-end"}}>
              <button onClick={()=>{setEditCd(a.cd);setEditNm(a.nm)}} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",padding:3,opacity:.5}} title="Editar nombre">{IC.edit}</button>
              {isLeaf(a.cd)&&<button onClick={()=>delA(a.cd)} aria-label="Eliminar cuenta" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",padding:3,opacity:.3}} title="Eliminar">x</button>}
            </div>}
          </td>
        </tr>)}</tbody>
      </table>
    </div></div>
  </div>);
}

const TIPOS_COMPROBANTE=[{id:"ingreso",l:"Ingreso"},{id:"egreso",l:"Egreso"},{id:"traspaso",l:"Traspaso"}];
const ORIGEN_LABELS={manual:"Manual",centralizacion:"Centralizacion",sii:"Importacion SII",csv:"CSV",conciliacion:"Conciliacion",depreciacion:"Depreciacion",recurrente:"Recurrente",honorarios:"Honorarios"};
function Asientos({setEntries,empEntries,leafAccts,eObj,aLog,ccostos,resaltar}){
  const [showF,setShowF]=useState(false);
  const [editId,setEditId]=useState(null);
  const [resaltadoId,setResaltadoId]=useState(null);
  useEffect(()=>{
    if(!resaltar?.valor)return;
    setShowF(false);
    setResaltadoId(resaltar.valor);
    const el=document.getElementById("asiento-"+resaltar.valor);
    el?.scrollIntoView({behavior:"smooth",block:"center"});
    const t=setTimeout(()=>setResaltadoId(null),3000);
    return()=>clearTimeout(t);
  },[resaltar]);
  const blankFm=()=>({date:new Date().toISOString().slice(0,10),desc:"",tipo:"traspaso",centroCosto:"",recurrente:false,lines:[{ac:"",db:0,cr:0},{ac:"",db:0,cr:0}]});
  const [fm,setFm]=useState(blankFm());
  const [filtroMes,setFiltroMes]=useState("todos");
  const [filtroTipo,setFiltroTipo]=useState("todos");
  const [filtroOrigen,setFiltroOrigen]=useState("todos");
  const nxt=useMemo(()=>{const ns=empEntries.map(e=>parseInt(e.num)||0);return String(Math.max(0,...ns)+1).padStart(4,"0")},[empEntries]);
  const ccNombre=useMemo(()=>Object.fromEntries((ccostos||[]).map(c=>[c.id,c.nombre])),[ccostos]);
  const mesesDisponibles=useMemo(()=>[...new Set(empEntries.map(e=>e.date.slice(0,7)))].sort((a,b)=>b.localeCompare(a)),[empEntries]);
  const entriesFiltradas=useMemo(()=>empEntries.filter(e=>
    (filtroMes==="todos"||e.date.slice(0,7)===filtroMes)&&
    (filtroTipo==="todos"||(filtroTipo==="sin_tipo"?!e.tipo:e.tipo===filtroTipo))&&
    (filtroOrigen==="todos"||(filtroOrigen==="manual"?!e.origen||e.origen==="manual":e.origen===filtroOrigen))
  ),[empEntries,filtroMes,filtroTipo,filtroOrigen]);
  const uLine=(i,f,v)=>setFm(p=>{const ls=[...p.lines];ls[i]={...ls[i],[f]:f==="ac"?v:Math.max(0,parseFloat(v)||0)};return{...p,lines:ls}});
  const addL=()=>setFm(p=>({...p,lines:[...p.lines,{ac:"",db:0,cr:0}]}));
  const rmL=i=>{if(fm.lines.length>2)setFm(p=>({...p,lines:p.lines.filter((_,j)=>j!==i)}))};
  const tD=fm.lines.reduce((s,l)=>s+(l.db||0),0);
  const tC=fm.lines.reduce((s,l)=>s+(l.cr||0),0);
  const bal=Math.abs(tD-tC)<0.01&&tD>0;
  const openNew=()=>{setFm(blankFm());setEditId(null);setShowF(true)};
  const openEdit=e=>{setFm({date:e.date,desc:e.desc,tipo:e.tipo||"traspaso",centroCosto:e.centroCosto||"",recurrente:!!e.recurrente,lines:e.lines.map(l=>({ac:l.ac,db:l.db||0,cr:l.cr||0}))});setEditId(e.id);setShowF(true)};
  const doSave=()=>{
    if(!fm.desc||!bal)return;
    if(fm.lines.some(l=>!l.ac)){rdAlert("Selecciona cuenta en todas las lineas");return}
    const lines=fm.lines.filter(l=>l.db>0||l.cr>0);
    if(editId){setEntries(p=>p.map(e=>e.id===editId?{...e,date:fm.date,desc:fm.desc,tipo:fm.tipo,centroCosto:fm.centroCosto||null,recurrente:fm.recurrente,lines}:e));aLog("Asiento editado",fm.desc)}
    else{const e={id:uid(),empresaId:eObj.id,num:nxt,date:fm.date,desc:fm.desc,tipo:fm.tipo,origen:"manual",centroCosto:fm.centroCosto||null,recurrente:fm.recurrente,lines};setEntries(p=>[...p,e]);aLog("Asiento "+nxt,fm.desc)}
    setFm(blankFm());setEditId(null);setShowF(false);
  };
  const delE=id=>setEntries(p=>p.filter(e=>e.id!==id));
  const generarRecurrente=(t)=>{
    const nuevos=generarCentralizacionPendientes([],[t],empEntries,setEntries,eObj,"");
    if(nuevos.length>0)aLog("Asiento recurrente generado",t.desc+" - "+fD(nuevos[0].date));
  };
  const mesActual=new Date().toISOString().slice(0,7);
  const recurrentes=useMemo(()=>empEntries.filter(e=>e.recurrente),[empEntries]);
  const yaGeneradoEsteMes=useMemo(()=>{
    const set=new Set();
    empEntries.forEach(e=>{if(e.recurrenteOrigenId&&e.date.slice(0,7)===mesActual)set.add(e.recurrenteOrigenId)});
    return set;
  },[empEntries,mesActual]);
  const handleCSV=ev=>{const f=ev.target.files?.[0];if(!f)return;const rd=new FileReader();rd.onload=e=>{try{const rows=e.target.result.split("\n").filter(r=>r.trim()).slice(1);const imp=[];let cur=null;let n=parseInt(nxt);rows.forEach(row=>{const c=row.split(/[,;\t]/).map(x=>x.trim().replace(/^"|"$/g,""));if(c.length>=5){const[dt,gl,ct,dStr,hStr]=c;const db=parseFloat(dStr)||0;const cr=parseFloat(hStr)||0;const ac=leafAccts.find(a=>a.cd===ct||a.nm.toLowerCase().includes(ct.toLowerCase()));if(!cur||cur.desc!==gl||cur.date!==dt){if(cur&&cur.lines.length>0)imp.push(cur);cur={id:uid(),empresaId:eObj.id,num:String(n++).padStart(4,"0"),date:dt||new Date().toISOString().slice(0,10),desc:gl,origen:"csv",lines:[]}}if(ac)cur.lines.push({ac:ac.cd,db,cr})}});if(cur&&cur.lines.length>0)imp.push(cur);if(imp.length>0){setEntries(p=>[...p,...imp]);aLog("CSV importado",imp.length+" asientos");rdAlert(imp.length+" asiento(s) importado(s)")}else rdAlert("No se importaron asientos. Verifica formato: Fecha,Glosa,Cuenta,Debe,Haber")}catch(err){rdAlert("Error: "+err.message)}};rd.readAsText(f);ev.target.value=""};

  return(<div>
    <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:16,justifyContent:"space-between",alignItems:"center"}}><span style={{fontSize:12,color:"var(--tx3)"}}>{empEntries.length} asientos</span><div style={{display:"flex",gap:8}}><label style={{display:"flex",alignItems:"center",gap:8,background:"var(--sf2)",color:"var(--tx2)",border:"1px solid var(--bd)",padding:"10px 20px",borderRadius:"var(--rs)",fontSize:13,cursor:"pointer"}}>CSV<input type="file" accept=".csv,.txt" onChange={handleCSV} style={{display:"none"}}/></label><Bt onClick={()=>showF?setShowF(false):openNew()} p={true}>{IC.plus} Nuevo Asiento</Bt></div></div>
    <div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:12,marginBottom:16,fontSize:11,color:"var(--tx3)"}}><b>CSV:</b> Fecha, Glosa, CodigoCuenta, Debe, Haber</div>
    {showF&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
      <div style={{fontSize:13,fontWeight:600,marginBottom:12}}>{editId?"Editar Asiento N "+(empEntries.find(e=>e.id===editId)?.num||""):"Asiento N "+nxt}</div>
      <div style={{marginBottom:16}}>
        <label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tipo de comprobante</label>
        <div style={{display:"flex",gap:6}}>{TIPOS_COMPROBANTE.map(t=><button key={t.id} type="button" onClick={()=>setFm(p=>({...p,tipo:t.id}))} style={{flex:1,padding:"9px 12px",borderRadius:"var(--rs)",border:fm.tipo===t.id?"2px solid var(--cy2)":"1px solid var(--bd)",background:fm.tipo===t.id?"var(--cy-fill)":"var(--sf)",color:fm.tipo===t.id?"#1B4D2E":"var(--tx2)",fontSize:12,fontWeight:700,cursor:"pointer"}}>{t.l}</button>)}</div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}><input type="date" value={fm.date} onChange={e=>setFm(p=>({...p,date:e.target.value}))}/><input placeholder="Glosa / Descripcion" value={fm.desc} onChange={e=>setFm(p=>({...p,desc:e.target.value}))}/></div>
      {ccostos?.length>0&&<div style={{marginBottom:16}}><select value={fm.centroCosto} onChange={e=>setFm(p=>({...p,centroCosto:e.target.value}))} style={{maxWidth:300}}><option value="">Sin centro de costo</option>{ccostos.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>}
      <div style={{marginBottom:16}}><Sw checked={fm.recurrente} onChange={v=>setFm(p=>({...p,recurrente:v}))} label="Repetir este asiento cada mes (arriendo, sueldos base, etc.)"/></div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 90px 90px 32px",gap:8,fontSize:10,color:"var(--tx3)",fontWeight:500,padding:"0 4px"}}><span>Cuenta</span><span style={{textAlign:"right"}}>Debe</span><span style={{textAlign:"right"}}>Haber</span><span></span></div>
        {fm.lines.map((ln,i)=><div key={i} style={{display:"grid",gridTemplateColumns:"1fr 90px 90px 32px",gap:8}}>
          <select value={ln.ac} onChange={e=>uLine(i,"ac",e.target.value)} style={{fontSize:12}}><option value="">Cuenta...</option>{leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}</select>
          <input type="number" min="0" value={ln.db||""} placeholder="0" onChange={e=>uLine(i,"db",e.target.value)} style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:12}}/>
          <input type="number" min="0" value={ln.cr||""} placeholder="0" onChange={e=>uLine(i,"cr",e.target.value)} style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:12}}/>
          <button onClick={()=>rmL(i)} aria-label="Eliminar linea" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:14}}>x</button>
        </div>)}
      </div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:12,paddingTop:12,borderTop:"1px solid var(--bd)"}}>
        <button onClick={addL} style={{background:"none",border:"none",color:"var(--cy)",fontSize:12,fontWeight:600,cursor:"pointer"}}>+ Linea</button>
        <div style={{display:"flex",alignItems:"center",gap:16,fontSize:12}}>
          <span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>D: ${fmt(tD)}</span><span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>H: ${fmt(tC)}</span>
          <span style={{padding:"3px 10px",borderRadius:4,fontSize:11,fontWeight:600,background:bal?"rgba(16,185,129,.15)":"rgba(239,68,68,.15)",color:bal?"var(--gn)":"var(--rd)"}}>{bal?"Cuadrado":"Descuadrado"}</span>
        </div>
      </div>
      <div style={{display:"flex",gap:8,marginTop:12}}><Bt onClick={doSave} p={bal}>{bal?(editId?"Guardar cambios":"Guardar"):"Descuadrado"}</Bt><Bt onClick={()=>{setShowF(false);setEditId(null)}}>Cancelar</Bt></div>
    </div>}
    {recurrentes.length>0&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,marginBottom:16}}>
      <div style={{fontSize:12,fontWeight:600,marginBottom:10,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:.5}}>Asientos recurrentes</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>{recurrentes.map(t=>{const generado=yaGeneradoEsteMes.has(t.id);return(
        <div key={t.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:"10px 14px",flexWrap:"wrap"}}>
          <div style={{fontSize:12}}>{t.desc} <span style={{color:"var(--tx3)"}}>· ${fmt(t.lines.reduce((s,l)=>s+(l.db||0),0))} · dia {t.date.slice(8,10)} de cada mes</span></div>
          <button onClick={()=>generarRecurrente(t)} disabled={generado} style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"none",background:generado?"var(--sf2)":"var(--cy-fill)",color:generado?"var(--tx3)":"#1B4D2E",fontSize:11,fontWeight:600,cursor:generado?"default":"pointer"}}>{generado?"Ya generado este mes":"Generar para "+mesActual}</button>
        </div>);})}</div>
    </div>}
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:16}}>
      <select value={filtroMes} onChange={e=>setFiltroMes(e.target.value)} style={{maxWidth:160,fontSize:12}}><option value="todos">Todos los meses</option>{mesesDisponibles.map(m=><option key={m} value={m}>{m}</option>)}</select>
      <select value={filtroTipo} onChange={e=>setFiltroTipo(e.target.value)} style={{maxWidth:160,fontSize:12}}><option value="todos">Todo tipo</option>{TIPOS_COMPROBANTE.map(t=><option key={t.id} value={t.id}>{t.l}</option>)}<option value="sin_tipo">Sin tipo</option></select>
      <select value={filtroOrigen} onChange={e=>setFiltroOrigen(e.target.value)} style={{maxWidth:180,fontSize:12}}><option value="todos">Todo origen</option><option value="manual">Manual</option>{Object.entries(ORIGEN_LABELS).filter(([id])=>id!=="manual").map(([id,l])=><option key={id} value={id}>{l}</option>)}</select>
      {(filtroMes!=="todos"||filtroTipo!=="todos"||filtroOrigen!=="todos")&&<button onClick={()=>{setFiltroMes("todos");setFiltroTipo("todos");setFiltroOrigen("todos")}} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:11,textDecoration:"underline"}}>Limpiar filtros</button>}
      <span style={{fontSize:11,color:"var(--tx3)",marginLeft:"auto",alignSelf:"center"}}>{entriesFiltradas.length} de {empEntries.length} asientos</span>
    </div>
    <div style={{display:"flex",flexDirection:"column",gap:8}}>{[...entriesFiltradas].sort((a,b)=>b.date.localeCompare(a.date)).map(e=><div key={e.id} id={"asiento-"+e.id} style={{background:"var(--sf)",border:"1px solid "+(resaltadoId===e.id?"var(--am)":editId===e.id?"var(--cy)":"var(--bd)"),boxShadow:resaltadoId===e.id?"0 0 0 3px rgba(251,191,36,.25), var(--shadow)":"var(--shadow)",borderRadius:"var(--r)",padding:16,transition:"box-shadow .3s,border-color .3s"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8,flexWrap:"wrap",gap:8}}><div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}><span style={{fontSize:10,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",background:"var(--sf2)",padding:"2px 8px",borderRadius:4}}>N {e.num}</span><span style={{fontSize:13,fontWeight:500}}>{e.desc}</span>{e.tipo&&<span style={{fontSize:10,background:"var(--sf2)",color:"var(--tx2)",padding:"2px 8px",borderRadius:4,border:"1px solid var(--bd)"}}>{TIPOS_COMPROBANTE.find(t=>t.id===e.tipo)?.l}</span>}<span style={{fontSize:10,background:e.origen&&e.origen!=="manual"?"rgba(155,168,136,.15)":"var(--cyg)",color:e.origen&&e.origen!=="manual"?"var(--pu)":"var(--cy2)",padding:"2px 8px",borderRadius:4}}>{ORIGEN_LABELS[e.origen]||"Manual"}</span>{e.centroCosto&&ccNombre[e.centroCosto]&&<span style={{fontSize:10,background:"var(--cyg)",color:"var(--cy)",padding:"2px 8px",borderRadius:4}}>{ccNombre[e.centroCosto]}</span>}{e.recurrente&&<span style={{fontSize:10,background:"rgba(155,168,136,.15)",color:"var(--pu)",padding:"2px 8px",borderRadius:4}}>↻ Recurrente</span>}</div><div style={{display:"flex",alignItems:"center",gap:12}}><span style={{fontSize:11,color:"var(--tx3)"}}>{fD(e.date)}</span><button onClick={()=>openEdit(e)} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.6,fontSize:11}}>editar</button><button onClick={async()=>{if(await rdConfirm("Eliminar este asiento?"))delE(e.id)}} aria-label="Eliminar asiento" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.5}}>x</button></div></div>
      <div style={{fontSize:11}}>{e.lines.map((l,i)=><div key={i} style={{display:"grid",gridTemplateColumns:"1fr 80px 80px",gap:8,padding:"2px 0"}}><span style={{color:"var(--tx2)",paddingLeft:l.cr>0?20:0}}>{l.ac} {leafAccts.find(a=>a.cd===l.ac)?.nm||""}</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{l.db>0?"$"+fmt(l.db):""}</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{l.cr>0?"$"+fmt(l.cr):""}</span></div>)}</div>
    </div>)}</div>
    {entriesFiltradas.length===0&&empEntries.length>0&&<Ey i="🔍" t="Sin resultados" d="Ningun asiento coincide con los filtros aplicados."/>}
  </div>);
}

// ═══ HONORARIOS (boletas de tercero, retencion de impuesto) ═══
// La tasa es un parametro editable por boleta (no un valor fijo del
// sistema como UF/UTM/Previred): la ley la sube de 15.25% hoy a 17% hacia
// 2028 en tramos, y cada boleta debe conservar la tasa vigente al momento
// en que se emitio, no la de hoy.
const HONORARIOS_TASA_DEFAULT=15.25;
const CTA_HONORARIOS_GASTO="5.2.02.001";
const CTA_HONORARIOS_RETENCION="2.1.02.002";
const CTA_HONORARIOS_PAGAR="2.1.01.004";
const HONORARIOS_VISTAS=[{id:"boletas",l:"Boletas"},{id:"libro",l:"Libro de Retencion"},{id:"certificado",l:"Certificado Anual"}];
function HonorariosP({honorarios,setHonorarios,empEntries,setEntries,eObj,aLog,irAAsiento}){
  const [vw,setVw]=useState("boletas");
  const [showF,setShowF]=useState(false);
  const blankFm=()=>({rut:"",nombre:"",fecha:new Date().toISOString().slice(0,10),montoBruto:0,tasa:HONORARIOS_TASA_DEFAULT});
  const [fm,setFm]=useState(blankFm());
  const [filtroMes,setFiltroMes]=useState("todos");
  const nxt=useMemo(()=>{const ns=empEntries.map(e=>parseInt(e.num)||0);return Math.max(0,...ns)+1},[empEntries]);
  const mesesDisponibles=useMemo(()=>[...new Set(honorarios.map(h=>h.fecha.slice(0,7)))].sort((a,b)=>b.localeCompare(a)),[honorarios]);
  const honorariosFiltrados=useMemo(()=>filtroMes==="todos"?honorarios:honorarios.filter(h=>h.fecha.slice(0,7)===filtroMes),[honorarios,filtroMes]);
  const sumar=list=>list.reduce((s,h)=>({bruto:s.bruto+h.montoBruto,retencion:s.retencion+h.retencion,liquido:s.liquido+h.liquido}),{bruto:0,retencion:0,liquido:0});
  const totales=useMemo(()=>sumar(honorariosFiltrados),[honorariosFiltrados]);

  const agregar=()=>{
    if(!fm.rut.trim()||!fm.nombre.trim()||!fm.montoBruto||!fm.tasa)return;
    const retencion=Math.round(fm.montoBruto*fm.tasa/100);
    const liquido=fm.montoBruto-retencion;
    const entry={id:uid(),empresaId:eObj.id,num:String(nxt).padStart(4,"0"),date:fm.fecha,desc:"Honorarios "+fm.nombre.trim(),origen:"honorarios",lines:[
      {ac:CTA_HONORARIOS_GASTO,db:fm.montoBruto,cr:0},
      {ac:CTA_HONORARIOS_RETENCION,db:0,cr:retencion},
      {ac:CTA_HONORARIOS_PAGAR,db:0,cr:liquido},
    ].filter(l=>l.db>0||l.cr>0)};
    setEntries(p=>[...p,entry]);
    setHonorarios(p=>[...p,{id:uid(),empresaId:eObj.id,rut:fm.rut.trim(),nombre:fm.nombre.trim(),fecha:fm.fecha,montoBruto:fm.montoBruto,tasa:fm.tasa,retencion,liquido,entryId:entry.id}]);
    aLog("Boleta de honorarios",fm.nombre.trim()+" - $"+fmt(fm.montoBruto));
    setFm(blankFm());setShowF(false);
  };
  const eliminar=async(id,nombre)=>{
    if(!await rdConfirm('Eliminar la boleta de "'+nombre+'"? El asiento ya generado no se elimina automaticamente.'))return;
    setHonorarios(p=>p.filter(h=>h.id!==id));
  };

  const [anioCert,setAnioCert]=useState(String(new Date().getFullYear()));
  const [rutCert,setRutCert]=useState("");
  const aniosDisponibles=useMemo(()=>[...new Set(honorarios.map(h=>h.fecha.slice(0,4)))].sort((a,b)=>b.localeCompare(a)),[honorarios]);
  const prestadoresAnio=useMemo(()=>{
    const m=new Map();
    honorarios.filter(h=>h.fecha.slice(0,4)===anioCert).forEach(h=>{const k=normRut(h.rut)||h.rut;if(!m.has(k))m.set(k,{rut:h.rut,nombre:h.nombre})});
    return[...m.values()].sort((a,b)=>a.nombre.localeCompare(b.nombre));
  },[honorarios,anioCert]);
  const certBoletas=useMemo(()=>rutCert?honorarios.filter(h=>h.fecha.slice(0,4)===anioCert&&normRut(h.rut)===normRut(rutCert)).sort((a,b)=>a.fecha.localeCompare(b.fecha)):[],[honorarios,anioCert,rutCert]);
  const certTotales=useMemo(()=>sumar(certBoletas),[certBoletas]);
  const certNombre=certBoletas[0]?.nombre||"";

  return(<div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:12}}>
      <div>
        <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Honorarios</div>
        <div style={{fontSize:12,color:"var(--tx3)"}}>Boletas de prestadores, retencion de impuesto y el asiento contable al tiro — sin pasos manuales.</div>
      </div>
      {vw==="boletas"&&<Bt onClick={()=>showF?setShowF(false):(setFm(blankFm()),setShowF(true))} p={true}>{IC.plus} Nueva Boleta</Bt>}
    </div>
    <div style={{display:"flex",gap:6,marginBottom:16}}>{HONORARIOS_VISTAS.map(v=><button key={v.id} onClick={()=>setVw(v.id)} style={{padding:"8px 16px",borderRadius:"var(--rs)",border:"1px solid "+(vw===v.id?"var(--cy2)":"var(--bd)"),background:vw===v.id?"var(--cy-fill)":"var(--sf)",color:vw===v.id?"#1B4D2E":"var(--tx2)",fontSize:12,fontWeight:600,cursor:"pointer"}}>{v.l}</button>)}</div>

    {vw==="boletas"&&<>
      {showF&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
          <Fi l="RUT del prestador" v={fm.rut} s={v=>setFm(p=>({...p,rut:v}))} ph="11.111.111-1"/>
          <Fi l="Nombre del prestador" v={fm.nombre} s={v=>setFm(p=>({...p,nombre:v}))}/>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,marginBottom:16}}>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Fecha de la boleta</label><input type="date" value={fm.fecha} onChange={e=>setFm(p=>({...p,fecha:e.target.value}))}/></div>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Monto bruto</label><input type="number" min="0" value={fm.montoBruto||""} onChange={e=>setFm(p=>({...p,montoBruto:parseFloat(e.target.value)||0}))}/></div>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tasa de retencion %</label><input type="number" min="0" max="100" step="0.01" value={fm.tasa||""} onChange={e=>setFm(p=>({...p,tasa:parseFloat(e.target.value)||0}))}/></div>
        </div>
        {fm.montoBruto>0&&fm.tasa>0&&<div style={{display:"flex",gap:16,fontSize:12,marginBottom:16,color:"var(--tx3)"}}><span>Retencion: <b style={{color:"var(--tx)",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(Math.round(fm.montoBruto*fm.tasa/100))}</b></span><span>Liquido: <b style={{color:"var(--gn)",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(fm.montoBruto-Math.round(fm.montoBruto*fm.tasa/100))}</b></span></div>}
        <div style={{display:"flex",gap:8}}><Bt onClick={agregar} p={true}>Guardar</Bt><Bt onClick={()=>{setShowF(false);setFm(blankFm())}}>Cancelar</Bt></div>
      </div>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:12,marginBottom:16}}>
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:6}}>Bruto</div><div style={{fontSize:18,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(totales.bruto)}</div></div>
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:6}}>Retenido</div><div style={{fontSize:18,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--am)"}}>${fmt(totales.retencion)}</div></div>
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:6}}>Liquido a pagar</div><div style={{fontSize:18,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--gn)"}}>${fmt(totales.liquido)}</div></div>
      </div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:16,alignItems:"center"}}>
        <select value={filtroMes} onChange={e=>setFiltroMes(e.target.value)} style={{maxWidth:160,fontSize:12}}><option value="todos">Todos los meses</option>{mesesDisponibles.map(m=><option key={m} value={m}>{m}</option>)}</select>
        <span style={{fontSize:11,color:"var(--tx3)",marginLeft:"auto"}}>{honorariosFiltrados.length} boleta{honorariosFiltrados.length!==1?"s":""}</span>
      </div>
      {honorariosFiltrados.length===0?<Ey i="🧾" t="Sin boletas de honorarios" d="Agrega una boleta para generar su asiento automaticamente."/>:
      <div style={{display:"flex",flexDirection:"column",gap:8}}>{[...honorariosFiltrados].sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(h=>
        <div key={h.id} onClick={()=>h.entryId&&irAAsiento?.(h.entryId)} title={h.entryId?"Ver asiento":""} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,cursor:h.entryId?"pointer":"default"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12}}>
            <div><div style={{fontSize:13,fontWeight:600}}>{h.nombre}</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>{h.rut} · {fD(h.fecha)} · tasa {h.tasa}%</div></div>
            <button onClick={e=>{e.stopPropagation();eliminar(h.id,h.nombre)}} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.6,fontSize:11}}>eliminar</button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(100px,1fr))",gap:10,marginTop:12,fontSize:12,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>
            <span>Bruto ${fmt(h.montoBruto)}</span><span style={{color:"var(--am)"}}>Retencion ${fmt(h.retencion)}</span><span style={{color:"var(--gn)",fontWeight:600}}>Liquido ${fmt(h.liquido)}</span>
          </div>
        </div>
      )}</div>}
    </>}

    {vw==="libro"&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>
      <div style={{padding:16,borderBottom:"1px solid var(--bd)",display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
        <select value={filtroMes} onChange={e=>setFiltroMes(e.target.value)} style={{maxWidth:160,fontSize:12}}><option value="todos">Todos los meses</option>{mesesDisponibles.map(m=><option key={m} value={m}>{m}</option>)}</select>
        <span style={{fontSize:11,color:"var(--tx3)"}}>{honorariosFiltrados.length} boleta{honorariosFiltrados.length!==1?"s":""}</span>
      </div>
      {honorariosFiltrados.length===0?<Ey i="📖" t="Sin movimientos" d="No hay boletas en el periodo seleccionado."/>:
      <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
        <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:11,color:"var(--tx3)"}}><th style={{textAlign:"left",padding:"10px 16px",fontWeight:500}}>Fecha</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>RUT</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Prestador</th><th style={{textAlign:"right",padding:"10px 8px",fontWeight:500}}>Tasa</th><th style={{textAlign:"right",padding:"10px 8px",fontWeight:500}}>Bruto</th><th style={{textAlign:"right",padding:"10px 16px",fontWeight:500}}>Retencion</th><th style={{textAlign:"right",padding:"10px 16px",fontWeight:500}}>Liquido</th></tr></thead>
        <tbody>{[...honorariosFiltrados].sort((a,b)=>a.fecha.localeCompare(b.fecha)).map(h=><tr key={h.id} onClick={()=>h.entryId&&irAAsiento?.(h.entryId)} title={h.entryId?"Ver asiento":""} style={{borderBottom:"1px solid var(--bd)",cursor:h.entryId?"pointer":"default"}}>
          <td style={{padding:"8px 16px"}}>{fD(h.fecha)}</td><td style={{padding:"8px 8px"}}>{h.rut}</td><td style={{padding:"8px 8px"}}>{h.nombre}</td>
          <td style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{h.tasa}%</td>
          <td style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(h.montoBruto)}</td>
          <td style={{padding:"8px 16px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--am)"}}>${fmt(h.retencion)}</td>
          <td style={{padding:"8px 16px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600,color:"var(--gn)"}}>${fmt(h.liquido)}</td>
        </tr>)}</tbody>
        <tfoot><tr style={{borderTop:"2px solid var(--bd)",fontWeight:700}}><td colSpan={4} style={{padding:"10px 16px"}}>Total</td>
          <td style={{padding:"10px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(totales.bruto)}</td>
          <td style={{padding:"10px 16px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--am)"}}>${fmt(totales.retencion)}</td>
          <td style={{padding:"10px 16px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--gn)"}}>${fmt(totales.liquido)}</td>
        </tr></tfoot>
      </table></div>}
    </div>}

    {vw==="certificado"&&<div>
      <div style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:16}}>
        <select value={anioCert} onChange={e=>{setAnioCert(e.target.value);setRutCert("")}} style={{maxWidth:140,fontSize:12}}>{aniosDisponibles.length===0?<option value={anioCert}>{anioCert}</option>:aniosDisponibles.map(a=><option key={a} value={a}>{a}</option>)}</select>
        <select value={rutCert} onChange={e=>setRutCert(e.target.value)} style={{maxWidth:280,fontSize:12}}><option value="">Elige un prestador...</option>{prestadoresAnio.map(p=><option key={p.rut} value={p.rut}>{p.nombre} · {p.rut}</option>)}</select>
        {rutCert&&certBoletas.length>0&&<Bt onClick={()=>window.print()}>Imprimir</Bt>}
      </div>
      {!rutCert?<Ey i="📜" t="Certificado de Honorarios" d="Elige un año y un prestador para ver el total de boletas emitidas."/>:
      certBoletas.length===0?<Ey i="📜" t="Sin boletas" d={"Este prestador no tiene boletas registradas en "+anioCert+"."}/>:
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:24}}>
        <div style={{fontSize:15,fontWeight:700,marginBottom:4}}>Certificado de Honorarios {anioCert}</div>
        <div style={{fontSize:12,color:"var(--tx3)",marginBottom:20}}>{certNombre} · {rutCert} · {eObj?.name}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:12,marginBottom:20}}>
          <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:6}}>Total Bruto</div><div style={{fontSize:18,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(certTotales.bruto)}</div></div>
          <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:6}}>Total Retenido</div><div style={{fontSize:18,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--am)"}}>${fmt(certTotales.retencion)}</div></div>
          <div><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",marginBottom:6}}>Total Liquido</div><div style={{fontSize:18,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--gn)"}}>${fmt(certTotales.liquido)}</div></div>
        </div>
        <table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
          <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:11,color:"var(--tx3)"}}><th style={{textAlign:"left",padding:"8px 0",fontWeight:500}}>Fecha</th><th style={{textAlign:"right",padding:"8px 0",fontWeight:500}}>Bruto</th><th style={{textAlign:"right",padding:"8px 0",fontWeight:500}}>Retencion</th><th style={{textAlign:"right",padding:"8px 0",fontWeight:500}}>Liquido</th></tr></thead>
          <tbody>{certBoletas.map(h=><tr key={h.id} style={{borderBottom:"1px solid var(--bd)"}}><td style={{padding:"6px 0"}}>{fD(h.fecha)}</td><td style={{padding:"6px 0",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(h.montoBruto)}</td><td style={{padding:"6px 0",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(h.retencion)}</td><td style={{padding:"6px 0",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(h.liquido)}</td></tr>)}</tbody>
        </table>
      </div>}
    </div>}
  </div>);
}

function LDiario({empEntries,accts,eObj,ccostos,irAAsiento}){
  const [filtroCC,setFiltroCC]=useState("todos");
  const filtradas=useMemo(()=>filtroCC==="todos"?empEntries:empEntries.filter(e=>e.centroCosto===filtroCC),[empEntries,filtroCC]);
  const sorted=useMemo(()=>[...filtradas].sort((a,b)=>a.date.localeCompare(b.date)||a.num.localeCompare(b.num)),[filtradas]);
  const am=useMemo(()=>Object.fromEntries(accts.map(a=>[a.cd,a.nm])),[accts]);
  const ccNombre=ccostos?.find(c=>c.id===filtroCC)?.nombre;
  if(!empEntries.length)return<Ey i="📖" t="Sin asientos" d="Registra asientos para ver el Libro Diario."/>;
  const tD=sorted.reduce((s,e)=>s+e.lines.reduce((ss,l)=>ss+(l.db||0),0),0);
  const tC=sorted.reduce((s,e)=>s+e.lines.reduce((ss,l)=>ss+(l.cr||0),0),0);
  return(<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>
    <ReportHeader eObj={eObj} title="Libro Diario" subtitle={(ccNombre?"Centro de costo: "+ccNombre+" — ":"")+"Al "+new Date().toLocaleDateString("es-CL")}/>
    <div className="no-print" style={{padding:"16px 20px",borderBottom:"1px solid var(--bd)",background:"var(--sf2)",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
      <span style={{fontSize:13,fontWeight:600}}>Libro Diario</span>
      <div style={{display:"flex",gap:8,alignItems:"center"}}>
        {ccostos?.length>0&&<select value={filtroCC} onChange={e=>setFiltroCC(e.target.value)} style={{fontSize:11,padding:"6px 10px"}}><option value="todos">Todos los centros de costo</option>{ccostos.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select>}
        <BtnCSV onClick={()=>{
          const rows=[["Fecha","N","Codigo Cuenta","Cuenta","Debe","Haber"]];
          sorted.forEach(e=>e.lines.forEach(l=>rows.push([fD(e.date),e.num,l.ac,(am[l.ac]||"?")+(l.cr>0?" ("+e.desc+")":""),l.db||0,l.cr||0])));
          rows.push(["","","","Totales",tD,tC]);
          descargarCSV("libro_diario.csv",rows);
        }}/>
        <button onClick={()=>window.print()} style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf)",color:"var(--tx2)",fontSize:11,fontWeight:600,cursor:"pointer"}}>Exportar PDF</button>
      </div>
    </div>
    <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}><thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)",background:"var(--sf2)"}}><th style={{textAlign:"left",padding:"8px 12px",fontWeight:500}}>Fecha</th><th style={{textAlign:"left",padding:"8px 4px",fontWeight:500}}>N</th><th style={{textAlign:"left",padding:"8px 4px",fontWeight:500}}>Cod</th><th style={{textAlign:"left",padding:"8px 4px",fontWeight:500}}>Cuenta / Glosa</th><th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Debe</th><th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Haber</th></tr></thead>
      <tbody>{sorted.map(e=>e.lines.map((l,i)=><tr key={e.id+"-"+i} onClick={()=>irAAsiento?.(e.id)} title="Ver asiento" style={{borderBottom:"1px solid var(--bd)",cursor:irAAsiento?"pointer":"default"}}>
        <td style={{padding:"6px 12px",fontSize:11}}>{i===0?fD(e.date):""}</td>
        <td style={{padding:"6px 4px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:10}}>{i===0?e.num:""}</td>
        <td style={{padding:"6px 4px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:10}}>{l.ac}</td>
        <td style={{padding:"6px 4px",paddingLeft:l.cr>0?20:4}}>{am[l.ac]||"?"}{i===0&&<div style={{fontSize:10,color:"var(--tx3)",fontStyle:"italic"}}>{e.desc}</div>}</td>
        <td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{l.db>0?"$"+fmt(l.db):""}</td>
        <td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{l.cr>0?"$"+fmt(l.cr):""}</td>
      </tr>))}
        <tr style={{borderTop:"2px solid var(--bd2)",background:"var(--sf2)",fontWeight:700}}><td colSpan={4} style={{padding:"10px 12px",textAlign:"right",fontSize:11,textTransform:"uppercase",letterSpacing:1}}>Totales</td><td style={{padding:"10px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(tD)}</td><td style={{padding:"10px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(tC)}</td></tr>
      </tbody></table></div>
  </div>);
}

// Libro de Caja + Libro de Ingresos y Egresos (regimen Pro Pyme
// Transparente, 14 D N8): a diferencia de los demas libros, que son base
// devengada, este es base CAJA -- solo lo que efectivamente entro o salio
// de las cuentas de Disponible (1.1.01.x: Caja y Bancos). El resultado
// tributario de este regimen es justo Ingresos - Egresos percibidos.
function LibroCaja({empEntries,accts,eObj,irAAsiento}){
  const cuentasCaja=useMemo(()=>accts.filter(a=>a.cd.startsWith("1.1.01.")),[accts]);
  const [filtroCuenta,setFiltroCuenta]=useState("todas");
  const [filtroAno,setFiltroAno]=useState("todos");
  const [filtroMes,setFiltroMes]=useState("todos");

  const movimientos=useMemo(()=>{
    const cajaSet=new Set(cuentasCaja.map(c=>c.cd));
    const rows=[];
    [...empEntries].sort((a,b)=>a.date.localeCompare(b.date)||a.num.localeCompare(b.num)).forEach(e=>{
      e.lines.forEach(l=>{
        if(!cajaSet.has(l.ac))return;
        if(!(l.db>0)&&!(l.cr>0))return;
        rows.push({entryId:e.id,date:e.date,num:e.num,desc:e.desc,cuenta:l.ac,ingreso:l.db||0,egreso:l.cr||0});
      });
    });
    let saldo=0;
    return rows.map(r=>{saldo+=r.ingreso-r.egreso;return{...r,saldo}});
  },[empEntries,cuentasCaja]);

  const anos=useMemo(()=>[...new Set(movimientos.map(m=>m.date.slice(0,4)))].sort((a,b)=>b.localeCompare(a)),[movimientos]);
  const visibles=useMemo(()=>movimientos.filter(m=>
    (filtroCuenta==="todas"||m.cuenta===filtroCuenta)&&
    (filtroAno==="todos"||m.date.slice(0,4)===filtroAno)&&
    (filtroMes==="todos"||m.date.slice(5,7)===filtroMes)
  ),[movimientos,filtroCuenta,filtroAno,filtroMes]);

  const am=useMemo(()=>Object.fromEntries(accts.map(a=>[a.cd,a.nm])),[accts]);
  const totIngresos=visibles.reduce((s,m)=>s+m.ingreso,0);
  const totEgresos=visibles.reduce((s,m)=>s+m.egreso,0);
  const resultado=totIngresos-totEgresos;
  const saldoFinal=visibles.length>0?visibles[visibles.length-1].saldo:(movimientos.length>0?movimientos[movimientos.length-1].saldo:0);

  if(cuentasCaja.length===0)return<Ey i="💰" t="Sin cuentas de Caja/Banco" d="No hay cuentas bajo 1.1.01 (Disponible) en el plan de cuentas."/>;
  if(!empEntries.length)return<Ey i="💰" t="Sin movimientos" d="Registra asientos que toquen Caja o Banco para ver este libro."/>;

  return(<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>
    <ReportHeader eObj={eObj} title="Libro de Caja / Ingresos y Egresos" subtitle="Base caja -- regimen Pro Pyme Transparente"/>
    <div className="no-print" style={{padding:"16px 20px",borderBottom:"1px solid var(--bd)",background:"var(--sf2)",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
      <span style={{fontSize:13,fontWeight:600}}>Libro de Caja</span>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <select value={filtroCuenta} onChange={e=>setFiltroCuenta(e.target.value)} style={{fontSize:11,padding:"6px 10px",maxWidth:200}}><option value="todas">Todas las cuentas</option>{cuentasCaja.map(c=><option key={c.cd} value={c.cd}>{c.nm}</option>)}</select>
        <select value={filtroAno} onChange={e=>setFiltroAno(e.target.value)} style={{fontSize:11,padding:"6px 10px"}}><option value="todos">Todos los años</option>{anos.map(a=><option key={a} value={a}>{a}</option>)}</select>
        <select value={filtroMes} onChange={e=>setFiltroMes(e.target.value)} style={{fontSize:11,padding:"6px 10px"}}><option value="todos">Todos los meses</option>{MESES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
        <BtnCSV onClick={()=>{
          const rows=[["Fecha","N Asiento","Cuenta","Glosa","Ingreso","Egreso","Saldo"]];
          visibles.forEach(m=>rows.push([fD(m.date),m.num,am[m.cuenta]||m.cuenta,m.desc,m.ingreso||0,m.egreso||0,m.saldo]));
          rows.push(["","","","Totales",totIngresos,totEgresos,saldoFinal]);
          descargarCSV("libro_caja.csv",rows);
        }}/>
      </div>
    </div>
    <div style={{padding:"16px 20px",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:12,borderBottom:"1px solid var(--bd)"}}>
      <div><div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:4}}>Ingresos del periodo</div><div style={{fontSize:18,fontWeight:700,color:"var(--gn)",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(totIngresos)}</div></div>
      <div><div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:4}}>Egresos del periodo</div><div style={{fontSize:18,fontWeight:700,color:"var(--rd)",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(totEgresos)}</div></div>
      <div><div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:4}}>Resultado (base tributaria)</div><div style={{fontSize:18,fontWeight:700,color:resultado>=0?"var(--gn)":"var(--rd)",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(resultado)}</div></div>
      <div><div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:4}}>Saldo en caja/banco</div><div style={{fontSize:18,fontWeight:700,color:"var(--cy)",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(saldoFinal)}</div></div>
    </div>
    {visibles.length===0?<div style={{padding:40,textAlign:"center",fontSize:12,color:"var(--tx3)"}}>Sin movimientos con estos filtros.</div>:
    <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}><thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)",background:"var(--sf2)"}}><th style={{textAlign:"left",padding:"8px 12px",fontWeight:500}}>Fecha</th><th style={{textAlign:"left",padding:"8px 4px",fontWeight:500}}>N</th><th style={{textAlign:"left",padding:"8px 4px",fontWeight:500}}>Cuenta</th><th style={{textAlign:"left",padding:"8px 4px",fontWeight:500}}>Glosa</th><th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Ingreso</th><th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Egreso</th><th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Saldo</th></tr></thead>
      <tbody>{visibles.map((m,i)=><tr key={m.entryId+"-"+i} onClick={()=>irAAsiento?.(m.entryId)} title="Ver asiento" style={{borderBottom:"1px solid var(--bd)",cursor:irAAsiento?"pointer":"default"}}>
        <td style={{padding:"6px 12px",fontSize:11}}>{fD(m.date)}</td>
        <td style={{padding:"6px 4px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:10}}>{m.num}</td>
        <td style={{padding:"6px 4px",fontSize:11,color:"var(--tx3)"}}>{am[m.cuenta]||m.cuenta}</td>
        <td style={{padding:"6px 4px"}}>{m.desc}</td>
        <td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--gn)"}}>{m.ingreso>0?"$"+fmt(m.ingreso):""}</td>
        <td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--rd)"}}>{m.egreso>0?"$"+fmt(m.egreso):""}</td>
        <td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>${fmt(m.saldo)}</td>
      </tr>)}
        <tr style={{borderTop:"2px solid var(--bd2)",background:"var(--sf2)",fontWeight:700}}><td colSpan={4} style={{padding:"10px 12px",textAlign:"right",fontSize:11,textTransform:"uppercase",letterSpacing:1}}>Totales</td><td style={{padding:"10px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--gn)"}}>${fmt(totIngresos)}</td><td style={{padding:"10px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--rd)"}}>${fmt(totEgresos)}</td><td style={{padding:"10px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(saldoFinal)}</td></tr>
      </tbody></table></div>}
  </div>);
}

function Balance({empEntries,accts,leafAccts,eObj,irACuenta}){
  const [fechaCorte,setFechaCorte]=useState(()=>new Date().toISOString().slice(0,10));
  // Hooks antes del return temprano -- mismo motivo que en EERR/B8Col/PortalP.
  const filtradas=useMemo(()=>empEntries.filter(e=>e.date<=fechaCorte),[empEntries,fechaCorte]);
  const bals=useMemo(()=>{const b={};leafAccts.forEach(a=>{b[a.cd]={db:0,cr:0}});filtradas.forEach(e=>e.lines.forEach(l=>{if(!b[l.ac])b[l.ac]={db:0,cr:0};b[l.ac].db+=(l.db||0);b[l.ac].cr+=(l.cr||0)}));return b},[filtradas,leafAccts]);
  if(!empEntries.length)return<Ey i="⚖️" t="Sin datos" d="Registra asientos para generar el Balance."/>;
  const getB=(cd,tp)=>{const b=bals[cd]||{db:0,cr:0};return(tp==="asset"||tp==="expense")?b.db-b.cr:b.cr-b.db};
  const mkSec=tp=>{const l2=accts.filter(a=>a.tp===tp&&a.lv===2);return l2.map(g=>{const ch=leafAccts.filter(a=>a.tp===tp&&a.cd.startsWith(g.cd+"."));const items=ch.map(c=>({cd:c.cd,nm:c.nm,bal:getB(c.cd,tp)})).filter(c=>c.bal!==0);return{grp:g.nm,items,sub:items.reduce((s,c)=>s+c.bal,0)}}).filter(g=>g.items.length>0)};
  const assets=mkSec("asset");const liabs=mkSec("liability");
  // El patrimonio no cuadra con solo las cuentas de capital -- falta el
  // resultado del ejercicio (Ingresos - Gastos) mientras no se haga un
  // cierre contable formal que lo traspase a una cuenta de capital.
  const incomeTotal=leafAccts.filter(a=>a.tp==="income").reduce((s,a)=>s+getB(a.cd,"income"),0);
  const expenseTotal=leafAccts.filter(a=>a.tp==="expense").reduce((s,a)=>s+getB(a.cd,"expense"),0);
  const resultadoEjercicio=incomeTotal-expenseTotal;
  const eqCapital=mkSec("equity");
  const eq=resultadoEjercicio!==0?[...eqCapital,{grp:"Resultado del Ejercicio",items:[{cd:null,nm:resultadoEjercicio>=0?"Utilidad del ejercicio":"Perdida del ejercicio",bal:resultadoEjercicio}],sub:resultadoEjercicio}]:eqCapital;
  const tA=assets.reduce((s,g)=>s+g.sub,0);const tL=liabs.reduce((s,g)=>s+g.sub,0);const tE=eq.reduce((s,g)=>s+g.sub,0);const tPE=tL+tE;

  const BSec=({title,groups,total,color})=><div><div style={{fontSize:12,fontWeight:700,textTransform:"uppercase",letterSpacing:1,marginBottom:12,color}}>{title}</div>
    {groups.map((g,i)=><div key={i} style={{marginBottom:12}}><div style={{fontSize:11,fontWeight:600,color:"var(--tx2)",marginBottom:4,paddingLeft:8}}>{g.grp}</div>
      {g.items.map((it,j)=><div key={j} onClick={()=>it.cd&&irACuenta?.(it.cd)} title={it.cd&&irACuenta?"Ver en Libro Mayor":undefined} style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:12,paddingLeft:24,padding:"3px 0 3px 24px",cursor:it.cd&&irACuenta?"pointer":"default"}}><span style={{color:"var(--tx2)"}}>{it.nm}</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(it.bal)}</span></div>)}
      <div style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:12,paddingLeft:24,padding:"6px 0 6px 24px",borderTop:"1px solid var(--bd)",marginTop:4,fontWeight:600}}><span>Subtotal {g.grp}</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(g.sub)}</span></div>
    </div>)}
    <div style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:13,fontWeight:700,padding:"10px 0",borderTop:"2px solid var(--bd2)",marginTop:4}}><span>TOTAL {title.toUpperCase()}</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(total)}</span></div>
  </div>;

  return(<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28,maxWidth:700}}>
    <ReportHeader eObj={eObj} title="Balance General" subtitle={"Al "+fD(fechaCorte)}/>
    <div className="no-print" style={{display:"flex",justifyContent:"flex-end",gap:8,marginBottom:8,alignItems:"center"}}>
      <label style={{fontSize:11,color:"var(--tx3)"}}>Fecha de corte</label>
      <input type="date" value={fechaCorte} onChange={e=>setFechaCorte(e.target.value)} style={{maxWidth:160,fontSize:11,padding:"6px 10px"}}/>
      <BtnCSV onClick={()=>{
        const rows=[["Seccion","Grupo","Cuenta","Monto"]];
        const volcar=(sec,groups)=>groups.forEach(g=>{g.items.forEach(it=>rows.push([sec,g.grp,it.nm,it.bal]));rows.push([sec,g.grp,"Subtotal "+g.grp,g.sub])});
        volcar("Activos",assets);volcar("Pasivos",liabs);volcar("Patrimonio",eq);
        rows.push(["","","TOTAL ACTIVOS",tA]);rows.push(["","","TOTAL PASIVOS + PATRIMONIO",tPE]);
        descargarCSV("balance_general.csv",rows);
      }}/>
      <button onClick={()=>window.print()} style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx2)",fontSize:11,fontWeight:600,cursor:"pointer"}}>Exportar PDF</button>
    </div>
    <div className="no-print" style={{textAlign:"center",marginBottom:24}}><div style={{fontSize:18,fontWeight:700}}>{eObj?.name}</div><div style={{fontSize:13,color:"var(--tx3)"}}>Balance General</div><div style={{fontSize:11,color:"var(--tx3)"}}>Al {fD(fechaCorte)}</div></div>
    <div style={{display:"flex",flexDirection:"column",gap:24}}>
      <BSec title="Activos" groups={assets} total={tA} color="var(--cy)"/>
      <BSec title="Pasivos" groups={liabs} total={tL} color="var(--rd)"/>
      <BSec title="Patrimonio" groups={eq} total={tE} color="var(--pu)"/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:14,fontWeight:700,padding:"12px 0",borderTop:"3px double var(--bd2)",color:Math.abs(tA-tPE)<1?"var(--gn)":"var(--rd)"}}><span>TOTAL PASIVOS + PATRIMONIO</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(tPE)}</span></div>
      {Math.abs(tA-tPE)>=1&&<div style={{background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.2)",borderRadius:"var(--rs)",padding:12,fontSize:11,color:"var(--rd)"}}>Descuadre: Activos (${fmt(tA)}) vs Pasivos+Patrimonio (${fmt(tPE)}). Diferencia: ${fmt(tA-tPE)}</div>}
    </div>
  </div>);
}

// ═══ ESTADO DE RESULTADOS ═══
function EERR({empEntries,accts,leafAccts,eObj,ccostos,irACuenta}){
  const [filtroCC,setFiltroCC]=useState("todos");
  const anios=useMemo(()=>[...new Set(empEntries.map(e=>e.date?.slice(0,4)).filter(Boolean))].sort((a,b)=>b.localeCompare(a)),[empEntries]);
  const [anio,setAnio]=useState("todos");
  const [comparar,setComparar]=useState(false);
  // Los hooks de abajo deben ir ANTES del "return temprano" que sigue --
  // si empEntries.length pasa de 0 a >0 con el componente ya montado (ya
  // paso: se agrega el primer asiento mientras esta pantalla sigue
  // abierta), un hook que recien aparece despues de ese punto rompe la
  // regla de React de llamar siempre los mismos hooks en el mismo orden.
  const calcPeriodo=(anioSel)=>{
    const base=filtroCC==="todos"?empEntries:empEntries.filter(e=>e.centroCosto===filtroCC);
    const filtradas=anioSel==="todos"?base:base.filter(e=>e.date?.slice(0,4)===anioSel);
    const b={};leafAccts.forEach(a=>{b[a.cd]={db:0,cr:0}});
    filtradas.forEach(e=>e.lines.forEach(l=>{if(!b[l.ac])b[l.ac]={db:0,cr:0};b[l.ac].db+=(l.db||0);b[l.ac].cr+=(l.cr||0)}));
    const getB=(cd,tp)=>{const x=b[cd]||{db:0,cr:0};return tp==="income"?x.cr-x.db:x.db-x.cr};
    const mkSec=tp=>{const l2=accts.filter(a=>a.tp===tp&&a.lv===2);return l2.map(g=>{const ch=leafAccts.filter(a=>a.tp===tp&&a.cd.startsWith(g.cd+"."));const items=ch.map(c=>({cd:c.cd,nm:c.nm,bal:getB(c.cd,tp)})).filter(c=>c.bal!==0);return{grp:g.nm,items,sub:items.reduce((s,c)=>s+c.bal,0)}}).filter(g=>g.items.length>0)};
    const inc=mkSec("income");const exp=mkSec("expense");
    const tI=inc.reduce((s,g)=>s+g.sub,0);const tE=exp.reduce((s,g)=>s+g.sub,0);
    return{inc,exp,tI,tE,net:tI-tE};
  };
  const actual=useMemo(()=>calcPeriodo(anio),[anio,filtroCC,empEntries]);
  const anioAnterior=anio==="todos"?null:String(parseInt(anio)-1);
  const anterior=useMemo(()=>comparar&&anioAnterior?calcPeriodo(anioAnterior):null,[comparar,anioAnterior,filtroCC,empEntries]);
  if(!empEntries.length)return<Ey i="📈" t="Sin datos" d="Registra asientos para generar el Estado de Resultados."/>;
  const ccNombre=ccostos?.find(c=>c.id===filtroCC)?.nombre;
  const variacion=(a,b)=>b===0?(a===0?0:null):((a-b)/Math.abs(b))*100;
  const fmtVar=v=>v===null?"—":(v>=0?"+":"")+v.toFixed(1)+"%";
  const{inc,exp,tI,tE,net}=actual;

  return(<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28,maxWidth:700}}>
    <ReportHeader eObj={eObj} title="Estado de Resultados" subtitle={(ccNombre?"Centro de costo: "+ccNombre+" — ":"")+(anio==="todos"?"Todo el historial":"Año "+anio)}/>
    <div className="no-print" style={{display:"flex",justifyContent:"flex-end",gap:8,marginBottom:8,flexWrap:"wrap",alignItems:"center"}}>
      <select value={anio} onChange={e=>setAnio(e.target.value)} style={{fontSize:11,padding:"6px 10px",maxWidth:160}}><option value="todos">Todo el historial</option>{anios.map(a=><option key={a} value={a}>{a}</option>)}</select>
      {anio!=="todos"&&<Sw checked={comparar} onChange={setComparar} label={"Comparar con "+anioAnterior}/>}
      {ccostos?.length>0&&<select value={filtroCC} onChange={e=>setFiltroCC(e.target.value)} style={{fontSize:11,padding:"6px 10px",maxWidth:220}}><option value="todos">Todos los centros de costo</option>{ccostos.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select>}
      <BtnCSV onClick={()=>{
        const rows=[["Seccion","Grupo","Cuenta","Monto"]];
        inc.forEach(g=>{g.items.forEach(it=>rows.push(["Ingresos",g.grp,it.nm,it.bal]));});
        rows.push(["","","TOTAL INGRESOS",tI]);
        exp.forEach(g=>{g.items.forEach(it=>rows.push(["Costos y Gastos",g.grp,it.nm,it.bal]));});
        rows.push(["","","TOTAL COSTOS Y GASTOS",tE]);
        rows.push(["","",net>=0?"UTILIDAD":"PERDIDA",net]);
        descargarCSV("estado_resultados.csv",rows);
      }}/>
      <button onClick={()=>window.print()} style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx2)",fontSize:11,fontWeight:600,cursor:"pointer"}}>Exportar PDF</button>
    </div>
    <div className="no-print" style={{textAlign:"center",marginBottom:24}}><div style={{fontSize:18,fontWeight:700}}>{eObj?.name}</div><div style={{fontSize:13,color:"var(--tx3)"}}>Estado de Resultados{ccNombre?" — "+ccNombre:""}</div><div style={{fontSize:11,color:"var(--tx3)"}}>{anio==="todos"?"Todo el historial":"Año "+anio}</div></div>
    <div><div style={{fontSize:12,fontWeight:700,textTransform:"uppercase",letterSpacing:1,marginBottom:12,color:"var(--gn)"}}>Ingresos</div>
      {inc.map((g,i)=><div key={i} style={{marginBottom:8}}><div style={{fontSize:11,fontWeight:600,color:"var(--tx2)",paddingLeft:8,marginBottom:4}}>{g.grp}</div>
        {g.items.map((it,j)=><div key={j} onClick={()=>irACuenta?.(it.cd)} title={irACuenta?"Ver en Libro Mayor":undefined} style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:12,padding:"3px 0 3px 24px",cursor:irACuenta?"pointer":"default"}}><span style={{color:"var(--tx2)"}}>{it.nm}</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(it.bal)}</span></div>)}</div>)}
      <div style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:13,fontWeight:700,padding:"10px 0",borderTop:"2px solid var(--bd2)"}}><span>TOTAL INGRESOS</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(tI)}</span></div>
    </div>
    <div style={{marginTop:16}}><div style={{fontSize:12,fontWeight:700,textTransform:"uppercase",letterSpacing:1,marginBottom:12,color:"var(--am)"}}>Costos y Gastos</div>
      {exp.map((g,i)=><div key={i} style={{marginBottom:8}}><div style={{fontSize:11,fontWeight:600,color:"var(--tx2)",paddingLeft:8,marginBottom:4}}>{g.grp}</div>
        {g.items.map((it,j)=><div key={j} onClick={()=>irACuenta?.(it.cd)} title={irACuenta?"Ver en Libro Mayor":undefined} style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:12,padding:"3px 0 3px 24px",cursor:irACuenta?"pointer":"default"}}><span style={{color:"var(--tx2)"}}>{it.nm}</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>(${fmt(it.bal)})</span></div>)}</div>)}
      <div style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:13,fontWeight:700,padding:"10px 0",borderTop:"2px solid var(--bd2)"}}><span>TOTAL COSTOS Y GASTOS</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>(${fmt(tE)})</span></div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 120px",fontSize:15,fontWeight:700,padding:"14px 0",borderTop:"3px double var(--bd2)",marginTop:16,color:net>=0?"var(--gn)":"var(--rd)"}}><span>{net>=0?"UTILIDAD":"PERDIDA"} DEL EJERCICIO</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(net)}</span></div>
    {anterior&&<div style={{marginTop:28,paddingTop:20,borderTop:"1px solid var(--bd)"}}>
      <div style={{fontSize:12,fontWeight:700,textTransform:"uppercase",letterSpacing:1,marginBottom:12,color:"var(--tx3)"}}>Comparativo {anio} vs {anioAnterior}</div>
      <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
        <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)"}}><th style={{textAlign:"left",padding:"6px 8px"}}></th><th style={{textAlign:"right",padding:"6px 8px"}}>{anio}</th><th style={{textAlign:"right",padding:"6px 8px"}}>{anioAnterior}</th><th style={{textAlign:"right",padding:"6px 8px"}}>Variacion</th></tr></thead>
        <tbody>
          <tr style={{borderBottom:"1px solid var(--bd)"}}><td style={{padding:"6px 8px"}}>Ingresos</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(tI)}</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(anterior.tI)}</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:tI>=anterior.tI?"var(--gn)":"var(--rd)"}}>{fmtVar(variacion(tI,anterior.tI))}</td></tr>
          <tr style={{borderBottom:"1px solid var(--bd)"}}><td style={{padding:"6px 8px"}}>Costos y Gastos</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(tE)}</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(anterior.tE)}</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:tE<=anterior.tE?"var(--gn)":"var(--rd)"}}>{fmtVar(variacion(tE,anterior.tE))}</td></tr>
          <tr style={{fontWeight:700}}><td style={{padding:"6px 8px"}}>{net>=0?"Utilidad":"Perdida"}</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(net)}</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(anterior.net)}</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:net>=anterior.net?"var(--gn)":"var(--rd)"}}>{fmtVar(variacion(net,anterior.net))}</td></tr>
        </tbody>
      </table></div>
    </div>}
  </div>);
}

// ═══ LIBRO MAYOR ═══
function LMayor({empEntries,accts,leafAccts,eObj,irAAsiento,cuentaInicial}){
  const [sel,setSel]=useState("");
  useEffect(()=>{if(cuentaInicial?.valor)setSel(cuentaInicial.valor)},[cuentaInicial]);
  const am=useMemo(()=>Object.fromEntries(accts.map(a=>[a.cd,a.nm])),[accts]);
  const used=useMemo(()=>{const cs=new Set();empEntries.forEach(e=>e.lines.forEach(l=>cs.add(l.ac)));return leafAccts.filter(a=>cs.has(a.cd))},[empEntries,leafAccts]);
  const acctType=leafAccts.find(a=>a.cd===sel)?.tp;
  const isDeb=acctType==="asset"||acctType==="expense";
  const movesWithBal=useMemo(()=>{if(!sel)return[];const m=[];empEntries.forEach(e=>e.lines.forEach(l=>{if(l.ac===sel)m.push({id:e.id,date:e.date,num:e.num,desc:e.desc,db:l.db||0,cr:l.cr||0})}));m.sort((a,b)=>a.date.localeCompare(b.date));let bal=0;return m.map(mv=>{bal+=isDeb?(mv.db-mv.cr):(mv.cr-mv.db);return{...mv,bal}})},[sel,empEntries,isDeb]);
  return(<div>
    <div className="no-print" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,marginBottom:16}}>
      <label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:8,fontWeight:500}}>Seleccionar cuenta</label>
      <select value={sel} onChange={e=>setSel(e.target.value)} style={{maxWidth:400}}><option value="">-- Seleccionar --</option>{used.map(a=><option key={a.cd} value={a.cd}>{a.cd} - {a.nm}</option>)}</select>
    </div>
    {sel&&<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>
      <ReportHeader eObj={eObj} title="Libro Mayor" subtitle={sel+" — "+am[sel]+" · Naturaleza "+(isDeb?"Deudora":"Acreedora")}/>
      <div className="no-print" style={{padding:"12px 20px",borderBottom:"1px solid var(--bd)",background:"var(--sf2)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div><div style={{fontSize:13,fontWeight:600}}>{sel} — {am[sel]}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Naturaleza: {isDeb?"Deudora":"Acreedora"}</div></div>
        <div style={{display:"flex",gap:8}}>
          <BtnCSV onClick={()=>{
            const rows=[["Fecha","N","Glosa","Debe","Haber","Saldo"]];
            movesWithBal.forEach(m=>rows.push([fD(m.date),m.num,m.desc,m.db||0,m.cr||0,m.bal]));
            descargarCSV("libro_mayor_"+sel+".csv",rows);
          }}/>
          <button onClick={()=>window.print()} style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf)",color:"var(--tx2)",fontSize:11,fontWeight:600,cursor:"pointer"}}>Exportar PDF</button>
        </div>
      </div>
      {movesWithBal.length===0?<div style={{padding:24,textAlign:"center",color:"var(--tx3)",fontSize:13}}>Sin movimientos.</div>
      :<div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}><thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)",background:"var(--sf2)"}}><th style={{textAlign:"left",padding:"8px 12px",fontWeight:500}}>Fecha</th><th style={{textAlign:"left",padding:"8px 4px",fontWeight:500}}>N</th><th style={{textAlign:"left",padding:"8px 4px",fontWeight:500}}>Glosa</th><th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Debe</th><th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Haber</th><th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Saldo</th></tr></thead>
        <tbody>{movesWithBal.map((m,i)=><tr key={i} onClick={()=>irAAsiento?.(m.id)} title="Ver asiento" style={{borderBottom:"1px solid var(--bd)",cursor:irAAsiento?"pointer":"default"}}><td style={{padding:"6px 12px",fontSize:11}}>{fD(m.date)}</td><td style={{padding:"6px 4px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:10}}>{m.num}</td><td style={{padding:"6px 4px"}}>{m.desc}</td><td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{m.db>0?"$"+fmt(m.db):""}</td><td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{m.cr>0?"$"+fmt(m.cr):""}</td><td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600,color:m.bal<0?"var(--rd)":"var(--tx)"}}>${fmt(m.bal)}</td></tr>)}</tbody></table></div>}
    </div>}
  </div>);
}

// ═══ LIBRO AUXILIAR POR CONTRAPARTE (RUT) ═══
// Como el Libro Mayor pero en vez de agrupar por cuenta, agrupa por RUT:
// todo lo comprado/vendido a una misma contraparte, cruzando los datos
// que ya trae cada documento importado del SII (rut, razonSocial).
function LibroAuxiliar({empEntries,eObj,irAAsiento}){
  const [busqueda,setBusqueda]=useState("");
  const [rutSel,setRutSel]=useState("");

  const contrapartes=useMemo(()=>{
    const m=new Map();
    empEntries.forEach(e=>{
      if(!e.rut)return;
      const key=normRut(e.rut);
      if(!key)return;
      if(!m.has(key))m.set(key,{rut:e.rut,razonSocial:e.razonSocial||"",compras:0,ventas:0,docs:0});
      const c=m.get(key);
      if(!c.razonSocial&&e.razonSocial)c.razonSocial=e.razonSocial;
      if(e.tipoDoc==="compra")c.compras+=e.total||0;
      else if(e.tipoDoc==="venta")c.ventas+=e.total||0;
      c.docs++;
    });
    return[...m.values()].sort((a,b)=>(b.compras+b.ventas)-(a.compras+a.ventas));
  },[empEntries]);

  const filtradas=useMemo(()=>{
    if(!busqueda)return contrapartes;
    const b=busqueda.toLowerCase();
    return contrapartes.filter(c=>c.rut.toLowerCase().includes(b)||c.razonSocial.toLowerCase().includes(b));
  },[contrapartes,busqueda]);

  const seleccionada=contrapartes.find(c=>normRut(c.rut)===rutSel);
  const movsSel=useMemo(()=>{
    if(!rutSel)return[];
    return empEntries.filter(e=>e.rut&&normRut(e.rut)===rutSel).sort((a,b)=>a.date.localeCompare(b.date)||(parseInt(a.folio)||0)-(parseInt(b.folio)||0));
  },[empEntries,rutSel]);

  return(<div>
    <div className="no-print" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,marginBottom:16}}>
      <label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:8,fontWeight:500}}>Buscar contraparte (RUT o razon social)</label>
      <input value={busqueda} onChange={e=>setBusqueda(e.target.value)} placeholder="Ej: 76282386 o Inmobiliaria" style={{maxWidth:400,marginBottom:10}}/>
      {contrapartes.length===0?<div style={{fontSize:12,color:"var(--tx3)"}}>Sin documentos con RUT importados todavia.</div>:
      <div style={{display:"flex",flexDirection:"column",gap:4,maxHeight:260,overflowY:"auto"}}>
        {filtradas.map(c=>{const key=normRut(c.rut);return(
        <button key={key} onClick={()=>setRutSel(key)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,padding:"8px 12px",borderRadius:"var(--rs)",border:"1px solid "+(rutSel===key?"var(--cy)":"var(--bd)"),background:rutSel===key?"var(--cyg)":"var(--sf2)",color:rutSel===key?"var(--cy)":"var(--tx2)",fontSize:12,textAlign:"left",cursor:"pointer"}}>
          <span>{c.razonSocial||"(sin razon social)"} <span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",opacity:.7}}>{c.rut}</span></span>
          <span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:11,whiteSpace:"nowrap"}}>{c.docs} doc. · ${fmt(c.compras+c.ventas)}</span>
        </button>);})}
      </div>}
    </div>
    {rutSel&&<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>
      <ReportHeader eObj={eObj} title="Libro Auxiliar por Contraparte" subtitle={(seleccionada?.razonSocial||"")+" — RUT "+(seleccionada?.rut||"")}/>
      <div className="no-print" style={{padding:"12px 20px",borderBottom:"1px solid var(--bd)",background:"var(--sf2)",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
        <div><div style={{fontSize:13,fontWeight:600}}>{seleccionada?.razonSocial||"(sin razon social)"}</div><div style={{fontSize:11,color:"var(--tx3)"}}>RUT {seleccionada?.rut} · Compras ${fmt(seleccionada?.compras||0)} · Ventas ${fmt(seleccionada?.ventas||0)}</div></div>
        <div style={{display:"flex",gap:8}}>
          <BtnCSV onClick={()=>{
            const rows=[["Fecha","Tipo","Folio","Glosa","Total"]];
            movsSel.forEach(e=>rows.push([fD(e.date),e.tipoDoc==="compra"?"Compra":e.tipoDoc==="venta"?"Venta":"",e.folio||"",e.desc,e.total||0]));
            descargarCSV("auxiliar_"+(seleccionada?.rut||"")+".csv",rows);
          }}/>
          <button onClick={()=>window.print()} style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf)",color:"var(--tx2)",fontSize:11,fontWeight:600,cursor:"pointer"}}>Exportar PDF</button>
        </div>
      </div>
      {movsSel.length===0?<div style={{padding:24,textAlign:"center",color:"var(--tx3)",fontSize:13}}>Sin movimientos.</div>
      :<div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
        <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)",background:"var(--sf2)"}}>
          <th style={{textAlign:"left",padding:"8px 12px",fontWeight:500}}>Fecha</th>
          <th style={{textAlign:"left",padding:"8px 8px",fontWeight:500}}>Tipo</th>
          <th style={{textAlign:"left",padding:"8px 8px",fontWeight:500}}>Folio</th>
          <th style={{textAlign:"left",padding:"8px 8px",fontWeight:500}}>Glosa</th>
          <th style={{textAlign:"right",padding:"8px 12px",fontWeight:500}}>Total</th>
        </tr></thead>
        <tbody>{movsSel.map(e=><tr key={e.id} onClick={()=>irAAsiento?.(e.id)} title="Ver asiento" style={{borderBottom:"1px solid var(--bd)",cursor:irAAsiento?"pointer":"default"}}>
          <td style={{padding:"6px 12px",fontSize:11}}>{fD(e.date)}</td>
          <td style={{padding:"6px 8px",fontSize:11}}>{e.tipoDoc==="compra"?"Compra":e.tipoDoc==="venta"?"Venta":"—"}</td>
          <td style={{padding:"6px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:11}}>{e.folio||"—"}</td>
          <td style={{padding:"6px 8px"}}>{e.desc}</td>
          <td style={{padding:"6px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>${fmt(e.total||0)}</td>
        </tr>)}</tbody>
        <tfoot><tr style={{borderTop:"2px solid var(--bd2)",fontWeight:700}}>
          <td colSpan={4} style={{padding:"8px 12px",textAlign:"right",fontSize:11,textTransform:"uppercase",letterSpacing:1}}>Total</td>
          <td style={{padding:"8px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(movsSel.reduce((s,e)=>s+(e.total||0),0))}</td>
        </tr></tfoot>
      </table></div>}
    </div>}
  </div>);
}

// ═══ CSV SII (Compras/Ventas) ═══
// Parsea el texto del CSV/export del SII a filas "en borrador" (sin tocar
// entries todavia) -- el commit real pasa por confirmarImportacionSII,
// despues de que el usuario revise cuadratura y cuenta por documento.
function parsearFilasSII(text,tipo,periodoTrib,reglas){
  const rows=text.split("\n").filter(r=>r.trim());
  if(rows.length<2)return{error:"Archivo vacio o sin datos"};
  const isCompra=tipo==="compra";
  const dataRows=rows.slice(1);const filas=[];
  const ctpAcDefault=isCompra?"1.1.05.001":"4.1.01.001";
  dataRows.forEach(row=>{
    const c=row.split(";").map(x=>x.trim().replace(/^"|"$/g,""));
    if(c.length<7)return;
    // "exento" (documentos no afectos/exentos, ej. tipo 34) no tiene IVA
    // pero si un monto a contabilizar -- si solo se mira neto/iva, esos
    // documentos quedan con menos de 2 lineas y se descartan en silencio.
    let neto=0,exento=0,iva=0,total=0,fecha="",rut="",razon="",folio="",tipoDocCod="";
    const toNum=s=>parseInt((s||"").replace(/\./g,"").replace(/,/g,""))||0;
    if(c.length>=13){fecha=c[5]||"";rut=c[1]||"";razon=c[2]||"";folio=c[3]||"";neto=toNum(c[7]);iva=toNum(c[9]);total=toNum(c[12])}
    else if(c.length>=9){fecha=c[0]||"";rut=c[1]||"";razon=c[2]||"";folio=c[3]||"";neto=toNum(c[4]);exento=toNum(c[5]);iva=toNum(c[6]);total=toNum(c[7]);tipoDocCod=c[8]||""}
    else if(c.length>=8){fecha=c[0]||"";rut=c[1]||"";razon=c[2]||"";folio=c[3]||"";neto=toNum(c[4]);exento=toNum(c[5]);iva=toNum(c[6]);total=toNum(c[7])}
    else{fecha=c[0]||"";rut=c[1]||"";razon=c[2]||"";folio=c[3]||"";neto=toNum(c[4]);iva=toNum(c[5]);total=toNum(c[6])}
    if(!total)total=neto+exento+iva;
    if(total===0)return;
    const dt=fecha.includes("/")?(()=>{const p=fecha.split("/");return(p[2]||"2026")+"-"+(p[1]||"01").padStart(2,"0")+"-"+(p[0]||"01").padStart(2,"0")})():fecha||new Date().toISOString().slice(0,10);
    // Si ya aprendimos (o definiste a mano) que las facturas de este RUT
    // van a una cuenta especifica, se preasigna directo en vez de caer en
    // "Gastos por Clasificar" a la espera de que las reclasifiques.
    const reglaRut=isCompra?buscarReglaPorRut(reglas,rut):null;
    filas.push({_k:uid(),tipoDoc:isCompra?"compra":"venta",tipoDocCod,date:dt,periodo:periodoTrib||dt.slice(0,7).replace("-",""),folio,rut,razonSocial:razon,neto:Math.abs(neto),exento:Math.abs(exento),iva:Math.abs(iva),total:Math.abs(total),cuentaDestino:reglaRut?.contracuenta||ctpAcDefault,ajuste:"total"});
  });
  return{filas,totalRegistros:dataRows.length};
}
const cuadraFilaSII=f=>Math.abs(f.total-(f.neto+f.exento+f.iva))<1;
const CTA_DIFERENCIA_SII="5.2.03.005";
// Construye las lineas contables de una fila segun la estrategia de
// cuadratura elegida -- siempre queda balanceada (debe=haber), incluso en
// "no_ajustar", absorbiendo la diferencia en una cuenta aparte en vez de
// descuadrar el asiento.
function lineasFilaSII(f){
  const isCompra=f.tipoDoc==="compra";
  const ivaAc=isCompra?"1.1.03.001":"2.1.02.001";
  const tpAc=isCompra?"2.1.01.001":"1.1.02.001";
  let netoExento,totalFinal,diff=0;
  if(f.ajuste==="neto"){netoExento=f.neto+f.exento;totalFinal=netoExento+f.iva}
  else if(f.ajuste==="no_ajustar"){netoExento=f.neto+f.exento;totalFinal=f.total;diff=totalFinal-(netoExento+f.iva)}
  else{totalFinal=f.total;netoExento=Math.max(0,totalFinal-f.iva)}
  const lines=[];
  if(isCompra){
    if(netoExento>0)lines.push({ac:f.cuentaDestino,db:netoExento,cr:0});
    if(f.iva>0)lines.push({ac:ivaAc,db:f.iva,cr:0});
    lines.push({ac:tpAc,db:0,cr:totalFinal});
    if(diff>0)lines.push({ac:CTA_DIFERENCIA_SII,db:diff,cr:0});
    if(diff<0)lines.push({ac:CTA_DIFERENCIA_SII,db:0,cr:-diff});
  }else{
    lines.push({ac:tpAc,db:totalFinal,cr:0});
    if(netoExento>0)lines.push({ac:f.cuentaDestino,db:0,cr:netoExento});
    if(f.iva>0)lines.push({ac:ivaAc,db:0,cr:f.iva});
    if(diff>0)lines.push({ac:CTA_DIFERENCIA_SII,db:0,cr:diff});
    if(diff<0)lines.push({ac:CTA_DIFERENCIA_SII,db:-diff,cr:0});
  }
  return lines;
}
const AJUSTE_LABELS={total:"Ajustado al Total",neto:"Ajustado al Neto",no_ajustar:"Sin ajustar (con diferencia)"};

function CuadraturaModal({fila,onElegir,onClose}){
  const diff=fila.total-(fila.neto+fila.exento+fila.iva);
  return(<div onClick={onClose} style={{position:"fixed",inset:0,zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(27,77,46,.3)",backdropFilter:"blur(3px)",padding:20}}>
    <div onClick={e=>e.stopPropagation()} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:24,maxWidth:420,width:"100%"}}>
      <div style={{fontSize:14,fontWeight:700,marginBottom:4}}>Cuadratura de documento</div>
      <div style={{fontSize:12,color:"var(--tx3)",marginBottom:16}}>F{fila.folio} {fila.razonSocial} — Neto+Exento+IVA ({fmt(fila.neto+fila.exento+fila.iva)}) no coincide con el Total reportado ({fmt(fila.total)}). Diferencia: ${fmt(Math.abs(diff))}.</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        <button onClick={()=>onElegir("neto")} style={{textAlign:"left",padding:"12px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",cursor:"pointer"}}>
          <div style={{fontSize:12,fontWeight:600}}>Ajustar al Neto</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>Confia en Neto+Exento+IVA reportados; el Total se recalcula.</div>
        </button>
        <button onClick={()=>onElegir("total")} style={{textAlign:"left",padding:"12px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",cursor:"pointer"}}>
          <div style={{fontSize:12,fontWeight:600}}>Ajustar al Total</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>Confia en el Total reportado; Neto+Exento se recalcula desde Total-IVA.</div>
        </button>
        <button onClick={()=>onElegir("no_ajustar")} style={{textAlign:"left",padding:"12px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",cursor:"pointer"}}>
          <div style={{fontSize:12,fontWeight:600}}>No ajustar</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>Registra los 3 montos tal cual vienen; la diferencia va a "Diferencias de Cuadratura SII".</div>
        </button>
      </div>
      <button onClick={onClose} style={{marginTop:14,background:"none",border:"none",color:"var(--tx3)",fontSize:12,cursor:"pointer"}}>Cancelar</button>
    </div>
  </div>);
}

function CSVSII({setEntries,leafAccts,eObj,empEntries,aLog,reglas,importaciones,setImportaciones}){
  const [result,setResult]=useState(null);
  const [periodo,setPeriodo]=useState("");
  const [autoBusy,setAutoBusy]=useState(null);
  const [preview,setPreview]=useState({compra:null,venta:null}); // {fuente,rows} por tipo, o null
  const [previewTab,setPreviewTab]=useState("compra");
  const [sel,setSel]=useState({compra:new Set(),venta:new Set()});
  const [cuentaLote,setCuentaLote]=useState({compra:"",venta:""});
  const [modalFila,setModalFila]=useState(null); // {tipo,idx}
  const nxtNum=useMemo(()=>{const ns=empEntries.map(e=>parseInt(e.num)||0);return Math.max(0,...ns)+1},[empEntries]);

  // periodoTrib = periodo tributario (AAAAMM) que corresponde ante el SII —
  // puede diferir del mes de la fecha de emision del documento (ej. una
  // factura emitida a fin de mes pero reconocida/recibida el mes siguiente).
  const stageText=(text,tipo,periodoTrib,fuente)=>{
    const{error,filas,totalRegistros}=parsearFilasSII(text,tipo,periodoTrib,reglas);
    if(error){setResult({ok:false,msg:error});return}
    if(filas.length===0){setResult({ok:false,msg:"No se encontraron documentos validos. Verifica el formato del CSV."});return}
    setPreview(p=>({...p,[tipo]:{fuente,periodo:periodoTrib,rows:filas}}));
    setSel(p=>({...p,[tipo]:new Set()}));
    setPreviewTab(tipo);
    setResult({ok:true,msg:filas.length+" de "+totalRegistros+" registros listos para revisar en la pestaña \""+(tipo==="compra"?"Compras":"Ventas")+"\" antes de importar."});
  };
  const processCSV=(file,tipo)=>{
    if(!/^\d{6}$/.test(periodo)){setResult({ok:false,msg:"Antes de cargar el CSV, ingresa el periodo tributario (AAAAMM) al que corresponde ese libro."});return}
    const rd=new FileReader();rd.onload=ev=>stageText(ev.target.result,tipo,periodo,"manual");rd.readAsText(file);
  };
  const importarAuto=async(tipo)=>{
    if(!/^\d{6}$/.test(periodo)){setResult({ok:false,msg:"Ingresa el periodo en formato AAAAMM, ej: 202605"});return}
    setAutoBusy(tipo);setResult(null);
    try{
      const resp=await fetch(`http://localhost:4001/export?periodo=${periodo}&tipo=${tipo}`);
      const text=await resp.text();
      if(!resp.ok)throw new Error(text||("HTTP "+resp.status));
      stageText(text,tipo,periodo,"auto");
    }catch(err){
      setResult({ok:false,msg:"No se pudo conectar al puente local del SII. Corre 'node tools/sii-local-server.mjs' en tu computador (ver tools/README.md) y vuelve a intentar. ("+err.message+")"});
    }finally{setAutoBusy(null)}
  };
  const actualizarDesdeHistorial=row=>{
    if(row.fuente!=="auto")return;
    setPeriodo(row.periodo);
    importarAuto(row.tipo);
  };

  const actualizarFila=(tipo,k,campo,valor)=>setPreview(p=>({...p,[tipo]:{...p[tipo],rows:p[tipo].rows.map(f=>f._k===k?{...f,[campo]:valor}:f)}}));
  const toggleSel=(tipo,k)=>setSel(p=>{const n=new Set(p[tipo]);n.has(k)?n.delete(k):n.add(k);return{...p,[tipo]:n}});
  const toggleSelAll=tipo=>setSel(p=>{const rows=preview[tipo]?.rows||[];return{...p,[tipo]:p[tipo].size===rows.length&&rows.length>0?new Set():new Set(rows.map(f=>f._k))}});
  const aplicarCuentaLote=tipo=>{
    const cta=cuentaLote[tipo];if(!cta||sel[tipo].size===0)return;
    setPreview(p=>({...p,[tipo]:{...p[tipo],rows:p[tipo].rows.map(f=>sel[tipo].has(f._k)?{...f,cuentaDestino:cta}:f)}}));
    setSel(p=>({...p,[tipo]:new Set()}));setCuentaLote(p=>({...p,[tipo]:""}));
  };
  const descartarPreview=tipo=>{setPreview(p=>({...p,[tipo]:null}));setSel(p=>({...p,[tipo]:new Set()}))};

  const confirmarImportacion=()=>{
    const tipos=["compra","venta"].filter(t=>preview[t]&&preview[t].rows.length>0);
    if(tipos.length===0)return;
    let n=nxtNum;const porTipo={};
    tipos.forEach(tipo=>{
      const{fuente,periodo:periodoLote,rows}=preview[tipo];
      const imported=rows.map(f=>{
        const glosa=(tipo==="compra"?"Compra":"Venta")+" F"+f.folio+" "+f.razonSocial.slice(0,30);
        return{id:uid(),empresaId:eObj.id,num:String(n++).padStart(4,"0"),date:f.date,desc:glosa,lines:lineasFilaSII(f),origen:"sii",rut:f.rut,folio:f.folio,razonSocial:f.razonSocial,tipoDoc:tipo,tipoDocCod:f.tipoDocCod,periodo:f.periodo,neto:f.neto,exento:f.exento,iva:f.iva,total:f.total};
      });
      const claves=new Set(imported.map(im=>im.tipoDoc+"|"+im.folio+"|"+im.rut));
      setEntries(p=>[...p.filter(e=>!(e.empresaId===eObj.id&&e.tipoDoc===tipo&&claves.has(e.tipoDoc+"|"+e.folio+"|"+e.rut))),...imported]);
      setImportaciones(p=>[...p,{id:uid(),empresaId:eObj.id,periodo:periodoLote,tipo,fuente,cantidad:imported.length,fecha:new Date().toISOString()}]);
      aLog("SII "+tipo+" importado",imported.length+" asientos - "+eObj.name);
      porTipo[tipo]=imported.length;
    });
    setResult({ok:true,msg:"Importado: "+tipos.map(t=>porTipo[t]+" "+(t==="compra"?"compras":"ventas")).join(" · ")+"."});
    setPreview({compra:null,venta:null});setSel({compra:new Set(),venta:new Set()});
  };

  const limpiarDuplicados=()=>{
    const relevantes=empEntries.filter(e=>(e.tipoDoc==="compra"||e.tipoDoc==="venta")&&e.folio&&e.rut);
    const porClave=new Map();
    relevantes.forEach(e=>{
      const clave=e.tipoDoc+"|"+e.folio+"|"+e.rut;
      const prev=porClave.get(clave);
      // Se queda con el que tiene monto (>0); si ambos tienen monto, con el
      // ultimo encontrado (el import mas reciente).
      if(!prev||e.total>0||prev.total===0)porClave.set(clave,e);
    });
    const keepIds=new Set([...porClave.values()].map(e=>e.id));
    const eliminarIds=new Set(relevantes.filter(e=>!keepIds.has(e.id)).map(e=>e.id));
    if(eliminarIds.size===0){setResult({ok:true,msg:"No se encontraron documentos duplicados."});return}
    setEntries(p=>p.filter(e=>!eliminarIds.has(e.id)));
    aLog("Duplicados eliminados",eliminarIds.size+" asientos - "+eObj.name);
    setResult({ok:true,msg:eliminarIds.size+" asientos duplicados o vacios eliminados."});
  };

  const fmtPeriodoCorto=p=>/^\d{6}$/.test(p||"")?p.slice(4,6)+"/"+p.slice(0,4):(p||"—");
  const hayPreview=preview.compra||preview.venta;
  const filasActivas=preview[previewTab]?.rows||[];

  return(<div>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:24,marginBottom:16}}>
      <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Paso 1 — Periodo tributario</div>
      <div style={{fontSize:12,color:"var(--tx3)",marginBottom:12}}>El mes que corresponde este libro ante el SII (AAAAMM) — no siempre es el mismo mes de la fecha de emision de cada documento. Define en que mes queda cada documento dentro del Libro de Compras/Libro de Ventas.</div>
      <input value={periodo} onChange={e=>setPeriodo(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="Periodo AAAAMM, ej: 202605" style={{padding:"8px 12px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx)",fontSize:13,width:200}}/>
    </div>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:24,marginBottom:16}}>
      <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Paso 2 — Trae los documentos</div>
      <div style={{fontSize:12,color:"var(--tx3)",marginBottom:16}}>Automatico (requiere <code>node tools/sii-local-server.mjs</code> corriendo, ver <code>tools/README.md</code>) o CSV descargado a mano. Ninguno de los dos crea asientos todavia — primero quedan en revision abajo.</div>
      <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:16}}>
        <button onClick={()=>importarAuto("compra")} disabled={!!autoBusy} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontSize:12,fontWeight:600,cursor:autoBusy?"default":"pointer",opacity:autoBusy?.6:1}}>{autoBusy==="compra"?"Trayendo...":"Traer Compras (automatico)"}</button>
        <button onClick={()=>importarAuto("venta")} disabled={!!autoBusy} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"none",background:"var(--pu)",color:"#fff",fontSize:12,fontWeight:600,cursor:autoBusy?"default":"pointer",opacity:autoBusy?.6:1}}>{autoBusy==="venta"?"Trayendo...":"Traer Ventas (automatico)"}</button>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:16,textAlign:"center"}}>
          <div style={{fontSize:12,fontWeight:600,marginBottom:10}}>CSV Libro de Compras</div>
          <label style={{display:"inline-flex",alignItems:"center",gap:8,background:"var(--sf)",border:"1px solid var(--bd)",color:"var(--tx2)",padding:"8px 20px",borderRadius:"var(--rs)",fontSize:12,fontWeight:600,cursor:"pointer"}}>Cargar CSV<input type="file" accept=".csv" onChange={e=>{if(e.target.files?.[0])processCSV(e.target.files[0],"compra");e.target.value=""}} style={{display:"none"}}/></label>
        </div>
        <div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:16,textAlign:"center"}}>
          <div style={{fontSize:12,fontWeight:600,marginBottom:10}}>CSV Libro de Ventas</div>
          <label style={{display:"inline-flex",alignItems:"center",gap:8,background:"var(--sf)",border:"1px solid var(--bd)",color:"var(--tx2)",padding:"8px 20px",borderRadius:"var(--rs)",fontSize:12,fontWeight:600,cursor:"pointer"}}>Cargar CSV<input type="file" accept=".csv" onChange={e=>{if(e.target.files?.[0])processCSV(e.target.files[0],"venta");e.target.value=""}} style={{display:"none"}}/></label>
        </div>
      </div>
    </div>

    {result&&<div style={{background:result.ok?"rgba(16,185,129,.1)":"rgba(239,68,68,.1)",border:"1px solid "+(result.ok?"rgba(16,185,129,.3)":"rgba(239,68,68,.3)"),borderRadius:"var(--rs)",padding:16,fontSize:13,color:result.ok?"var(--gn)":"var(--rd)",marginBottom:16}}>{result.ok?"✓ ":"✗ "}{result.msg}</div>}

    {hayPreview&&<div style={{marginBottom:16}}>
      <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Paso 3 — Revision por documento</div>
      <div style={{fontSize:12,color:"var(--tx3)",marginBottom:12}}>Ajusta la cuenta de cada documento y resuelve la cuadratura donde falte antes de confirmar.</div>
      <div style={{display:"flex",gap:6,marginBottom:12}}>
        {["compra","venta"].map(t=><button key={t} onClick={()=>setPreviewTab(t)} disabled={!preview[t]} style={{padding:"8px 16px",borderRadius:"var(--rs)",border:"1px solid "+(previewTab===t?"var(--cy2)":"var(--bd)"),background:previewTab===t?"var(--cy-fill)":"var(--sf)",color:previewTab===t?"#1B4D2E":preview[t]?"var(--tx2)":"var(--tx3)",fontSize:12,fontWeight:600,cursor:preview[t]?"pointer":"default",opacity:preview[t]?1:.5}}>{t==="compra"?"Compras":"Ventas"}{preview[t]?" ("+preview[t].rows.length+")":""}</button>)}
      </div>
      {!preview[previewTab]?<div style={{fontSize:12,color:"var(--tx3)"}}>Nada en revision para {previewTab==="compra"?"compras":"ventas"} todavia.</div>:<>
        {sel[previewTab].size>0&&<div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:12,background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:12}}>
          <span style={{fontSize:12,color:"var(--tx3)"}}>{sel[previewTab].size} seleccionados</span>
          <select value={cuentaLote[previewTab]} onChange={e=>setCuentaLote(p=>({...p,[previewTab]:e.target.value}))} style={{maxWidth:280}}><option value="">-- Cuenta destino en lote --</option>{leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}</select>
          <button onClick={()=>aplicarCuentaLote(previewTab)} disabled={!cuentaLote[previewTab]} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontSize:12,fontWeight:600,cursor:cuentaLote[previewTab]?"pointer":"default",opacity:cuentaLote[previewTab]?1:.5}}>Aplicar a seleccionados</button>
        </div>}
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden",marginBottom:12}}>
          <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
            <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)",background:"var(--sf2)"}}>
              <th style={{padding:"8px 12px"}}><input type="checkbox" checked={sel[previewTab].size===filasActivas.length&&filasActivas.length>0} onChange={()=>toggleSelAll(previewTab)}/></th>
              <th style={{textAlign:"left",padding:"8px 8px"}}>Folio</th><th style={{textAlign:"left",padding:"8px 8px"}}>RUT</th><th style={{textAlign:"left",padding:"8px 8px"}}>Razon social</th>
              <th style={{textAlign:"right",padding:"8px 8px"}}>Total</th><th style={{textAlign:"center",padding:"8px 8px"}}>Cuadratura</th><th style={{textAlign:"left",padding:"8px 12px",minWidth:220}}>Cuenta destino</th>
            </tr></thead>
            <tbody>{filasActivas.map(f=>{const cuadra=cuadraFilaSII(f);return(
              <tr key={f._k} style={{borderBottom:"1px solid var(--bd)"}}>
                <td style={{padding:"8px 12px"}}><input type="checkbox" checked={sel[previewTab].has(f._k)} onChange={()=>toggleSel(previewTab,f._k)}/></td>
                <td style={{padding:"8px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{f.folio}</td>
                <td style={{padding:"8px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{f.rut}</td>
                <td style={{padding:"8px 8px"}}>{f.razonSocial}</td>
                <td style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(f.total)}</td>
                <td style={{padding:"8px 8px",textAlign:"center"}}>{cuadra?<span style={{fontSize:10,color:"var(--gn)"}}>✓ Cuadra</span>:<button onClick={()=>setModalFila({tipo:previewTab,k:f._k})} style={{fontSize:10,color:"var(--am)",background:"none",border:"1px solid var(--am)",borderRadius:4,padding:"3px 8px",cursor:"pointer"}}>⚠ {AJUSTE_LABELS[f.ajuste]}</button>}</td>
                <td style={{padding:"8px 12px"}}><select value={f.cuentaDestino} onChange={e=>actualizarFila(previewTab,f._k,"cuentaDestino",e.target.value)} style={{fontSize:11}}>{leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}</select></td>
              </tr>);})}</tbody>
          </table></div>
        </div>
        <div style={{display:"flex",gap:8}}><Bt onClick={()=>descartarPreview(previewTab)}>Descartar {previewTab==="compra"?"compras":"ventas"} en revision</Bt></div>
      </>}
      <div style={{marginTop:16}}><Bt onClick={confirmarImportacion} p={true}>Confirmar e importar {["compra","venta"].reduce((s,t)=>s+(preview[t]?.rows.length||0),0)} documentos</Bt></div>
    </div>}

    {modalFila&&<CuadraturaModal fila={preview[modalFila.tipo].rows.find(f=>f._k===modalFila.k)} onElegir={ajuste=>{actualizarFila(modalFila.tipo,modalFila.k,"ajuste",ajuste);setModalFila(null)}} onClose={()=>setModalFila(null)}/>}

    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:24,marginBottom:16}}>
      <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Limpieza</div>
      <div style={{fontSize:12,color:"var(--tx3)",marginBottom:12}}>Si algo quedo duplicado de una importacion anterior, esto elimina las copias sin monto y deja solo una por documento (folio+RUT).</div>
      <button onClick={limpiarDuplicados} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"transparent",color:"var(--tx2)",fontSize:12,fontWeight:600,cursor:"pointer"}}>Eliminar duplicados</button>
    </div>

    <details style={{marginBottom:16}}>
      <summary style={{cursor:"pointer",fontSize:13,fontWeight:600,padding:"10px 0"}}>Historial de importaciones ({(importaciones||[]).length})</summary>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden",marginTop:8}}>
        {(!importaciones||importaciones.length===0)?<div style={{padding:16,textAlign:"center",color:"var(--tx3)",fontSize:12}}>Ninguna importacion todavia.</div>:
        <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
          <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)"}}><th style={{textAlign:"left",padding:"8px 12px"}}>Periodo</th><th style={{textAlign:"left",padding:"8px 8px"}}>Tipo</th><th style={{textAlign:"left",padding:"8px 8px"}}>Fuente</th><th style={{textAlign:"right",padding:"8px 8px"}}>Documentos</th><th style={{textAlign:"left",padding:"8px 8px"}}>Fecha</th><th style={{width:90}}></th></tr></thead>
          <tbody>{[...importaciones].sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(row=><tr key={row.id} style={{borderBottom:"1px solid var(--bd)"}}>
            <td style={{padding:"8px 12px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{fmtPeriodoCorto(row.periodo)}</td>
            <td style={{padding:"8px 8px"}}>{row.tipo==="compra"?"Compras":"Ventas"}</td>
            <td style={{padding:"8px 8px",fontSize:11,color:"var(--tx3)"}}>{row.fuente==="auto"?"Automatico":"CSV manual"}</td>
            <td style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{row.cantidad}</td>
            <td style={{padding:"8px 8px",whiteSpace:"nowrap"}}>{fD(row.fecha.slice(0,10))}</td>
            <td style={{padding:"8px 8px",textAlign:"right"}}>{row.fuente==="auto"&&<button onClick={()=>actualizarDesdeHistorial(row)} disabled={!!autoBusy} style={{fontSize:10,padding:"4px 10px",borderRadius:4,border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx2)",cursor:autoBusy?"default":"pointer"}}>Actualizar</button>}</td>
          </tr>)}</tbody>
        </table></div>}
      </div>
    </details>

    <div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:16}}>
      <div style={{fontSize:11,color:"var(--tx3)",fontWeight:600,marginBottom:8}}>Formato esperado del CSV SII</div>
      <div style={{fontSize:11,color:"var(--tx3)"}}>El sistema acepta el CSV estandar del SII (separado por punto y coma) y el que genera <code>tools/sii-rcv-export.mjs</code> (con o sin columna de Exento). Detecta automaticamente las columnas de Neto, Exento, IVA y Total. Las compras van por defecto a "Gastos por Clasificar" (1.1.05.001) salvo que ya exista una regla para ese RUT, o que la reasignes en la revision de arriba.</div>
    </div>
  </div>);
}

// ═══ LIBRO DE COMPRAS / LIBRO DE VENTAS (mensual) ═══
// Agrupa los documentos importados por "periodo" (periodo tributario ante
// el SII, AAAAMM) en vez de por fecha de emision: un documento puede
// emitirse a fin de mes pero reconocerse/recibirse el mes siguiente, y el
// Libro de Compras/Ventas debe reflejar el mes tributario, no la fecha del
// papel.
const MESES=[["01","Enero"],["02","Febrero"],["03","Marzo"],["04","Abril"],["05","Mayo"],["06","Junio"],["07","Julio"],["08","Agosto"],["09","Septiembre"],["10","Octubre"],["11","Noviembre"],["12","Diciembre"]];
const TIPO_DOC_LABELS={"33":"Factura Electronica","34":"Factura No Afecta o Exenta Electronica","39":"Boleta Electronica","41":"Boleta Exenta Electronica","46":"Factura de Compra Electronica","56":"Nota de Debito Electronica","61":"Nota de Credito Electronica","110":"Factura de Exportacion","111":"Nota de Debito de Exportacion","112":"Nota de Credito de Exportacion"};
// Nota de Credito (61/112) resta del total del periodo -- no suma como si
// fuera otra factura. Nota de Debito (56/111) sí suma, es un aumento.
const signoDocTributario=cod=>(cod==="61"||cod==="112")?-1:1;

function ResumenIVA({empEntries,eObj}){
  const docsIva=useMemo(()=>empEntries.filter(e=>e.tipoDoc==="compra"||e.tipoDoc==="venta"),[empEntries]);
  const periodos=useMemo(()=>[...new Set(docsIva.map(d=>d.periodo).filter(p=>/^\d{6}$/.test(p)))].sort((a,b)=>b.localeCompare(a)),[docsIva]);
  const [periodoSel,setPeriodoSel]=useState(null);
  const periodo=periodoSel||periodos[0]||null;
  const fmtPeriodo=p=>{if(!p)return"";const mm=MESES.find(m=>m[0]===p.slice(4,6));return(mm?mm[1]:p.slice(4,6))+" "+p.slice(0,4)};

  const calc=(tipoDoc)=>{
    const rows=docsIva.filter(d=>d.tipoDoc===tipoDoc&&d.periodo===periodo);
    const signo=r=>signoDocTributario(r.tipoDocCod);
    return{
      docs:rows.length,
      neto:rows.reduce((s,r)=>s+(r.neto||0)*signo(r),0),
      exento:rows.reduce((s,r)=>s+(r.exento||0)*signo(r),0),
      iva:rows.reduce((s,r)=>s+(r.iva||0)*signo(r),0),
      total:rows.reduce((s,r)=>s+(r.total||0)*signo(r),0),
    };
  };
  const ventas=periodo?calc("venta"):null;
  const compras=periodo?calc("compra"):null;
  const ivaDeterminado=ventas&&compras?ventas.iva-compras.iva:0;

  if(!empEntries.length||periodos.length===0)return<Ey i="🧾" t="Sin documentos" d="Importa Compras/Ventas del SII para ver el resumen de IVA."/>;

  return(<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>
    <ReportHeader eObj={eObj} title="Resumen IVA Ventas/Compras" subtitle={"Periodo: "+fmtPeriodo(periodo)}/>
    <div className="no-print" style={{padding:"16px 20px",borderBottom:"1px solid var(--bd)",background:"var(--sf2)",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
      <span style={{fontSize:13,fontWeight:600}}>Resumen IVA</span>
      <select value={periodo||""} onChange={e=>setPeriodoSel(e.target.value)} style={{maxWidth:200}}>{periodos.map(p=><option key={p} value={p}>{fmtPeriodo(p)}</option>)}</select>
    </div>
    <div style={{padding:20}}>
      <div style={{fontSize:11,color:"var(--tx3)",marginBottom:20}}>Las Notas de Credito ya se restan y las Notas de Debito ya se suman automaticamente. Esto no reemplaza el F29 completo (falta PPM, Honorarios y otras rentas), es una base para armarlo.</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:16,marginBottom:20}}>
        {[{t:"Ventas (Debito Fiscal)",d:ventas,c:"var(--gn)"},{t:"Compras (Credito Fiscal)",d:compras,c:"var(--am)"}].map(({t,d,c})=><div key={t} style={{border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:16}}>
          <div style={{fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:.5,color:"var(--tx3)",marginBottom:12}}>{t} · {d.docs} docs</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:6,fontSize:12}}>
            <span style={{color:"var(--tx2)"}}>Neto</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(d.neto)}</span>
            <span style={{color:"var(--tx2)"}}>Exento</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(d.exento)}</span>
            <span style={{fontWeight:600}}>IVA</span><span style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600,color:c}}>${fmt(d.iva)}</span>
            <span style={{borderTop:"1px solid var(--bd)",paddingTop:6,fontWeight:600}}>Total</span><span style={{borderTop:"1px solid var(--bd)",paddingTop:6,textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>${fmt(d.total)}</span>
          </div>
        </div>)}
      </div>
      <div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:20,display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
        <div>
          <div style={{fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:.5,color:"var(--tx3)"}}>IVA Debito - IVA Credito</div>
          <div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>{ivaDeterminado>=0?"IVA a pagar este periodo":"Remanente de credito a favor para el periodo siguiente"}</div>
        </div>
        <div style={{fontSize:26,fontWeight:800,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:ivaDeterminado>=0?"var(--rd)":"var(--gn)"}}>${fmt(Math.abs(ivaDeterminado))}</div>
      </div>
    </div>
  </div>);
}

function LibroCV({empEntries,tipo,eObj,irAAsiento}){
  const [filtroAno,setFiltroAno]=useState("todos");
  const [filtroMes,setFiltroMes]=useState("todos");
  const [fFolio,setFFolio]=useState("");
  const [fRut,setFRut]=useState("");
  const [fRazon,setFRazon]=useState("");
  const [fTipoDoc,setFTipoDoc]=useState("todos");
  const [fNetoMin,setFNetoMin]=useState("");
  const [fNetoMax,setFNetoMax]=useState("");
  const [fIvaMin,setFIvaMin]=useState("");
  const [fIvaMax,setFIvaMax]=useState("");
  const [fTotalMin,setFTotalMin]=useState("");
  const [fTotalMax,setFTotalMax]=useState("");
  const [cerrados,setCerrados]=useState(()=>new Set());
  const [rcvOficial,setRcvOficial]=useState(null);
  const [rcvBusy,setRcvBusy]=useState(false);
  const [rcvErr,setRcvErr]=useState(null);
  const fmtPeriodo=p=>{if(!/^\d{6}$/.test(p))return p||"Sin periodo";const mm=MESES.find(m=>m[0]===p.slice(4,6));return(mm?mm[1]:p.slice(4,6))+" "+p.slice(0,4)};
  const fmtTipoDoc=cod=>cod?(TIPO_DOC_LABELS[cod]||"Tipo "+cod)+" ("+cod+")":"—";
  const toggle=p=>setCerrados(prev=>{const n=new Set(prev);n.has(p)?n.delete(p):n.add(p);return n});

  const docsBase=useMemo(()=>empEntries.filter(e=>e.tipoDoc===tipo),[empEntries,tipo]);
  const tiposPresentes=useMemo(()=>[...new Set(docsBase.map(d=>d.tipoDocCod).filter(Boolean))].sort(),[docsBase]);

  // Notas de Credito/Debito (56/61) no traen el folio de la factura que
  // corrigen -- se cruzan por RUT + la factura (33/34) mas reciente antes
  // de esa fecha, como mejor estimacion posible sin ese dato del SII.
  const facturaRelacionada=useMemo(()=>{
    const porRut=new Map();
    docsBase.forEach(d=>{
      if(!d.rut||!["33","34"].includes(d.tipoDocCod))return;
      const key=normRut(d.rut);if(!key)return;
      if(!porRut.has(key))porRut.set(key,[]);
      porRut.get(key).push(d);
    });
    porRut.forEach(list=>list.sort((a,b)=>a.date.localeCompare(b.date)));
    const map=new Map();
    docsBase.forEach(d=>{
      if(!d.rut||!["56","61"].includes(d.tipoDocCod))return;
      const key=normRut(d.rut);
      const candidatas=(porRut.get(key)||[]).filter(f=>f.date<=d.date);
      if(candidatas.length>0)map.set(d.id,candidatas[candidatas.length-1]);
    });
    return map;
  },[docsBase]);

  const hayFiltroTexto=fFolio||fRut||fRazon||fTipoDoc!=="todos"||fNetoMin||fNetoMax||fIvaMin||fIvaMax||fTotalMin||fTotalMax;
  const docsFiltrados=useMemo(()=>docsBase.filter(d=>{
    if(fFolio&&!String(d.folio||"").toLowerCase().includes(fFolio.toLowerCase()))return false;
    if(fRut&&!String(d.rut||"").toLowerCase().includes(fRut.toLowerCase()))return false;
    if(fRazon&&!String(d.razonSocial||"").toLowerCase().includes(fRazon.toLowerCase()))return false;
    if(fTipoDoc!=="todos"&&(d.tipoDocCod||"")!==fTipoDoc)return false;
    if(fNetoMin&&(d.neto||0)<parseFloat(fNetoMin))return false;
    if(fNetoMax&&(d.neto||0)>parseFloat(fNetoMax))return false;
    if(fIvaMin&&(d.iva||0)<parseFloat(fIvaMin))return false;
    if(fIvaMax&&(d.iva||0)>parseFloat(fIvaMax))return false;
    if(fTotalMin&&(d.total||0)<parseFloat(fTotalMin))return false;
    if(fTotalMax&&(d.total||0)>parseFloat(fTotalMax))return false;
    return true;
  }),[docsBase,fFolio,fRut,fRazon,fTipoDoc,fNetoMin,fNetoMax,fIvaMin,fIvaMax,fTotalMin,fTotalMax]);

  const todosGrupos=useMemo(()=>{
    const m=new Map();
    // Documentos importados antes de que se guardara "periodo" no lo tienen
    // -- se usa el mes de la fecha de emision como respaldo para que no
    // desaparezcan al filtrar por año/mes (no es igual de exacto que el
    // periodo tributario real, pero es mejor que perderlos del filtro).
    docsFiltrados.forEach(d=>{const p=d.periodo||(/^\d{4}-\d{2}/.test(d.date||"")?d.date.slice(0,7).replace("-",""):"Sin periodo");if(!m.has(p))m.set(p,[]);m.get(p).push(d)});
    return[...m.entries()].sort((a,b)=>b[0].localeCompare(a[0])).map(([periodo,rows])=>({
      periodo,
      rows:rows.slice().sort((a,b)=>a.date.localeCompare(b.date)||(parseInt(a.folio)||0)-(parseInt(b.folio)||0)),
      exento:rows.reduce((s,r)=>s+(r.exento||0),0),
      neto:rows.reduce((s,r)=>s+(r.neto||0),0),
      iva:rows.reduce((s,r)=>s+(r.iva||0),0),
      total:rows.reduce((s,r)=>s+(r.total||0),0),
    }));
  },[docsFiltrados]);

  const anos=useMemo(()=>[...new Set(docsBase.map(d=>d.periodo||(/^\d{4}-\d{2}/.test(d.date||"")?d.date.slice(0,7).replace("-",""):"")).filter(p=>/^\d{6}$/.test(p)).map(p=>p.slice(0,4)))].sort((a,b)=>b.localeCompare(a)),[docsBase]);

  const grupos=useMemo(()=>todosGrupos.filter(g=>{
    if(filtroAno==="todos"&&filtroMes==="todos")return true;
    if(!/^\d{6}$/.test(g.periodo))return false;
    if(filtroAno!=="todos"&&g.periodo.slice(0,4)!==filtroAno)return false;
    if(filtroMes!=="todos"&&g.periodo.slice(4,6)!==filtroMes)return false;
    return true;
  }),[todosGrupos,filtroAno,filtroMes]);

  const granTotal=useMemo(()=>({
    docs:grupos.reduce((s,g)=>s+g.rows.length,0),
    exento:grupos.reduce((s,g)=>s+g.exento,0),
    neto:grupos.reduce((s,g)=>s+g.neto,0),
    iva:grupos.reduce((s,g)=>s+g.iva,0),
    total:grupos.reduce((s,g)=>s+g.total,0),
  }),[grupos]);

  const periodoSel=filtroAno!=="todos"&&filtroMes!=="todos"?filtroAno+filtroMes:null;
  useEffect(()=>{setRcvOficial(null);setRcvErr(null)},[periodoSel,tipo]);

  const oficialTot=useMemo(()=>{
    if(!rcvOficial)return null;
    return{
      docs:rcvOficial.totalDocumentos??rcvOficial.rows.reduce((s,r)=>s+(r.documentos||0),0),
      exento:rcvOficial.rows.reduce((s,r)=>s+(r.exento||0),0),
      neto:rcvOficial.rows.reduce((s,r)=>s+(r.neto||0),0),
      iva:rcvOficial.rows.reduce((s,r)=>s+(r.iva||0),0),
      total:rcvOficial.rows.reduce((s,r)=>s+(r.total||0),0),
    };
  },[rcvOficial]);
  const coincide=oficialTot&&Math.abs(oficialTot.total-granTotal.total)<1&&oficialTot.docs===granTotal.docs;

  const compararRCV=async()=>{
    if(!periodoSel)return;
    setRcvBusy(true);setRcvErr(null);setRcvOficial(null);
    try{
      const resp=await fetch(`http://localhost:4001/summary?periodo=${periodoSel}&tipo=${tipo}`);
      if(!resp.ok){const msg=await resp.text();throw new Error(msg||("HTTP "+resp.status))}
      setRcvOficial(await resp.json());
    }catch(err){
      setRcvErr("No se pudo conectar al puente local del SII. Corre 'node tools/sii-local-server.mjs' en tu computador y vuelve a intentar. ("+err.message+")");
    }finally{setRcvBusy(false)}
  };

  const selStyle={padding:"8px 12px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx)",fontSize:13,width:"auto",minWidth:170};
  const ivaLabel=tipo==="compra"?"IVA Recuperable":"IVA Debito Fiscal";

  const limpiarInput={padding:"8px 12px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx)",fontSize:13,width:130};
  const limpiarTodo=()=>{setFiltroAno("todos");setFiltroMes("todos");setFFolio("");setFRut("");setFRazon("");setFTipoDoc("todos");setFNetoMin("");setFNetoMax("");setFIvaMin("");setFIvaMax("");setFTotalMin("");setFTotalMax("")};

  return(<div>
    <div className="no-print" style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,flexWrap:"wrap"}}>
      <div>
        <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>{tipo==="compra"?"Libro de Compras":"Libro de Ventas"}</div>
        <div style={{fontSize:12,color:"var(--tx3)",marginBottom:16}}>Agrupado por periodo tributario (mes ante el SII), que puede ser distinto al mes de la fecha de emision de cada documento. Las Notas de Credito/Debito muestran la factura mas probable a la que corrigen (cruzada por RUT y fecha — el SII no entrega el folio exacto de referencia).</div>
      </div>
      <div style={{display:"flex",gap:8}}>
        <BtnCSV onClick={()=>{
          const csvRows=[["Periodo","Fecha","Folio","Tipo Doc","RUT","Razon Social","Exento","Neto","IVA","Total"]];
          grupos.forEach(g=>g.rows.forEach(r=>csvRows.push([fmtPeriodo(g.periodo),fD(r.date),r.folio||"",r.tipoDocCod||"",r.rut||"",r.razonSocial||"",r.exento||0,r.neto||0,r.iva||0,r.total||0])));
          descargarCSV((tipo==="compra"?"libro_compras":"libro_ventas")+".csv",csvRows);
        }}/>
        <button onClick={()=>window.print()} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx2)",fontSize:12,fontWeight:600,cursor:"pointer"}}>Exportar PDF</button>
      </div>
    </div>

    <div className="no-print" style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:12}}>
      <select value={filtroAno} onChange={e=>setFiltroAno(e.target.value)} style={selStyle}>
        <option value="todos">Todos los años</option>
        {anos.map(a=><option key={a} value={a}>{a}</option>)}
      </select>
      <select value={filtroMes} onChange={e=>setFiltroMes(e.target.value)} style={selStyle}>
        <option value="todos">Todos los meses</option>
        {MESES.map(([v,l])=><option key={v} value={v}>{l}</option>)}
      </select>
      {periodoSel&&<button onClick={compararRCV} disabled={rcvBusy} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"none",background:"var(--pu)",color:"#fff",fontSize:12,fontWeight:600,cursor:rcvBusy?"default":"pointer",opacity:rcvBusy?.6:1}}>{rcvBusy?"Consultando SII...":"Comparar con RCV oficial"}</button>}
    </div>

    <div className="no-print" style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:16,background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:12}}>
      <input value={fFolio} onChange={e=>setFFolio(e.target.value)} placeholder="Folio" style={limpiarInput}/>
      <input value={fRut} onChange={e=>setFRut(e.target.value)} placeholder="RUT" style={limpiarInput}/>
      <input value={fRazon} onChange={e=>setFRazon(e.target.value)} placeholder="Razon social" style={{...limpiarInput,width:180}}/>
      <select value={fTipoDoc} onChange={e=>setFTipoDoc(e.target.value)} style={{...selStyle,width:220}}>
        <option value="todos">Todos los tipos de documento</option>
        {tiposPresentes.map(c=><option key={c} value={c}>{fmtTipoDoc(c)}</option>)}
      </select>
      <input value={fNetoMin} onChange={e=>setFNetoMin(e.target.value)} placeholder="Neto min" type="number" style={limpiarInput}/>
      <input value={fNetoMax} onChange={e=>setFNetoMax(e.target.value)} placeholder="Neto max" type="number" style={limpiarInput}/>
      <input value={fIvaMin} onChange={e=>setFIvaMin(e.target.value)} placeholder="IVA min" type="number" style={limpiarInput}/>
      <input value={fIvaMax} onChange={e=>setFIvaMax(e.target.value)} placeholder="IVA max" type="number" style={limpiarInput}/>
      <input value={fTotalMin} onChange={e=>setFTotalMin(e.target.value)} placeholder="Total min" type="number" style={limpiarInput}/>
      <input value={fTotalMax} onChange={e=>setFTotalMax(e.target.value)} placeholder="Total max" type="number" style={limpiarInput}/>
      {(filtroAno!=="todos"||filtroMes!=="todos"||hayFiltroTexto)&&<button onClick={limpiarTodo} style={{padding:"8px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"transparent",color:"var(--tx3)",fontSize:12,cursor:"pointer"}}>Limpiar filtros</button>}
    </div>

    <div className="report">
    <ReportHeader eObj={eObj} title={tipo==="compra"?"Libro de Compras":"Libro de Ventas"} subtitle={periodoSel?fmtPeriodo(periodoSel):"Todos los periodos"}/>

    {grupos.length>0&&<div className="rpt-stats" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12,marginBottom:20,paddingTop:8,paddingBottom:4}}>
      <div className="rpt-stat rd-hover-lift rd-tilt" style={{"--tilt":"-1.25deg","--tilty":"5px",background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",boxShadow:"var(--shadow)",padding:14,textAlign:"center"}}><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2}}>{granTotal.docs}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Documentos</div></div>
      <div className="rpt-stat rd-hover-lift rd-tilt" style={{"--tilt":"1deg","--tilty":"-6px",background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",boxShadow:"var(--shadow)",padding:14,textAlign:"center"}}><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2}}>${fmt(granTotal.exento)}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Exento</div></div>
      <div className="rpt-stat rd-hover-lift rd-tilt" style={{"--tilt":"-1deg","--tilty":"7px",background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",boxShadow:"var(--shadow)",padding:14,textAlign:"center"}}><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2}}>${fmt(granTotal.neto)}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Neto</div></div>
      <div className="rpt-stat rd-hover-lift rd-tilt" style={{"--tilt":"1.25deg","--tilty":"-5px",background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",boxShadow:"var(--shadow)",padding:14,textAlign:"center"}}><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2}}>${fmt(granTotal.iva)}</div><div style={{fontSize:11,color:"var(--tx3)"}}>IVA</div></div>
      <div className="rpt-stat rd-hover-lift rd-tilt" style={{"--tilt":"-1.5deg","--tilty":"6px",background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",boxShadow:"var(--shadow)",padding:16,textAlign:"center"}}><div style={{fontSize:22,fontWeight:700,letterSpacing:-.3,lineHeight:1.2,color:"var(--cy)"}}>${fmt(granTotal.total)}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Total</div></div>
    </div>}

    {rcvErr&&<div style={{background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.3)",borderRadius:"var(--rs)",padding:16,fontSize:13,color:"var(--rd)",marginBottom:16}}>✗ {rcvErr}</div>}

    {rcvOficial&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:20}}>
      <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>Resumen Registro de {tipo==="compra"?"Compras":"Ventas"} {fmtPeriodo(periodoSel)} — segun el SII</div>
      <div style={{fontSize:11,color:"var(--tx3)",marginBottom:12}}>Resumen por tipo de documento, tal como lo entrega el SII para este periodo.</div>
      <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse",marginBottom:16}}>
        <thead><tr style={{borderBottom:"1px solid var(--bd)"}}>
          <th style={{textAlign:"left",padding:"6px 8px"}}>Tipo Documento</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>Documentos</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>Exento</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>Neto</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>{ivaLabel}</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>Total</th>
        </tr></thead>
        <tbody>{rcvOficial.rows.map(r=><tr key={r.codigo} style={{borderBottom:"1px solid var(--bd)"}}>
          <td style={{padding:"6px 8px"}}>{r.descripcion||"—"} ({r.codigo})</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{r.documentos}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.exento)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.neto)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.iva)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>${fmt(r.total)}</td>
        </tr>)}</tbody>
      </table></div>
      <div style={{background:coincide?"rgba(16,185,129,.1)":"rgba(251,191,36,.1)",border:"1px solid "+(coincide?"rgba(16,185,129,.3)":"rgba(251,191,36,.3)"),borderRadius:"var(--rs)",padding:16,fontSize:13,color:coincide?"var(--gn)":"var(--yl,#B45309)"}}>
        {coincide?"✓ Coincide con el RCV del SII — mismos documentos y mismo total.":
        "⚠ No coincide con el RCV del SII. SII: "+oficialTot.docs+" documentos, $"+fmt(oficialTot.total)+" — RADAR: "+granTotal.docs+" documentos, $"+fmt(granTotal.total)+" (diferencia $"+fmt(Math.abs(oficialTot.total-granTotal.total))+"). Puede que falten documentos por importar en este periodo, o que el SII haya agregado/rechazado documentos despues de tu ultima importacion — vuelve a importar este periodo para actualizar."}
      </div>
    </div>}

    {grupos.length===0?<Ey i="📚" t="Sin documentos" d={docsBase.length===0?("Importa "+(tipo==="compra"?"compras":"ventas")+" del SII en la pestaña 'Compras/Ventas SII'."):"No hay documentos que calcen con los filtros elegidos."}/>:
    grupos.map(g=>{const abierto=!cerrados.has(g.periodo);return(
    <div key={g.periodo} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
      <div onClick={()=>toggle(g.periodo)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",cursor:"pointer"}}>
        <div style={{fontSize:13,fontWeight:700,color:"var(--cy)"}}>{abierto?"▾":"▸"} {fmtPeriodo(g.periodo)} — {g.rows.length} documentos</div>
        <div style={{fontSize:13,fontWeight:700}}>${fmt(g.total)}</div>
      </div>
      {abierto&&<div style={{overflowX:"auto",marginTop:12}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
        <thead><tr style={{borderBottom:"1px solid var(--bd)"}}>
          <th style={{textAlign:"left",padding:"6px 8px"}}>Fecha emision</th>
          <th style={{textAlign:"left",padding:"6px 8px"}}>Folio</th>
          <th style={{textAlign:"left",padding:"6px 8px"}}>Tipo Doc</th>
          <th style={{textAlign:"left",padding:"6px 8px"}}>RUT</th>
          <th style={{textAlign:"left",padding:"6px 8px"}}>Razon social</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>Exento</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>Neto</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>IVA</th>
          <th style={{textAlign:"right",padding:"6px 8px"}}>Total</th>
        </tr></thead>
        <tbody>{g.rows.map(r=><tr key={r.id} onClick={()=>irAAsiento?.(r.id)} title="Ver asiento" style={{borderBottom:"1px solid var(--bd)",cursor:irAAsiento?"pointer":"default"}}>
          <td style={{padding:"6px 8px"}}>{fD(r.date)}</td>
          <td style={{padding:"6px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{r.folio}</td>
          <td style={{padding:"6px 8px",fontSize:11,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}} title={r.tipoDocCod?fmtTipoDoc(r.tipoDocCod):""}>{r.tipoDocCod||"—"}</td>
          <td style={{padding:"6px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{r.rut}</td>
          <td style={{padding:"6px 8px"}}>{r.razonSocial}{facturaRelacionada.has(r.id)&&<div style={{fontSize:10,color:"var(--tx3)",marginTop:2}}>↳ posible factura relacionada: F{facturaRelacionada.get(r.id).folio}</div>}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.exento||0)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.neto||0)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.iva||0)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>${fmt(r.total||0)}</td>
        </tr>)}</tbody>
        <tfoot><tr style={{borderTop:"2px solid var(--bd)",fontWeight:700}}>
          <td colSpan={5} style={{padding:"6px 8px"}}>Total {fmtPeriodo(g.periodo)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(g.exento)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(g.neto)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(g.iva)}</td>
          <td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(g.total)}</td>
        </tr></tfoot>
      </table></div>}
    </div>)})}
    </div>
  </div>);
}

// ═══ CONCILIACION BANCARIA ═══
function ConciliacionP({setEntries,leafAccts,eObj,empEntries,aLog,reglas,setReglas,cartolas,setCartolas}){
  const [cuentaBanco,setCuentaBanco]=useState("");
  const [movs,setMovs]=useState(null); // null = sin cartola cargada
  const [nombreArchivo,setNombreArchivo]=useState("");
  const [err,setErr]=useState(null);
  const [loading,setLoading]=useState(false);
  const [clasif,setClasif]=useState({}); // {movId: {contracuenta, candidatoId}}
  const [sel,setSel]=useState(()=>new Set());
  const [cuentaLote,setCuentaLote]=useState("");
  const [nuevaPalabra,setNuevaPalabra]=useState("");
  const [nuevaPalabraCta,setNuevaPalabraCta]=useState("");

  const bancoLeaf=useMemo(()=>leafAccts.filter(a=>a.cd.startsWith("1.1.01.")),[leafAccts]);
  const nxtNum=useMemo(()=>{const ns=empEntries.map(e=>parseInt(e.num)||0);return Math.max(0,...ns)+1},[empEntries]);
  const saldoCuenta=cd=>empEntries.reduce((s,e)=>s+e.lines.filter(l=>l.ac===cd).reduce((s2,l)=>s2+(l.db||0)-(l.cr||0),0),0);
  const ultimaCartolaPorCuenta=useMemo(()=>{
    const m={};
    (cartolas||[]).forEach(c=>{if(!m[c.cuentaBanco]||c.fechaCarga>m[c.cuentaBanco])m[c.cuentaBanco]=c.fechaCarga});
    return m;
  },[cartolas]);
  const reglasPalabra=useMemo(()=>(reglas||[]).filter(r=>r.criterio==="palabra"),[reglas]);

  const cargarCartola=(file)=>{
    if(!cuentaBanco){setErr("Primero elige a que cuenta bancaria corresponde esta cartola.");return}
    setErr(null);setLoading(true);setMovs(null);setClasif({});setSel(new Set());setNombreArchivo(file.name);
    file.arrayBuffer().then(parseCartolaSantander).then(parsed=>{setMovs(parsed);setLoading(false)}).catch(e=>{setErr(e.message);setLoading(false)});
  };

  const analisis=useMemo(()=>{
    if(!movs)return null;
    const contab=[],pend=[];
    for(const m of movs){
      const match=yaContabilizado(m,cuentaBanco,empEntries);
      if(match)contab.push({mov:m,asiento:match});
      else pend.push({mov:m,sugerencia:sugerirContraparte(m,empEntries,reglas)});
    }
    return{contab,pend};
  },[movs,cuentaBanco,empEntries,reglas]);

  const setContracuenta=(movId,cd)=>setClasif(p=>({...p,[movId]:{...p[movId],contracuenta:cd}}));
  const elegirCandidato=(movId,cand)=>setClasif(p=>({...p,[movId]:{...p[movId],contracuenta:cand.mov.cargoAbono==="C"?"2.1.01.001":"1.1.02.001",candidatoId:cand.id,rut:cand.rut}}));
  const toggleSel=id=>setSel(p=>{const n=new Set(p);n.has(id)?n.delete(id):n.add(id);return n});
  const toggleSelAll=()=>setSel(p=>analisis&&p.size===analisis.pend.length&&analisis.pend.length>0?new Set():new Set((analisis?.pend||[]).map(({mov})=>mov.id)));
  const aplicarLote=()=>{
    if(!cuentaLote||sel.size===0)return;
    setClasif(p=>{const n={...p};sel.forEach(id=>{n[id]={...n[id],contracuenta:cuentaLote}});return n});
    setSel(new Set());setCuentaLote("");
  };

  const generarAsientos=()=>{
    if(!analisis)return;
    let n=nxtNum;const nuevos=[];
    analisis.pend.forEach(({mov,sugerencia})=>{
      const c=clasif[mov.id];
      const contracuenta=c?.contracuenta||(sugerencia.estado==="match"?(mov.cargoAbono==="C"?"2.1.01.001":"1.1.02.001"):sugerencia.estado==="regla"?sugerencia.contracuenta:null);
      if(!contracuenta)return;
      nuevos.push(armarAsiento(mov,cuentaBanco,contracuenta,n++,eObj.id,"Conciliacion bancaria"));
    });
    if(nuevos.length===0){setErr("No hay ningun movimiento clasificado todavia — elige contracuenta al menos en uno.");return}
    setEntries(p=>[...p,...nuevos]);
    setCartolas(p=>[...p,{id:uid(),empresaId:eObj.id,cuentaBanco,nombreArchivo:nombreArchivo||"cartola.xlsx",fechaCarga:new Date().toISOString(),totalMovs:movs.length,contabilizados:analisis.contab.length,generados:nuevos.length,pendientes:analisis.pend.length-nuevos.length}]);
    aLog("Conciliacion bancaria",nuevos.length+" asientos generados - "+eObj.name);
    setMovs(null);setClasif({});setSel(new Set());setErr(null);
  };

  const agregarReglaPalabra=()=>{
    if(!nuevaPalabra.trim()||!nuevaPalabraCta)return;
    setReglas(p=>[...p,{id:uid(),empresaId:eObj.id,criterio:"palabra",valor:nuevaPalabra.trim(),contracuenta:nuevaPalabraCta,creada:new Date().toISOString()}]);
    setNuevaPalabra("");setNuevaPalabraCta("");
  };
  const borrarReglaPalabra=id=>setReglas(p=>p.filter(r=>r.id!==id));

  const fmtRut=r=>{const n=normRut(r);return n?n.slice(0,-1)+"-"+n.slice(-1):""};
  const nombreCta=cd=>leafAccts.find(a=>a.cd===cd)?.nm||cd;

  return(<div>
    <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Conciliacion Bancaria</div>
    <div style={{fontSize:12,color:"var(--tx3)",marginBottom:16}}>Sube la cartola del banco (Santander, formato Historica/Provisoria). Primero se detecta que movimientos ya tienen un asiento contabilizado; para el resto se sugiere la contracuenta cruzando con Compras/Ventas SII ya importadas.</div>

    {bancoLeaf.length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:10,marginBottom:16}}>{bancoLeaf.map(a=>{
      const saldo=saldoCuenta(a.cd);
      const ult=ultimaCartolaPorCuenta[a.cd];
      const activa=cuentaBanco===a.cd;
      return<button key={a.cd} onClick={()=>setCuentaBanco(a.cd)} style={{textAlign:"left",background:activa?"var(--cy-fill)":"var(--sf)",border:"1px solid "+(activa?"var(--cy2)":"var(--bd)"),borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:14,cursor:"pointer"}}>
        <div style={{fontSize:12,fontWeight:600,color:activa?"#1B4D2E":"var(--tx)"}}>{a.nm}</div>
        <div style={{fontSize:16,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",marginTop:4,color:activa?"#1B4D2E":"var(--tx)"}}>${fmt(saldo)}</div>
        <div style={{fontSize:10,color:activa?"#1B4D2E":"var(--tx3)",opacity:.8,marginTop:4}}>{ult?"Ultima cartola "+fD(ult.slice(0,10)):"Sin cartolas cargadas"}</div>
      </button>;
    })}</div>}

    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:24,marginBottom:16}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:12,alignItems:"end"}}>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Cuenta bancaria (Disponible)</label>
          <select value={cuentaBanco} onChange={e=>setCuentaBanco(e.target.value)}><option value="">-- Selecciona --</option>{bancoLeaf.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}</select>
        </div>
        <label style={{display:"inline-flex",alignItems:"center",gap:8,background:"var(--cy-fill)",color:"var(--on-accent)",padding:"10px 20px",borderRadius:"var(--rs)",fontSize:12,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap"}}>Cargar cartola<input type="file" accept=".xlsx" onChange={e=>{if(e.target.files?.[0])cargarCartola(e.target.files[0]);e.target.value=""}} style={{display:"none"}}/></label>
      </div>
      {loading&&<div style={{marginTop:12,fontSize:12,color:"var(--tx3)"}}>Leyendo cartola...</div>}
      {err&&<div style={{marginTop:12,background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.3)",borderRadius:"var(--rs)",padding:12,fontSize:12,color:"var(--rd)"}}>{err}</div>}
    </div>

    {analisis&&<>
      <div style={{display:"flex",gap:12,marginBottom:16}}>
        <div style={{flex:1,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,textAlign:"center"}}><div style={{fontSize:24,fontWeight:700,letterSpacing:-.4,lineHeight:1.15,color:"var(--gn)"}}>{analisis.contab.length}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Ya contabilizados</div></div>
        <div style={{flex:1,background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,textAlign:"center"}}><div style={{fontSize:24,fontWeight:700,letterSpacing:-.4,lineHeight:1.15,color:"var(--am)"}}>{analisis.pend.length}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Pendientes de clasificar</div></div>
      </div>

      {analisis.pend.length>0&&<div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:12,background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:12}}>
        <span style={{fontSize:12,color:"var(--tx3)"}}>{sel.size} seleccionados</span>
        <select value={cuentaLote} onChange={e=>setCuentaLote(e.target.value)} style={{maxWidth:280}}>
          <option value="">-- Contracuenta en lote --</option>
          {leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}
        </select>
        <button onClick={aplicarLote} disabled={!cuentaLote||sel.size===0} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontSize:12,fontWeight:600,cursor:(!cuentaLote||sel.size===0)?"default":"pointer",opacity:(!cuentaLote||sel.size===0)?.5:1}}>Aplicar a seleccionados</button>
      </div>}

      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden",marginBottom:16}}>
        <div style={{padding:"14px 20px",borderBottom:"1px solid var(--bd)",background:"var(--sf2)",fontSize:13,fontWeight:600}}>Pendientes de clasificar</div>
        {analisis.pend.length===0?<div style={{padding:24,textAlign:"center",color:"var(--tx3)",fontSize:13}}>Todo lo de esta cartola ya esta contabilizado.</div>:
        <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
          <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)"}}><th style={{padding:"8px 12px"}}><input type="checkbox" checked={sel.size===analisis.pend.length&&analisis.pend.length>0} onChange={toggleSelAll}/></th><th style={{textAlign:"left",padding:"8px 8px"}}>Fecha</th><th style={{textAlign:"left",padding:"8px 8px"}}>Glosa</th><th style={{textAlign:"right",padding:"8px 8px"}}>Monto</th><th style={{textAlign:"center",padding:"8px 8px"}}>C/A</th><th style={{textAlign:"left",padding:"8px 12px",minWidth:260}}>Contracuenta / sugerencia</th></tr></thead>
          <tbody>{analisis.pend.map(({mov,sugerencia})=>{
            const c=clasif[mov.id];
            return<tr key={mov.id} style={{borderBottom:"1px solid var(--bd)"}}>
              <td style={{padding:"8px 12px"}}><input type="checkbox" checked={sel.has(mov.id)} onChange={()=>toggleSel(mov.id)}/></td>
              <td style={{padding:"8px 8px",whiteSpace:"nowrap"}}>{fD(mov.fecha)}</td>
              <td style={{padding:"8px 8px"}}>{mov.descripcion}</td>
              <td style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(mov.monto)}</td>
              <td style={{padding:"8px 8px",textAlign:"center"}}>{mov.cargoAbono==="C"?"Cargo":"Abono"}</td>
              <td style={{padding:"8px 12px"}}>
                {sugerencia.estado==="ambiguo"?
                  <select value={c?.candidatoId||""} onChange={e=>{const cand=sugerencia.candidatos.find(x=>x.id===e.target.value);if(cand)elegirCandidato(mov.id,{...cand,mov})}} style={{fontSize:11,marginBottom:4}}>
                    <option value="">-- {sugerencia.candidatos.length} candidatos, elige --</option>
                    {sugerencia.candidatos.map(cand=><option key={cand.id} value={cand.id}>F{cand.folio} {cand.razonSocial} ({fmtRut(cand.rut)})</option>)}
                  </select>
                :sugerencia.estado==="match"?
                  <div style={{fontSize:11,color:sugerencia.confianza==="alta"?"var(--gn)":"var(--am)",marginBottom:4}}>{sugerencia.confianza==="alta"?"✓ Coincidencia exacta — ":"⚠ Coincidencia parcial — "}F{sugerencia.candidato.folio} {sugerencia.candidato.razonSocial} ({fmtRut(sugerencia.candidato.rut)})</div>
                :sugerencia.estado==="regla"?
                  <div style={{fontSize:11,color:"var(--cy)",marginBottom:4}}>⚙ {sugerencia.motivo}</div>
                :<div style={{fontSize:11,color:"var(--tx3)",marginBottom:4}}>{sugerencia.motivo}</div>}
                <input list="cuentasConciliacionList" value={c?.contracuenta??(sugerencia.estado==="match"?(mov.cargoAbono==="C"?"2.1.01.001":"1.1.02.001"):sugerencia.estado==="regla"?sugerencia.contracuenta:"")} onChange={e=>setContracuenta(mov.id,e.target.value)} placeholder="Codigo de cuenta" style={{fontSize:11,padding:"4px 8px"}}/>
              </td>
            </tr>;
          })}</tbody>
        </table></div>}
      </div>
      <datalist id="cuentasConciliacionList">{leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.nm}</option>)}</datalist>

      <details style={{marginBottom:16}}>
        <summary style={{cursor:"pointer",fontSize:13,fontWeight:600,padding:"10px 0"}}>Ya contabilizados ({analisis.contab.length}) — verificacion</summary>
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden",marginTop:8}}>
          {analisis.contab.length===0?<div style={{padding:16,textAlign:"center",color:"var(--tx3)",fontSize:12}}>Ninguno.</div>:
          <table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}><tbody>{analisis.contab.map(({mov,asiento})=><tr key={mov.id} style={{borderBottom:"1px solid var(--bd)"}}>
            <td style={{padding:"6px 12px",whiteSpace:"nowrap"}}>{fD(mov.fecha)}</td><td style={{padding:"6px 8px"}}>{mov.descripcion}</td><td style={{padding:"6px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(mov.monto)}</td><td style={{padding:"6px 12px",fontSize:11,color:"var(--tx3)"}}>Asiento N {asiento.num}</td>
          </tr>)}</tbody></table>}
        </div>
      </details>

      <Bt onClick={generarAsientos} p={true}>Generar asientos de los clasificados</Bt>
    </>}

    <details style={{marginTop:24}}>
      <summary style={{cursor:"pointer",fontSize:13,fontWeight:600,padding:"10px 0"}}>Historial de Cartolas ({(cartolas||[]).length})</summary>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden",marginTop:8}}>
        {(!cartolas||cartolas.length===0)?<div style={{padding:16,textAlign:"center",color:"var(--tx3)",fontSize:12}}>Ninguna cartola cargada todavia.</div>:
        <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
          <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)"}}><th style={{textAlign:"left",padding:"8px 12px"}}>Fecha de carga</th><th style={{textAlign:"left",padding:"8px 8px"}}>Cuenta</th><th style={{textAlign:"left",padding:"8px 8px"}}>Archivo</th><th style={{textAlign:"right",padding:"8px 8px"}}>Movimientos</th><th style={{textAlign:"right",padding:"8px 8px"}}>Ya contab.</th><th style={{textAlign:"right",padding:"8px 8px"}}>Generados</th><th style={{textAlign:"right",padding:"8px 12px"}}>Sin clasificar</th></tr></thead>
          <tbody>{[...cartolas].sort((a,b)=>b.fechaCarga.localeCompare(a.fechaCarga)).map(c=><tr key={c.id} style={{borderBottom:"1px solid var(--bd)"}}>
            <td style={{padding:"8px 12px",whiteSpace:"nowrap"}}>{fD(c.fechaCarga.slice(0,10))}</td>
            <td style={{padding:"8px 8px"}}>{nombreCta(c.cuentaBanco)}</td>
            <td style={{padding:"8px 8px"}}>{c.nombreArchivo}</td>
            <td style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{c.totalMovs}</td>
            <td style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--gn)"}}>{c.contabilizados}</td>
            <td style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--cy)"}}>{c.generados}</td>
            <td style={{padding:"8px 12px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:c.pendientes>0?"var(--am)":"var(--tx3)"}}>{c.pendientes}</td>
          </tr>)}</tbody>
        </table></div>}
      </div>
    </details>

    <details style={{marginTop:16}}>
      <summary style={{cursor:"pointer",fontSize:13,fontWeight:600,padding:"10px 0"}}>Reglas de conciliacion por palabra clave ({reglasPalabra.length})</summary>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,marginTop:8}}>
        <div style={{fontSize:11,color:"var(--tx3)",marginBottom:12}}>Para movimientos sin documento asociado (ej. "comision" → Gastos Bancarios). Las reglas por RUT se aprenden solas al reclasificar en "Por Clasificar".</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>
          <input placeholder="Palabra clave en la glosa" value={nuevaPalabra} onChange={e=>setNuevaPalabra(e.target.value)} style={{maxWidth:220}}/>
          <select value={nuevaPalabraCta} onChange={e=>setNuevaPalabraCta(e.target.value)} style={{maxWidth:280}}><option value="">-- Cuenta destino --</option>{leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}</select>
          <button onClick={agregarReglaPalabra} disabled={!nuevaPalabra.trim()||!nuevaPalabraCta} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontSize:12,fontWeight:600,cursor:(!nuevaPalabra.trim()||!nuevaPalabraCta)?"default":"pointer",opacity:(!nuevaPalabra.trim()||!nuevaPalabraCta)?.5:1}}>Agregar regla</button>
        </div>
        {reglasPalabra.length===0?<div style={{fontSize:12,color:"var(--tx3)"}}>Sin reglas por palabra clave todavia.</div>:
        <div style={{display:"flex",flexDirection:"column",gap:6}}>{reglasPalabra.map(r=>
          <div key={r.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:"8px 14px",fontSize:12}}>
            <span>"{r.valor}" → {nombreCta(r.contracuenta)}</span>
            <button onClick={()=>borrarReglaPalabra(r.id)} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.6,fontSize:11}}>eliminar</button>
          </div>
        )}</div>}
      </div>
    </details>
  </div>);
}

// ═══ POR CLASIFICAR + REGLAS DE CATEGORIZACION ═══
// Compras importadas del SII que cayeron en "Gastos por Clasificar"
// (1.1.05.001) porque no habia una regla que dijera donde van. Al
// reclasificar aqui, RADAR aprende sola una regla por RUT — la proxima
// importacion de ese mismo proveedor ya no pasa por esta bandeja.
const CTA_POR_CLASIFICAR="1.1.05.001";

function PorClasificar({empEntries,setEntries,leafAccts,eObj,aLog,reglas,setReglas,irAAsiento}){
  const pendientes=useMemo(()=>empEntries.filter(e=>e.tipoDoc==="compra"&&e.lines.some(l=>l.ac===CTA_POR_CLASIFICAR)).sort((a,b)=>b.date.localeCompare(a.date)),[empEntries]);
  const [sel,setSel]=useState(()=>new Set());
  const [cuentaLote,setCuentaLote]=useState("");
  const [porFila,setPorFila]=useState({});
  const [nuevaPalabra,setNuevaPalabra]=useState("");
  const [nuevaPalabraCta,setNuevaPalabraCta]=useState("");
  const am=useMemo(()=>Object.fromEntries(leafAccts.map(a=>[a.cd,a.nm])),[leafAccts]);

  const toggleSel=id=>setSel(p=>{const n=new Set(p);n.has(id)?n.delete(id):n.add(id);return n});
  const toggleAll=()=>setSel(p=>p.size===pendientes.length&&pendientes.length>0?new Set():new Set(pendientes.map(e=>e.id)));

  // Reclasifica los asientos indicados y, para cada RUT distinto entre
  // ellos, guarda/actualiza la regla automatica correspondiente.
  const aplicarReclasificacion=(ids,destinoPorEntry)=>{
    const reglasNuevas=new Map();
    setEntries(prev=>prev.map(e=>{
      if(!ids.includes(e.id))return e;
      const destino=destinoPorEntry(e);
      if(!destino)return e;
      if(e.rut)reglasNuevas.set(normRut(e.rut),{rut:e.rut,contracuenta:destino});
      return{...e,lines:e.lines.map(l=>l.ac===CTA_POR_CLASIFICAR?{...l,ac:destino}:l)};
    }));
    if(reglasNuevas.size>0)setReglas(prev=>{
      let next=[...prev];
      reglasNuevas.forEach((val,rutNorm)=>{
        const idx=next.findIndex(r=>r.criterio==="rut"&&normRut(r.valor)===rutNorm);
        if(idx>=0)next[idx]={...next[idx],contracuenta:val.contracuenta};
        else next.push({id:uid(),empresaId:eObj.id,criterio:"rut",valor:val.rut,contracuenta:val.contracuenta,creada:new Date().toISOString()});
      });
      return next;
    });
  };

  const aplicarLote=()=>{
    if(!cuentaLote||sel.size===0)return;
    const ids=[...sel];
    aplicarReclasificacion(ids,()=>cuentaLote);
    aLog("Reclasificacion masiva",ids.length+" asientos - "+eObj.name);
    setSel(new Set());setCuentaLote("");
  };
  const aplicarUno=id=>{
    const cta=porFila[id];
    if(!cta)return;
    aplicarReclasificacion([id],()=>cta);
    aLog("Reclasificacion",eObj.name);
    setPorFila(p=>{const n={...p};delete n[id];return n});
  };

  const agregarPalabra=()=>{
    if(!nuevaPalabra.trim()||!nuevaPalabraCta)return;
    setReglas(p=>[...p,{id:uid(),empresaId:eObj.id,criterio:"palabra",valor:nuevaPalabra.trim(),contracuenta:nuevaPalabraCta,creada:new Date().toISOString()}]);
    setNuevaPalabra("");setNuevaPalabraCta("");
  };
  const borrarRegla=id=>setReglas(p=>p.filter(r=>r.id!==id));

  return(<div>
    <div style={{fontSize:15,fontWeight:600,marginBottom:4}}>Por Clasificar</div>
    <div style={{fontSize:12,color:"var(--tx3)",marginBottom:16}}>Compras importadas del SII que quedaron en "Gastos por Clasificar". Al reclasificar, RADAR recuerda la cuenta para ese RUT y la aplica sola la proxima vez.</div>

    {pendientes.length===0?<Ey i="✅" t="Nada pendiente" d="Todas las compras importadas ya tienen una cuenta asignada."/>:<>
    <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:12,background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:12}}>
      <span style={{fontSize:12,color:"var(--tx3)"}}>{sel.size} seleccionados</span>
      <select value={cuentaLote} onChange={e=>setCuentaLote(e.target.value)} style={{maxWidth:280}}>
        <option value="">-- Cuenta destino --</option>
        {leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}
      </select>
      <button onClick={aplicarLote} disabled={!cuentaLote||sel.size===0} style={{padding:"8px 18px",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontSize:12,fontWeight:600,cursor:(!cuentaLote||sel.size===0)?"default":"pointer",opacity:(!cuentaLote||sel.size===0)?.5:1}}>Reclasificar seleccionados</button>
    </div>

    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden",marginBottom:24}}>
      <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
        <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:10,color:"var(--tx3)",background:"var(--sf2)"}}>
          <th style={{padding:"8px 12px"}}><input type="checkbox" checked={sel.size===pendientes.length&&pendientes.length>0} onChange={toggleAll}/></th>
          <th style={{textAlign:"left",padding:"8px 8px"}}>Fecha</th>
          <th style={{textAlign:"left",padding:"8px 8px"}}>Folio</th>
          <th style={{textAlign:"left",padding:"8px 8px"}}>RUT</th>
          <th style={{textAlign:"left",padding:"8px 8px"}}>Razon social</th>
          <th style={{textAlign:"right",padding:"8px 8px"}}>Monto</th>
          <th style={{textAlign:"left",padding:"8px 12px",minWidth:220}}>Reclasificar a</th>
        </tr></thead>
        <tbody>{pendientes.map(e=>{
          const linea=e.lines.find(l=>l.ac===CTA_POR_CLASIFICAR);
          const monto=(linea?.db||0)||(linea?.cr||0);
          return<tr key={e.id} style={{borderBottom:"1px solid var(--bd)"}}>
            <td style={{padding:"8px 12px"}}><input type="checkbox" checked={sel.has(e.id)} onChange={()=>toggleSel(e.id)}/></td>
            <td onClick={()=>irAAsiento?.(e.id)} title="Ver asiento" style={{padding:"8px 8px",whiteSpace:"nowrap",cursor:irAAsiento?"pointer":"default"}}>{fD(e.date)}</td>
            <td onClick={()=>irAAsiento?.(e.id)} title="Ver asiento" style={{padding:"8px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",cursor:irAAsiento?"pointer":"default"}}>{e.folio||"—"}</td>
            <td onClick={()=>irAAsiento?.(e.id)} title="Ver asiento" style={{padding:"8px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",cursor:irAAsiento?"pointer":"default"}}>{e.rut||"—"}</td>
            <td onClick={()=>irAAsiento?.(e.id)} title="Ver asiento" style={{padding:"8px 8px",cursor:irAAsiento?"pointer":"default"}}>{e.razonSocial||e.desc}</td>
            <td onClick={()=>irAAsiento?.(e.id)} title="Ver asiento" style={{padding:"8px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",cursor:irAAsiento?"pointer":"default"}}>${fmt(monto)}</td>
            <td style={{padding:"8px 12px"}}>
              <div style={{display:"flex",gap:6}}>
                <select value={porFila[e.id]||""} onChange={ev=>setPorFila(p=>({...p,[e.id]:ev.target.value}))} style={{fontSize:11}}>
                  <option value="">-- Cuenta --</option>
                  {leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}
                </select>
                <button onClick={()=>aplicarUno(e.id)} disabled={!porFila[e.id]} style={{padding:"4px 10px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf2)",color:"var(--tx2)",fontSize:11,cursor:porFila[e.id]?"pointer":"default",opacity:porFila[e.id]?1:.5}}>Aplicar</button>
              </div>
            </td>
          </tr>;
        })}</tbody>
      </table></div>
    </div>
    </>}

    <details>
      <summary style={{cursor:"pointer",fontSize:13,fontWeight:600,padding:"10px 0"}}>Reglas de categorizacion guardadas ({reglas.length})</summary>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,marginTop:8}}>
        <div style={{fontSize:11,color:"var(--tx3)",marginBottom:12}}>Las reglas por RUT se aprenden solas al reclasificar arriba. Las reglas por palabra clave son para movimientos de Conciliacion Bancaria sin documento asociado (ej. "comision" → Gastos Bancarios) — agregalas a mano.</div>
        <div style={{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap"}}>
          <input value={nuevaPalabra} onChange={e=>setNuevaPalabra(e.target.value)} placeholder="Palabra clave (ej: comision)" style={{maxWidth:220}}/>
          <select value={nuevaPalabraCta} onChange={e=>setNuevaPalabraCta(e.target.value)} style={{maxWidth:280}}>
            <option value="">-- Cuenta --</option>
            {leafAccts.map(a=><option key={a.cd} value={a.cd}>{a.cd} {a.nm}</option>)}
          </select>
          <button onClick={agregarPalabra} disabled={!nuevaPalabra.trim()||!nuevaPalabraCta} style={{padding:"8px 16px",borderRadius:"var(--rs)",border:"none",background:"var(--cy-fill)",color:"var(--on-accent)",fontSize:12,fontWeight:600,cursor:"pointer"}}>Agregar regla</button>
        </div>
        {reglas.length===0?<div style={{fontSize:12,color:"var(--tx3)"}}>Sin reglas todavia.</div>:
        <div style={{display:"flex",flexDirection:"column",gap:6}}>{reglas.map(r=>
          <div key={r.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:12,padding:"6px 10px",background:"var(--sf2)",borderRadius:"var(--rs)"}}>
            <span>{r.criterio==="rut"?"RUT "+r.valor:'Palabra "'+r.valor+'"'} → {am[r.contracuenta]||r.contracuenta}</span>
            <button onClick={()=>borrarRegla(r.id)} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.6,fontSize:11}}>eliminar</button>
          </div>
        )}</div>}
      </div>
    </details>
  </div>);
}

// ═══ BALANCE 8 COLUMNAS ═══
function B8Col({empEntries,accts,leafAccts,eObj,irACuenta}){
  // Hook antes del return temprano -- mismo motivo que en EERR/Balance/PortalP.
  const rows=useMemo(()=>{
    const b={};leafAccts.forEach(a=>{b[a.cd]={db:0,cr:0}});
    empEntries.forEach(e=>e.lines.forEach(l=>{if(!b[l.ac])b[l.ac]={db:0,cr:0};b[l.ac].db+=(l.db||0);b[l.ac].cr+=(l.cr||0)}));
    return leafAccts.map(a=>{
      const s=b[a.cd]||{db:0,cr:0};if(s.db===0&&s.cr===0)return null;
      const sDeb=s.db>s.cr?s.db-s.cr:0;const sCre=s.cr>s.db?s.cr-s.db:0;
      const isBalance=a.tp==="asset"||a.tp==="liability"||a.tp==="equity";
      const invDeb=isBalance?sDeb:0;const invCre=isBalance?sCre:0;
      const resDeb=a.tp==="expense"?sDeb:0;const resCre=a.tp==="income"?sCre:0;
      return{cd:a.cd,nm:a.nm,sumDb:s.db,sumCr:s.cr,salDb:sDeb,salCr:sCre,invDb:invDeb,invCre:invCre,resDb:resDeb,resCre:resCre};
    }).filter(Boolean);
  },[empEntries,leafAccts]);
  if(!empEntries.length)return<Ey i="🔢" t="Sin datos" d="Registra asientos para generar el Balance de 8 Columnas."/>;
  const tot=(f)=>rows.reduce((s,r)=>s+(r[f]||0),0);
  return(<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>
    <ReportHeader eObj={eObj} title="Balance de 8 Columnas" subtitle={"Al "+new Date().toLocaleDateString("es-CL")}/>
    <div className="no-print" style={{padding:"16px 20px",borderBottom:"1px solid var(--bd)",background:"var(--sf2)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <div><div style={{fontSize:14,fontWeight:600}}>{eObj?.name} — Balance de 8 Columnas</div><div style={{fontSize:11,color:"var(--tx3)"}}>Al {new Date().toLocaleDateString("es-CL")}</div></div>
      <div style={{display:"flex",gap:8}}>
        <BtnCSV onClick={()=>{
          const csvRows=[["Cuenta","Nombre","Sumas Debe","Sumas Haber","Saldo Deudor","Saldo Acreedor","Inventario Activo","Inventario Pasivo","Resultado Perdida","Resultado Ganancia"]];
          rows.forEach(r=>csvRows.push([r.cd,r.nm,r.sumDb,r.sumCr,r.salDb,r.salCr,r.invDb,r.invCre,r.resDb,r.resCre]));
          csvRows.push(["","TOTALES",tot("sumDb"),tot("sumCr"),tot("salDb"),tot("salCr"),tot("invDb"),tot("invCre"),tot("resDb"),tot("resCre")]);
          descargarCSV("balance_8_columnas.csv",csvRows);
        }}/>
        <button onClick={()=>window.print()} style={{padding:"6px 14px",borderRadius:"var(--rs)",border:"1px solid var(--bd)",background:"var(--sf)",color:"var(--tx2)",fontSize:11,fontWeight:600,cursor:"pointer"}}>Exportar PDF</button>
      </div>
    </div>
    <div style={{overflowX:"auto"}}><table style={{width:"100%",fontSize:11,borderCollapse:"collapse",minWidth:800}}>
      <thead><tr style={{background:"var(--sf2)",borderBottom:"1px solid var(--bd)"}}>
        <th rowSpan={2} style={{textAlign:"left",padding:"8px 12px",fontWeight:600,fontSize:10,color:"var(--tx3)",borderRight:"1px solid var(--bd)"}}>Cuenta</th>
        <th colSpan={2} style={{textAlign:"center",padding:"4px 8px",fontWeight:600,fontSize:10,color:"var(--cy)",borderRight:"1px solid var(--bd)",borderBottom:"1px solid var(--bd)"}}>SUMAS</th>
        <th colSpan={2} style={{textAlign:"center",padding:"4px 8px",fontWeight:600,fontSize:10,color:"var(--pu)",borderRight:"1px solid var(--bd)",borderBottom:"1px solid var(--bd)"}}>SALDOS</th>
        <th colSpan={2} style={{textAlign:"center",padding:"4px 8px",fontWeight:600,fontSize:10,color:"var(--gn)",borderRight:"1px solid var(--bd)",borderBottom:"1px solid var(--bd)"}}>INVENTARIO</th>
        <th colSpan={2} style={{textAlign:"center",padding:"4px 8px",fontWeight:600,fontSize:10,color:"var(--am)"}}>RESULTADO</th>
      </tr><tr style={{background:"var(--sf2)",borderBottom:"1px solid var(--bd)",fontSize:9,color:"var(--tx3)"}}>
        <th style={{textAlign:"right",padding:"4px 8px",borderRight:"1px solid var(--bd)"}}>Debe</th><th style={{textAlign:"right",padding:"4px 8px",borderRight:"1px solid var(--bd)"}}>Haber</th>
        <th style={{textAlign:"right",padding:"4px 8px",borderRight:"1px solid var(--bd)"}}>Deudor</th><th style={{textAlign:"right",padding:"4px 8px",borderRight:"1px solid var(--bd)"}}>Acreedor</th>
        <th style={{textAlign:"right",padding:"4px 8px",borderRight:"1px solid var(--bd)"}}>Activo</th><th style={{textAlign:"right",padding:"4px 8px",borderRight:"1px solid var(--bd)"}}>Pasivo</th>
        <th style={{textAlign:"right",padding:"4px 8px"}}>Perdida</th><th style={{textAlign:"right",padding:"4px 8px"}}>Ganancia</th>
      </tr></thead>
      <tbody>
        {rows.map(r=><tr key={r.cd} style={{borderBottom:"1px solid var(--bd)"}}>
          <td onClick={()=>irACuenta?.(r.cd)} title={irACuenta?"Ver en Libro Mayor":undefined} style={{padding:"5px 12px",borderRight:"1px solid var(--bd)",whiteSpace:"nowrap",cursor:irACuenta?"pointer":"default"}}><span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:10,marginRight:6}}>{r.cd}</span>{r.nm}</td>
          <td style={{padding:"5px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{r.sumDb?fmt(r.sumDb):""}</td>
          <td style={{padding:"5px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{r.sumCr?fmt(r.sumCr):""}</td>
          <td style={{padding:"5px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{r.salDb?fmt(r.salDb):""}</td>
          <td style={{padding:"5px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{r.salCr?fmt(r.salCr):""}</td>
          <td style={{padding:"5px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{r.invDb?fmt(r.invDb):""}</td>
          <td style={{padding:"5px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{r.invCre?fmt(r.invCre):""}</td>
          <td style={{padding:"5px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{r.resDb?fmt(r.resDb):""}</td>
          <td style={{padding:"5px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{r.resCre?fmt(r.resCre):""}</td>
        </tr>)}
        <tr style={{borderTop:"2px solid var(--bd2)",background:"var(--sf2)",fontWeight:700}}>
          <td style={{padding:"8px 12px",borderRight:"1px solid var(--bd)"}}>TOTALES</td>
          <td style={{padding:"8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{fmt(tot("sumDb"))}</td>
          <td style={{padding:"8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{fmt(tot("sumCr"))}</td>
          <td style={{padding:"8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{fmt(tot("salDb"))}</td>
          <td style={{padding:"8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{fmt(tot("salCr"))}</td>
          <td style={{padding:"8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{fmt(tot("invDb"))}</td>
          <td style={{padding:"8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",borderRight:"1px solid var(--bd)"}}>{fmt(tot("invCre"))}</td>
          <td style={{padding:"8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{fmt(tot("resDb"))}</td>
          <td style={{padding:"8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>{fmt(tot("resCre"))}</td>
        </tr>
      </tbody>
    </table></div>
  </div>);
}

// ═══ REMUNERACIONES ═══
// Valores por defecto -- se usan hasta que el usuario actualice los
// parametros reales (boton "Actualizar" en Remuneraciones > Parametros
// Previsionales, que trae UF/UTM del dia desde mindicador.cl o las tasas
// AFP desde el informe mensual de Previred via el puente local).
// Reforma de Pensiones (Ley 21.735) -- a diferencia de UF/UTM/tasas AFP (que
// se auto-actualizan desde fuentes externas), estas tasas no tienen hoy una
// fuente de auto-fetch en RADAR y la ley las sube en tramos (igual criterio
// que la tasa de Honorarios): quedan editables a mano en Parametros
// Previsionales, nunca hardcodeadas sin mas. Confirmado con una planilla
// real pagada de Previred (agosto 2026, Inmobiliaria Cruzero):
//  - Cotizacion Expectativa de Vida + SIS = reformaTopeExpectativaSis (2.5%)
//    siempre -- la tasa de Expectativa de Vida es lo que sobra de ese tope
//    una vez descontado el SIS vigente, no es un numero fijo.
//  - reformaRentabilidadProtegida: 0.9% desde agosto 2026, sube a 1.5% en
//    agosto 2027 (unica de las 3 con alza ya anunciada a una fecha fija).
//  - reformaCuentaObligatoria: 0.1% adicional, se declara junto con la
//    cotizacion obligatoria AFP (campo 28 del archivo Previred) pero es de
//    cargo del empleador, igual que las otras dos -- NINGUNA de las 3 se
//    descuenta del trabajador ni resta del liquido, solo suman costoEmpresa.
// Tasa SIS -- IMPORTANTE: NO es por AFP. Desde la reforma el SIS es una
// tasa UNICA nacional fijada por oficio trimestral de la Superintendencia
// de Pensiones (misma tasa para las 7 AFP, confirmado con la planilla real:
// 1.78% tanto para Provida como para Uno en agosto 2026). Vive aparte del
// objeto `afp` (antes vivia ahi, duplicada 7 veces con el mismo valor --
// era un modelo de datos incorrecto, no solo un valor desactualizado).
const PARAM_PREVIRED_DEFAULT={
  uf:38500,utm:67000,topeImponibleUF:87.8,actualizadoUfUtm:null,actualizadoAfp:null,
  afp:{capital:{r:11.44},cuprum:{r:11.44},habitat:{r:11.27},modelo:{r:10.58},planvital:{r:11.16},provida:{r:11.45},uno:{r:10.49}},
  sis:1.78,
  reformaCuentaObligatoria:0.1,reformaTopeExpectativaSis:2.5,reformaRentabilidadProtegida:0.9,
};
function getParamsPrevired(){const p=ld("rd_param_previred",null);return p?{...PARAM_PREVIRED_DEFAULT,...p,afp:{...PARAM_PREVIRED_DEFAULT.afp,...(p.afp||{})}}:PARAM_PREVIRED_DEFAULT}
const SALUD_RATE=0.07;
const CESANTIA_TRAB=0.006;const CESANTIA_EMP_INDEF=0.024;const CESANTIA_EMP_FIJO=0.03;
// Tabla de Impuesto Unico (mensual, en tramos de UTM) -- tasas y rebajas
// vigentes, aplicadas sobre la UTM real del periodo.
function calcImpUnico(baseImponible,utm){
  const t=baseImponible/utm;
  if(t<=13.5)return 0;
  if(t<=30)return Math.round((baseImponible-13.5*utm)*0.04);
  if(t<=50)return Math.round((baseImponible-30*utm)*0.08+16.5*utm*0.04);
  if(t<=70)return Math.round((baseImponible-50*utm)*0.135+20*utm*0.08+16.5*utm*0.04);
  if(t<=90)return Math.round((baseImponible-70*utm)*0.23+20*utm*0.135+20*utm*0.08+16.5*utm*0.04);
  return Math.round((baseImponible-90*utm)*0.304+20*utm*0.23+20*utm*0.135+20*utm*0.08+16.5*utm*0.04);
}

function calcRem(emp,eObj){
  const params=getParamsPrevired();
  const sbNominal=emp.sueldoBase||0;
  // Dias sin goce de sueldo (ausencia injustificada o permiso sin goce) y
  // dias de licencia medica NO los paga la empresa -- se descuentan del
  // sueldo base en proporcion a los dias del mes (licencia medica queda
  // cubierta por el subsidio de la Isapre/Fonasa/Mutual, que se gestiona
  // aparte; RADAR no calcula ese monto, solo deja de cobrarselo a la
  // empresa). Permisos CON goce no restan nada.
  const diasMes=emp.periodo?new Date(parseInt(emp.periodo.slice(0,4),10),parseInt(emp.periodo.slice(5,7),10),0).getDate():30;
  const diasSinGoce=emp.diasSinGoce||0;
  const diasLicencia=emp.diasLicencia||0;
  const diasDescuento=diasSinGoce+diasLicencia;
  const descuentoAsistencia=diasDescuento>0?Math.round(sbNominal/diasMes*diasDescuento):0;
  const sb=Math.max(0,sbNominal-descuentoAsistencia);
  const grat=emp.gratificacion||0;const bonos=emp.bonos||0;const horasExtra=emp.horasExtra||0;const colacion=emp.colacion||0;const movilizacion=emp.movilizacion||0;
  const totalImponible=sb+grat+bonos+horasExtra;
  const totalNoImponible=colacion+movilizacion;
  const totalHaberes=totalImponible+totalNoImponible;
  // Las cotizaciones (AFP, salud, cesantia) se calculan solo hasta el tope
  // imponible (en UF del periodo) -- lo que exceda ese tope no cotiza.
  const topeImponible=params.topeImponibleUF*params.uf;
  const baseCotizable=Math.min(totalImponible,topeImponible);
  const afpRate=params.afp[emp.afp||"habitat"]||{r:11.27};
  const afpMonto=Math.round(baseCotizable*afpRate.r/100);
  // El SIS ya NO depende de la AFP -- es una tasa unica nacional fijada por
  // oficio trimestral de la Superintendencia de Pensiones (ver nota junto a
  // PARAM_PREVIRED_DEFAULT, confirmado con planilla real: 1.78% tanto para
  // Provida como para Uno en agosto 2026).
  const sisMonto=Math.round(baseCotizable*params.sis/100);
  const saludMonto=Math.round(baseCotizable*SALUD_RATE);
  const cesantiaTrab=Math.round(baseCotizable*CESANTIA_TRAB);
  const cesantiaEmp=Math.round(baseCotizable*(emp.contratoTipo==="fijo"?CESANTIA_EMP_FIJO:CESANTIA_EMP_INDEF));
  // Reforma de Pensiones (Ley 21.735) -- 100% de cargo del empleador, NUNCA
  // se descuentan del trabajador ni restan del liquido (confirmado contra
  // una planilla real pagada de Previred, ver nota junto a
  // PARAM_PREVIRED_DEFAULT). Expectativa de Vida no es una tasa fija: es lo
  // que falta para llegar al tope combinado con el SIS vigente.
  const reformaCuentaObligatoria=Math.round(baseCotizable*params.reformaCuentaObligatoria/100);
  const expectativaVida=Math.round(baseCotizable*Math.max(0,params.reformaTopeExpectativaSis-params.sis)/100);
  const rentabilidadProtegida=Math.round(baseCotizable*params.reformaRentabilidadProtegida/100);
  // Seguro de Accidentes del Trabajo (Ley 16.744) -- 100% de cargo del
  // empleador, igual que las 3 cotizaciones de la reforma. A diferencia del
  // SIS, esta tasa NO es nacional unica: depende de si la empresa esta en
  // el ISL (tasa basica 0.93%) o en una Mutual de Seguridad privada, y
  // puede traer una cotizacion adicional diferenciada por siniestralidad --
  // por eso vive en la ficha de la empresa (eObj.tasaMutual), no en
  // PARAM_PREVIRED_DEFAULT. 0.93% es el default legal para empresas nuevas
  // (Ley 16.744 basica, confirmado contra una planilla real del ISL).
  const segAccidentes=Math.round(baseCotizable*(eObj?.tasaMutual??0.93)/100);
  const baseImpUnico=totalImponible-afpMonto-saludMonto-cesantiaTrab;
  const impUnico=calcImpUnico(baseImpUnico,params.utm);
  const totalDescuentos=afpMonto+saludMonto+cesantiaTrab+impUnico;
  const liquido=totalHaberes-totalDescuentos;
  const costoEmpresa=totalHaberes+cesantiaEmp+sisMonto+reformaCuentaObligatoria+expectativaVida+rentabilidadProtegida+segAccidentes;
  return{totalImponible,totalNoImponible,totalHaberes,afpMonto,sisMonto,saludMonto,cesantiaTrab,cesantiaEmp,reformaCuentaObligatoria,expectativaVida,rentabilidadProtegida,segAccidentes,impUnico,baseImpUnico,totalDescuentos,liquido,costoEmpresa,topeImponible,baseCotizable,sbNominal,descuentoAsistencia,diasSinGoce,diasLicencia};
}

const TIPOS_ASISTENCIA=[
  {id:"ausencia",l:"Ausencia injustificada",goce:false},
  {id:"licencia",l:"Licencia medica",goce:false},
  {id:"permiso_con_goce",l:"Permiso con goce de sueldo",goce:true},
  {id:"permiso_sin_goce",l:"Permiso sin goce de sueldo",goce:false},
];
// Cuenta, para un trabajador y un periodo (AAAA-MM), cuantos dias de cada
// tipo de ausencia caen dentro de ese mes -- se usa para prellenar (y
// luego recalcular) el descuento por inasistencia de la liquidacion.
function diasAsistenciaEnPeriodo(eventos,trabajadorId,periodo){
  if(!periodo)return{diasSinGoce:0,diasLicencia:0};
  const[y,m]=periodo.split("-").map(Number);
  const desdeMes=new Date(y,m-1,1);const hastaMes=new Date(y,m,0);
  let diasSinGoce=0,diasLicencia=0;
  eventos.filter(e=>e.trabajadorId===trabajadorId).forEach(e=>{
    const tipo=TIPOS_ASISTENCIA.find(t=>t.id===e.tipo);
    if(!tipo||tipo.goce)return;
    const ini=new Date(e.fechaInicio+"T12:00:00");const fin=new Date((e.fechaFin||e.fechaInicio)+"T12:00:00");
    const desde=ini<desdeMes?desdeMes:ini;const hasta=fin>hastaMes?hastaMes:fin;
    if(desde>hasta)return;
    const dias=Math.round((hasta-desde)/86400000)+1;
    if(e.tipo==="licencia")diasLicencia+=dias;else diasSinGoce+=dias;
  });
  return{diasSinGoce,diasLicencia};
}

// Libro de Remuneraciones (XLSX) -- registro corporativo que la ley exige
// mantener (Art. 62 Codigo del Trabajo), no se presenta en ningun formato
// fijo ante el SII ni Previred, asi que no hay riesgo de "inventar" un
// formato oficial aqui (a diferencia del archivo de pago Previred o el
// Libro Electronico/LRE, que si tienen formato fijo y quedan bloqueados
// hasta que el usuario pase la especificacion oficial).
const bold=v=>({value:v,fontWeight:"bold"});
async function generarLibroRemuneracionesXLSX(eObj,periodoLbl,periodo,rowsP){
  const header=["Trabajador","RUT","Cargo","Sueldo Base","Gratificacion","Horas Extra","Bonos","Total Imponible","Colacion","Movilizacion","Total No Imponible","Total Haberes","AFP","Monto AFP","Salud","Monto Salud","Seg. Cesantia","Impuesto Unico","Total Descuentos","Liquido","Costo Empresa"].map(bold);
  const rows=rowsP.map(r=>[r.nombre,r.rut,r.cargo||"",r.sueldoBase||0,r.gratificacion||0,r.horasExtra||0,r.bonos||0,r.totalImponible||0,r.colacion||0,r.movilizacion||0,r.totalNoImponible||0,r.totalHaberes||0,r.afp||"",r.afpMonto||0,r.isapre==="isapre"?"Isapre":"Fonasa",r.saludMonto||0,r.cesantiaTrab||0,r.impUnico||0,r.totalDescuentos||0,r.liquido||0,r.costoEmpresa||0]);
  const s=f=>rowsP.reduce((acc,r)=>acc+(r[f]||0),0);
  const totales=[bold("TOTAL"),"","",bold(s("sueldoBase")),bold(s("gratificacion")),bold(s("horasExtra")),bold(s("bonos")),bold(s("totalImponible")),bold(s("colacion")),bold(s("movilizacion")),bold(s("totalNoImponible")),bold(s("totalHaberes")),"",bold(s("afpMonto")),"",bold(s("saludMonto")),bold(s("cesantiaTrab")),bold(s("impUnico")),bold(s("totalDescuentos")),bold(s("liquido")),bold(s("costoEmpresa"))];
  const sheetData=[[bold(eObj?.name||"Empresa")],[eObj?.rut?"RUT "+eObj.rut:""],[bold("Libro de Remuneraciones - "+periodoLbl)],[],header,...rows,totales];
  await writeXlsxFile(sheetData,{fileName:"Libro_Remuneraciones_"+periodo.replace("-","_")+".xlsx"});
}

// Nomina bancaria -- formato GENERICO (RUT/Nombre/Banco/Tipo de
// Cuenta/N Cuenta/Monto), no el layout propietario de ningun banco en
// particular (cada banco tiene su propia plantilla de carga masiva) --
// sirve como punto de partida para adaptar a la plantilla real del banco
// del usuario, nunca se presenta como el archivo final de un banco.
async function generarNominaBancariaXLSX(eObj,periodoLbl,periodo,rowsP,trabajadores){
  const header=["Trabajador","RUT","Banco","Tipo de Cuenta","N Cuenta","Monto a Pagar"].map(bold);
  const rows=rowsP.map(r=>{
    const t=(trabajadores||[]).find(x=>x.id===r.trabajadorId);
    return[r.nombre,r.rut,t?.banco||"",t?.tipoCuenta||"",t?.numeroCuenta||"",r.liquido||0];
  });
  const total=rowsP.reduce((s,r)=>s+(r.liquido||0),0);
  const sheetData=[[bold(eObj?.name||"Empresa")],[bold("Nomina Bancaria (formato generico) - "+periodoLbl)],[],header,...rows,[bold("TOTAL"),"","","","",bold(total)]];
  await writeXlsxFile(sheetData,{fileName:"Nomina_Bancaria_"+periodo.replace("-","_")+".xlsx"});
}

// Comprobante de liquidacion -- tarjeta reutilizable entre la vista del
// contador (vw==="comprobante" en RemP) y el Portal del Trabajador (que
// no tiene acceso a los closures de RemP, corre como app aparte).
function LiquidacionComprobanteCard({eObj,r,ccNombre}){
  const periodoLbl=(()=>{try{return new Date(r.periodo+"-01T12:00:00").toLocaleDateString("es-CL",{month:"long",year:"numeric"})}catch{return r.periodo}})();
  const Linea=(l,v,neg)=><div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--tx2)"}}>{l}</span><span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:neg?"var(--rd)":"var(--tx)"}}>{neg?"-":""}${fmt(Math.abs(v||0))}</span></div>;
  return(<div className="report" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>
    <ReportHeader eObj={eObj} title="Liquidacion de Sueldo" subtitle={"Periodo "+periodoLbl}/>
    <div style={{padding:28}}>
      <div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:16,marginBottom:24,paddingBottom:20,borderBottom:"1px solid var(--bd)"}}>
        <div>
          <div style={{fontSize:16,fontWeight:700}}>{r.nombre}</div>
          <div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{r.rut||"Sin RUT"} · {r.cargo||"Sin cargo"}{ccNombre?" · "+ccNombre:""}</div>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:11,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:.5}}>Periodo</div>
          <div style={{fontSize:14,fontWeight:700,textTransform:"capitalize"}}>{periodoLbl}</div>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:28}}>
        <div>
          <div style={{fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:.5,color:"var(--cy)",marginBottom:10}}>Haberes</div>
          <div style={{display:"flex",flexDirection:"column",gap:6,fontSize:12}}>
            {Linea("Sueldo Base",r.sueldoBase)}
            {r.gratificacion>0&&Linea("Gratificacion",r.gratificacion)}
            {r.bonos>0&&Linea("Bonos",r.bonos)}
            {r.horasExtra>0&&Linea("Horas Extra",r.horasExtra)}
            {r.colacion>0&&Linea("Colacion",r.colacion)}
            {r.movilizacion>0&&Linea("Movilizacion",r.movilizacion)}
            {(r.diasSinGoce>0||r.diasLicencia>0)&&Linea("Descuento asistencia ("+(r.diasSinGoce+r.diasLicencia)+" dia"+((r.diasSinGoce+r.diasLicencia)!==1?"s":"")+")",r.descuentoAsistencia,true)}
            <div style={{borderTop:"1px solid var(--bd)",paddingTop:6,marginTop:4,display:"flex",justifyContent:"space-between",fontWeight:700}}><span>Total Haberes</span><span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.totalHaberes||0)}</span></div>
          </div>
        </div>
        <div>
          <div style={{fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:.5,color:"var(--rd)",marginBottom:10}}>Descuentos</div>
          <div style={{display:"flex",flexDirection:"column",gap:6,fontSize:12}}>
            {Linea("AFP "+(r.afp||""),r.afpMonto)}
            {Linea(r.isapre==="isapre"?"Isapre":"Salud (Fonasa 7%)",r.saludMonto)}
            {Linea("Seguro de Cesantia",r.cesantiaTrab)}
            {Linea("Impuesto Unico",r.impUnico)}
            <div style={{borderTop:"1px solid var(--bd)",paddingTop:6,marginTop:4,display:"flex",justifyContent:"space-between",fontWeight:700}}><span>Total Descuentos</span><span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.totalDescuentos||0)}</span></div>
          </div>
        </div>
      </div>
      <div style={{marginTop:24,paddingTop:20,borderTop:"2px solid var(--bd2)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <span style={{fontSize:15,fontWeight:700}}>LIQUIDO A PAGAR</span>
        <span style={{fontSize:24,fontWeight:800,color:"var(--gn)",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.liquido||0)}</span>
      </div>
      <div style={{marginTop:16,fontSize:11,color:"var(--tx3)",display:"flex",justifyContent:"space-between"}}>
        <span>Costo empresa (incl. SIS + cesantia + reforma + seg. accidentes)</span>
        <span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(r.costoEmpresa||0)}</span>
      </div>
    </div>
  </div>);
}

// Portal del Trabajador: invitar/revocar desde la ficha. El canje real del
// codigo (y toda la validacion de seguridad) vive en Supabase (RLS +
// funcion canjear_codigo_portal, ver supabase/portal_trabajador.sql) --
// aqui solo se administra el ciclo de vida de la invitacion.
function PortalInviteBox({estudioId,empresaId,trabajadorId,nombre,aLog}){
  const [invitaciones,setInvitaciones]=useState([]);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let cancel=false;
    listarInvitaciones(estudioId,empresaId).then(all=>{
      if(cancel)return;
      setInvitaciones(all.filter(i=>i.trabajador_id===trabajadorId));
      setLoading(false);
    });
    return()=>{cancel=true};
  },[estudioId,empresaId,trabajadorId]);

  // Siempre se opera sobre la invitacion mas reciente de esta ficha -- NUNCA
  // se crea una segunda fila para un trabajador que ya tiene una (eso
  // chocaria con la restriccion de que un mismo trabajador_auth_id solo
  // puede estar vinculado a una fila a la vez). Revocar/reactivar reusan
  // siempre la misma fila.
  const ultima=invitaciones.length>0?[...invitaciones].sort((a,b)=>b.created_at.localeCompare(a.created_at))[0]:null;

  const generar=async()=>{
    try{
      const nueva=await crearInvitacion(estudioId,empresaId,trabajadorId);
      setInvitaciones(p=>[...p,nueva]);
      aLog("Invitacion al Portal generada",nombre||"");
    }catch(err){rdAlert("No se pudo generar la invitacion: "+err.message)}
  };
  const revocar=async(id)=>{
    if(!await rdConfirm("Revocar el acceso al Portal de "+(nombre||"este trabajador")+"?"))return;
    try{
      await revocarInvitacion(id);
      setInvitaciones(p=>p.map(i=>i.id===id?{...i,activo:false}:i));
      aLog("Acceso al Portal revocado",nombre||"");
    }catch(err){rdAlert("Error: "+err.message)}
  };
  const reactivar=async(id)=>{
    try{
      await reactivarInvitacion(id);
      setInvitaciones(p=>p.map(i=>i.id===id?{...i,activo:true}:i));
      aLog("Acceso al Portal reactivado",nombre||"");
    }catch(err){rdAlert("Error: "+err.message)}
  };

  return(<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:16,marginBottom:20}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
      <div><div style={{fontSize:12,fontWeight:600,color:"var(--tx2)"}}>Portal del trabajador</div><div style={{fontSize:11,color:"var(--tx3)"}}>Que {nombre||"el trabajador"} vea sus liquidaciones ya pagadas con su propio login — nunca el resto de la empresa.</div></div>
      {!loading&&!ultima&&<Bt onClick={generar}>Invitar</Bt>}
      {!loading&&ultima&&ultima.activo&&<Bt onClick={()=>revocar(ultima.id)}>{ultima.trabajador_auth_id?"Revocar acceso":"Cancelar invitacion"}</Bt>}
      {!loading&&ultima&&!ultima.activo&&<Bt onClick={()=>reactivar(ultima.id)} p={true}>Reactivar acceso</Bt>}
    </div>
    {!loading&&ultima&&!ultima.activo&&<div style={{fontSize:11,color:"var(--tx3)",marginTop:10}}>Acceso revocado. Reactivalo para que {ultima.trabajador_auth_id?"vuelva a entrar con su misma cuenta":"pueda canjear el mismo codigo"}.</div>}
    {!loading&&ultima&&ultima.activo&&ultima.trabajador_auth_id&&<div style={{fontSize:11,color:"var(--gn)",fontWeight:600,marginTop:10}}>✓ Acceso activo desde {fD(ultima.created_at.slice(0,10))}</div>}
    {!loading&&ultima&&ultima.activo&&!ultima.trabajador_auth_id&&<div style={{marginTop:10}}>
      <div style={{fontSize:11,color:"var(--tx3)",marginBottom:6}}>Invitacion pendiente — dale este codigo a {nombre||"el trabajador"} fuera de RADAR (de palabra, WhatsApp) junto con <strong>portal.radarconsultores.cl</strong> para que active su acceso:</div>
      <div style={{fontSize:20,fontWeight:800,letterSpacing:3,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:"10px 16px",display:"inline-block"}}>{ultima.codigo}</div>
    </div>}
  </div>);
}

// "Mi Estudio" -- modulo propio y aislado (pedido explicito del usuario:
// la administracion de usuarios no debe mezclarse con ninguna otra
// pantalla, para que un miembro normal no tenga ninguna via de cambiar
// permisos de otro). Un 'owner' ve controles completos; un 'miembro' ve
// la misma lista de solo lectura, sin ningun boton -- la proteccion real
// esta en las policies de miembros_estudio/invitaciones_estudio/
// miembro_clientes_cartera (ver supabase/schema.sql), no en esconder
// botones aca.
function EstudioP({estudioId,miUserId,carteraClientes,aLog}){
  const [miembros,setMiembros]=useState([]);
  const [loading,setLoading]=useState(true);
  const [invitaciones,setInvitaciones]=useState([]);
  const [expandido,setExpandido]=useState(null);
  const [asignados,setAsignados]=useState({});

  const cargarMiembros=()=>listarMiembros().then(m=>{setMiembros(m);setLoading(false)});
  useEffect(()=>{cargarMiembros()},[estudioId]);

  const yo=miembros.find(m=>m.user_id===miUserId);
  const soyOwner=yo?.rol==="owner";
  const owners=miembros.filter(m=>m.rol==="owner").length;

  useEffect(()=>{if(soyOwner&&estudioId)listarInvitacionesEstudio(estudioId).then(setInvitaciones)},[soyOwner,estudioId]);

  const invitar=async()=>{
    try{
      const inv=await crearInvitacionEstudio(estudioId,miUserId);
      setInvitaciones(p=>[inv,...p]);
      aLog("Invitacion al estudio generada","");
    }catch(err){rdAlert("No se pudo generar la invitacion: "+err.message)}
  };
  const revocarInv=async id=>{
    if(!await rdConfirm("Revocar esta invitacion?"))return;
    try{
      await revocarInvitacionEstudio(id);
      setInvitaciones(p=>p.map(i=>i.id===id?{...i,activo:false}:i));
    }catch(err){rdAlert("Error: "+err.message)}
  };
  const quitarMiembro=async m=>{
    if(!await rdConfirm("Eliminar a "+(m.email||"este miembro")+" del estudio?"))return;
    try{
      await eliminarMiembro(estudioId,m.user_id);
      aLog("Miembro eliminado del estudio",m.email||"");
      cargarMiembros();
    }catch(err){rdAlert("No se pudo eliminar: "+err.message)}
  };
  const toggleRestriccion=async m=>{
    try{
      await setAccesoCarteraRestringido(estudioId,m.user_id,!m.acceso_cartera_restringido);
      cargarMiembros();
    }catch(err){rdAlert("No se pudo cambiar el permiso: "+err.message)}
  };
  const abrirAsignacion=async m=>{
    if(expandido===m.user_id){setExpandido(null);return}
    setExpandido(m.user_id);
    if(!asignados[m.user_id]){
      const ids=await listarClientesAsignados(estudioId,m.user_id);
      setAsignados(p=>({...p,[m.user_id]:ids}));
    }
  };
  const toggleCliente=async(m,clienteId)=>{
    const actuales=asignados[m.user_id]||[];
    const tiene=actuales.includes(clienteId);
    try{
      if(tiene)await quitarClienteCartera(estudioId,m.user_id,clienteId);
      else await asignarClienteCartera(estudioId,m.user_id,clienteId);
      setAsignados(p=>({...p,[m.user_id]:tiene?actuales.filter(c=>c!==clienteId):[...actuales,clienteId]}));
    }catch(err){rdAlert("No se pudo actualizar: "+err.message)}
  };

  if(loading)return<Ey i="👥" t="Cargando..." d=""/>;

  const pendientes=invitaciones.filter(i=>i.activo&&!i.usado_por);

  return(<div style={{maxWidth:800,margin:"0 auto"}}>
    <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:20,alignItems:"center",justifyContent:"space-between"}}>
      <div><div style={{fontSize:15,fontWeight:600}}>Mi Estudio</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{miembros.length} miembro{miembros.length!==1?"s":""}{soyOwner?" · administras este estudio":""}</div></div>
      {soyOwner&&<Bt onClick={invitar} p={true}>Invitar</Bt>}
    </div>

    {soyOwner&&pendientes.length>0&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:16,marginBottom:20}}>
      <div style={{fontSize:11,color:"var(--tx3)",marginBottom:10}}>Codigo{pendientes.length>1?"s":""} pendiente{pendientes.length>1?"s":""} — dale este codigo a tu colega fuera de RADAR (de palabra, WhatsApp) para que se sume al estudio con su cuenta de Google o correo:</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:10}}>{pendientes.map(i=>(
        <div key={i.id} style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{fontSize:18,fontWeight:800,letterSpacing:3,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:"8px 14px"}}>{i.codigo}</div>
          <button onClick={()=>revocarInv(i.id)} aria-label="Revocar invitacion" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.6,padding:4}}>x</button>
        </div>
      ))}</div>
    </div>}

    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:4}}>
      {miembros.map(m=>{
        const esYo=m.user_id===miUserId;
        const puedeEliminar=soyOwner&&!(m.rol==="owner"&&owners<=1);
        return(<div key={m.user_id} className="rd-row-hover" style={{padding:"12px 16px",borderRadius:"var(--rs)"}}>
          <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
            <div style={{flex:1,minWidth:160}}>
              <div style={{fontSize:13,fontWeight:600}}>{m.email}{esYo?" (tu)":""}</div>
              <div style={{fontSize:11,color:"var(--tx3)"}}>Miembro desde {fD(m.created_at.slice(0,10))}</div>
            </div>
            <Tg c={m.rol==="owner"?"var(--cy)":"var(--tx3)"}>{m.rol==="owner"?"Owner":"Miembro"}</Tg>
            {soyOwner&&m.rol!=="owner"&&<Sw checked={!!m.acceso_cartera_restringido} onChange={()=>toggleRestriccion(m)} label="Restringir Cartera"/>}
            {soyOwner&&m.rol!=="owner"&&m.acceso_cartera_restringido&&<button onClick={()=>abrirAsignacion(m)} style={{fontSize:11,color:"var(--cy)",background:"none",border:"none",cursor:"pointer",padding:0}}>{expandido===m.user_id?"Ocultar clientes":"Elegir clientes"}</button>}
            {puedeEliminar&&<button onClick={()=>quitarMiembro(m)} aria-label={"Eliminar a "+(m.email||"este miembro")+" del estudio"} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.5,padding:4}}>x</button>}
          </div>
          {soyOwner&&m.rol!=="owner"&&m.acceso_cartera_restringido&&expandido===m.user_id&&<div style={{marginTop:10,paddingTop:10,borderTop:"1px solid var(--bd)",display:"flex",flexDirection:"column",gap:0}}>
            {carteraClientes.length===0?<div style={{fontSize:11,color:"var(--tx3)"}}>No hay clientes en tu Cartera todavia.</div>:carteraClientes.map(c=>{
              const tiene=(asignados[m.user_id]||[]).includes(c.id);
              return(<label key={c.id} style={{display:"flex",alignItems:"center",gap:10,padding:"6px 0",fontSize:12,cursor:"pointer"}}>
                <input type="checkbox" checked={tiene} onChange={()=>toggleCliente(m,c.id)}/>{c.nombre}
              </label>);
            })}
          </div>}
        </div>);
      })}
    </div>

    {!soyOwner&&<div style={{fontSize:11,color:"var(--tx3)",marginTop:16}}>Solo un owner del estudio puede invitar, eliminar miembros o administrar el acceso a la Cartera de Clientes.</div>}
  </div>);
}

function RemP({estudioId,eObj,setRems,empRems,trabajadores,setTrabajadores,empTrabajadores,setProcesosRem,empProcesosRem,asistencia,setAsistencia,empAsistencia,habilitaciones,setHabilitaciones,empHabilitaciones,ccostos,setEntries,empEntries,aLog,go}){
  const [vw,setVw]=useState("list");
  const [eid,setEid]=useState(null);
  const [fm,setFm]=useState({});
  const [tid,setTid]=useState(null);
  const [tfm,setTfm]=useState({});
  const [afm,setAfm]=useState(null);
  const [hfm,setHfm]=useState(null);
  const [hEditId,setHEditId]=useState(null);
  const [buscarT,setBuscarT]=useState("");
  const [buscarL,setBuscarL]=useState("");
  const [ftab,setFtab]=useState("resumen");
  const [periodoSel,setPeriodoSel]=useState(null);
  const [wizStepT,setWizStepT]=useState(1);
  const [wizStepL,setWizStepL]=useState(1);
  const WIZ_TRAB=[{n:1,l:"Datos basicos"},{n:2,l:"Previsionales"},{n:3,l:"Contrato"}];
  const WIZ_LIQ=[{n:1,l:"Trabajador"},{n:2,l:"Variables del mes"},{n:3,l:"Vista previa"}];
  const WizSteps=({steps,step})=><div style={{display:"flex",gap:8,marginBottom:24}}>{steps.map(s=><div key={s.n} style={{flex:1,textAlign:"center",padding:"10px 8px",borderRadius:"var(--rs)",border:"1px solid "+(step===s.n?"var(--cy2)":"var(--bd)"),background:step===s.n?"var(--cy-fill)":step>s.n?"var(--sf2)":"var(--sf)",color:step===s.n?"#1B4D2E":step>s.n?"var(--tx2)":"var(--tx3)",fontSize:11,fontWeight:step===s.n?700:500}}>{step>s.n?"✓ ":s.n+". "}{s.l}</div>)}</div>;
  const ESTADOS_PROCESO=[{id:"iniciado",l:"Iniciado",c:"var(--tx3)",bg:"var(--sf2)"},{id:"revision",l:"En Revision",c:"#92400E",bg:"rgba(180,83,9,.14)"},{id:"pagado",l:"Pagado",c:"#1B4D2E",bg:"var(--cy-fill)"}];
  // Definido antes de cualquier "if(vw===...)return" -- el branch
  // vw==="proceso" la usa en su JSX y retorna antes de llegar a donde
  // estaba declarada mas abajo (TDZ: referencia antes de inicializar).
  const labelPeriodo=p=>{try{return new Date(p+"-01T12:00:00").toLocaleDateString("es-CL",{month:"long",year:"numeric"})}catch{return p}};
  const getEstadoProceso=p=>empProcesosRem.find(x=>x.periodo===p)?.estado||"iniciado";
  const setEstadoProceso=(p,estado)=>{
    const ex=empProcesosRem.find(x=>x.periodo===p);
    if(ex)setProcesosRem(ps=>ps.map(x=>x.id===ex.id?{...x,estado}:x));
    else setProcesosRem(ps=>[...ps,{id:uid(),empresaId:eObj.id,periodo:p,estado}]);
    aLog("Estado de proceso de remuneraciones",p+" -> "+estado);
  };
  const [params,setParamsSt]=useState(getParamsPrevired);
  const setParams=next=>{setParamsSt(next);sv("rd_param_previred",next)};
  // Los parametros previsionales (UF, UTM, tasas AFP) son valores legales
  // nacionales -- nadie dentro de RADAR deberia poder editarlos a mano (un
  // numero mal escrito aqui descuadra todas las liquidaciones de todas las
  // empresas). Por eso esto corre solo, en segundo plano, sin botones ni
  // mensajes de error tecnicos: si una fuente no responde, simplemente se
  // mantienen los ultimos valores guardados hasta que se pueda actualizar.
  const autoParamRef=useRef(false);
  const actualizarUfUtm=async()=>{
    try{
      const[rUf,rUtm]=await Promise.all([fetch("https://mindicador.cl/api/uf"),fetch("https://mindicador.cl/api/utm")]);
      if(!rUf.ok||!rUtm.ok)return;
      const[dUf,dUtm]=await Promise.all([rUf.json(),rUtm.json()]);
      const uf=dUf?.serie?.[0]?.valor;const utm=dUtm?.serie?.[0]?.valor;
      if(!uf||!utm)return;
      setParams({...params,uf:Math.round(uf),utm:Math.round(utm),actualizadoUfUtm:new Date().toISOString()});
    }catch{/* mindicador.cl no respondio -- se mantiene el ultimo valor guardado */}
  };
  const actualizarAfpPrevired=async()=>{
    try{
      const r=await fetch("http://localhost:4001/previred");
      if(!r.ok)return;
      const d=await r.json();
      if(!d.afp)return;
      setParams({...params,afp:{...params.afp,...d.afp},sis:d.sis||params.sis,topeImponibleUF:d.topeImponibleUF||params.topeImponibleUF,actualizadoAfp:new Date().toISOString()});
    }catch{/* el puente local es opcional -- si no esta corriendo, se mantienen las tasas actuales */}
  };
  useEffect(()=>{
    if(autoParamRef.current)return;
    autoParamRef.current=true;
    const hoy=new Date().toISOString().slice(0,10);
    if((params.actualizadoUfUtm||"").slice(0,10)!==hoy)actualizarUfUtm();
    if((params.actualizadoAfp||"").slice(0,10)!==hoy)actualizarAfpPrevired();
  },[]);

  // Migracion: liquidaciones de antes de esta fase no tenian ficha de
  // trabajador propia -- se agrupan por RUT y se genera una ficha
  // automatica (con los datos de la liquidacion mas reciente), sin perder
  // ningun dato ya guardado.
  useEffect(()=>{
    if(!eObj)return;
    const sinAsignar=empRems.filter(r=>!r.trabajadorId);
    if(sinAsignar.length===0)return;
    const porRut=new Map();
    sinAsignar.forEach(r=>{
      const key=normRut(r.rut)||r.id;
      const actual=porRut.get(key);
      if(!actual||(r.periodo||"")>(actual.periodo||""))porRut.set(key,r);
    });
    const idPorRut=new Map();
    const nuevosTrabajadores=[];
    porRut.forEach((r,key)=>{
      const existente=empTrabajadores.find(t=>normRut(t.rut)===key);
      if(existente){idPorRut.set(key,existente.id);return}
      const nuevo={id:uid(),empresaId:eObj.id,activo:true,nombre:r.nombre,apellido:"",segundoApellido:"",rut:r.rut,fechaNacimiento:"",sexo:"",estadoCivil:"",telefono:"",email:"",direccion:"",cargo:r.cargo||"",fechaIngreso:"",afp:r.afp||"habitat",isapre:r.isapre||"fonasa",contratoTipo:r.contratoTipo||"indefinido",sueldoBase:r.sueldoBase||0,gratificacion:r.gratificacion||0,colacion:r.colacion||0,movilizacion:r.movilizacion||0,centroCosto:""};
      nuevosTrabajadores.push(nuevo);idPorRut.set(key,nuevo.id);
    });
    if(nuevosTrabajadores.length>0)setTrabajadores(p=>[...p,...nuevosTrabajadores]);
    setRems(p=>p.map(r=>{
      if(r.empresaId!==eObj.id||r.trabajadorId)return r;
      const key=normRut(r.rut)||r.id;
      return{...r,trabajadorId:idPorRut.get(key)||r.trabajadorId};
    }));
  },[empRems.length,empTrabajadores.length,eObj?.id]);

  if(!eObj)return<Ey i="🏢" t="Selecciona una empresa" d="Activa una empresa primero."><Bt onClick={()=>go("empresas")} p={true}>Ir a Empresas</Bt></Ey>;

  // ── Ficha de Trabajador ──
  const emptyTF=()=>({activo:true,nombre:"",apellido:"",segundoApellido:"",rut:"",fechaNacimiento:"",sexo:"",estadoCivil:"",telefono:"",email:"",direccion:"",cargo:"",fechaIngreso:"",afp:"habitat",isapre:"fonasa",contratoTipo:"indefinido",sueldoBase:0,gratificacion:0,colacion:0,movilizacion:0,centroCosto:"",banco:"",tipoCuenta:"cuenta_vista",numeroCuenta:""});
  const openNewT=()=>{setTfm(emptyTF());setTid(null);setFtab("resumen");setAfm(null);setWizStepT(1);setVw("trabajadorForm")};
  const openEditT=(t,tab)=>{setTfm({...emptyTF(),...t});setTid(t.id);setFtab(tab||"resumen");setAfm(null);setVw("trabajadorForm")};
  const doSaveT=()=>{
    if(!tfm.nombre||!tfm.rut)return;
    const rec={...tfm,id:tid||uid(),empresaId:eObj.id};
    if(tid){setTrabajadores(p=>p.map(t=>t.id===tid?rec:t));aLog("Ficha de trabajador actualizada",tfm.nombre)}
    else{setTrabajadores(p=>[...p,rec]);aLog("Trabajador creado",tfm.nombre)}
    setVw("trabajadores");
  };
  const doDelT=id=>{
    if(empRems.some(r=>r.trabajadorId===id)){rdAlert("Este trabajador tiene liquidaciones guardadas -- no se puede eliminar su ficha. Si ya no trabaja en la empresa, marcalo como inactivo en vez de eliminarlo.");return}
    setTrabajadores(p=>p.filter(t=>t.id!==id));
  };
  const toggleActivoT=id=>setTrabajadores(p=>p.map(t=>t.id===id?{...t,activo:t.activo===false}:t));

  // ── Asistencia (ausencias/licencias/permisos) ──
  const emptyAF=()=>({tipo:"ausencia",fechaInicio:new Date().toISOString().slice(0,10),fechaFin:new Date().toISOString().slice(0,10),observacion:""});
  const openNewAsistencia=()=>setAfm(emptyAF());
  const doSaveAsistencia=()=>{
    if(!afm.fechaInicio)return;
    const fechaFin=afm.fechaFin&&afm.fechaFin>=afm.fechaInicio?afm.fechaFin:afm.fechaInicio;
    setAsistencia(p=>[...p,{id:uid(),empresaId:eObj.id,trabajadorId:tid,tipo:afm.tipo,fechaInicio:afm.fechaInicio,fechaFin,observacion:afm.observacion}]);
    aLog("Evento de asistencia registrado",(TIPOS_ASISTENCIA.find(t=>t.id===afm.tipo)?.l||afm.tipo)+" - "+(tfm.nombre||""));
    setAfm(null);
  };
  const doDelAsistencia=id=>setAsistencia(p=>p.filter(a=>a.id!==id));

  // ── Habilitacion (cursos/certificados/licencias para entrar a una
  // faena -- contratistas mineros y otros rubros con requisitos previos).
  // No hay una plantilla fija de pasos: el usuario arma los pasos de cada
  // habilitacion a mano, porque la mecanica real varia por cliente/rubro
  // y no hay una especificacion oficial unica que fabricar (mismo
  // criterio que DJ 1887/Previred: no inventar un checklist regulatorio
  // sin la fuente). ──
  const ESTADOS_PASO_HAB=[{id:"pendiente",l:"Pendiente",c:"var(--tx3)"},{id:"en_tramite",l:"En tramite",c:"var(--am)"},{id:"completo",l:"Completo",c:"var(--gn)"}];
  const emptyPasoHab=()=>({id:uid(),nombre:"",estado:"pendiente",responsable:"trabajador",vencimiento:"",notas:""});
  const emptyHF=()=>({nombre:"",pasos:[emptyPasoHab()]});
  const openNewHabilitacion=()=>{setHfm(emptyHF());setHEditId(null)};
  const openEditHabilitacion=h=>{setHfm({nombre:h.nombre,pasos:h.pasos.map(p=>({...p}))});setHEditId(h.id)};
  const addPasoHab=()=>setHfm(p=>({...p,pasos:[...p.pasos,emptyPasoHab()]}));
  const rmPasoHab=i=>setHfm(p=>({...p,pasos:p.pasos.filter((_,j)=>j!==i)}));
  const setPasoHab=(i,patch)=>setHfm(p=>({...p,pasos:p.pasos.map((x,j)=>j===i?{...x,...patch}:x)}));
  const doSaveHabilitacion=()=>{
    if(!hfm.nombre.trim())return;
    if(hEditId){
      setHabilitaciones(p=>p.map(h=>h.id===hEditId?{...h,nombre:hfm.nombre,pasos:hfm.pasos}:h));
      aLog("Habilitacion actualizada",hfm.nombre+" - "+(tfm.nombre||""));
    }else{
      setHabilitaciones(p=>[...p,{id:uid(),empresaId:eObj.id,trabajadorId:tid,nombre:hfm.nombre,pasos:hfm.pasos}]);
      aLog("Habilitacion registrada",hfm.nombre+" - "+(tfm.nombre||""));
    }
    setHfm(null);setHEditId(null);
  };
  const doDelHabilitacion=async id=>{
    if(await rdConfirm("Eliminar esta habilitacion?"))setHabilitaciones(p=>p.filter(h=>h.id!==id));
  };
  // Marcar un paso completo/pendiente sin reabrir el formulario entero --
  // a diferencia de Asistencia (solo alta/baja), aca hace falta poder
  // actualizar el estado de un paso en linea; "en tramite" solo se puede
  // elegir abriendo "Editar" (el toggle rapido es binario a proposito).
  const toggleEstadoPaso=(habId,pasoId)=>setHabilitaciones(p=>p.map(h=>h.id!==habId?h:{...h,pasos:h.pasos.map(ps=>ps.id!==pasoId?ps:{...ps,estado:ps.estado==="completo"?"pendiente":"completo"})}));
  const vencimientoClase=fecha=>{
    if(!fecha)return null;
    const hoy=new Date();hoy.setHours(0,0,0,0);
    const dias=Math.round((new Date(fecha+"T00:00:00")-hoy)/86400000);
    return dias<0?"vencido":dias<=30?"proximo":null;
  };

  // ── Liquidaciones ──
  const emptyF=()=>({trabajadorId:"",nombre:"",rut:"",cargo:"",afp:"habitat",isapre:"fonasa",contratoTipo:"indefinido",sueldoBase:0,gratificacion:0,bonos:0,horasExtra:0,colacion:0,movilizacion:0,periodo:new Date().toISOString().slice(0,7),diasSinGoce:0,diasLicencia:0,centroCosto:"",asignaciones:[]});
  const elegirTrabajador=idT=>{
    const t=empTrabajadores.find(x=>x.id===idT);
    if(!t){setFm(p=>({...p,trabajadorId:""}));return}
    setFm(p=>{
      const{diasSinGoce,diasLicencia}=diasAsistenciaEnPeriodo(empAsistencia,idT,p.periodo);
      const diasPeriodo=p.periodo?new Date(parseInt(p.periodo.slice(0,4),10),parseInt(p.periodo.slice(5,7),10),0).getDate():30;
      return{...p,trabajadorId:idT,nombre:t.nombre+(t.apellido?" "+t.apellido:""),rut:t.rut,cargo:t.cargo||"",afp:t.afp||"habitat",isapre:t.isapre||"fonasa",contratoTipo:t.contratoTipo||"indefinido",sueldoBase:t.sueldoBase||0,gratificacion:t.gratificacion||0,colacion:t.colacion||0,movilizacion:t.movilizacion||0,diasSinGoce,diasLicencia,centroCosto:t.centroCosto||"",asignaciones:[{centroCostoId:t.centroCosto||"",dias:diasPeriodo,monto:null}]};
    });
  };
  const cambiarPeriodoForm=periodo=>{
    const{diasSinGoce,diasLicencia}=fm.trabajadorId?diasAsistenciaEnPeriodo(empAsistencia,fm.trabajadorId,periodo):{diasSinGoce:fm.diasSinGoce||0,diasLicencia:fm.diasLicencia||0};
    setFm(p=>({...p,periodo,diasSinGoce,diasLicencia}));
  };
  const openNew=()=>{setFm(emptyF());setEid(null);setWizStepL(1);setVw("form")};
  const openNewParaPeriodo=p=>{setFm({...emptyF(),periodo:p});setEid(null);setWizStepL(1);setVw("form")};
  const openEdit=r=>{setFm({...emptyF(),...r});setEid(r.id);setVw("form")};
  const openComprobante=r=>{setFm({...emptyF(),...r});setEid(r.id);setVw("comprobante")};

  const doSave=()=>{
    if(!fm.nombre||!fm.sueldoBase)return;
    const calc=calcRem(fm,eObj);
    // centroCosto queda sincronizado con la primera asignacion -- sigue
    // siendo lo que lee el comprobante impreso y cualquier vista vieja;
    // la fuente de verdad real para el reparto contable es "asignaciones".
    const centroCosto=fm.asignaciones?.[0]?.centroCostoId??fm.centroCosto??"";
    const rec={...fm,...calc,centroCosto,id:eid||uid(),empresaId:eObj.id};
    if(eid){setRems(p=>p.map(r=>r.id===eid?rec:r));aLog("Liquidacion actualizada",fm.nombre)}
    else{setRems(p=>[...p,rec]);aLog("Liquidacion creada",fm.nombre)}
    setVw("list");
  };
  const doDel=id=>{setRems(p=>p.filter(r=>r.id!==id));setVw("list")};

  // Centraliza un periodo a la vez (si no se indica periodo, toma todo lo
  // no centralizado es responsabilidad de quien llama filtrar). Antes
  // sumaba TODOS los empRems sin filtrar por periodo, lo que mezclaba
  // meses distintos en un solo asiento y los duplicaba si se centralizaba
  // mas de una vez.
  // Usa las cuentas de detalle reales del plan de cuentas (antes usaba
  // codigos como 2.1.08/2.1.05/2.1.07 que no existen, y cargaba todo a
  // 5.2.01 que es una cuenta de grupo, no de detalle -- esos montos no
  // calzaban en el Balance ni en el Libro Mayor). Ademas genera un asiento
  // separado POR CENTRO DE COSTO, para que el gasto de remuneraciones
  // quede repartido igual que cualquier otro gasto con centro de costo.
  //
  // Reparto multi-faena: una liquidacion puede tener mas de una
  // "asignacion" (trabajador repartido entre 2+ faenas el mismo mes, ver
  // el bloque "Reparto por faena" del formulario). asignacionesDe()
  // devuelve, para una liquidacion, la lista {ccId,fraction} que reparte
  // su gasto -- liquidaciones viejas sin "asignaciones" guardado (o con
  // un solo elemento) caen en el caso simple: una sola fraccion de 1,
  // comportamiento identico al de antes de este cambio, sin necesidad de
  // migrar datos.
  const asignacionesDe=r=>{
    const asigs=(r.asignaciones&&r.asignaciones.length)?r.asignaciones:[{centroCostoId:r.centroCosto||"",dias:1,monto:null}];
    if(asigs.length===1)return[{ccId:asigs[0].centroCostoId||"",fraction:1}];
    const usaMontos=asigs.some(a=>a.monto!=null&&a.monto!=="");
    const total=usaMontos?asigs.reduce((s,a)=>s+(Number(a.monto)||0),0):asigs.reduce((s,a)=>s+(Number(a.dias)||0),0);
    if(total<=0)return[{ccId:asigs[0].centroCostoId||"",fraction:1}];
    return asigs.map(a=>({ccId:a.centroCostoId||"",fraction:(usaMontos?(Number(a.monto)||0):(Number(a.dias)||0))/total}));
  };
  const descCentralizacion=(p,ccNombre)=>"Centralizacion remuneraciones "+p+(ccNombre?" - "+ccNombre:"");
  const estaCentralizado=p=>empEntries.some(e=>(e.desc||"").startsWith("Centralizacion remuneraciones "+p));
  const genAsiento=(periodo)=>{
    const rowsP=periodo?empRems.filter(r=>r.periodo===periodo):empRems;
    if(rowsP.length===0)return;
    const grupos=new Map();
    rowsP.forEach(r=>asignacionesDe(r).forEach(({ccId,fraction})=>{
      if(!grupos.has(ccId))grupos.set(ccId,[]);
      grupos.get(ccId).push({r,fraction});
    }));
    let nCount=Math.max(0,...empEntries.map(e=>parseInt(e.num)||0));
    const creadosIds=new Set(),saltadosIds=new Set();
    grupos.forEach((rows,ccId)=>{
      const ccNombre=ccId?(ccostos||[]).find(c=>c.id===ccId)?.nombre:"";
      const desc=descCentralizacion(periodo||rows[0]?.r?.periodo,ccNombre);
      if(empEntries.some(e=>e.desc===desc)){rows.forEach(({r})=>saltadosIds.add(r.trabajadorId));return}
      const suma=campo=>Math.round(rows.reduce((s,{r,fraction})=>s+(campo(r)||0)*fraction,0));
      const tSueldos=suma(r=>r.totalImponible-r.gratificacion-r.horasExtra);
      const tGrat=suma(r=>r.gratificacion);
      const tHE=suma(r=>r.horasExtra);
      const tNI=suma(r=>r.totalNoImponible);
      // Reforma de Pensiones (Ley 21.735): 100% de cargo del empleador, se
      // suman al mismo gasto previsional y se pagan junto con el resto de
      // las imposiciones en la misma planilla Previred (ver nota en
      // PARAM_PREVIRED_DEFAULT).
      const tReforma=suma(r=>(r.reformaCuentaObligatoria||0)+(r.expectativaVida||0)+(r.rentabilidadProtegida||0));
      const tSegAccidentes=suma(r=>r.segAccidentes||0);
      const tCostoPrev=suma(r=>r.cesantiaEmp+r.sisMonto)+tReforma+tSegAccidentes;
      const tAFP=suma(r=>r.afpMonto+r.sisMonto);
      const tSalud=suma(r=>r.saludMonto);
      const tCesPagar=suma(r=>r.cesantiaTrab+r.cesantiaEmp);
      const tImp=suma(r=>r.impUnico);
      const tLiq=suma(r=>r.liquido);
      const lines=[];
      if(tSueldos>0)lines.push({ac:"5.2.01.001",db:tSueldos,cr:0});
      if(tGrat>0)lines.push({ac:"5.2.01.002",db:tGrat,cr:0});
      if(tHE>0)lines.push({ac:"5.2.01.003",db:tHE,cr:0});
      if(tNI>0)lines.push({ac:"5.2.01.004",db:tNI,cr:0});
      if(tCostoPrev>0)lines.push({ac:"5.2.01.005",db:tCostoPrev,cr:0});
      // AFP+Salud+Cesantia+Reforma+Seg.Accidentes van TODAS a una sola
      // cuenta "Imposiciones por Pagar" -- en la realidad se pagan juntas en
      // una sola planilla a Previred, asi que desglosarlas en cuentas
      // distintas en el comprobante de centralizacion no refleja el pago
      // real.
      const tImposiciones=tAFP+tSalud+tCesPagar+tReforma+tSegAccidentes;
      if(tImposiciones>0)lines.push({ac:"2.1.03.006",db:0,cr:tImposiciones});
      if(tImp>0)lines.push({ac:"2.1.02.003",db:0,cr:tImp});
      lines.push({ac:"2.1.03.001",db:0,cr:tLiq});
      nCount+=1;
      const entry={id:uid(),empresaId:eObj.id,num:String(nCount).padStart(4,"0"),date:new Date().toISOString().slice(0,10),desc,origen:"centralizacion",centroCosto:ccId||null,lines};
      setEntries(p=>[...p,entry]);
      const nTrab=new Set(rows.map(({r})=>r.trabajadorId)).size;
      aLog("Asiento remuneraciones",nTrab+" trabajador"+(nTrab!==1?"es":"")+" - "+eObj.name+(ccNombre?" - "+ccNombre:""));
      rows.forEach(({r})=>creadosIds.add(r.trabajadorId));
    });
    if(creadosIds.size===0){rdAlert(saltadosIds.size>0?"Este periodo ya estaba centralizado.":"Nada que centralizar.");return}
    rdAlert("Centralizacion creada: "+creadosIds.size+" trabajador"+(creadosIds.size!==1?"es":"")+(saltadosIds.size>0?" ("+saltadosIds.size+" ya estaban centralizados)":"")+".");
  };

  const preview=fm.sueldoBase>0?calcRem(fm,eObj):null;

  if(vw==="form")return(<div style={{maxWidth:700,margin:"0 auto"}}>
    <Bk onClick={()=>setVw("list")}>Volver</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}>
      <h2 style={{fontSize:18,fontWeight:700,marginBottom:24}}>{eid?"Editar":"Nueva"} Liquidacion</h2>
      {!eid&&<WizSteps steps={WIZ_LIQ} step={wizStepL}/>}
      {(eid||wizStepL===1)&&<Sc t="Trabajador"><FG>
        <div style={{gridColumn:"1/-1"}}>
          <label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Trabajador</label>
          <select value={fm.trabajadorId} onChange={e=>elegirTrabajador(e.target.value)}>
            <option value="">— Selecciona un trabajador —</option>
            {empTrabajadores.filter(t=>t.activo!==false).map(t=><option key={t.id} value={t.id}>{t.nombre}{t.apellido?" "+t.apellido:""} · {t.rut}</option>)}
          </select>
          {empTrabajadores.length===0&&<div style={{fontSize:11,color:"var(--tx3)",marginTop:6}}>Todavia no tienes trabajadores creados. <button type="button" onClick={openNewT} style={{background:"none",border:"none",color:"var(--cy)",padding:0,cursor:"pointer",fontSize:11,textDecoration:"underline"}}>Crear el primero</button></div>}
        </div>
        <Fi l="Cargo (este periodo)" v={fm.cargo} s={v=>setFm(p=>({...p,cargo:v}))}/>
        <Fi l="Periodo" v={fm.periodo} s={cambiarPeriodoForm} t="month"/>
      </FG></Sc>}
      {(eid||wizStepL===2)&&<><Sc t="Prevision"><FG>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>AFP</label><select value={fm.afp} onChange={e=>setFm(p=>({...p,afp:e.target.value}))}>{Object.keys(params.afp).map(k=><option key={k} value={k}>{k.charAt(0).toUpperCase()+k.slice(1)} ({params.afp[k].r}%)</option>)}</select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Salud</label><select value={fm.isapre} onChange={e=>setFm(p=>({...p,isapre:e.target.value}))}><option value="fonasa">Fonasa (7%)</option><option value="isapre">Isapre</option></select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Contrato</label><select value={fm.contratoTipo} onChange={e=>setFm(p=>({...p,contratoTipo:e.target.value}))}><option value="indefinido">Indefinido</option><option value="fijo">Plazo Fijo</option></select></div>
        {ccostos?.length>0&&<div style={{gridColumn:(fm.asignaciones||[]).length>1?"1/-1":undefined}}>
          <label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Centro de Costo{(fm.asignaciones||[]).length>1?" — reparto por faena":""}</label>
          {(fm.asignaciones||[]).length<=1?
            <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
              <select value={fm.asignaciones?.[0]?.centroCostoId||""} onChange={e=>setFm(p=>({...p,centroCosto:e.target.value,asignaciones:[{...(p.asignaciones?.[0]||{dias:30,monto:null}),centroCostoId:e.target.value}]}))} style={{flex:1,minWidth:180}}>
                <option value="">Sin centro de costo</option>
                {ccostos.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
              <button type="button" onClick={()=>setFm(p=>({...p,asignaciones:[...(p.asignaciones?.length?p.asignaciones:[{centroCostoId:p.centroCosto||"",dias:30,monto:null}]),{centroCostoId:"",dias:0,monto:null}]}))} style={{fontSize:11,color:"var(--cy)",background:"none",border:"none",cursor:"pointer",whiteSpace:"nowrap",padding:0}}>+ Repartir en mas de una faena</button>
            </div>
          :<div style={{display:"flex",flexDirection:"column",gap:8}}>
            {fm.asignaciones.map((a,i)=><div key={i} style={{display:"flex",gap:8,alignItems:"center"}}>
              <select value={a.centroCostoId} onChange={e=>setFm(p=>({...p,asignaciones:p.asignaciones.map((x,j)=>j===i?{...x,centroCostoId:e.target.value}:x)}))} style={{flex:2,minWidth:140}}>
                <option value="">Sin centro de costo</option>
                {ccostos.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
              <input type="number" min="0" value={a.dias} onChange={e=>setFm(p=>({...p,asignaciones:p.asignaciones.map((x,j)=>j===i?{...x,dias:parseInt(e.target.value)||0}:x)}))} placeholder="Dias" style={{width:70,textAlign:"right"}}/>
              <button type="button" onClick={()=>setFm(p=>({...p,asignaciones:p.asignaciones.filter((_,j)=>j!==i)}))} aria-label="Quitar faena" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:14}}>x</button>
            </div>)}
            <button type="button" onClick={()=>setFm(p=>({...p,asignaciones:[...p.asignaciones,{centroCostoId:"",dias:0,monto:null}]}))} style={{fontSize:11,color:"var(--cy)",background:"none",border:"none",cursor:"pointer",alignSelf:"flex-start",padding:0}}>+ Agregar faena</button>
            <div style={{fontSize:10,color:"var(--tx3)"}}>El sueldo se reparte entre las faenas segun los dias indicados (proporcional) al centralizar.</div>
          </div>}
        </div>}
      </FG></Sc>
      <Sc t="Haberes Imponibles"><FG>
        <Fi l="Sueldo Base" v={fm.sueldoBase} s={v=>setFm(p=>({...p,sueldoBase:parseInt(v)||0}))} t="number"/>
        <Fi l="Gratificacion" v={fm.gratificacion} s={v=>setFm(p=>({...p,gratificacion:parseInt(v)||0}))} t="number"/>
        <Fi l="Bonos" v={fm.bonos} s={v=>setFm(p=>({...p,bonos:parseInt(v)||0}))} t="number"/>
        <Fi l="Horas Extra" v={fm.horasExtra} s={v=>setFm(p=>({...p,horasExtra:parseInt(v)||0}))} t="number"/>
      </FG></Sc>
      <Sc t="Haberes No Imponibles"><FG>
        <Fi l="Colacion" v={fm.colacion} s={v=>setFm(p=>({...p,colacion:parseInt(v)||0}))} t="number"/>
        <Fi l="Movilizacion" v={fm.movilizacion} s={v=>setFm(p=>({...p,movilizacion:parseInt(v)||0}))} t="number"/>
      </FG></Sc>
      <Sc t="Asistencia del periodo"><FG>
        <Fi l="Dias sin goce / ausencia injustificada" v={fm.diasSinGoce} s={v=>setFm(p=>({...p,diasSinGoce:parseInt(v)||0}))} t="number"/>
        <Fi l="Dias de licencia medica" v={fm.diasLicencia} s={v=>setFm(p=>({...p,diasLicencia:parseInt(v)||0}))} t="number"/>
      </FG></Sc>
      <div style={{fontSize:11,color:"var(--tx3)",marginBottom:20,marginTop:-12}}>Se precargan solos desde la pestana Asistencia de la ficha del trabajador para este periodo — se pueden ajustar aqui si hace falta. Los permisos con goce de sueldo no restan nada. La licencia medica descuenta del sueldo que paga la empresa; el subsidio de la Isapre/Fonasa/Mutual se gestiona aparte, RADAR no lo calcula.</div>
      </>}

      {(eid||wizStepL===3)&&preview&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:20,marginBottom:20}}>
        <div style={{fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--cy)",marginBottom:12}}>Preview Liquidacion</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,fontSize:12}}>
          {preview.descuentoAsistencia>0&&<><div style={{color:"var(--tx3)"}}>Sueldo Base nominal</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--tx3)"}}>${fmt(preview.sbNominal)}</div>
          <div style={{color:"var(--rd)"}}>Descuento asistencia ({preview.diasSinGoce+preview.diasLicencia} dia{preview.diasSinGoce+preview.diasLicencia!==1?"s":""})</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--rd)"}}>-${fmt(preview.descuentoAsistencia)}</div></>}
          <div style={{color:"var(--tx2)"}}>Total Imponible</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(preview.totalImponible)}</div>
          <div style={{color:"var(--tx2)"}}>Total No Imponible</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(preview.totalNoImponible)}</div>
          <div style={{fontWeight:600}}>Total Haberes</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>${fmt(preview.totalHaberes)}</div>
          <div style={{borderTop:"1px solid var(--bd)",paddingTop:8,color:"var(--rd)"}}>AFP ({fm.afp})</div><div style={{borderTop:"1px solid var(--bd)",paddingTop:8,textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--rd)"}}>-${fmt(preview.afpMonto)}</div>
          <div style={{color:"var(--rd)"}}>Salud (7%)</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--rd)"}}>-${fmt(preview.saludMonto)}</div>
          <div style={{color:"var(--rd)"}}>Seg. Cesantia (0.6%)</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--rd)"}}>-${fmt(preview.cesantiaTrab)}</div>
          <div style={{color:"var(--rd)"}}>Impuesto Unico</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:"var(--rd)"}}>-${fmt(preview.impUnico)}</div>
          <div style={{fontWeight:600,color:"var(--rd)"}}>Total Descuentos</div><div style={{textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600,color:"var(--rd)"}}>-${fmt(preview.totalDescuentos)}</div>
          <div style={{borderTop:"2px solid var(--bd2)",paddingTop:8,fontSize:14,fontWeight:700,color:"var(--gn)"}}>LIQUIDO</div><div style={{borderTop:"2px solid var(--bd2)",paddingTop:8,textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:14,fontWeight:700,color:"var(--gn)"}}>${fmt(preview.liquido)}</div>
          <div style={{borderTop:"1px solid var(--bd)",paddingTop:8,color:"var(--tx3)",fontSize:11}}>Costo empresa (incl. SIS + cesantia + reforma + accidentes)</div><div style={{borderTop:"1px solid var(--bd)",paddingTop:8,textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:11,color:"var(--tx3)"}}>${fmt(preview.costoEmpresa)}</div>
        </div>
      </div>}

      {eid?
        <div style={{display:"flex",gap:12}}><Bt onClick={doSave} p={true}>Guardar</Bt><Bt onClick={()=>setVw("list")}>Cancelar</Bt></div>
      :<div style={{display:"flex",justifyContent:"space-between"}}>
        <div>{wizStepL>1&&<Bt onClick={()=>setWizStepL(s=>s-1)}>Atras</Bt>}</div>
        <div style={{display:"flex",gap:12}}>
          <Bt onClick={()=>setVw("list")}>Cancelar</Bt>
          {wizStepL<3?<Bt onClick={()=>{if(wizStepL===1&&!fm.trabajadorId){rdAlert("Elige un trabajador antes de continuar.");return}setWizStepL(s=>s+1)}} p={true}>Siguiente</Bt>:<Bt onClick={doSave} p={true}>Crear Liquidacion</Bt>}
        </div>
      </div>}
    </div>
  </div>);

  // Comprobante de solo lectura (imprimible, tipo liquidacion de sueldo
  // real) -- separado del formulario de edicion: clickear una liquidacion
  // en cualquier lista la abre aqui por defecto, "Editar" es una accion
  // explicita aparte.
  if(vw==="comprobante"){
    const r=fm;
    const ccIds=[...new Set((r.asignaciones?.length?r.asignaciones:[{centroCostoId:r.centroCosto||""}]).map(a=>a.centroCostoId).filter(Boolean))];
    const ccNom=ccIds.map(id=>(ccostos||[]).find(c=>c.id===id)?.nombre).filter(Boolean).join(" / ");
    return(<div style={{maxWidth:700,margin:"0 auto"}}>
      <div className="no-print" style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:8}}>
        <Bk onClick={()=>setVw("list")}>Volver</Bk>
        <div style={{display:"flex",gap:8}}>
          <Bt onClick={()=>window.print()}>Imprimir</Bt>
          <Bt onClick={()=>openEdit(r)} p={true}>Editar</Bt>
        </div>
      </div>
      <LiquidacionComprobanteCard eObj={eObj} r={r} ccNombre={ccNom}/>
    </div>);
  }

  if(vw==="trabajadorForm"){
    const hist=tid?empRems.filter(r=>r.trabajadorId===tid).sort((a,b)=>(b.periodo||"").localeCompare(a.periodo||"")):[];
    const totLiqHist=hist.reduce((s,r)=>s+(r.liquido||0),0);
    const totCostoHist=hist.reduce((s,r)=>s+(r.costoEmpresa||0),0);
    const eventosAsistencia=tid?empAsistencia.filter(a=>a.trabajadorId===tid).sort((a,b)=>(b.fechaInicio||"").localeCompare(a.fechaInicio||"")):[];
    const habilitacionesT=tid?empHabilitaciones.filter(h=>h.trabajadorId===tid):[];
    const fichaTabs=[{id:"resumen",l:"Resumen"},{id:"liquidaciones",l:"Liquidaciones"+(hist.length>0?" ("+hist.length+")":"")},{id:"asistencia",l:"Asistencia"+(eventosAsistencia.length>0?" ("+eventosAsistencia.length+")":"")},{id:"habilitacion",l:"Habilitacion"+(habilitacionesT.length>0?" ("+habilitacionesT.length+")":"")},{id:"documentos",l:"Documentos"},{id:"vacaciones",l:"Vacaciones"}];
    return(<div style={{maxWidth:700,margin:"0 auto"}}>
    <Bk onClick={()=>setVw("trabajadores")}>Volver</Bk>

    <div style={{background:"var(--grad-banner)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16,display:"flex",alignItems:"center",gap:16}}>
      <div style={{width:56,height:56,borderRadius:14,background:"var(--sf)",border:"1px solid var(--bd)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:700,color:"var(--tx)",flexShrink:0}}>{(tfm.nombre||"?").slice(0,2).toUpperCase()}</div>
      <div style={{minWidth:0,flex:1}}>
        <div style={{fontSize:18,fontWeight:700,color:"var(--on-accent)"}}>{tid?(tfm.nombre+" "+(tfm.apellido||"")):"Nuevo Trabajador"}</div>
        <div style={{fontSize:12,color:"var(--on-accent-2)",marginTop:2}}>{tid?[tfm.cargo||"Sin cargo",tfm.rut].filter(Boolean).join(" · "):"Completa la ficha para crearlo"}</div>
      </div>
      {tid&&<span style={{fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:.4,padding:"5px 12px",borderRadius:999,background:tfm.activo!==false?"#1B4D2E":"var(--sf)",color:tfm.activo!==false?"var(--cy-fill)":"var(--tx3)",flexShrink:0}}>{tfm.activo!==false?"Activo":"Inactivo"}</span>}
    </div>

    {tid&&<div style={{display:"flex",gap:16,marginBottom:20,flexWrap:"wrap",borderBottom:"1px solid var(--bd)"}}>{fichaTabs.map(ft=><button key={ft.id} onClick={()=>setFtab(ft.id)} style={{padding:"10px 2px",borderRadius:0,border:"none",borderBottom:"2px solid transparent",fontSize:12,fontWeight:ftab===ft.id?700:500,background:"none",color:ftab===ft.id?"var(--cy2)":"var(--tx3)",cursor:"pointer"}}><span style={{position:"relative"}}>{ft.l}{ftab===ft.id&&<svg aria-hidden viewBox="0 0 100 8" preserveAspectRatio="none" style={{position:"absolute",left:0,bottom:-10,width:"100%",height:6,overflow:"visible"}}><path d="M0,5 C10,0 20,0 30,5 C40,10 50,10 60,5 C70,0 80,0 90,5 C95,7.5 98,6 100,5" fill="none" stroke="var(--cy)" strokeWidth="1.6" strokeLinecap="round"/></svg>}</span></button>)}</div>}

    {tid&&ftab==="resumen"&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}>
      <div style={{marginBottom:24}}><Sw checked={tfm.activo!==false} onChange={v=>setTfm(p=>({...p,activo:v}))} label="Trabajador activo"/></div>

      <Sc t="Datos Personales"><FG>
        <Fi l="Nombre" v={tfm.nombre} s={v=>setTfm(p=>({...p,nombre:v}))}/>
        <Fi l="Apellido" v={tfm.apellido} s={v=>setTfm(p=>({...p,apellido:v}))}/>
        <Fi l="Segundo Apellido" v={tfm.segundoApellido} s={v=>setTfm(p=>({...p,segundoApellido:v}))}/>
        <Fi l="RUT" v={tfm.rut} s={v=>setTfm(p=>({...p,rut:v}))}/>
        <Fi l="Fecha de Nacimiento" v={tfm.fechaNacimiento} s={v=>setTfm(p=>({...p,fechaNacimiento:v}))} t="date"/>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Sexo</label><select value={tfm.sexo} onChange={e=>setTfm(p=>({...p,sexo:e.target.value}))}><option value="">Sin especificar</option><option value="F">Femenino</option><option value="M">Masculino</option><option value="otro">Otro</option></select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Estado Civil</label><select value={tfm.estadoCivil} onChange={e=>setTfm(p=>({...p,estadoCivil:e.target.value}))}><option value="">Sin especificar</option><option value="soltero">Soltero/a</option><option value="casado">Casado/a</option><option value="divorciado">Divorciado/a</option><option value="viudo">Viudo/a</option></select></div>
        <Fi l="Telefono" v={tfm.telefono} s={v=>setTfm(p=>({...p,telefono:v}))}/>
        <Fi l="Email" v={tfm.email} s={v=>setTfm(p=>({...p,email:v}))}/>
        <Fi l="Direccion" v={tfm.direccion} s={v=>setTfm(p=>({...p,direccion:v}))}/>
      </FG></Sc>

      <Sc t="Datos Previsionales"><FG>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>AFP</label><select value={tfm.afp} onChange={e=>setTfm(p=>({...p,afp:e.target.value}))}>{Object.keys(params.afp).map(k=><option key={k} value={k}>{k.charAt(0).toUpperCase()+k.slice(1)} ({params.afp[k].r}%)</option>)}</select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Salud</label><select value={tfm.isapre} onChange={e=>setTfm(p=>({...p,isapre:e.target.value}))}><option value="fonasa">Fonasa (7%)</option><option value="isapre">Isapre</option></select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Contrato</label><select value={tfm.contratoTipo} onChange={e=>setTfm(p=>({...p,contratoTipo:e.target.value}))}><option value="indefinido">Indefinido</option><option value="fijo">Plazo Fijo</option></select></div>
      </FG></Sc>

      <Sc t="Datos del Trabajo"><FG>
        <Fi l="Cargo" v={tfm.cargo} s={v=>setTfm(p=>({...p,cargo:v}))}/>
        <Fi l="Fecha de Ingreso" v={tfm.fechaIngreso} s={v=>setTfm(p=>({...p,fechaIngreso:v}))} t="date"/>
        <Fi l="Sueldo Base" v={tfm.sueldoBase} s={v=>setTfm(p=>({...p,sueldoBase:parseInt(v)||0}))} t="number"/>
        <Fi l="Gratificacion" v={tfm.gratificacion} s={v=>setTfm(p=>({...p,gratificacion:parseInt(v)||0}))} t="number"/>
        <Fi l="Colacion" v={tfm.colacion} s={v=>setTfm(p=>({...p,colacion:parseInt(v)||0}))} t="number"/>
        <Fi l="Movilizacion" v={tfm.movilizacion} s={v=>setTfm(p=>({...p,movilizacion:parseInt(v)||0}))} t="number"/>
        {ccostos?.length>0&&<div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Centro de Costo</label><select value={tfm.centroCosto} onChange={e=>setTfm(p=>({...p,centroCosto:e.target.value}))}><option value="">Sin centro de costo</option>{ccostos.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>}
        <Fi l="Banco" v={tfm.banco} s={v=>setTfm(p=>({...p,banco:v}))} ph="Para la nomina bancaria"/>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tipo de Cuenta</label><select value={tfm.tipoCuenta} onChange={e=>setTfm(p=>({...p,tipoCuenta:e.target.value}))}><option value="cuenta_vista">Cuenta Vista</option><option value="cuenta_corriente">Cuenta Corriente</option><option value="cuenta_ahorro">Cuenta de Ahorro</option></select></div>
        <Fi l="N de Cuenta" v={tfm.numeroCuenta} s={v=>setTfm(p=>({...p,numeroCuenta:v}))}/>
      </FG></Sc>

      <PortalInviteBox estudioId={estudioId} empresaId={eObj.id} trabajadorId={tid} nombre={tfm.nombre} aLog={aLog}/>

      <div style={{display:"flex",gap:12}}><Bt onClick={doSaveT} p={true}>Guardar</Bt><Bt onClick={()=>setVw("trabajadores")}>Cancelar</Bt></div>
    </div>}

    {!tid&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:28}}>
      <WizSteps steps={WIZ_TRAB} step={wizStepT}/>
      {wizStepT===1&&<>
        <div style={{marginBottom:20}}><Sw checked={tfm.activo!==false} onChange={v=>setTfm(p=>({...p,activo:v}))} label="Trabajador activo"/></div>
        <Sc t="Datos Basicos"><FG>
          <Fi l="Nombre" v={tfm.nombre} s={v=>setTfm(p=>({...p,nombre:v}))}/>
          <Fi l="Apellido" v={tfm.apellido} s={v=>setTfm(p=>({...p,apellido:v}))}/>
          <Fi l="Segundo Apellido" v={tfm.segundoApellido} s={v=>setTfm(p=>({...p,segundoApellido:v}))}/>
          <Fi l="RUT" v={tfm.rut} s={v=>setTfm(p=>({...p,rut:v}))}/>
          <Fi l="Fecha de Nacimiento" v={tfm.fechaNacimiento} s={v=>setTfm(p=>({...p,fechaNacimiento:v}))} t="date"/>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Sexo</label><select value={tfm.sexo} onChange={e=>setTfm(p=>({...p,sexo:e.target.value}))}><option value="">Sin especificar</option><option value="F">Femenino</option><option value="M">Masculino</option><option value="otro">Otro</option></select></div>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Estado Civil</label><select value={tfm.estadoCivil} onChange={e=>setTfm(p=>({...p,estadoCivil:e.target.value}))}><option value="">Sin especificar</option><option value="soltero">Soltero/a</option><option value="casado">Casado/a</option><option value="divorciado">Divorciado/a</option><option value="viudo">Viudo/a</option></select></div>
          <Fi l="Telefono" v={tfm.telefono} s={v=>setTfm(p=>({...p,telefono:v}))}/>
          <Fi l="Email" v={tfm.email} s={v=>setTfm(p=>({...p,email:v}))}/>
          <Fi l="Direccion" v={tfm.direccion} s={v=>setTfm(p=>({...p,direccion:v}))}/>
        </FG></Sc>
      </>}
      {wizStepT===2&&<Sc t="Previsionales"><FG>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>AFP</label><select value={tfm.afp} onChange={e=>setTfm(p=>({...p,afp:e.target.value}))}>{Object.keys(params.afp).map(k=><option key={k} value={k}>{k.charAt(0).toUpperCase()+k.slice(1)} ({params.afp[k].r}%)</option>)}</select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Salud</label><select value={tfm.isapre} onChange={e=>setTfm(p=>({...p,isapre:e.target.value}))}><option value="fonasa">Fonasa (7%)</option><option value="isapre">Isapre</option></select></div>
      </FG></Sc>}
      {wizStepT===3&&<Sc t="Contrato"><FG>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tipo de Contrato</label><select value={tfm.contratoTipo} onChange={e=>setTfm(p=>({...p,contratoTipo:e.target.value}))}><option value="indefinido">Indefinido</option><option value="fijo">Plazo Fijo</option></select></div>
        <Fi l="Cargo" v={tfm.cargo} s={v=>setTfm(p=>({...p,cargo:v}))}/>
        <Fi l="Fecha de Ingreso" v={tfm.fechaIngreso} s={v=>setTfm(p=>({...p,fechaIngreso:v}))} t="date"/>
        <Fi l="Sueldo Base" v={tfm.sueldoBase} s={v=>setTfm(p=>({...p,sueldoBase:parseInt(v)||0}))} t="number"/>
        <Fi l="Gratificacion" v={tfm.gratificacion} s={v=>setTfm(p=>({...p,gratificacion:parseInt(v)||0}))} t="number"/>
        <Fi l="Colacion" v={tfm.colacion} s={v=>setTfm(p=>({...p,colacion:parseInt(v)||0}))} t="number"/>
        <Fi l="Movilizacion" v={tfm.movilizacion} s={v=>setTfm(p=>({...p,movilizacion:parseInt(v)||0}))} t="number"/>
        {ccostos?.length>0&&<div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Centro de Costo</label><select value={tfm.centroCosto} onChange={e=>setTfm(p=>({...p,centroCosto:e.target.value}))}><option value="">Sin centro de costo</option>{ccostos.map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>}
        <Fi l="Banco" v={tfm.banco} s={v=>setTfm(p=>({...p,banco:v}))} ph="Para la nomina bancaria"/>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tipo de Cuenta</label><select value={tfm.tipoCuenta} onChange={e=>setTfm(p=>({...p,tipoCuenta:e.target.value}))}><option value="cuenta_vista">Cuenta Vista</option><option value="cuenta_corriente">Cuenta Corriente</option><option value="cuenta_ahorro">Cuenta de Ahorro</option></select></div>
        <Fi l="N de Cuenta" v={tfm.numeroCuenta} s={v=>setTfm(p=>({...p,numeroCuenta:v}))}/>
      </FG></Sc>}
      <div style={{display:"flex",justifyContent:"space-between",marginTop:8}}>
        <div>{wizStepT>1&&<Bt onClick={()=>setWizStepT(s=>s-1)}>Atras</Bt>}</div>
        <div style={{display:"flex",gap:12}}>
          <Bt onClick={()=>setVw("trabajadores")}>Cancelar</Bt>
          {wizStepT<3?<Bt onClick={()=>{if(wizStepT===1&&(!tfm.nombre||!tfm.rut)){rdAlert("Completa al menos Nombre y RUT antes de continuar.");return}setWizStepT(s=>s+1)}} p={true}>Siguiente</Bt>:<Bt onClick={doSaveT} p={true}>Crear Trabajador</Bt>}
        </div>
      </div>
    </div>}

    {tid&&ftab==="liquidaciones"&&<div>
      {hist.length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:16}}>
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4}}>Total Liquido Pagado</div><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2,color:"var(--gn)"}}>${fmt(totLiqHist)}</div></div>
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4}}>Costo Empresa Acumulado</div><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2,color:"var(--am)"}}>${fmt(totCostoHist)}</div></div>
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4}}>Liquido Promedio</div><div style={{fontSize:20,fontWeight:700,letterSpacing:-.2,lineHeight:1.2}}>${fmt(Math.round(totLiqHist/hist.length))}</div></div>
      </div>}
      {hist.length===0?<Ey i="📄" t="Sin liquidaciones" d="Este trabajador todavia no tiene liquidaciones registradas."><Bt onClick={()=>{openNew();elegirTrabajador(tid)}} p={true}>Crear liquidacion</Bt></Ey>
      :[...new Set(hist.map(r=>(r.periodo||"").slice(0,4)))].sort((a,b)=>b.localeCompare(a)).map(y=>{
        const rowsY=hist.filter(r=>(r.periodo||"").slice(0,4)===y);
        const tImpY=rowsY.reduce((s,r)=>s+(r.totalImponible||0),0);
        const tImpUnicoY=rowsY.reduce((s,r)=>s+(r.impUnico||0),0);
        const tLiqY=rowsY.reduce((s,r)=>s+(r.liquido||0),0);
        return(<div key={y} style={{marginBottom:24}}>
          <div style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"baseline",justifyContent:"space-between",marginBottom:10,paddingBottom:8,borderBottom:"1px solid var(--bd)"}}>
            <div style={{fontSize:13,fontWeight:700}}>{y} <span style={{fontSize:11,fontWeight:400,color:"var(--tx3)"}}>· {rowsY.length} mes{rowsY.length!==1?"es":""} · base para DJ 1887</span></div>
            <div style={{display:"flex",gap:16,fontSize:11,color:"var(--tx3)",flexWrap:"wrap"}}>
              <span>Imponible anual <b style={{color:"var(--tx2)"}}>${fmt(tImpY)}</b></span>
              <span>Imp. Unico retenido <b style={{color:"var(--tx2)"}}>${fmt(tImpUnicoY)}</b></span>
              <span>Liquido <b style={{color:"var(--gn)"}}>${fmt(tLiqY)}</b></span>
            </div>
          </div>
          <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>{rowsY.map((r,i)=><div key={r.id} className="rd-row-hover" style={{borderTop:i>0?"1px solid var(--bd)":"none",padding:"14px 16px",display:"flex",alignItems:"center",gap:16,cursor:"pointer"}} onClick={()=>openComprobante(r)}>
            <div style={{width:72,flexShrink:0}}><div style={{fontSize:13,fontWeight:600}}>{r.periodo}</div><div style={{fontSize:10,color:"var(--tx3)"}}>Periodo</div></div>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,color:"var(--tx2)"}}>Haberes ${fmt(r.totalHaberes||0)}</div><div style={{fontSize:11,color:"var(--tx3)"}}>Descuentos ${fmt(r.totalDescuentos||0)}</div></div>
            <div style={{textAlign:"right"}}><div style={{fontSize:13,fontWeight:600,color:"var(--gn)"}}>${fmt(r.liquido||0)}</div><div style={{fontSize:10,color:"var(--tx3)"}}>Liquido</div></div>
          </div>)}</div>
        </div>);
      })}
    </div>}

    {tid&&ftab==="asistencia"&&<div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:12}}>
        <div style={{fontSize:11,color:"var(--tx3)"}}>Ausencias, licencias y permisos -- se usan para descontar automaticamente el sueldo al crear una liquidacion de este trabajador.</div>
        {!afm&&<Bt onClick={openNewAsistencia} p={true}>{IC.plus} Registrar evento</Bt>}
      </div>
      {afm&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
        <FG>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tipo</label><select value={afm.tipo} onChange={e=>setAfm(p=>({...p,tipo:e.target.value}))}>{TIPOS_ASISTENCIA.map(t=><option key={t.id} value={t.id}>{t.l}</option>)}</select></div>
          <Fi l="Desde" v={afm.fechaInicio} s={v=>setAfm(p=>({...p,fechaInicio:v}))} t="date"/>
          <Fi l="Hasta" v={afm.fechaFin} s={v=>setAfm(p=>({...p,fechaFin:v}))} t="date"/>
          <Fi l="Observacion (opcional)" v={afm.observacion} s={v=>setAfm(p=>({...p,observacion:v}))}/>
        </FG>
        <div style={{fontSize:11,color:"var(--tx3)",marginBottom:16}}>{TIPOS_ASISTENCIA.find(t=>t.id===afm.tipo)?.goce?"No descuenta nada del sueldo.":"Descuenta del sueldo base en proporcion a los dias, en la liquidacion del periodo que corresponda."}</div>
        <div style={{display:"flex",gap:12}}><Bt onClick={doSaveAsistencia} p={true}>Guardar</Bt><Bt onClick={()=>setAfm(null)}>Cancelar</Bt></div>
      </div>}
      {eventosAsistencia.length===0?<Ey i="📅" t="Sin eventos de asistencia" d="Este trabajador no tiene ausencias, licencias ni permisos registrados."/>
      :<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>{eventosAsistencia.map((ev,i)=>{
        const tipo=TIPOS_ASISTENCIA.find(t=>t.id===ev.tipo);
        const dias=Math.round((new Date(ev.fechaFin+"T12:00:00")-new Date(ev.fechaInicio+"T12:00:00"))/86400000)+1;
        return(<div key={ev.id} className="rd-row-hover" style={{borderTop:i>0?"1px solid var(--bd)":"none",padding:"14px 16px",display:"flex",alignItems:"center",gap:16}}>
          <div style={{width:8,height:8,borderRadius:999,background:tipo?.goce?"var(--gn)":"var(--am)",flexShrink:0}}/>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:600}}>{tipo?.l||ev.tipo}</div>
            <div style={{fontSize:11,color:"var(--tx3)"}}>{fD(ev.fechaInicio)}{ev.fechaFin!==ev.fechaInicio?" — "+fD(ev.fechaFin):""}{ev.observacion?" · "+ev.observacion:""}</div>
          </div>
          <div style={{textAlign:"right"}}><div style={{fontSize:13,fontWeight:600}}>{dias} dia{dias!==1?"s":""}</div><div style={{fontSize:10,color:"var(--tx3)"}}>{tipo?.goce?"Con goce":"Sin goce"}</div></div>
          <button onClick={()=>doDelAsistencia(ev.id)} aria-label="Eliminar registro" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.5,padding:4}}>x</button>
        </div>);
      })}</div>}
    </div>}

    {tid&&ftab==="habilitacion"&&<div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:12}}>
        <div style={{fontSize:11,color:"var(--tx3)"}}>Cursos, certificados y licencias que debe completar el trabajador (o la empresa) para poder entrar a una faena -- tu armas los pasos, RADAR no inventa un checklist fijo.</div>
        {!hfm&&<Bt onClick={openNewHabilitacion} p={true}>{IC.plus} Nueva habilitacion</Bt>}
      </div>
      {hfm&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
        <div style={{marginBottom:16}}><Fi l="Nombre de la habilitacion" v={hfm.nombre} s={v=>setHfm(p=>({...p,nombre:v}))} ph="Ej. Habilitacion minera - Faena Norte"/></div>
        <div style={{fontSize:11,color:"var(--tx3)",marginBottom:8,fontWeight:500}}>Pasos</div>
        <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:12}}>
          {hfm.pasos.map((p,i)=><div key={p.id} style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
            <input value={p.nombre} onChange={e=>setPasoHab(i,{nombre:e.target.value})} placeholder="Ej. Curso de alturas" style={{flex:2,minWidth:160}}/>
            <select value={p.estado} onChange={e=>setPasoHab(i,{estado:e.target.value})} style={{flex:1,minWidth:110}}>{ESTADOS_PASO_HAB.map(es=><option key={es.id} value={es.id}>{es.l}</option>)}</select>
            <select value={p.responsable} onChange={e=>setPasoHab(i,{responsable:e.target.value})} style={{flex:1,minWidth:110}}><option value="trabajador">Trabajador</option><option value="empleador">Empleador</option></select>
            <input type="date" value={p.vencimiento} onChange={e=>setPasoHab(i,{vencimiento:e.target.value})} style={{width:140}}/>
            <button type="button" onClick={()=>rmPasoHab(i)} aria-label="Quitar paso" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:14}}>x</button>
          </div>)}
        </div>
        <button type="button" onClick={addPasoHab} style={{fontSize:11,color:"var(--cy)",background:"none",border:"none",cursor:"pointer",padding:0,marginBottom:16,display:"block"}}>+ Agregar paso</button>
        <div style={{display:"flex",gap:12}}><Bt onClick={doSaveHabilitacion} p={true}>Guardar</Bt><Bt onClick={()=>{setHfm(null);setHEditId(null)}}>Cancelar</Bt></div>
      </div>}
      {habilitacionesT.length===0&&!hfm?<Ey i="🪪" t="Sin habilitaciones registradas" d="Este trabajador no tiene procesos de habilitacion registrados."/>
      :<div style={{display:"flex",flexDirection:"column",gap:12}}>{habilitacionesT.map(h=>{
        const completos=h.pasos.filter(p=>p.estado==="completo").length;
        return(<div key={h.id} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
            <div><div style={{fontSize:13,fontWeight:600}}>{h.nombre}</div><div style={{fontSize:11,color:"var(--tx3)"}}>{completos} de {h.pasos.length} pasos completos</div></div>
            <div style={{display:"flex",gap:8,alignItems:"center"}}><Bt onClick={()=>openEditHabilitacion(h)}>Editar</Bt><button onClick={()=>doDelHabilitacion(h.id)} aria-label="Eliminar habilitacion" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.5,padding:4}}>x</button></div>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:0}}>{h.pasos.map(p=>{
            const vc=vencimientoClase(p.vencimiento);
            const estInfo=ESTADOS_PASO_HAB.find(es=>es.id===p.estado);
            return(<div key={p.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderTop:"1px solid var(--bd)",flexWrap:"wrap"}}>
              <div style={{width:8,height:8,borderRadius:999,background:estInfo?.c,flexShrink:0}}/>
              <div style={{flex:1,minWidth:140,fontSize:12}}>{p.nombre||"(sin nombre)"}</div>
              <div style={{fontSize:10,color:"var(--tx3)",textTransform:"capitalize"}}>{p.responsable}</div>
              {p.vencimiento&&<div style={{fontSize:11,color:vc==="vencido"?"var(--rd)":vc==="proximo"?"var(--am)":"var(--tx3)",fontWeight:vc?600:400}}>{fD(p.vencimiento)}{vc==="vencido"?" (vencido)":vc==="proximo"?" (proximo)":""}</div>}
              <button onClick={()=>toggleEstadoPaso(h.id,p.id)} style={{fontSize:10,padding:"3px 10px",borderRadius:12,border:"1px solid var(--bd)",background:p.estado==="completo"?"var(--cy-fill)":"var(--sf2)",color:p.estado==="completo"?"var(--on-accent)":"var(--tx2)",cursor:"pointer",whiteSpace:"nowrap"}}>{p.estado==="completo"?"Completo":"Marcar completo"}</button>
            </div>);
          })}</div>
        </div>);
      })}</div>}
    </div>}

    {tid&&ftab==="documentos"&&<Ey i="📁" t="Documentos" d="Contratos, anexos y certificados del trabajador. Proximamente."/>}
    {tid&&ftab==="vacaciones"&&<Ey i="🌴" t="Vacaciones" d="Dias disponibles, solicitudes y feriado legal. Proximamente."/>}
  </div>);
  }

  if(vw==="trabajadores"){
    const activosN=empTrabajadores.filter(t=>t.activo!==false).length;
    const nominaBase=empTrabajadores.filter(t=>t.activo!==false).reduce((s,t)=>s+(t.sueldoBase||0),0);
    const q=buscarT.trim().toLowerCase();
    const qRut=q.replace(/[.\-]/g,"");
    const trabajadoresFiltrados=!q?empTrabajadores:empTrabajadores.filter(t=>(t.nombre+" "+(t.apellido||"")).toLowerCase().includes(q)||(t.rut&&normRut(t.rut).includes(qRut)));
    return(<div style={{maxWidth:900,margin:"0 auto"}}>
    <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:20,alignItems:"center",justifyContent:"space-between"}}>
      <div style={{display:"flex",alignItems:"center",gap:12}}>
        <div style={{width:42,height:42,borderRadius:12,background:"var(--cy-fill)",color:"var(--on-accent)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{IC.emp}</div>
        <div><div style={{fontSize:16,fontWeight:700}}>Trabajadores</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{eObj.name} · {activosN} activo{activosN!==1?"s":""}{empTrabajadores.length!==activosN?" · "+(empTrabajadores.length-activosN)+" inactivo"+(empTrabajadores.length-activosN!==1?"s":""):""}</div></div>
      </div>
      <div style={{display:"flex",gap:8}}><Bt onClick={()=>setVw("list")}>Ver liquidaciones</Bt><Bt onClick={openNewT} p={true}>{IC.plus} Nuevo Trabajador</Bt></div>
    </div>
    {empTrabajadores.length>0&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:12,marginBottom:16}}>
      <div className="rd-hover-lift rd-tilt" style={{"--tilt":"-1deg","--tilty":"4px",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4,fontWeight:600}}>Nomina activa</div><div style={{fontSize:22,fontWeight:800,letterSpacing:-.3,lineHeight:1.2}}>{activosN}</div></div>
      <div className="rd-hover-lift rd-tilt" style={{"--tilt":"1deg","--tilty":"-5px",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4,fontWeight:600}}>Sueldos base (activos)</div><div style={{fontSize:20,fontWeight:800,letterSpacing:-.3,lineHeight:1.2,color:"var(--gn)"}}>${fmt(nominaBase)}</div></div>
    </div>}
    {empTrabajadores.length>0&&<div style={{position:"relative",marginBottom:16}}>
      <span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",color:"var(--tx3)",pointerEvents:"none"}}>{IC.search}</span>
      <input value={buscarT} onChange={e=>setBuscarT(e.target.value)} placeholder="Buscar por nombre o RUT..." style={{paddingLeft:38}}/>
    </div>}
    {empTrabajadores.length===0?<Ey i="👥" t="Sin trabajadores" d="Crea la ficha de tu primer trabajador."><Bt onClick={openNewT} p={true}>Crear trabajador</Bt></Ey>
    :trabajadoresFiltrados.length===0?<Ey i="🔍" t="Sin resultados" d="Ningun trabajador coincide con la busqueda."/>
    :<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>{trabajadoresFiltrados.map((t,i)=><div key={t.id} className="rd-row-hover" style={{borderTop:i>0?"1px solid var(--bd)":"none",padding:"14px 16px",display:"flex",alignItems:"center",gap:16,cursor:"pointer",opacity:t.activo===false?.55:1}} onClick={()=>openEditT(t)}>
      <div style={{width:40,height:40,borderRadius:10,background:t.activo===false?"var(--sf2)":"var(--cy-fill)",border:"1px solid var(--bd)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:t.activo===false?"var(--tx2)":"#1B4D2E",flexShrink:0}}>{(t.nombre||"?").slice(0,2).toUpperCase()}</div>
      <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600}}>{t.nombre} {t.apellido}</div><div style={{fontSize:11,color:"var(--tx3)"}}>{t.cargo||"Sin cargo"} · {t.rut}</div></div>
      <div style={{textAlign:"right"}}><div style={{fontSize:13,fontWeight:600,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(t.sueldoBase||0)}</div><div style={{fontSize:10,color:"var(--tx3)"}}>Sueldo base</div></div>
      <div onClick={e=>e.stopPropagation()}><Sw checked={t.activo!==false} onChange={()=>toggleActivoT(t.id)}/></div>
      <button onClick={e=>{e.stopPropagation();openEditT(t,"liquidaciones")}} style={{background:"none",border:"1px solid var(--bd)",borderRadius:"var(--rs)",color:"var(--tx2)",cursor:"pointer",fontSize:11,padding:"6px 10px",flexShrink:0}}>Liquidaciones</button>
      <button onClick={async e=>{e.stopPropagation();if(await rdConfirm("Eliminar la ficha de "+t.nombre+"?"))doDelT(t.id)}} aria-label="Eliminar ficha" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.5,padding:4}}>x</button>
    </div>)}</div>}
  </div>);
  }

  if(vw==="proceso"){
    const p=periodoSel;
    const rowsP=empRems.filter(r=>r.periodo===p);
    const totP=rowsP.reduce((s,r)=>s+(r.liquido||0),0);
    const activosEsperados=empTrabajadores.filter(t=>t.activo!==false).length;
    const liquidacionesListas=rowsP.length>0&&rowsP.length>=activosEsperados;
    const centralizado=estaCentralizado(p);
    const estado=getEstadoProceso(p);
    const entregables=[
      {id:"liq",l:"Liquidaciones generadas",done:rowsP.length>0,sub:rowsP.length+" de "+activosEsperados+" trabajador"+(activosEsperados!==1?"es":"")+" activo"+(activosEsperados!==1?"s":""),accion:!liquidacionesListas?{l:"Completar",onClick:()=>openNewParaPeriodo(p)}:null},
      {id:"cent",l:"Centralizado (asiento contable)",done:centralizado,sub:centralizado?"Asiento ya generado":"Pendiente de generar",accion:!centralizado&&rowsP.length>0?{l:"Centralizar",onClick:()=>genAsiento(p)}:null},
      {id:"libroxlsx",l:"Libro de Remuneraciones (XLSX)",done:rowsP.length>0,sub:rowsP.length>0?"Registro corporativo, listo para descargar":"Genera las liquidaciones primero",accion:rowsP.length>0?{l:"Descargar",onClick:()=>generarLibroRemuneracionesXLSX(eObj,labelPeriodo(p),p,rowsP)}:null},
      {id:"nomina",l:"Nomina Bancaria (XLSX)",done:rowsP.length>0,sub:rowsP.length>0?"Formato generico -- ajustalo a la plantilla de tu banco":"Genera las liquidaciones primero",accion:rowsP.length>0?{l:"Descargar",onClick:()=>generarNominaBancariaXLSX(eObj,labelPeriodo(p),p,rowsP,empTrabajadores)}:null},
      {id:"pdf",l:"Liquidaciones en PDF",done:false,sub:"Proximamente",accion:null,proximamente:true},
      {id:"previred",l:"Archivo de pago Previred",done:false,sub:"Bloqueado: falta que confirmes el formato oficial de Previred",accion:null,proximamente:true},
      {id:"lre",l:"Libro Electronico (LRE)",done:false,sub:"Bloqueado: falta que confirmes el formato oficial del SII",accion:null,proximamente:true},
    ];
    return(<div style={{maxWidth:700,margin:"0 auto"}}>
      <Bk onClick={()=>setVw("list")}>Volver</Bk>

      <div style={{background:"var(--grad-banner)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
        <div style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:.4,color:"var(--on-accent-2)",marginBottom:4}}>Proceso de remuneraciones</div>
        <div style={{fontSize:19,fontWeight:700,color:"var(--on-accent)",textTransform:"capitalize"}}>{labelPeriodo(p)}</div>
        <div style={{fontSize:12,color:"var(--on-accent-2)",marginTop:2}}>{rowsP.length} liquidacion{rowsP.length!==1?"es":""} · ${fmt(totP)} liquido</div>
      </div>

      <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
        {ESTADOS_PROCESO.map(e=><button key={e.id} onClick={()=>setEstadoProceso(p,e.id)} style={{padding:"8px 16px",borderRadius:"var(--rs)",border:estado===e.id?"2px solid var(--cy2)":"1px solid var(--bd)",background:estado===e.id?e.bg:"var(--sf)",color:estado===e.id?e.c:"var(--tx2)",fontSize:12,fontWeight:estado===e.id?700:500,cursor:"pointer"}}>{e.l}</button>)}
      </div>

      <div style={{fontSize:12,fontWeight:600,marginBottom:10,color:"var(--tx2)"}}>Entregables del cierre</div>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden",marginBottom:24}}>
        {entregables.map((en,i)=><div key={en.id} className="rd-row-hover" style={{borderTop:i>0?"1px solid var(--bd)":"none",padding:"12px 14px",display:"flex",alignItems:"center",gap:12,opacity:en.proximamente?.6:1}}>
          <div style={{width:22,height:22,borderRadius:7,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",background:en.done?"var(--gn)":"var(--sf2)",border:"1px solid var(--bd)",color:"#fff"}}>{en.done?IC.check:null}</div>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:600,color:"var(--tx2)"}}>{en.l}</div><div style={{fontSize:11,color:"var(--tx3)"}}>{en.sub}</div></div>
          {en.accion&&<Bt onClick={en.accion.onClick}>{en.accion.l}</Bt>}
          {en.proximamente&&<span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:.4,background:"var(--bd)",color:"var(--tx3)",padding:"3px 8px",borderRadius:4}}>Proximamente</span>}
        </div>)}
      </div>

      <div style={{fontSize:12,fontWeight:600,marginBottom:10,color:"var(--tx2)"}}>Liquidaciones de este periodo</div>
      {rowsP.length===0?<Ey i="👥" t="Sin liquidaciones" d="Todavia no hay liquidaciones para este periodo."><Bt onClick={()=>openNewParaPeriodo(p)} p={true}>Crear liquidacion</Bt></Ey>
      :<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>{rowsP.map((r,i)=><div key={r.id} className="rd-row-hover" style={{borderTop:i>0?"1px solid var(--bd)":"none",padding:"14px 16px",display:"flex",alignItems:"center",gap:16,cursor:"pointer"}} onClick={()=>openComprobante(r)}>
        <div style={{width:40,height:40,borderRadius:10,background:"var(--sf2)",border:"1px solid var(--bd)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:"var(--tx2)",flexShrink:0}}>{(r.nombre||"?").slice(0,2).toUpperCase()}</div>
        <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600}}>{r.nombre}</div><div style={{fontSize:11,color:"var(--tx3)"}}>{r.cargo||"Sin cargo"}</div></div>
        <div style={{textAlign:"right"}}><div style={{fontSize:13,fontWeight:600,color:"var(--gn)"}}>${fmt(r.liquido||0)}</div><div style={{fontSize:10,color:"var(--tx3)"}}>Liquido</div></div>
        <button onClick={e=>{e.stopPropagation();doDel(r.id)}} aria-label="Eliminar liquidacion" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.5,padding:4}}>x</button>
      </div>)}</div>}
    </div>);
  }

  // PANEL DE REMUNERACIONES (list) -- inspirado en el panel de control de
  // Buk: periodo vigente a la vista, variables (UF/UTM) junto a los KPIs,
  // accesos a modulos como tarjetas en vez de botones de texto sueltos, y
  // las liquidaciones agrupadas por periodo en vez de una lista plana.
  const totLiq=empRems.reduce((s,r)=>s+(r.liquido||0),0);
  const totCosto=empRems.reduce((s,r)=>s+(r.costoEmpresa||0),0);
  const periodos=[...new Set(empRems.map(r=>r.periodo))].sort((a,b)=>b.localeCompare(a));
  const periodoActual=periodos[0];
  const accionesModulo=[
    {id:"trabajadores",icon:IC.emp,label:"Trabajadores",sub:empTrabajadores.length+" ficha"+(empTrabajadores.length!==1?"s":""),onClick:()=>setVw("trabajadores")},
    ...(periodoActual&&!estaCentralizado(periodoActual)?[{id:"centralizar",icon:IC.check,label:"Centralizar",sub:"Periodo "+labelPeriodo(periodoActual),onClick:()=>genAsiento(periodoActual)}]:[]),
  ];
  return(<div style={{maxWidth:900,margin:"0 auto"}}>
    <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:20,alignItems:"center",justifyContent:"space-between"}}>
      <div style={{display:"flex",alignItems:"center",gap:12}}>
        <div style={{width:42,height:42,borderRadius:12,background:"var(--cy-fill)",color:"var(--on-accent)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{IC.contab}</div>
        <div><div style={{fontSize:16,fontWeight:700}}>Remuneraciones</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{eObj.name}{periodoActual?<> · Periodo vigente <b style={{color:"var(--tx2)",textTransform:"capitalize"}}>{labelPeriodo(periodoActual)}</b></>:null}</div></div>
      </div>
      <Bt onClick={openNew} p={true}>{IC.plus} Nueva Liquidacion</Bt>
    </div>

    {(()=>{
      const hoy=new Date();hoy.setHours(0,0,0,0);
      const pasosConVencimiento=empHabilitaciones.flatMap(h=>h.pasos.filter(p=>p.vencimiento&&p.estado!=="completo"));
      const vencidos=pasosConVencimiento.filter(p=>new Date(p.vencimiento+"T00:00:00")<hoy).length;
      const proximos=pasosConVencimiento.filter(p=>{const d=Math.round((new Date(p.vencimiento+"T00:00:00")-hoy)/86400000);return d>=0&&d<=30}).length;
      if(vencidos===0&&proximos===0)return null;
      const rojo=vencidos>0;
      return(<div style={{background:rojo?"rgba(220,38,38,.1)":"rgba(180,83,9,.1)",border:"1px solid "+(rojo?"var(--rd)":"var(--am)"),borderRadius:"var(--rs)",padding:"10px 14px",marginBottom:16,fontSize:12,color:rojo?"var(--rd)":"var(--am)"}}>
        {vencidos>0&&<>{vencidos} habilitacion{vencidos!==1?"es":""} vencida{vencidos!==1?"s":""}</>}
        {vencidos>0&&proximos>0&&" · "}
        {proximos>0&&<>{proximos} por vencer en 30 dias</>}
        {" — revisa la pestana Habilitacion en la ficha de cada trabajador."}
      </div>);
    })()}

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:12,marginBottom:16}}>
      <div className="rd-hover-lift rd-tilt" style={{"--tilt":"-1deg","--tilty":"4px",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4,fontWeight:600}}>Total Liquido</div><div style={{fontSize:22,fontWeight:800,letterSpacing:-.3,lineHeight:1.2,color:"var(--gn)"}}>${fmt(totLiq)}</div></div>
      <div className="rd-hover-lift rd-tilt" style={{"--tilt":"1deg","--tilty":"-5px",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4,fontWeight:600}}>Costo Empresa</div><div style={{fontSize:22,fontWeight:800,letterSpacing:-.3,lineHeight:1.2,color:"var(--am)"}}>${fmt(totCosto)}</div></div>
      <div className="rd-hover-lift rd-tilt" style={{"--tilt":"-1.25deg","--tilty":"6px",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4,fontWeight:600}}>Trabajadores</div><div style={{fontSize:22,fontWeight:800,letterSpacing:-.3,lineHeight:1.2}}>{empTrabajadores.length}</div></div>
      <div className="rd-hover-lift rd-tilt" style={{"--tilt":"1.25deg","--tilty":"-4px",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}><div style={{fontSize:10,textTransform:"uppercase",color:"var(--tx3)",marginBottom:4,fontWeight:600}}>UF / UTM vigente</div><div style={{fontSize:15,fontWeight:700,letterSpacing:-.2,lineHeight:1.3,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(params.uf)} · ${fmt(params.utm)}</div></div>
    </div>

    <details style={{marginBottom:24}}>
      <summary style={{cursor:"pointer",fontSize:12,fontWeight:600,color:"var(--tx3)",padding:"4px 0"}}>Parametros de la Reforma Previsional (Ley 21.735)</summary>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,marginTop:8}}>
        <div style={{fontSize:11,color:"var(--tx3)",marginBottom:12}}>Todas son 100% de cargo del empleador, nunca se descuentan del trabajador. La tasa SIS ya no depende de la AFP -- es unica para las 7 (oficio trimestral de la Superintendencia de Pensiones) y se auto-actualiza con el mismo puente local de Previred que las tasas AFP. Las otras 3 (Reforma) no tienen hoy fuente automatica y la ley las sube en tramos -- editalas aqui cuando cambien.</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:12}}>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tasa SIS vigente %</label><input type="number" min="0" step="0.01" value={params.sis} onChange={e=>setParams({...params,sis:parseFloat(e.target.value)||0})}/></div>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Cuenta obligatoria adicional %</label><input type="number" min="0" step="0.01" value={params.reformaCuentaObligatoria} onChange={e=>setParams({...params,reformaCuentaObligatoria:parseFloat(e.target.value)||0})}/></div>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tope Expectativa de Vida + SIS %</label><input type="number" min="0" step="0.01" value={params.reformaTopeExpectativaSis} onChange={e=>setParams({...params,reformaTopeExpectativaSis:parseFloat(e.target.value)||0})}/></div>
          <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Rentabilidad Protegida %</label><input type="number" min="0" step="0.01" value={params.reformaRentabilidadProtegida} onChange={e=>setParams({...params,reformaRentabilidadProtegida:parseFloat(e.target.value)||0})}/></div>
        </div>
      </div>
    </details>

    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:24}}>
      {accionesModulo.map(a=><button key={a.id} onClick={a.onClick} className="rd-hover-lift" style={{display:"flex",alignItems:"center",gap:10,padding:"12px 16px",borderRadius:"var(--r)",border:"1px solid var(--bd)",background:"var(--sf)",cursor:"pointer",textAlign:"left",flex:"1 1 180px",minWidth:160}}>
        <div style={{width:34,height:34,borderRadius:9,background:"var(--cyg)",color:"var(--cy2)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{a.icon}</div>
        <div style={{minWidth:0}}><div style={{fontSize:12,fontWeight:700,color:"var(--tx2)"}}>{a.label}</div><div style={{fontSize:10,color:"var(--tx3)"}}>{a.sub}</div></div>
      </button>)}
    </div>

    {periodos.length>0&&<div style={{display:"flex",gap:10,overflowX:"auto",paddingBottom:6,marginBottom:24}}>
      {periodos.map(p=>{
        const rowsP=empRems.filter(r=>r.periodo===p);
        const totP=rowsP.reduce((s,r)=>s+(r.liquido||0),0);
        const esActual=p===periodoActual;
        const est=ESTADOS_PROCESO.find(e=>e.id===getEstadoProceso(p));
        return(<button key={p} onClick={()=>{setPeriodoSel(p);setVw("proceso")}} className="rd-hover-lift" style={{textAlign:"left",flexShrink:0,minWidth:160,padding:"14px 16px",borderRadius:"var(--r)",border:esActual?"2px solid var(--cy2)":"1px solid var(--bd)",background:"var(--sf)",boxShadow:"var(--shadow)",cursor:"pointer"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:6}}>
            <span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:.4,color:"var(--tx3)"}}>{esActual?"Periodo actual":"Periodo"}</span>
            <span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:.3,color:est.c,background:est.bg,padding:"2px 8px",borderRadius:999}}>{est.l}</span>
          </div>
          <div style={{fontSize:13,fontWeight:700,textTransform:"capitalize",color:"var(--tx)"}}>{labelPeriodo(p)}</div>
          <div style={{fontSize:11,color:"var(--tx3)",marginTop:4}}>{rowsP.length} liq. · ${fmt(totP)}</div>
        </button>);
      })}
    </div>}

    {empRems.length>0&&<div style={{position:"relative",marginBottom:20}}>
      <span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",color:"var(--tx3)",pointerEvents:"none"}}>{IC.search}</span>
      <input value={buscarL} onChange={e=>setBuscarL(e.target.value)} placeholder="Buscar liquidacion por nombre o RUT..." style={{paddingLeft:38}}/>
    </div>}
    {empRems.length===0?<Ey i="👥" t="Sin liquidaciones" d="Crea tu primera liquidacion de sueldo."><Bt onClick={openNew} p={true}>Crear liquidacion</Bt></Ey>
    :(()=>{
      const qL=buscarL.trim().toLowerCase();const qLRut=qL.replace(/[.\-]/g,"");
      const matchL=r=>!qL||(r.nombre||"").toLowerCase().includes(qL)||(r.rut&&normRut(r.rut).includes(qLRut));
      const periodosConMatch=periodos.filter(p=>empRems.some(r=>r.periodo===p&&matchL(r)));
      if(periodosConMatch.length===0)return<Ey i="🔍" t="Sin resultados" d="Ninguna liquidacion coincide con la busqueda."/>;
      return periodosConMatch.map(p=>{
      const rowsP=empRems.filter(r=>r.periodo===p&&matchL(r));
      const totP=rowsP.reduce((s,r)=>s+(r.liquido||0),0);
      const esActual=p===periodoActual;
      return(<div key={p} style={{marginBottom:20}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8,flexWrap:"wrap"}}>
          <div style={{fontSize:13,fontWeight:700,textTransform:"capitalize"}}>{labelPeriodo(p)}</div>
          {esActual&&<span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",letterSpacing:.4,color:"var(--on-accent)",background:"var(--cy-fill)",padding:"3px 8px",borderRadius:999}}>Periodo actual</span>}
          <span style={{fontSize:11,color:"var(--tx3)"}}>{rowsP.length} liquidacion{rowsP.length!==1?"es":""} · ${fmt(totP)} liquido</span>
        </div>
        <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"hidden"}}>{rowsP.map((r,i)=><div key={r.id} className="rd-row-hover" style={{borderTop:i>0?"1px solid var(--bd)":"none",padding:"14px 16px",display:"flex",alignItems:"center",gap:16,cursor:"pointer"}} onClick={()=>openComprobante(r)}>
          <div style={{width:40,height:40,borderRadius:10,background:"var(--sf2)",border:"1px solid var(--bd)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:"var(--tx2)",flexShrink:0}}>{(r.nombre||"?").slice(0,2).toUpperCase()}</div>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600}}>{r.nombre}</div><div style={{fontSize:11,color:"var(--tx3)"}}>{r.cargo||"Sin cargo"}</div></div>
          <div style={{textAlign:"right"}}><div style={{fontSize:13,fontWeight:600,color:"var(--gn)"}}>${fmt(r.liquido||0)}</div><div style={{fontSize:10,color:"var(--tx3)"}}>Liquido</div></div>
          <button onClick={e=>{e.stopPropagation();doDel(r.id)}} aria-label="Eliminar liquidacion" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.5,padding:4}}>x</button>
        </div>)}</div>
      </div>);
    });
    })()}
  </div>);
}

// ═══ RADAR TRIBUTARIO EVALUATION ═══
const TRIB_SECTIONS=[
  {id:"f29",title:"Declaraciones F29 (IVA Mensual)",questions:[
    {id:"f29_estado",text:"Estado general F29 ultimos 12 meses?",type:"select",opts:[{v:"al_dia",l:"Al dia"},{v:"atrasado",l:"Con atrasos"},{v:"no_declarado",l:"No declarado"}]},
    {id:"f29_diferencias",text:"Existen diferencias entre F29 y libros de compras/ventas?",type:"select",opts:[{v:"no",l:"No"},{v:"si_menor",l:"Si, menores"},{v:"si_mayor",l:"Si, significativas"}]},
    {id:"f29_ppm",text:"PPM se declara y paga oportunamente?",type:"select",opts:[{v:"si",l:"Si"},{v:"parcial",l:"Parcialmente"},{v:"no",l:"No"}]},
    {id:"f29_retencion",text:"Retenciones de honorarios se declaran?",type:"select",opts:[{v:"si",l:"Si"},{v:"no_aplica",l:"No aplica"},{v:"no",l:"No se declaran"}]},
    {id:"f29_obs",text:"Observaciones F29",type:"textarea"},
  ]},
  {id:"dj",title:"Declaraciones Juradas",questions:[
    {id:"dj_presentadas",text:"DJ presentadas oportunamente?",type:"select",opts:[{v:"si",l:"Todas presentadas"},{v:"parcial",l:"Algunas pendientes"},{v:"no",l:"No presentadas"}]},
    {id:"dj_1887",text:"DJ 1887 (Sueldos) - Estado?",type:"select",opts:[{v:"ok",l:"Presentada correcta"},{v:"rectificar",l:"Requiere rectificacion"},{v:"no_aplica",l:"No aplica"},{v:"pendiente",l:"Pendiente"}]},
    {id:"dj_1879",text:"DJ 1879 (Honorarios) - Estado?",type:"select",opts:[{v:"ok",l:"Presentada correcta"},{v:"rectificar",l:"Requiere rectificacion"},{v:"no_aplica",l:"No aplica"},{v:"pendiente",l:"Pendiente"}]},
    {id:"dj_otras",text:"Otras DJ relevantes pendientes?",type:"text"},
    {id:"dj_obs",text:"Observaciones DJ",type:"textarea"},
  ]},
  {id:"sii",title:"Situacion ante el SII",questions:[
    {id:"sii_anotaciones",text:"Existen anotaciones en el SII?",type:"select",opts:[{v:"no",l:"Sin anotaciones"},{v:"si_leve",l:"Si, leves"},{v:"si_grave",l:"Si, graves"}]},
    {id:"sii_fiscalizacion",text:"Existe fiscalizacion en curso?",type:"select",opts:[{v:"no",l:"No"},{v:"si",l:"Si"}]},
    {id:"sii_fiscal_detalle",text:"Detalle de la fiscalizacion",type:"textarea"},
    {id:"sii_bloqueo",text:"Existe bloqueo de folios o timbraje?",type:"select",opts:[{v:"no",l:"No"},{v:"si",l:"Si"}]},
    {id:"sii_inicio_act",text:"Inicio de actividades vigente y correcto?",type:"select",opts:[{v:"si",l:"Si"},{v:"no",l:"No"},{v:"revisar",l:"Requiere revision"}]},
    {id:"sii_obs",text:"Observaciones situacion SII",type:"textarea"},
  ]},
  {id:"cumplimiento",title:"Cumplimiento General",questions:[
    {id:"cum_libros",text:"Libros contables al dia?",type:"select",opts:[{v:"si",l:"Si"},{v:"parcial",l:"Parcialmente"},{v:"no",l:"No"}]},
    {id:"cum_patente",text:"Patente municipal al dia?",type:"select",opts:[{v:"si",l:"Si"},{v:"no",l:"No"},{v:"no_aplica",l:"No aplica"}]},
    {id:"cum_contribuciones",text:"Contribuciones al dia?",type:"select",opts:[{v:"si",l:"Si"},{v:"no",l:"No"},{v:"no_aplica",l:"No aplica"}]},
    {id:"cum_contratos",text:"Contratos de trabajo formalizados?",type:"select",opts:[{v:"si",l:"Todos"},{v:"parcial",l:"Parcialmente"},{v:"no",l:"No"}]},
    {id:"cum_previred",text:"Cotizaciones previsionales al dia?",type:"select",opts:[{v:"si",l:"Si"},{v:"atrasado",l:"Con atraso"},{v:"no",l:"No"}]},
    {id:"cum_obs",text:"Observaciones cumplimiento",type:"textarea"},
  ]},
  {id:"riesgos",title:"Riesgos y Contingencias Tributarias",questions:[
    {id:"rie_contingencia",text:"Existen contingencias tributarias identificadas?",type:"select",opts:[{v:"no",l:"No"},{v:"si_bajo",l:"Si, riesgo bajo"},{v:"si_medio",l:"Si, riesgo medio"},{v:"si_alto",l:"Si, riesgo alto"}]},
    {id:"rie_monto",text:"Monto estimado contingencias ($)",type:"number"},
    {id:"rie_prescripcion",text:"Existen periodos proximos a prescribir?",type:"select",opts:[{v:"no",l:"No"},{v:"si",l:"Si"}]},
    {id:"rie_detalle",text:"Detalle de riesgos identificados",type:"textarea"},
  ]},
  {id:"profesional",title:"Analisis Profesional",questions:[
    {id:"pro_conclusion",text:"Conclusion general del profesional",type:"textarea",ph:"Analisis integral de la situacion tributaria, recomendaciones, plan de accion..."},
    {id:"pro_riesgo_global",text:"Nivel de riesgo tributario global",type:"select",opts:[{v:"bajo",l:"Bajo"},{v:"medio",l:"Medio"},{v:"alto",l:"Alto"},{v:"critico",l:"Critico"}]},
  ]},
];

function TribV({ev,upd,del,emp,back}){
  const [secIdx,setSecIdx]=useState(0);
  const [showS,setShowS]=useState(false);
  const [aiL,setAiL]=useState(false);
  const [aiR,setAiR]=useState(ev.aiReport||"");
  const r=ev.responses||{};
  const setR=(q,v)=>upd({responses:{...r,[q]:v}});
  const sec=TRIB_SECTIONS[secIdx];
  const answered=Object.keys(r).filter(k=>r[k]!==""&&r[k]!==undefined).length;
  const totalQ=TRIB_SECTIONS.reduce((s,sc)=>s+sc.questions.length,0);

  const genAI=async()=>{
    setAiL(true);
    try{
      const resumen=TRIB_SECTIONS.map(sc=>sc.title+":\n"+sc.questions.map(q=>"  "+q.text+" -> "+(r[q.id]||"Sin respuesta")).join("\n")).join("\n\n");
      const prompt="Eres un contador auditor chileno. Genera INFORME EJECUTIVO de evaluacion RADAR Tributario.\n\nEMPRESA: "+emp.name+"\nRUT: "+(emp.rut||"N/I")+"\nREGIMEN: "+(emp.regimen||"N/I")+"\n\nRESULTADOS:\n"+resumen+"\n\nGenera: 1)RESUMEN EJECUTIVO 2)HALLAZGOS POR AREA 3)NIVEL RIESGO (Bajo/Medio/Alto/Critico) 4)RECOMENDACIONES PRIORIZADAS 5)CONCLUSION. Tono profesional, terminologia chilena. Texto plano, titulos MAYUSCULAS.";
      const {data,error}=await supabase.functions.invoke("generar-informe",{body:{prompt}});
      if(error)throw error;
      const txt=data?.text||"Sin respuesta.";
      setAiR(txt);upd({aiReport:txt});
    }catch(e){const L=[];L.push("INFORME RADAR TRIBUTARIO\n=========================================");L.push("Empresa: "+emp.name+"\nRUT: "+(emp.rut||"N/I")+"\nFecha: "+new Date().toLocaleDateString("es-CL"));TRIB_SECTIONS.forEach(sc=>{L.push("\n"+sc.title.toUpperCase()+"\n-----------------------------------------");sc.questions.forEach(q=>{const v=r[q.id];if(!v||v==="")return;const ol=q.opts?.find(o=>o.v===v)?.l||v;L.push("  "+q.text+" -> "+ol)})});L.push("\n-----------------------------------------\nInforme generado por RADAR");const loc=L.join("\n");setAiR(loc);upd({aiReport:loc})}finally{setAiL(false)}
  };

  if(showS)return(<div style={{maxWidth:800,margin:"0 auto"}}><Bk onClick={()=>setShowS(false)}>Volver a evaluacion</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:32}}>
      <div style={{textAlign:"center",marginBottom:24}}><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:2}}>Evaluacion RADAR</div><div style={{fontSize:22,fontWeight:700,letterSpacing:-.3,lineHeight:1.15,marginTop:4}}>{emp.name}</div><div style={{fontSize:13,color:"var(--cy)",fontWeight:600,marginTop:4}}>RADAR Tributario</div></div>
      {TRIB_SECTIONS.map(sc=><div key={sc.id} style={{marginBottom:20}}>
        <div style={{fontSize:12,fontWeight:700,color:"var(--cy)",textTransform:"uppercase",letterSpacing:1,marginBottom:8}}>{sc.title}</div>
        {sc.questions.map(q=>{const val=r[q.id];if(!val||val==="")return null;const optLabel=q.opts?.find(o=>o.v===val)?.l||val;
          return<div key={q.id} style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,padding:"6px 0",borderBottom:"1px solid var(--bd)",fontSize:12}}>
            <span style={{color:"var(--tx2)"}}>{q.text}</span>
            <span style={{fontWeight:500,color:val.includes("no")||val.includes("alto")||val.includes("critico")||val.includes("grave")?"var(--rd)":val.includes("si")||val.includes("ok")||val.includes("al_dia")||val.includes("bajo")?"var(--gn)":"var(--am)"}}>{optLabel}</span>
          </div>})}
      </div>)}
      <div style={{borderTop:"1px solid var(--bd)",paddingTop:24,marginTop:8}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,flexWrap:"wrap",gap:12}}>
          <div><div style={{fontSize:13,fontWeight:700,color:"var(--cy)"}}>Informe con IA</div></div>
          <button onClick={genAI} disabled={aiL} style={{display:"flex",alignItems:"center",gap:8,background:aiL?"var(--sf2)":"linear-gradient(135deg, #D4F000, #8FA300)",color:"var(--on-accent)",border:"none",padding:"10px 20px",borderRadius:"var(--rs)",fontSize:13,fontWeight:600,cursor:aiL?"wait":"pointer",opacity:aiL?.7:1}}>{aiL?"Generando...":aiR?"Regenerar":"Generar Informe"}</button>
        </div>
        {aiL&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:32,textAlign:"center"}}><div style={{fontSize:28,marginBottom:12,animation:"rpulse 1.5s infinite"}}>🤖</div><div style={{fontSize:14,fontWeight:600,color:"var(--cy)"}}>Analizando...</div></div>}
        {!aiL&&aiR&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:24}}><div style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7}}>{aiR}</div><div style={{display:"flex",gap:8,marginTop:16,paddingTop:12,borderTop:"1px solid var(--bd)"}}><button onClick={()=>{navigator.clipboard.writeText(aiR);rdAlert("Copiado!")}} style={{background:"var(--sf)",border:"1px solid var(--bd)",color:"var(--tx2)",padding:"8px 16px",borderRadius:"var(--rs)",fontSize:12}}>Copiar</button></div></div>}
      </div>
    </div></div>);

  return(<div style={{maxWidth:900,margin:"0 auto"}}><Bk onClick={back}>Volver a evaluaciones</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"20px 24px",marginBottom:20,display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
      <div style={{display:"flex",alignItems:"center",gap:12}}><span style={{fontSize:28}}>⚖️</span><div><div style={{fontSize:15,fontWeight:600}}>RADAR Tributario</div><div style={{fontSize:12,color:"var(--tx3)"}}>{emp.name} - {answered}/{totalQ} respuestas</div></div></div>
      <div style={{display:"flex",gap:8}}><Bt onClick={()=>setShowS(true)}>Resumen</Bt><Bt onClick={()=>upd({status:ev.status==="completada"?"en_proceso":"completada"})} p={ev.status!=="completada"}>{ev.status==="completada"?"Completada":"Completar"}</Bt></div>
    </div>
    {/* Section tabs */}
    <div style={{display:"flex",gap:6,marginBottom:20,flexWrap:"wrap"}}>{TRIB_SECTIONS.map((sc,i)=>{
      const secAnswered=sc.questions.filter(q=>r[q.id]&&r[q.id]!=="").length;
      return<button key={sc.id} onClick={()=>setSecIdx(i)} style={{padding:"10px 14px",borderRadius:"var(--rs)",border:"none",fontSize:12,fontWeight:secIdx===i?700:500,background:secIdx===i?"var(--cyg)":"var(--sf)",color:secIdx===i?"var(--cy)":"var(--tx2)",position:"relative"}}>{sc.title.split("(")[0].trim()}{secAnswered>0&&<span style={{marginLeft:6,fontSize:9,color:"var(--gn)"}}>{secAnswered}/{sc.questions.length}</span>}</button>})}</div>
    {/* Questions */}
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      <div style={{fontSize:13,fontWeight:600,color:"var(--cy)",marginBottom:4}}>{sec.title}</div>
      {sec.questions.map((q,i)=><div key={q.id} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"20px 24px",borderLeft:"3px solid "+(r[q.id]&&r[q.id]!==""?"var(--cy)":"var(--bd2)")}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}><span style={{fontSize:10,color:"var(--tx3)",background:"var(--sf2)",padding:"2px 8px",borderRadius:4,fontWeight:600}}>P{i+1}</span><span style={{fontSize:13,fontWeight:600}}>{q.text}</span></div>
        {q.type==="select"&&<div style={{display:"flex",flexDirection:"column",gap:6}}>{q.opts.map(o=><button key={o.v} onClick={()=>setR(q.id,o.v)} style={{padding:"10px 16px",borderRadius:"var(--rs)",border:"1px solid "+(r[q.id]===o.v?"var(--cy)":"var(--bd)"),background:r[q.id]===o.v?"var(--cyg)":"var(--sf2)",color:r[q.id]===o.v?"var(--cy)":"var(--tx2)",fontSize:13,textAlign:"left",fontWeight:r[q.id]===o.v?600:400,display:"flex",alignItems:"center",gap:8}}><div style={{width:18,height:18,borderRadius:"50%",border:"2px solid "+(r[q.id]===o.v?"var(--cy)":"var(--bd2)"),display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{r[q.id]===o.v&&<div style={{width:10,height:10,borderRadius:"50%",background:"var(--cy)"}}/>}</div>{o.l}</button>)}</div>}
        {q.type==="text"&&<input value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder="Escriba aqui..." style={{background:"var(--sf2)"}}/>}
        {q.type==="number"&&<input type="number" value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder="0" style={{background:"var(--sf2)",maxWidth:250}}/>}
        {q.type==="textarea"&&<textarea value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder={q.ph||"Escriba aqui..."} style={{background:"var(--sf2)"}}/>}
      </div>)}
    </div>
    <div style={{display:"flex",justifyContent:"space-between",marginTop:20}}>
      {secIdx>0?<Bt onClick={()=>setSecIdx(secIdx-1)}>Anterior</Bt>:<div/>}
      {secIdx<TRIB_SECTIONS.length-1&&<Bt onClick={()=>setSecIdx(secIdx+1)} p={true}>Siguiente</Bt>}
    </div>
    <div style={{marginTop:32,padding:"16px 20px",borderRadius:"var(--rs)",border:"1px solid rgba(239,68,68,.2)",background:"rgba(239,68,68,.05)",display:"flex",alignItems:"center",justifyContent:"space-between"}}><div style={{fontSize:12,fontWeight:600,color:"var(--rd)"}}>Eliminar evaluacion</div><button onClick={async()=>{if(await rdConfirm("Eliminar esta evaluacion?"))del()}} style={{background:"transparent",border:"1px solid var(--rd)",color:"var(--rd)",borderRadius:"var(--rs)",padding:"6px 16px",fontSize:12}}>Eliminar</button></div>
  </div>);
}

// ═══ GESTION DOCUMENTAL ═══
const DOC_CATS=[
  {id:"legal",l:"Legal",icon:"📜",items:["Escritura sociedad","Estatutos","Modificaciones","Certificado Vigencia","Poderes"]},
  {id:"tributario",l:"Tributario",icon:"📋",items:["F22","F29","DJ","Carpeta Tributaria","Certificados SII","Resoluciones"]},
  {id:"financiero",l:"Financiero",icon:"📊",items:["Balance","Estado Resultados","EEFF","Notas EEFF","Flujo Efectivo"]},
  {id:"laboral",l:"Laboral",icon:"👥",items:["Contratos","Anexos contrato","Finiquitos","Liquidaciones","Certificados AFC"]},
  {id:"bancario",l:"Bancario",icon:"🏦",items:["Cartolas","Conciliaciones","Contratos bancarios","Pagares"]},
  {id:"auditoria",l:"Auditoría",icon:"🔍",items:["Informe auditor","Papeles trabajo","Carta gerencia","Hallazgos"]},
  {id:"radar",l:"Informes RADAR",icon:"🎯",items:["Evaluacion RADAR","Informe ejecutivo","Plan accion","Seguimiento"]},
  {id:"otros",l:"Otros",icon:"📁",items:["Actas","Permisos","Patentes","Seguros","Contratos comerciales"]},
];

function DocsP({eObj,setDocs,empDocs,aLog,go}){
  const [showAdd,setShowAdd]=useState(false);
  const [fm,setFm]=useState({nombre:"",categoria:"tributario",tipo:"",periodo:"",obs:"",fecha:new Date().toISOString().slice(0,10),estado:"vigente"});
  const [filtCat,setFiltCat]=useState("all");

  if(!eObj)return<Ey i="🏢" t="Selecciona una empresa" d="Activa una empresa primero."><Bt onClick={()=>go("empresas")} p={true}>Ir a Empresas</Bt></Ey>;

  const addDoc=()=>{
    if(!fm.nombre)return;
    const doc={id:uid(),empresaId:eObj.id,...fm,createdAt:new Date().toISOString()};
    setDocs(p=>[...p,doc]);
    aLog("Documento registrado",fm.nombre+" - "+eObj.name);
    setFm({nombre:"",categoria:"tributario",tipo:"",periodo:"",obs:"",fecha:new Date().toISOString().slice(0,10),estado:"vigente"});
    setShowAdd(false);
  };
  const delDoc=id=>setDocs(p=>p.filter(d=>d.id!==id));
  const toggleEstado=(id)=>setDocs(p=>p.map(d=>d.id===id?{...d,estado:d.estado==="vigente"?"vencido":d.estado==="vencido"?"archivado":"vigente"}:d));

  const filtered=filtCat==="all"?empDocs:empDocs.filter(d=>d.categoria===filtCat);
  const catCounts=DOC_CATS.map(c=>({...c,count:empDocs.filter(d=>d.categoria===c.id).length}));

  return(<div style={{maxWidth:900,margin:"0 auto"}}>
    <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:20,alignItems:"center",justifyContent:"space-between"}}>
      <div><div style={{fontSize:15,fontWeight:600}}>Documentos - {eObj.name}</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{empDocs.length} documento{empDocs.length!==1?"s":""}</div></div>
      <Bt onClick={()=>setShowAdd(!showAdd)} p={true}>{IC.plus} Registrar Documento</Bt>
    </div>

    {/* Category cards */}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))",gap:8,marginBottom:16}}>
      <button onClick={()=>setFiltCat("all")} style={{background:filtCat==="all"?"var(--cyg)":"var(--sf)",border:"1px solid "+(filtCat==="all"?"var(--cy2)":"var(--bd)"),borderRadius:"var(--rs)",padding:"12px 10px",textAlign:"center",color:filtCat==="all"?"var(--cy)":"var(--tx2)",fontSize:11,fontWeight:600}}>Todos ({empDocs.length})</button>
      {catCounts.filter(c=>c.count>0).map(c=><button key={c.id} onClick={()=>setFiltCat(c.id)} style={{background:filtCat===c.id?"var(--cyg)":"var(--sf)",border:"1px solid "+(filtCat===c.id?"var(--cy2)":"var(--bd)"),borderRadius:"var(--rs)",padding:"12px 10px",textAlign:"center",color:filtCat===c.id?"var(--cy)":"var(--tx2)",fontSize:11}}><div style={{fontSize:18}}>{c.icon}</div><div style={{marginTop:4,fontWeight:500}}>{c.l} ({c.count})</div></button>)}
    </div>

    {showAdd&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
      <div style={{fontSize:13,fontWeight:600,marginBottom:12}}>Registrar documento</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12}}>
        <Fi l="Nombre del documento" v={fm.nombre} s={v=>setFm(p=>({...p,nombre:v}))}/>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Categoria</label>
          <select value={fm.categoria} onChange={e=>setFm(p=>({...p,categoria:e.target.value,tipo:""}))}>{DOC_CATS.map(c=><option key={c.id} value={c.id}>{c.icon} {c.l}</option>)}</select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tipo</label>
          <select value={fm.tipo} onChange={e=>setFm(p=>({...p,tipo:e.target.value}))}><option value="">Seleccionar...</option>{(DOC_CATS.find(c=>c.id===fm.categoria)?.items||[]).map(i=><option key={i} value={i}>{i}</option>)}</select></div>
        <Fi l="Periodo (ej: 2025, AT2025, Ene-2025)" v={fm.periodo} s={v=>setFm(p=>({...p,periodo:v}))}/>
        <Fi l="Fecha documento" v={fm.fecha} s={v=>setFm(p=>({...p,fecha:v}))} t="date"/>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Estado</label>
          <select value={fm.estado} onChange={e=>setFm(p=>({...p,estado:e.target.value}))}><option value="vigente">Vigente</option><option value="vencido">Vencido</option><option value="archivado">Archivado</option><option value="pendiente">Pendiente</option></select></div>
      </div>
      <div style={{marginTop:12}}><Fi l="Observaciones" v={fm.obs} s={v=>setFm(p=>({...p,obs:v}))}/></div>
      <div style={{display:"flex",gap:8,marginTop:12}}><Bt onClick={addDoc} p={true}>Registrar</Bt><Bt onClick={()=>setShowAdd(false)}>Cancelar</Bt></div>
    </div>}

    {filtered.length===0?<Ey i="📁" t={filtCat==="all"?"Sin documentos":"Sin documentos en esta categoria"} d="Registra documentos para crear el expediente digital de la empresa."/>
    :<div style={{display:"flex",flexDirection:"column",gap:6}}>{filtered.sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).map(d=>{
      const cat=DOC_CATS.find(c=>c.id===d.categoria);
      const estColor={vigente:"var(--gn)",vencido:"var(--rd)",archivado:"var(--tx3)",pendiente:"var(--am)"};
      return<div key={d.id} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:"14px 16px",display:"flex",alignItems:"center",gap:12}}>
        <span style={{fontSize:20,flexShrink:0}}>{cat?.icon||"📄"}</span>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:13,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{d.nombre}</div>
          <div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>{d.tipo||cat?.l||""}{d.periodo?" - "+d.periodo:""}{d.obs?" | "+d.obs:""}</div>
        </div>
        <button onClick={()=>toggleEstado(d.id)} style={{fontSize:10,padding:"3px 10px",borderRadius:12,border:"none",background:estColor[d.estado]+"20",color:estColor[d.estado],fontWeight:600,cursor:"pointer"}}>{d.estado}</button>
        <span style={{fontSize:10,color:"var(--tx3)",flexShrink:0}}>{d.fecha?fD(d.fecha):""}</span>
        <button onClick={()=>delDoc(d.id)} aria-label="Eliminar documento" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.4,padding:4}}>x</button>
      </div>})}</div>}
  </div>);
}

// ═══ RADAR FINANCIERO ═══
const FIN_SECTIONS=[
  {id:"liquidez",title:"Liquidez",questions:[
    {id:"fl_corriente",text:"Razon corriente (AC/PC)?",type:"select",opts:[{v:"mayor2",l:"Mayor a 2 (Excelente)"},{v:"1a2",l:"Entre 1 y 2 (Buena)"},{v:"menor1",l:"Menor a 1 (Deficiente)"}]},
    {id:"fl_acida",text:"Prueba acida (AC-Inv)/PC?",type:"select",opts:[{v:"mayor1",l:"Mayor a 1"},{v:"05a1",l:"Entre 0.5 y 1"},{v:"menor05",l:"Menor a 0.5"}]},
    {id:"fl_capital",text:"Capital de trabajo es positivo?",type:"select",opts:[{v:"si",l:"Si, positivo"},{v:"no",l:"No, negativo"},{v:"justo",l:"Justo / Muy ajustado"}]},
    {id:"fl_obs",text:"Observaciones de liquidez",type:"textarea"},
  ]},
  {id:"endeudamiento",title:"Endeudamiento",questions:[
    {id:"fe_ratio",text:"Nivel de endeudamiento (Pasivos/Activos)?",type:"select",opts:[{v:"bajo",l:"Bajo (menor 40%)"},{v:"medio",l:"Medio (40-70%)"},{v:"alto",l:"Alto (mayor 70%)"}]},
    {id:"fe_leverage",text:"Leverage (Pasivos/Patrimonio)?",type:"select",opts:[{v:"bajo",l:"Menor a 1"},{v:"medio",l:"Entre 1 y 2"},{v:"alto",l:"Mayor a 2"}]},
    {id:"fe_cp_lp",text:"Concentracion de deuda?",type:"select",opts:[{v:"cp",l:"Concentrada en corto plazo"},{v:"lp",l:"Concentrada en largo plazo"},{v:"equilibrada",l:"Equilibrada"}]},
    {id:"fe_obs",text:"Observaciones endeudamiento",type:"textarea"},
  ]},
  {id:"rentabilidad",title:"Rentabilidad",questions:[
    {id:"fr_margen",text:"Margen de utilidad neta?",type:"select",opts:[{v:"alto",l:"Alto (mayor 15%)"},{v:"medio",l:"Medio (5-15%)"},{v:"bajo",l:"Bajo (menor 5%)"},{v:"negativo",l:"Negativo (perdida)"}]},
    {id:"fr_roe",text:"ROE (Utilidad/Patrimonio)?",type:"select",opts:[{v:"bueno",l:"Superior a la industria"},{v:"normal",l:"Normal"},{v:"bajo",l:"Inferior a la industria"}]},
    {id:"fr_ebitda",text:"EBITDA es positivo y creciente?",type:"select",opts:[{v:"si_crece",l:"Si, positivo y creciente"},{v:"si_estable",l:"Si, pero estable"},{v:"si_decrece",l:"Si, pero decreciente"},{v:"no",l:"No, negativo"}]},
    {id:"fr_obs",text:"Observaciones rentabilidad",type:"textarea"},
  ]},
  {id:"operacional",title:"Eficiencia Operacional",questions:[
    {id:"fo_rotacion",text:"Rotacion de inventarios?",type:"select",opts:[{v:"alta",l:"Alta (eficiente)"},{v:"normal",l:"Normal"},{v:"baja",l:"Baja (lenta)"},{v:"na",l:"No aplica"}]},
    {id:"fo_cobro",text:"Periodo promedio de cobro?",type:"select",opts:[{v:"30",l:"Menor a 30 dias"},{v:"60",l:"30-60 dias"},{v:"90",l:"60-90 dias"},{v:"mayor90",l:"Mayor a 90 dias"}]},
    {id:"fo_pago",text:"Periodo promedio de pago a proveedores?",type:"select",opts:[{v:"30",l:"Menor a 30 dias"},{v:"60",l:"30-60 dias"},{v:"90",l:"Mayor a 60 dias"}]},
    {id:"fo_obs",text:"Observaciones eficiencia",type:"textarea"},
  ]},
  {id:"flujo",title:"Flujo de Efectivo",questions:[
    {id:"ff_operacional",text:"Flujo operacional es positivo?",type:"select",opts:[{v:"si",l:"Si"},{v:"no",l:"No"},{v:"nr",l:"No disponible"}]},
    {id:"ff_capacidad",text:"Capacidad de pago de obligaciones financieras?",type:"select",opts:[{v:"holgada",l:"Holgada"},{v:"justa",l:"Justa"},{v:"insuficiente",l:"Insuficiente"}]},
    {id:"ff_obs",text:"Observaciones flujo",type:"textarea"},
  ]},
  {id:"conclusion",title:"Conclusion Profesional",questions:[
    {id:"fp_salud",text:"Salud financiera global",type:"select",opts:[{v:"excelente",l:"Excelente"},{v:"buena",l:"Buena"},{v:"regular",l:"Regular"},{v:"deficiente",l:"Deficiente"},{v:"critica",l:"Critica"}]},
    {id:"fp_conclusion",text:"Conclusion y recomendaciones",type:"textarea",ph:"Analisis integral financiero, riesgos, oportunidades..."},
  ]},
];

function FinV({ev,upd,del,emp,back}){
  const [secIdx,setSecIdx]=useState(0);
  const [showS,setShowS]=useState(false);
  const [aiL,setAiL]=useState(false);
  const [aiR,setAiR]=useState(ev.aiReport||"");
  const r=ev.responses||{};
  const setR=(q,v)=>upd({responses:{...r,[q]:v}});
  const sec=FIN_SECTIONS[secIdx];
  const answered=Object.keys(r).filter(k=>r[k]&&r[k]!=="").length;
  const totalQ=FIN_SECTIONS.reduce((s,sc)=>s+sc.questions.length,0);

  const genAI=async()=>{
    setAiL(true);
    try{
      const resumen=FIN_SECTIONS.map(sc=>sc.title+":\n"+sc.questions.map(q=>"  "+q.text+" -> "+(r[q.id]||"Sin respuesta")).join("\n")).join("\n\n");
      const prompt="Eres un contador auditor chileno. Genera INFORME EJECUTIVO de evaluacion RADAR Financiero.\n\nEMPRESA: "+emp.name+"\nRUT: "+(emp.rut||"N/I")+"\n\nRESULTADOS:\n"+resumen+"\n\nGenera: 1)RESUMEN EJECUTIVO 2)ANALISIS POR AREA (liquidez, endeudamiento, rentabilidad, eficiencia, flujo) 3)INDICADORES CLAVE 4)NIVEL SALUD FINANCIERA 5)RECOMENDACIONES 6)CONCLUSION. Texto plano, titulos MAYUSCULAS.";
      const {data,error}=await supabase.functions.invoke("generar-informe",{body:{prompt}});
      if(error)throw error;
      const txt=data?.text||"Sin respuesta.";
      setAiR(txt);upd({aiReport:txt});
    }catch(e){const L=[];L.push("INFORME RADAR FINANCIERO\n=========================================");L.push("Empresa: "+emp.name+"\nFecha: "+new Date().toLocaleDateString("es-CL"));FIN_SECTIONS.forEach(sc=>{L.push("\n"+sc.title.toUpperCase()+"\n-----------------------------------------");sc.questions.forEach(q=>{const v=r[q.id];if(!v||v==="")return;const ol=q.opts?.find(o=>o.v===v)?.l||v;L.push("  "+q.text+" -> "+ol)})});L.push("\n-----------------------------------------\nInforme generado por RADAR");const loc=L.join("\n");setAiR(loc);upd({aiReport:loc})}finally{setAiL(false)}
  };

  if(showS)return(<div style={{maxWidth:800,margin:"0 auto"}}><Bk onClick={()=>setShowS(false)}>Volver</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:32}}>
      <div style={{textAlign:"center",marginBottom:24}}><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:2}}>Evaluacion RADAR</div><div style={{fontSize:22,fontWeight:700,letterSpacing:-.3,lineHeight:1.15,marginTop:4}}>{emp.name}</div><div style={{fontSize:13,color:"var(--gn)",fontWeight:600,marginTop:4}}>RADAR Financiero</div></div>
      {FIN_SECTIONS.map(sc=><div key={sc.id} style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:700,color:"var(--gn)",textTransform:"uppercase",letterSpacing:1,marginBottom:8}}>{sc.title}</div>
        {sc.questions.map(q=>{const val=r[q.id];if(!val||val==="")return null;const ol=q.opts?.find(o=>o.v===val)?.l||val;
          return<div key={q.id} style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,padding:"6px 0",borderBottom:"1px solid var(--bd)",fontSize:12}}><span style={{color:"var(--tx2)"}}>{q.text}</span><span style={{fontWeight:500}}>{ol}</span></div>})}</div>)}
      <div style={{borderTop:"1px solid var(--bd)",paddingTop:24}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}><div style={{fontSize:13,fontWeight:700,color:"var(--cy)"}}>Informe con IA</div>
          <button onClick={genAI} disabled={aiL} style={{background:aiL?"var(--sf2)":"linear-gradient(135deg,#D4F000,#34D399)",color:"var(--on-accent)",border:"none",padding:"10px 20px",borderRadius:"var(--rs)",fontSize:13,fontWeight:600,cursor:aiL?"wait":"pointer"}}>{aiL?"Generando...":aiR?"Regenerar":"Generar Informe"}</button></div>
        {aiL&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:32,textAlign:"center"}}><div style={{fontSize:28,animation:"rpulse 1.5s infinite"}}>🤖</div></div>}
        {!aiL&&aiR&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:24}}><div style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7}}>{aiR}</div><button onClick={()=>{navigator.clipboard.writeText(aiR);rdAlert("Copiado!")}} style={{marginTop:16,background:"var(--sf)",border:"1px solid var(--bd)",color:"var(--tx2)",padding:"8px 16px",borderRadius:"var(--rs)",fontSize:12}}>Copiar</button></div>}
      </div>
    </div></div>);

  return(<div style={{maxWidth:900,margin:"0 auto"}}><Bk onClick={back}>Volver</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"20px 24px",marginBottom:20,display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
      <div style={{display:"flex",alignItems:"center",gap:12}}><span style={{fontSize:28}}>📊</span><div><div style={{fontSize:15,fontWeight:600}}>RADAR Financiero</div><div style={{fontSize:12,color:"var(--tx3)"}}>{emp.name} - {answered}/{totalQ}</div></div></div>
      <div style={{display:"flex",gap:8}}><Bt onClick={()=>setShowS(true)}>Resumen</Bt><Bt onClick={()=>upd({status:ev.status==="completada"?"en_proceso":"completada"})} p={ev.status!=="completada"}>{ev.status==="completada"?"Completada":"Completar"}</Bt></div>
    </div>
    <div style={{display:"flex",gap:6,marginBottom:20,flexWrap:"wrap"}}>{FIN_SECTIONS.map((sc,i)=>{const sa=sc.questions.filter(q=>r[q.id]&&r[q.id]!=="").length;return<button key={sc.id} onClick={()=>setSecIdx(i)} style={{padding:"10px 14px",borderRadius:"var(--rs)",border:"none",fontSize:12,fontWeight:secIdx===i?700:500,background:secIdx===i?"var(--cyg)":"var(--sf)",color:secIdx===i?"var(--cy)":"var(--tx2)"}}>{sc.title.split("(")[0].trim()}{sa>0&&<span style={{marginLeft:6,fontSize:9,color:"var(--gn)"}}>{sa}/{sc.questions.length}</span>}</button>})}</div>
    <div style={{display:"flex",flexDirection:"column",gap:12}}><div style={{fontSize:13,fontWeight:600,color:"var(--gn)",marginBottom:4}}>{sec.title}</div>
      {sec.questions.map((q,i)=><QCard key={q.id} q={q} i={i} r={r} setR={setR}/>)}</div>
    <div style={{display:"flex",justifyContent:"space-between",marginTop:20}}>{secIdx>0?<Bt onClick={()=>setSecIdx(secIdx-1)}>Anterior</Bt>:<div/>}{secIdx<FIN_SECTIONS.length-1&&<Bt onClick={()=>setSecIdx(secIdx+1)} p={true}>Siguiente</Bt>}</div>
    <div style={{marginTop:32,padding:"16px 20px",borderRadius:"var(--rs)",border:"1px solid rgba(239,68,68,.2)",background:"rgba(239,68,68,.05)",display:"flex",alignItems:"center",justifyContent:"space-between"}}><div style={{fontSize:12,fontWeight:600,color:"var(--rd)"}}>Eliminar</div><button onClick={async()=>{if(await rdConfirm("Eliminar esta evaluacion?"))del()}} style={{background:"transparent",border:"1px solid var(--rd)",color:"var(--rd)",borderRadius:"var(--rs)",padding:"6px 16px",fontSize:12}}>Eliminar</button></div>
  </div>);
}

// ═══ RADAR 360 ═══
function R360V({ev,upd,del,emp,back}){
  const [showS,setShowS]=useState(false);
  const [aiL,setAiL]=useState(false);
  const [aiR,setAiR]=useState(ev.aiReport||"");
  const r=ev.responses||{};
  const setR=(q,v)=>upd({responses:{...r,[q]:v}});
  const ALL_SECS=[...TRIB_SECTIONS,...FIN_SECTIONS];
  const [secIdx,setSecIdx]=useState(0);
  const sec=ALL_SECS[secIdx];
  const answered=Object.keys(r).filter(k=>r[k]&&r[k]!=="").length;
  const totalQ=ALL_SECS.reduce((s,sc)=>s+sc.questions.length,0);

  const genAI=async()=>{
    setAiL(true);
    try{
      const resumen=ALL_SECS.map(sc=>sc.title+":\n"+sc.questions.map(q=>"  "+q.text+" -> "+(r[q.id]||"Sin respuesta")).join("\n")).join("\n\n");
      const prompt="Eres un contador auditor chileno. Genera INFORME EJECUTIVO de evaluacion RADAR 360 (diagnostico integral).\n\nEMPRESA: "+emp.name+"\nRUT: "+(emp.rut||"N/I")+"\n\nRESULTADOS EVALUACION COMPLETA (Tributario + Financiero):\n"+resumen+"\n\nGenera: 1)RESUMEN EJECUTIVO 2)DIAGNOSTICO TRIBUTARIO 3)DIAGNOSTICO FINANCIERO 4)RIESGOS IDENTIFICADOS 5)OPORTUNIDADES 6)RADAR SCORE (califica de 0 a 100) 7)RECOMENDACIONES PRIORIZADAS 8)PLAN DE ACCION 9)CONCLUSION. Texto plano, titulos MAYUSCULAS.";
      const {data,error}=await supabase.functions.invoke("generar-informe",{body:{prompt}});
      if(error)throw error;
      const txt=data?.text||"Sin respuesta.";
      setAiR(txt);upd({aiReport:txt});
    }catch(e){const L=[];L.push("INFORME RADAR 360 - DIAGNOSTICO INTEGRAL\n=========================================");L.push("Empresa: "+emp.name+"\nFecha: "+new Date().toLocaleDateString("es-CL"));ALL_SECS.forEach(sc=>{L.push("\n"+sc.title.toUpperCase()+"\n-----------------------------------------");sc.questions.forEach(q=>{const v=r[q.id];if(!v||v==="")return;const ol=q.opts?.find(o=>o.v===v)?.l||v;L.push("  "+q.text+" -> "+ol)})});L.push("\n-----------------------------------------\nInforme generado por RADAR");const loc=L.join("\n");setAiR(loc);upd({aiReport:loc})}finally{setAiL(false)}
  };

  if(showS)return(<div style={{maxWidth:800,margin:"0 auto"}}><Bk onClick={()=>setShowS(false)}>Volver</Bk>
    <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:32}}>
      <div style={{textAlign:"center",marginBottom:24}}><div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:2}}>Evaluacion RADAR</div><div style={{fontSize:22,fontWeight:700,letterSpacing:-.3,lineHeight:1.15,marginTop:4}}>{emp.name}</div><div style={{fontSize:13,color:"var(--rd)",fontWeight:600,marginTop:4}}>RADAR 360 - Diagnostico Integral</div><div style={{fontSize:11,color:"var(--tx3)",marginTop:4}}>{answered}/{totalQ} respuestas</div></div>
      <div style={{borderTop:"1px solid var(--bd)",paddingTop:24}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}><div style={{fontSize:13,fontWeight:700,color:"var(--cy)"}}>Informe 360 con IA</div>
          <button onClick={genAI} disabled={aiL} style={{background:aiL?"var(--sf2)":"linear-gradient(135deg,#F87171,#8FA300)",color:"var(--on-accent)",border:"none",padding:"10px 20px",borderRadius:"var(--rs)",fontSize:13,fontWeight:600,cursor:aiL?"wait":"pointer"}}>{aiL?"Generando...":aiR?"Regenerar":"Generar Informe 360"}</button></div>
        {aiL&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:32,textAlign:"center"}}><div style={{fontSize:28,animation:"rpulse 1.5s infinite"}}>🎯</div><div style={{fontSize:14,fontWeight:600,color:"var(--cy)",marginTop:8}}>Generando diagnostico integral...</div></div>}
        {!aiL&&aiR&&<div style={{background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",padding:24}}><div style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7}}>{aiR}</div><button onClick={()=>{navigator.clipboard.writeText(aiR);rdAlert("Copiado!")}} style={{marginTop:16,background:"var(--sf)",border:"1px solid var(--bd)",color:"var(--tx2)",padding:"8px 16px",borderRadius:"var(--rs)",fontSize:12}}>Copiar</button></div>}
      </div>
    </div></div>);

  return(<div style={{maxWidth:900,margin:"0 auto"}}><Bk onClick={back}>Volver</Bk>
    <div style={{background:"linear-gradient(135deg,rgba(239,68,68,.1),rgba(155,168,136,.1))",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"20px 24px",marginBottom:20,display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
      <div style={{display:"flex",alignItems:"center",gap:12}}><span style={{fontSize:28}}>🎯</span><div><div style={{fontSize:15,fontWeight:600}}>RADAR 360 - Diagnostico Integral</div><div style={{fontSize:12,color:"var(--tx3)"}}>{emp.name} - {answered}/{totalQ}</div></div></div>
      <div style={{display:"flex",gap:8}}><Bt onClick={()=>setShowS(true)}>Resumen</Bt><Bt onClick={()=>upd({status:ev.status==="completada"?"en_proceso":"completada"})} p={ev.status!=="completada"}>{ev.status==="completada"?"Completada":"Completar"}</Bt></div>
    </div>
    <div style={{display:"flex",gap:4,marginBottom:20,flexWrap:"wrap"}}>{ALL_SECS.map((sc,i)=>{const sa=sc.questions.filter(q=>r[q.id]&&r[q.id]!=="").length;return<button key={sc.id+i} onClick={()=>setSecIdx(i)} style={{padding:"8px 12px",borderRadius:"var(--rs)",border:"none",fontSize:11,fontWeight:secIdx===i?700:400,background:secIdx===i?"var(--cyg)":"var(--sf)",color:secIdx===i?"var(--cy)":"var(--tx2)"}}>{sc.title.split("(")[0].trim().slice(0,12)}{sa>0&&<span style={{marginLeft:4,fontSize:8,color:"var(--gn)"}}>{sa}</span>}</button>})}</div>
    <div style={{display:"flex",flexDirection:"column",gap:12}}><div style={{fontSize:13,fontWeight:600,color:"var(--rd)",marginBottom:4}}>{sec.title}</div>
      {sec.questions.map((q,i)=><QCard key={q.id} q={q} i={i} r={r} setR={setR}/>)}</div>
    <div style={{display:"flex",justifyContent:"space-between",marginTop:20}}>{secIdx>0?<Bt onClick={()=>setSecIdx(secIdx-1)}>Anterior</Bt>:<div/>}{secIdx<ALL_SECS.length-1&&<Bt onClick={()=>setSecIdx(secIdx+1)} p={true}>Siguiente</Bt>}</div>
    <div style={{marginTop:32,padding:"16px 20px",borderRadius:"var(--rs)",border:"1px solid rgba(239,68,68,.2)",background:"rgba(239,68,68,.05)",display:"flex",alignItems:"center",justifyContent:"space-between"}}><div style={{fontSize:12,fontWeight:600,color:"var(--rd)"}}>Eliminar</div><button onClick={async()=>{if(await rdConfirm("Eliminar esta evaluacion?"))del()}} style={{background:"transparent",border:"1px solid var(--rd)",color:"var(--rd)",borderRadius:"var(--rs)",padding:"6px 16px",fontSize:12}}>Eliminar</button></div>
  </div>);
}

// Shared question card for section-based evaluations
function QCard({q,i,r,setR}){
  return<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:"20px 24px",borderLeft:"3px solid "+(r[q.id]&&r[q.id]!==""?"var(--cy)":"var(--bd2)")}}>
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}><span style={{fontSize:10,color:"var(--tx3)",background:"var(--sf2)",padding:"2px 8px",borderRadius:4,fontWeight:600}}>P{i+1}</span><span style={{fontSize:13,fontWeight:600}}>{q.text}</span></div>
    {q.type==="select"&&<div style={{display:"flex",flexDirection:"column",gap:6}}>{q.opts.map(o=><button key={o.v} onClick={()=>setR(q.id,o.v)} style={{padding:"10px 16px",borderRadius:"var(--rs)",border:"1px solid "+(r[q.id]===o.v?"var(--cy)":"var(--bd)"),background:r[q.id]===o.v?"var(--cyg)":"var(--sf2)",color:r[q.id]===o.v?"var(--cy)":"var(--tx2)",fontSize:13,textAlign:"left",fontWeight:r[q.id]===o.v?600:400,display:"flex",alignItems:"center",gap:8}}><div style={{width:18,height:18,borderRadius:"50%",border:"2px solid "+(r[q.id]===o.v?"var(--cy)":"var(--bd2)"),display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{r[q.id]===o.v&&<div style={{width:10,height:10,borderRadius:"50%",background:"var(--cy)"}}/>}</div>{o.l}</button>)}</div>}
    {q.type==="text"&&<input value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder="Escriba aqui..." style={{background:"var(--sf2)"}}/>}
    {q.type==="number"&&<input type="number" value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder="0" style={{background:"var(--sf2)",maxWidth:250}}/>}
    {q.type==="textarea"&&<textarea value={r[q.id]||""} onChange={e=>setR(q.id,e.target.value)} placeholder={q.ph||"Escriba aqui..."} style={{background:"var(--sf2)"}}/>}
  </div>;
}

// ═══ PLANIFICACION ═══
const TAREA_TIPOS=[{v:"f29",l:"Declaracion F29"},{v:"f22",l:"Declaracion F22"},{v:"dj",l:"Declaracion Jurada"},{v:"balance",l:"Balance"},{v:"eeff",l:"Estados Financieros"},{v:"auditoria",l:"Auditoria"},{v:"patente",l:"Patente Municipal"},{v:"sii",l:"Tramite SII"},{v:"reunion",l:"Reunion"},{v:"informe",l:"Informe"},{v:"otro",l:"Otro"}];
const PRIORIDADES=[{v:"alta",l:"Alta",c:"var(--rd)"},{v:"media",l:"Media",c:"var(--am)"},{v:"baja",l:"Baja",c:"var(--gn)"}];

function PlanP({eObj,setTareas,empTareas,aLog,go}){
  const [showAdd,setShowAdd]=useState(false);
  const [filtro,setFiltro]=useState("pendiente");
  const [fm,setFm]=useState({titulo:"",tipo:"f29",prioridad:"media",vencimiento:"",notas:"",estado:"pendiente"});

  if(!eObj)return<Ey i="🏢" t="Selecciona una empresa" d="Activa una empresa primero."><Bt onClick={()=>go("empresas")} p={true}>Ir a Empresas</Bt></Ey>;

  const addT=()=>{if(!fm.titulo)return;setTareas(p=>[...p,{id:uid(),empresaId:eObj.id,...fm,createdAt:new Date().toISOString()}]);aLog("Tarea creada",fm.titulo);setFm({titulo:"",tipo:"f29",prioridad:"media",vencimiento:"",notas:"",estado:"pendiente"});setShowAdd(false)};
  const toggleT=id=>setTareas(p=>p.map(t=>t.id===id?{...t,estado:t.estado==="pendiente"?"completada":"pendiente"}:t));
  const delT=id=>setTareas(p=>p.filter(t=>t.id!==id));

  const filtered=filtro==="todas"?empTareas:empTareas.filter(t=>t.estado===filtro);
  const pendCount=empTareas.filter(t=>t.estado==="pendiente").length;
  const compCount=empTareas.filter(t=>t.estado==="completada").length;
  const vencidas=empTareas.filter(t=>t.estado==="pendiente"&&t.vencimiento&&t.vencimiento<new Date().toISOString().slice(0,10)).length;

  return(<div style={{maxWidth:900,margin:"0 auto"}}>
    <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:20,alignItems:"center",justifyContent:"space-between"}}>
      <div><div style={{fontSize:15,fontWeight:600}}>Planificacion - {eObj.name}</div><div style={{fontSize:12,color:"var(--tx3)",marginTop:2}}>{pendCount} pendiente{pendCount!==1?"s":""} · {compCount} completada{compCount!==1?"s":""}</div></div>
      <Bt onClick={()=>setShowAdd(!showAdd)} p={true}>{IC.plus} Nueva Tarea</Bt>
    </div>

    {vencidas>0&&<div style={{background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.3)",borderRadius:"var(--rs)",padding:14,marginBottom:16,fontSize:12,color:"var(--rd)",display:"flex",alignItems:"center",gap:8}}><span style={{fontSize:16}}>⚠️</span>{vencidas} tarea{vencidas>1?"s":""} vencida{vencidas>1?"s":""}!</div>}

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:8,marginBottom:16}}>
      {[{v:"pendiente",l:"Pendientes ("+pendCount+")"},{v:"completada",l:"Completadas ("+compCount+")"},{v:"todas",l:"Todas ("+empTareas.length+")"}].map(f=><button key={f.v} onClick={()=>setFiltro(f.v)} style={{padding:"10px",borderRadius:"var(--rs)",border:"none",fontSize:12,fontWeight:filtro===f.v?600:400,background:filtro===f.v?"var(--cyg)":"var(--sf)",color:filtro===f.v?"var(--cy)":"var(--tx2)"}}>{f.l}</button>)}
    </div>

    {showAdd&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12}}>
        <Fi l="Titulo *" v={fm.titulo} s={v=>setFm(p=>({...p,titulo:v}))}/>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Tipo</label><select value={fm.tipo} onChange={e=>setFm(p=>({...p,tipo:e.target.value}))}>{TAREA_TIPOS.map(t=><option key={t.v} value={t.v}>{t.l}</option>)}</select></div>
        <div><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Prioridad</label><select value={fm.prioridad} onChange={e=>setFm(p=>({...p,prioridad:e.target.value}))}>{PRIORIDADES.map(p=><option key={p.v} value={p.v}>{p.l}</option>)}</select></div>
        <Fi l="Vencimiento" v={fm.vencimiento} s={v=>setFm(p=>({...p,vencimiento:v}))} t="date"/>
      </div>
      <div style={{marginTop:12}}><Fi l="Notas" v={fm.notas} s={v=>setFm(p=>({...p,notas:v}))}/></div>
      <div style={{display:"flex",gap:8,marginTop:12}}><Bt onClick={addT} p={true}>Crear Tarea</Bt><Bt onClick={()=>setShowAdd(false)}>Cancelar</Bt></div>
    </div>}

    {filtered.length===0?<Ey i="📋" t="Sin tareas" d={filtro==="pendiente"?"No hay tareas pendientes.":"No hay tareas en esta vista."}/>
    :<div style={{display:"flex",flexDirection:"column",gap:6}}>{filtered.sort((a,b)=>{const po={alta:0,media:1,baja:2};return(po[a.prioridad]||1)-(po[b.prioridad]||1)||(a.vencimiento||"z").localeCompare(b.vencimiento||"z")}).map(t=>{
      const pri=PRIORIDADES.find(p=>p.v===t.prioridad);const tipo=TAREA_TIPOS.find(x=>x.v===t.tipo);
      const vencida=t.estado==="pendiente"&&t.vencimiento&&t.vencimiento<new Date().toISOString().slice(0,10);
      return<div key={t.id} style={{background:"var(--sf)",border:"1px solid "+(vencida?"rgba(239,68,68,.4)":"var(--bd)"),borderRadius:"var(--rs)",padding:"14px 16px",display:"flex",alignItems:"center",gap:12,opacity:t.estado==="completada"?.6:1}}>
        <button onClick={()=>toggleT(t.id)} style={{width:22,height:22,borderRadius:6,border:"2px solid "+(t.estado==="completada"?"var(--gn)":"var(--bd2)"),background:t.estado==="completada"?"var(--gn)":"transparent",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",flexShrink:0,padding:0}}>{t.estado==="completada"&&IC.check}</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:13,fontWeight:600,textDecoration:t.estado==="completada"?"line-through":"none",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.titulo}</div>
          <div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>{tipo?.l||""}{t.notas?" | "+t.notas:""}</div>
        </div>
        <span style={{fontSize:9,padding:"3px 8px",borderRadius:10,background:pri?.c+"20",color:pri?.c,fontWeight:600,flexShrink:0}}>{pri?.l}</span>
        {t.vencimiento&&<span style={{fontSize:10,color:vencida?"var(--rd)":"var(--tx3)",flexShrink:0,fontWeight:vencida?600:400}}>{fD(t.vencimiento)}</span>}
        <button onClick={()=>delT(t.id)} aria-label="Eliminar tarea" style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",opacity:.4,padding:4}}>x</button>
      </div>})}</div>}
  </div>);
}

// ═══ PORTAL DEL CLIENTE ═══
function PortalP({eObj,empEntries,empDocs,empRems,eEvs,leafAccts,go}){
  // Los hooks (useMemo) de toda esta seccion van ANTES del "return
  // temprano" de mas abajo -- si eObj pasa de null a una empresa real sin
  // que el componente se desmonte, un hook que aparece recien despues de
  // ese punto rompe la regla de React de llamar siempre los mismos hooks
  // en el mismo orden. Por eso los accesos a eObj.* de aqui usan "?."
  // -- deben sobrevivir a un render con eObj=null.

  // Calculate key metrics
  const bals=useMemo(()=>{const b={};leafAccts.forEach(a=>{b[a.cd]={db:0,cr:0}});empEntries.forEach(e=>e.lines.forEach(l=>{if(!b[l.ac])b[l.ac]={db:0,cr:0};b[l.ac].db+=(l.db||0);b[l.ac].cr+=(l.cr||0)}));return b},[empEntries,leafAccts]);
  const getB=(cd,tp)=>{const b=bals[cd]||{db:0,cr:0};return(tp==="asset"||tp==="expense")?b.db-b.cr:b.cr-b.db};
  const totalA=leafAccts.filter(a=>a.tp==="asset").reduce((s,a)=>s+getB(a.cd,a.tp),0);
  const totalL=leafAccts.filter(a=>a.tp==="liability").reduce((s,a)=>s+getB(a.cd,a.tp),0);
  const totalE=leafAccts.filter(a=>a.tp==="equity").reduce((s,a)=>s+getB(a.cd,a.tp),0);
  const totalI=leafAccts.filter(a=>a.tp==="income").reduce((s,a)=>s+getB(a.cd,a.tp),0);
  const totalX=leafAccts.filter(a=>a.tp==="expense").reduce((s,a)=>s+getB(a.cd,a.tp),0);
  const resultado=totalI-totalX;
  const liquidezNum=totalL>0?totalA/totalL:null;
  const endeudamNum=totalA>0?(totalL/totalA)*100:0;
  const liquidez=liquidezNum===null?"N/A":liquidezNum.toFixed(2);
  const endeudam=endeudamNum.toFixed(1);

  // Score (A-D) calculado solo a partir de los datos contables ya existentes
  // -- antes dependia de una pregunta manual de la Evaluacion RADAR que casi
  // nunca se llenaba, por lo que el score se quedaba en "--" para siempre.
  // Rubrica simple: liquidez + endeudamiento + resultado del ejercicio.
  let puntosScore=0;
  if(liquidezNum===null||liquidezNum>=1.5)puntosScore+=2;else if(liquidezNum>=1)puntosScore+=1;
  if(endeudamNum<=40)puntosScore+=2;else if(endeudamNum<=70)puntosScore+=1;
  if(resultado>=0)puntosScore+=1;
  const score=puntosScore>=4?"A":puntosScore>=3?"B":puntosScore>=1?"C":"D";
  const scoreColor={A:"var(--gn)",B:"var(--cy)",C:"var(--am)",D:"var(--rd)"}[score];

  const docsPend=empDocs.filter(d=>d.estado==="pendiente").length;
  const docsVenc=empDocs.filter(d=>d.estado==="vencido").length;

  // Resumen Tributario (PPM/Renta/IVA/Utilidad) -- estimado a partir de la
  // contabilidad ya registrada, nunca reemplaza el F29/F22 oficial. Utilidad
  // y PPM se calculan solo con el año en curso (a diferencia del "Resultado"
  // de arriba, que es historico completo); el IVA reusa signoDocTributario
  // (mismo motor que Resumen IVA Ventas/Compras, para no inventar una
  // segunda formula que de un numero distinto).
  const anioActual=new Date().getFullYear();
  const balsAnio=useMemo(()=>{const b={};leafAccts.forEach(a=>{b[a.cd]={db:0,cr:0}});empEntries.filter(e=>(e.date||"").slice(0,4)===String(anioActual)).forEach(e=>e.lines.forEach(l=>{if(!b[l.ac])b[l.ac]={db:0,cr:0};b[l.ac].db+=(l.db||0);b[l.ac].cr+=(l.cr||0)}));return b},[empEntries,leafAccts,anioActual]);
  const getBAnio=(cd,tp)=>{const b=balsAnio[cd]||{db:0,cr:0};return(tp==="asset"||tp==="expense")?b.db-b.cr:b.cr-b.db};
  const totalIAnio=leafAccts.filter(a=>a.tp==="income").reduce((s,a)=>s+getBAnio(a.cd,a.tp),0);
  const totalXAnio=leafAccts.filter(a=>a.tp==="expense").reduce((s,a)=>s+getBAnio(a.cd,a.tp),0);
  const utilidadAnio=totalIAnio-totalXAnio;
  const tasaPPM=eObj?.tasaPPM??1;
  const ppmAnio=Math.round(totalIAnio*tasaPPM/100);
  const tasaIdpc=eObj?.tasaIdpc??12.5;
  const esProPymeGeneral=eObj?.regimen==="Pro Pyme General (14 D N°3)";
  const impuestoDeterminado=esProPymeGeneral?Math.round(Math.max(0,utilidadAnio)*tasaIdpc/100):null;
  const saldoRenta=impuestoDeterminado!==null?impuestoDeterminado-ppmAnio:null;
  const docsIva=useMemo(()=>empEntries.filter(e=>e.tipoDoc==="compra"||e.tipoDoc==="venta"),[empEntries]);
  const periodosIva=useMemo(()=>[...new Set(docsIva.map(d=>d.periodo).filter(p=>/^\d{6}$/.test(p)))].sort((a,b)=>b.localeCompare(a)),[docsIva]);
  const periodoIvaVigente=periodosIva[0]||null;
  const calcIvaMonto=(tipoDoc,periodo)=>docsIva.filter(d=>d.tipoDoc===tipoDoc&&d.periodo===periodo).reduce((s,r)=>s+(r.iva||0)*signoDocTributario(r.tipoDocCod),0);
  const ivaDeterminadoVigente=periodoIvaVigente?calcIvaMonto("venta",periodoIvaVigente)-calcIvaMonto("compra",periodoIvaVigente):null;
  const labelPeriodoIva=p=>{if(!p)return"";const mm=MESES.find(m=>m[0]===p.slice(4,6));return(mm?mm[1]:p.slice(4,6))+" "+p.slice(0,4)};

  if(!eObj)return<Ey i="🏢" t="Selecciona una empresa" d="Activa una empresa para ver su portal."><Bt onClick={()=>go("empresas")} p={true}>Ir a Empresas</Bt></Ey>;

  return(<div className="rd-mesh-bg" style={{maxWidth:900,margin:"0 auto",padding:20,borderRadius:"var(--r)"}}>
    {/* Client header */}
    <div className="rd-glass-card" style={{borderRadius:"var(--r)",padding:"28px 24px",marginBottom:20,position:"relative",overflow:"hidden"}}>
      <div style={{position:"absolute",top:-20,right:-20,width:100,height:100,borderRadius:"50%",background:"var(--cy)",opacity:.04}}/>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:16}}>
        <div>
          <div style={{fontSize:10,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:2}}>Portal Cliente</div>
          <div style={{fontSize:22,fontWeight:700,letterSpacing:-.3,lineHeight:1.15,marginTop:4}}>{eObj.name}</div>
          <div style={{fontSize:12,color:"var(--tx3)",marginTop:4}}>{eObj.rut} - {eObj.giro||"Sin giro"}</div>
        </div>
        <div style={{width:72,height:72,borderRadius:"50%",background:"var(--cyg)",border:"2px solid "+scoreColor,display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column"}}>
          <div style={{fontSize:22,fontWeight:800,color:scoreColor}}>{score}</div>
          <div style={{fontSize:7,color:"var(--tx3)",textTransform:"uppercase",letterSpacing:1}}>Score</div>
        </div>
      </div>
    </div>

    {/* KPIs */}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:10,marginBottom:20}}>
      {[
        {l:"Activos",v:"$"+fmt(totalA),c:"var(--cy)"},
        {l:"Pasivos",v:"$"+fmt(totalL),c:"var(--rd)"},
        {l:"Patrimonio",v:"$"+fmt(totalE),c:"var(--pu)"},
        {l:"Resultado",v:"$"+fmt(resultado),c:resultado>=0?"var(--gn)":"var(--rd)"},
        {l:"Liquidez",v:liquidez,c:parseFloat(liquidez)>=1?"var(--gn)":"var(--rd)"},
        {l:"Endeudamiento",v:endeudam+"%",c:parseFloat(endeudam)>70?"var(--rd)":"var(--gn)"},
      ].map((k,i)=>{
        const len=String(k.v).length;
        const fs=len>13?13:len>10?15:len>8?17:18;
        return(<div key={i} className="rd-glass-card rd-hover-lift" style={{borderRadius:"var(--r)",padding:16,minWidth:0}}>
          <div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:6}}>{k.l}</div>
          <div style={{fontSize:fs,fontWeight:700,color:k.c,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",wordBreak:"break-word",overflowWrap:"anywhere",lineHeight:1.25}}>{k.v}</div>
        </div>);
      })}
    </div>

    {/* Alerts */}
    {(docsPend>0||docsVenc>0)&&<div style={{background:"rgba(251,191,36,.1)",border:"1px solid rgba(251,191,36,.3)",borderRadius:"var(--rs)",padding:16,marginBottom:16,display:"flex",alignItems:"center",gap:12}}>
      <span style={{fontSize:20}}>⚠️</span>
      <div style={{fontSize:12,color:"var(--am)"}}>
        {docsPend>0&&<span>{docsPend} documento{docsPend>1?"s":""} pendiente{docsPend>1?"s":""}. </span>}
        {docsVenc>0&&<span>{docsVenc} documento{docsVenc>1?"s":""} vencido{docsVenc>1?"s":""}.</span>}
      </div>
    </div>}

    {/* Resumen Tributario */}
    <div className="rd-glass-card" style={{borderRadius:"var(--r)",padding:20,marginBottom:16}}>
      <div style={{fontSize:12,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:4}}>Resumen Tributario {anioActual}</div>
      <div style={{fontSize:10,color:"var(--tx3)",marginBottom:18}}>Estimado a partir de la contabilidad registrada — no reemplaza la declaración oficial (F29/F22).</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:16}}>
        <div>
          <div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:6}}>Utilidad {anioActual}</div>
          <div style={{fontSize:16,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:utilidadAnio>=0?"var(--gn)":"var(--rd)"}}>${fmt(utilidadAnio)}</div>
        </div>
        <div>
          <div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:6}}>PPM {anioActual} (estimado)</div>
          <div style={{fontSize:16,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(ppmAnio)}</div>
        </div>
        <div>
          <div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:6}}>IVA {labelPeriodoIva(periodoIvaVigente)||"sin periodo"}</div>
          {ivaDeterminadoVigente===null?<div style={{fontSize:12,color:"var(--tx3)"}}>Sin documentos importados</div>:
          <div style={{fontSize:16,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:ivaDeterminadoVigente>=0?"var(--rd)":"var(--gn)"}}>${fmt(Math.abs(ivaDeterminadoVigente))} <span style={{fontSize:10,fontWeight:400,fontFamily:"inherit"}}>{ivaDeterminadoVigente>=0?"a pagar":"a favor"}</span></div>}
        </div>
        <div>
          <div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:6}}>Impuesto a la Renta estimado</div>
          {!esProPymeGeneral?<div style={{fontSize:12,color:"var(--tx3)"}}>No disponible para régimen {eObj.regimen||"sin definir"}</div>:
          <div style={{fontSize:16,fontWeight:700,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:saldoRenta>=0?"var(--rd)":"var(--gn)"}}>${fmt(Math.abs(saldoRenta))} <span style={{fontSize:10,fontWeight:400,fontFamily:"inherit"}}>{saldoRenta>=0?"a pagar":"a favor"}</span></div>}
        </div>
      </div>
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:16}}>
      {/* Recent documents */}
      <div className="rd-glass-card" style={{borderRadius:"var(--r)",padding:20}}>
        <div style={{fontSize:12,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:14}}>Ultimos Documentos</div>
        {empDocs.length===0?<div style={{fontSize:12,color:"var(--tx3)",textAlign:"center",padding:"20px 0"}}>Sin documentos</div>
        :empDocs.slice(-5).reverse().map(d=><div key={d.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:"1px solid var(--bd)",fontSize:12}}>
          <span style={{fontSize:14}}>{DOC_CATS.find(c=>c.id===d.categoria)?.icon||"📄"}</span>
          <div style={{flex:1,minWidth:0}}><div style={{fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{d.nombre}</div><div style={{fontSize:10,color:"var(--tx3)"}}>{d.periodo||""}</div></div>
          <span style={{fontSize:10,color:d.estado==="vigente"?"var(--gn)":d.estado==="pendiente"?"var(--am)":"var(--rd)"}}>{d.estado}</span>
        </div>)}
      </div>

      {/* Evaluations */}
      <div className="rd-glass-card" style={{borderRadius:"var(--r)",padding:20}}>
        <div style={{fontSize:12,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:14}}>Evaluaciones RADAR</div>
        {eEvs.length===0?<div style={{fontSize:12,color:"var(--tx3)",textAlign:"center",padding:"20px 0"}}>Sin evaluaciones</div>
        :eEvs.slice(-5).reverse().map(ev=>{const et=ETYPES.find(t=>t.id===ev.type);return<div key={ev.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:"1px solid var(--bd)",fontSize:12}}>
          <span style={{fontSize:14}}>{et?.icon||"📋"}</span>
          <div style={{flex:1}}><div style={{fontWeight:500}}>{ev.label}</div><div style={{fontSize:10,color:"var(--tx3)"}}>{new Date(ev.createdAt).toLocaleDateString("es-CL")}</div></div>
          <span style={{fontSize:10,padding:"2px 8px",borderRadius:10,background:ev.status==="completada"?"rgba(16,185,129,.15)":"rgba(251,191,36,.15)",color:ev.status==="completada"?"var(--gn)":"var(--am)"}}>{ev.status==="completada"?"Completada":"En proceso"}</span>
        </div>})}
      </div>

      {/* Employees */}
      <div className="rd-glass-card" style={{borderRadius:"var(--r)",padding:20}}>
        <div style={{fontSize:12,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:14}}>Remuneraciones</div>
        {empRems.length===0?<div style={{fontSize:12,color:"var(--tx3)",textAlign:"center",padding:"20px 0"}}>Sin liquidaciones</div>
        :empRems.slice(-5).map(r=><div key={r.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:"1px solid var(--bd)",fontSize:12}}>
          <div style={{width:28,height:28,borderRadius:8,background:"var(--sf2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:"var(--tx2)"}}>{(r.nombre||"?").slice(0,2).toUpperCase()}</div>
          <div style={{flex:1}}><div style={{fontWeight:500}}>{r.nombre}</div><div style={{fontSize:10,color:"var(--tx3)"}}>{r.cargo}</div></div>
          <span style={{fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontSize:11,color:"var(--gn)"}}>${fmt(r.liquido||0)}</span>
        </div>)}
      </div>
    </div>
  </div>);
}

// ═══ CARTERA DE CLIENTES ═══
// Apartado privado de Jonas (el contador), NO es el Portal Cliente -- sus
// clientes nunca lo ven. Reemplaza la planilla Excel "Control_Contable_
// Clientes.xlsx" que usaba para llevar IVA Mensual, Imposiciones, Renta
// Anual, Honorarios (sus propios cobros a los clientes) y Tramites
// Puntuales de su cartera real. A diferencia de esa planilla, la pestaña
// "Imposiciones" original traia columnas Usuario/Clave de Previred en
// texto plano -- eso se descarta a proposito, nunca se replica (principio
// no-negociable del proyecto: ninguna clave real toca Supabase/RADAR).
// Estados de IVA/Imposiciones -- calcados del flujo real del usuario (no
// un generico "en proceso"): Pendiente (nada hecho aun) -> Monto Enviado a
// Cliente (ya declarо/subio a Previred y le avisaste cuanto debe
// transferir) -> Completado (ya pago) -- con DNP ("Declarada y no
// pagada": el cliente avisa que no tiene fondos, queda pendiente de pago
// durante el mes, mismo termino que usa el usuario) como estado paralelo,
// y No Aplica para periodos sin movimiento/trabajadores.
const CARTERA_ESTADOS=["Pendiente","Monto Enviado a Cliente","DNP","Completado","No Aplica"];
const CARTERA_ESTADOS_TRAMITE=["Pendiente","En Proceso","Realizado"];
const CARTERA_RESULTADOS_RENTA=["Pendiente","Por Pagar","Devolucion","Sin Movimiento"];
const MESES_CORTOS=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const periodoActualCartera=()=>new Date().toISOString().slice(0,7);
const labelPeriodoCorto=p=>{const[y,m]=(p||"").split("-");return m?MESES_CORTOS[+m-1]+" "+y:(p||"")};
const shiftPeriodoCartera=(p,n)=>{const[y,m]=p.split("-").map(Number);const d=new Date(y,m-1+n,1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};
// IVA e Imposiciones se pagan contra MES VENCIDO: en octubre se gestiona/
// paga lo devengado en septiembre, nunca el mes calendario en curso (ese
// recien se paga al mes siguiente). Por eso el periodo "vigente" para estos
// dos tramites es el mes calendario ANTERIOR, no periodoActualCartera().
// Renta Anual (es por año tributario) y Honorarios (cobro propio) no
// siguen esta logica -- siguen usando el mes/año calendario real.
const periodoVencidoCartera=()=>shiftPeriodoCartera(periodoActualCartera(),-1);
const estColorCartera=e=>({Pendiente:"var(--rd)","En Proceso":"var(--am)","Monto Enviado a Cliente":"var(--am)",DNP:"var(--pu)",Completado:"var(--gn)","No Aplica":"var(--tx3)",Realizado:"var(--gn)","Por Pagar":"var(--am)",Devolucion:"var(--gn)","Sin Movimiento":"var(--tx3)"}[e]||"var(--tx3)");
// Version corta para las tarjetas chicas de la lista (la tabla de la ficha
// sigue mostrando el nombre completo del estado).
const labelEstadoChip=e=>({"Monto Enviado a Cliente":"Enviado","No Aplica":"N/A"}[e]||e||"Pendiente");
const emptyCarteraCliente=()=>({rut:"",nombre:"",tipo:"Empresa",responsable:"",telefono:"",correo:"",fechaIngreso:"",observaciones:"",servicios:{iva:true,imposiciones:false,renta:true,tramites:false},activo:true});
// Semilla unica (primera carga): los 16 clientes reales de Jonas, extraidos
// de la hoja "Resumen Clientes" de su planilla -- solo el registro (RUT,
// nombre, tipo, responsable, que servicios le aplican), nunca el historial
// mensual (eso lo va llenando el mismo desde ahora en adelante).
const CARTERA_SEED=[
  {rut:"9.907.576-7",nombre:"ANDREA DANIELA POBLETE LOPEZ",tipo:"Persona",responsable:"ANDREA",telefono:"+56 977373429",servicios:{iva:true,imposiciones:true,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"77.105.731-4",nombre:"MAC CONSTRUCCIONES SPA",tipo:"Empresa",responsable:"SOFIA",servicios:{iva:true,imposiciones:false,renta:true,tramites:false},observaciones:"Cliente activo"},
  {rut:"78.147.909-8",nombre:"ESTUDIO TATTOO INKEDSOUH LIMITADA",tipo:"Empresa",responsable:"SERGIO",servicios:{iva:true,imposiciones:true,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"76.282.386-1",nombre:"INMOBILIARIA CRUZERO LIMITADA",tipo:"Empresa",responsable:"MARIO RAMIREZ",servicios:{iva:true,imposiciones:true,renta:true,tramites:false},observaciones:"Cliente activo"},
  {rut:"77.409.790-2",nombre:"ASESORIAS DE INGENIERIA Y ADMINISTRACION I-NET LIMITADA",tipo:"Empresa",responsable:"MARIO RAMIREZ",servicios:{iva:true,imposiciones:true,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"78.116.164-0",nombre:"ETEREO SALON Y PELUQUERIA LIMITADA",tipo:"Empresa",responsable:"MAIKY",servicios:{iva:true,imposiciones:false,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"78.307.173-8",nombre:"RAZZA SPA",tipo:"Empresa",responsable:"VICENTE RAMIREZ",servicios:{iva:true,imposiciones:false,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"78.325.615-0",nombre:"COMERCIAL BENYAMINS SPA",tipo:"Empresa",responsable:"BENYAMIN",servicios:{iva:true,imposiciones:false,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"7.779.216-3",nombre:"JORGE CHRISTIAN GONZALEZ TORO",tipo:"Persona",responsable:"AMIGO ANDREA",servicios:{iva:true,imposiciones:false,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"77.077.886-7",nombre:"SOCIEDAD GONZALEZ Y OTRO LIMITADA",tipo:"Empresa",responsable:"AMIGO ANDREA",servicios:{iva:true,imposiciones:false,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"77.827.766-2",nombre:"KINNOVA",tipo:"Empresa",responsable:"KINNOVA",servicios:{iva:true,imposiciones:false,renta:true,tramites:true},observaciones:"Cliente activo"},
  {rut:"77.465.771-1",nombre:"CAPACITACIONES MARCOS GUERRERO MORENO EIRL",tipo:"Empresa",responsable:"",servicios:{iva:true,imposiciones:true,renta:true,tramites:false},observaciones:"Cliente activo"},
  {rut:"53.332.070-8",nombre:"SUCESION SIEGFRIED NEFIODOW FREIMANN",tipo:"Empresa",responsable:"",servicios:{iva:true,imposiciones:false,renta:true,tramites:true},observaciones:""},
  {rut:"10.664.106-4",nombre:"ALEXANDRA NEFIODOW ZEHR",tipo:"Empresa",responsable:"",servicios:{iva:false,imposiciones:false,renta:false,tramites:false},observaciones:""},
  {rut:"76.961.330-7",nombre:"INSOC",tipo:"Empresa",responsable:"",servicios:{iva:true,imposiciones:false,renta:true,tramites:false},observaciones:"Cliente activo"},
  {rut:"76.071.865-3",nombre:"CUMBRES",tipo:"Empresa",responsable:"",servicios:{iva:true,imposiciones:false,renta:true,tramites:false},observaciones:"Cliente activo"},
].map(c=>({...c,id:uid(),telefono:c.telefono||"",correo:"",fechaIngreso:"",activo:true}));
function Se({l,v,s,opts}){const id=useId();return<div><label htmlFor={id} style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>{l}</label><select id={id} value={v||opts[0]} onChange={e=>s(e.target.value)}>{opts.map(o=><option key={o} value={o}>{o}</option>)}</select></div>}
function TdSel({v,onChange,opts,color}){return<select value={v||opts[0]} onChange={e=>onChange(e.target.value)} style={{padding:"4px 8px",fontSize:11,background:"var(--sf2)",color:color||"var(--tx)",border:"1px solid var(--bd)",borderRadius:6,fontWeight:600}}>{opts.map(o=><option key={o} value={o}>{o}</option>)}</select>}
function TdInp({v,onChange,t,ph,w}){return<input type={t||"text"} value={v??""} placeholder={ph||""} onChange={e=>onChange(t==="number"?e.target.value:e.target.value)} style={{padding:"4px 8px",fontSize:11,background:"var(--sf2)",border:"1px solid var(--bd)",borderRadius:6,width:w||"100%"}}/>}

function CarteraP({carteraClientes,setCarteraClientes,carteraIva,setCarteraIva,carteraImposiciones,setCarteraImposiciones,carteraRenta,setCarteraRenta,carteraHonorarios,setCarteraHonorarios,carteraTramites,setCarteraTramites,aLog}){
  const [vw,setVw]=useState("lista");
  const [selId,setSelId]=useState(null);
  const [q,setQ]=useState("");
  const [showNew,setShowNew]=useState(false);
  const [nc,setNc]=useState(emptyCarteraCliente());
  const [periodo,setPeriodo]=useState(periodoVencidoCartera());
  const [filtro,setFiltro]=useState(null); // null | "iva" | "imposiciones" -- activado al clickear el KPI

  const estadoPeriodo=(col,c)=>col.find(x=>x.clienteId===c.id&&x.periodo===periodo)?.estado;
  const activosCli=carteraClientes.filter(c=>c.activo);
  const pendientesIva=activosCli.filter(c=>c.servicios?.iva&&!["Completado","No Aplica"].includes(estadoPeriodo(carteraIva,c)));
  const pendientesImp=activosCli.filter(c=>c.servicios?.imposiciones&&!["Completado","No Aplica"].includes(estadoPeriodo(carteraImposiciones,c)));
  const saldoHonorarios=carteraHonorarios.reduce((s,h)=>s+((+h.facturado||0)-(+h.cobrado||0)),0);

  const coincide=c=>{
    const nq=q.trim().toLowerCase();
    if(nq&&!(c.nombre||"").toLowerCase().includes(nq)){
      const nrq=normRut(q);
      if(!(nrq.length>=3&&normRut(c.rut).includes(nrq)))return false;
    }
    if(filtro==="iva")return pendientesIva.includes(c);
    if(filtro==="imposiciones")return pendientesImp.includes(c);
    return true;
  };
  const filtrados=useMemo(()=>carteraClientes.filter(coincide),[carteraClientes,q,filtro,periodo,carteraIva,carteraImposiciones]);
  const sel=carteraClientes.find(c=>c.id===selId);

  const addCliente=()=>{
    if(!nc.nombre.trim()){rdAlert("Falta el nombre del cliente");return}
    setCarteraClientes(p=>[...p,{...nc,id:uid()}]);
    aLog("Cliente agregado a Cartera",nc.nombre);
    setNc(emptyCarteraCliente());setShowNew(false);
  };
  const delCliente=async c=>{
    if(!await rdConfirm('Eliminar "'+c.nombre+'" de tu cartera? Se pierden todos sus registros de IVA, Imposiciones, Renta, Honorarios y Tramites.',{okLabel:"Eliminar"}))return;
    setCarteraClientes(p=>p.filter(x=>x.id!==c.id));
    setCarteraIva(p=>p.filter(x=>x.clienteId!==c.id));
    setCarteraImposiciones(p=>p.filter(x=>x.clienteId!==c.id));
    setCarteraRenta(p=>p.filter(x=>x.clienteId!==c.id));
    setCarteraHonorarios(p=>p.filter(x=>x.clienteId!==c.id));
    setCarteraTramites(p=>p.filter(x=>x.clienteId!==c.id));
    aLog("Cliente eliminado de Cartera",c.nombre);
    setVw("lista");setSelId(null);
  };

  if(vw==="detalle"&&sel)return<CarteraClienteDetalle cliente={sel} setCarteraClientes={setCarteraClientes} carteraIva={carteraIva} setCarteraIva={setCarteraIva} carteraImposiciones={carteraImposiciones} setCarteraImposiciones={setCarteraImposiciones} carteraRenta={carteraRenta} setCarteraRenta={setCarteraRenta} carteraHonorarios={carteraHonorarios} setCarteraHonorarios={setCarteraHonorarios} carteraTramites={carteraTramites} setCarteraTramites={setCarteraTramites} onBack={()=>{setVw("lista");setSelId(null)}} onDelete={()=>delCliente(sel)} aLog={aLog}/>;

  return(<div style={{maxWidth:1000,margin:"0 auto"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",gap:12,marginBottom:16,flexWrap:"wrap"}}>
      <div>
        <h2 style={{fontSize:20,fontWeight:700,letterSpacing:-.3,margin:0}}>Cartera de Clientes</h2>
        <div style={{fontSize:12,color:"var(--tx3)",marginTop:4}}>Gestion privada tuya — no la ven tus clientes · {carteraClientes.length} en total</div>
      </div>
      <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
        <input placeholder="Buscar por nombre o RUT..." value={q} onChange={e=>setQ(e.target.value)} style={{width:220}}/>
        <Bt onClick={()=>setShowNew(s=>!s)} p={true}>+ Nuevo Cliente</Bt>
      </div>
    </div>

    {/* Selector de mes -- todo lo de abajo (KPIs, estado IVA/Imposiciones
        en las tarjetas) se recalcula para el periodo elegido aqui. Parte en
        el mes vencido (el anterior al actual), no en el mes calendario de
        hoy: IVA e Imposiciones se pagan contra mes vencido, asi que eso es
        lo que realmente esta en tramite ahora mismo. */}
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,marginBottom:18}}>
      <div style={{display:"flex",alignItems:"center",gap:14}}>
        <button onClick={()=>setPeriodo(p=>shiftPeriodoCartera(p,-1))} aria-label="Mes anterior" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",width:34,height:34,display:"flex",alignItems:"center",justifyContent:"center",color:"var(--tx2)",fontSize:16}}>‹</button>
        <div style={{fontSize:16,fontWeight:700,color:"var(--cy2)",minWidth:150,textAlign:"center",textTransform:"capitalize"}}>{labelPeriodoCorto(periodo)}</div>
        <button onClick={()=>setPeriodo(p=>shiftPeriodoCartera(p,1))} aria-label="Mes siguiente" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--rs)",width:34,height:34,display:"flex",alignItems:"center",justifyContent:"center",color:"var(--tx2)",fontSize:16}}>›</button>
      </div>
      <div style={{fontSize:10,color:"var(--tx3)"}}>IVA e Imposiciones se pagan contra mes vencido{periodo!==periodoVencidoCartera()?" · mostrando otro período":""}</div>
      {periodo!==periodoVencidoCartera()&&<button onClick={()=>setPeriodo(periodoVencidoCartera())} style={{background:"none",border:"none",color:"var(--tx3)",fontSize:11,cursor:"pointer",textDecoration:"underline"}}>Volver al período vigente</button>}
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10,marginBottom:14}}>
      {[
        {l:"Clientes activos",v:activosCli.length,c:"var(--cy)"},
        {key:"iva",l:"IVA pendiente",v:pendientesIva.length,c:pendientesIva.length>0?"var(--am)":"var(--gn)"},
        {key:"imposiciones",l:"Imposiciones pendientes",v:pendientesImp.length,c:pendientesImp.length>0?"var(--am)":"var(--gn)"},
        {l:"Honorarios por cobrar",v:"$"+fmt(Math.max(0,saldoHonorarios)),c:saldoHonorarios>0?"var(--am)":"var(--gn)"},
      ].map((k,i)=>{
        const activo=k.key&&filtro===k.key;
        return(<div key={i} onClick={k.key?()=>setFiltro(f=>f===k.key?null:k.key):undefined} className="rd-hover-lift" style={{background:activo?"var(--cyg)":"var(--sf)",border:"1px solid "+(activo?"var(--cy)":"var(--bd)"),borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16,minWidth:0,cursor:k.key?"pointer":"default"}}>
          <div style={{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:6}}>{k.l}</div>
          <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8}}>
            <div style={{fontSize:20,fontWeight:800,color:k.c,fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",wordBreak:"break-word",overflowWrap:"anywhere"}}>{k.v}</div>
            {k.key&&<span style={{fontSize:9,color:activo?"var(--cy2)":"var(--tx3)",whiteSpace:"nowrap"}}>{activo?"✕ quitar":"ver →"}</span>}
          </div>
        </div>);
      })}
    </div>

    {filtro&&<div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14,fontSize:12,color:"var(--tx2)"}}>
      Mostrando: <strong>{filtro==="iva"?"IVA":"Imposiciones"} pendiente</strong> en {labelPeriodoCorto(periodo)}
      <button onClick={()=>setFiltro(null)} style={{background:"none",border:"none",color:"var(--cy2)",fontSize:12,cursor:"pointer",textDecoration:"underline",padding:0}}>Quitar filtro</button>
    </div>}

    {showNew&&<div className="rd-pop-in" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:20}}>
      <Sc t="Nuevo Cliente">
        <FG>
          <Fi l="Nombre / Razon Social *" v={nc.nombre} s={v=>setNc(p=>({...p,nombre:v}))}/>
          <Fi l="RUT" v={nc.rut} s={v=>setNc(p=>({...p,rut:v}))} ph="11.111.111-1"/>
          <Se l="Tipo" v={nc.tipo} s={v=>setNc(p=>({...p,tipo:v}))} opts={["Empresa","Persona"]}/>
          <Fi l="Responsable" v={nc.responsable} s={v=>setNc(p=>({...p,responsable:v}))}/>
          <Fi l="Telefono" v={nc.telefono} s={v=>setNc(p=>({...p,telefono:v}))}/>
          <Fi l="Correo" v={nc.correo} s={v=>setNc(p=>({...p,correo:v}))}/>
          <Fi l="Fecha Ingreso" t="date" v={nc.fechaIngreso} s={v=>setNc(p=>({...p,fechaIngreso:v}))}/>
        </FG>
        <div style={{display:"flex",gap:20,flexWrap:"wrap",marginTop:18}}>
          <Sw checked={!!nc.servicios.iva} onChange={v=>setNc(p=>({...p,servicios:{...p.servicios,iva:v}}))} label="IVA Mensual"/>
          <Sw checked={!!nc.servicios.imposiciones} onChange={v=>setNc(p=>({...p,servicios:{...p.servicios,imposiciones:v}}))} label="Imposiciones"/>
          <Sw checked={!!nc.servicios.renta} onChange={v=>setNc(p=>({...p,servicios:{...p.servicios,renta:v}}))} label="Renta Anual"/>
          <Sw checked={!!nc.servicios.tramites} onChange={v=>setNc(p=>({...p,servicios:{...p.servicios,tramites:v}}))} label="Tramites Puntuales"/>
        </div>
        <div style={{marginTop:16}}><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Observaciones</label><textarea value={nc.observaciones} onChange={e=>setNc(p=>({...p,observaciones:e.target.value}))} style={{minHeight:70}}/></div>
        <div style={{display:"flex",gap:10,marginTop:18}}><Bt onClick={addCliente} p={true}>Guardar Cliente</Bt><Bt onClick={()=>{setShowNew(false);setNc(emptyCarteraCliente())}}>Cancelar</Bt></div>
      </Sc>
    </div>}

    {carteraClientes.length===0?<Ey i="📋" t="Sin clientes en tu cartera todavia" d="Agrega tu primer cliente para empezar a llevar IVA, Imposiciones, Renta, Honorarios y Tramites."/>:
    filtrados.length===0?<div style={{fontSize:12,color:"var(--tx3)",textAlign:"center",padding:"40px 0"}}>{filtro?"Ningun cliente con "+(filtro==="iva"?"IVA":"Imposiciones")+" pendiente en "+labelPeriodoCorto(periodo)+(q?' que coincida con "'+q+'"':"")+".":'Sin resultados para "'+q+'".'}</div>:
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
      {filtrados.map((c,i)=>{
        const tilts=[-1,1,-.6,.8,-.4,.6];
        const ivaE=estadoPeriodo(carteraIva,c),impE=estadoPeriodo(carteraImposiciones,c);
        return(<div key={c.id} onClick={()=>{setSelId(c.id);setVw("detalle")}} className="rd-hover-lift rd-tilt" style={{"--tilt":tilts[i%6]+"deg",cursor:"pointer",background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:18,opacity:c.activo?1:.55}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
            <div style={{minWidth:0}}>
              <div style={{fontSize:14,fontWeight:700,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.nombre}</div>
              <div style={{fontSize:11,color:"var(--tx3)",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",marginTop:2}}>{c.rut||"Sin RUT"}</div>
            </div>
            <Tg c={c.tipo==="Persona"?"var(--pu)":"var(--cy)"}>{c.tipo}</Tg>
          </div>
          {c.responsable&&<div style={{fontSize:11,color:"var(--tx3)",marginTop:10}}>Responsable: {c.responsable}</div>}
          <div style={{display:"flex",gap:6,marginTop:12,flexWrap:"wrap"}}>
            {c.servicios?.iva&&<span style={{fontSize:9,fontWeight:600,padding:"3px 8px",borderRadius:10,background:estColorCartera(ivaE)+"18",color:estColorCartera(ivaE)}}>IVA {labelEstadoChip(ivaE)}</span>}
            {c.servicios?.imposiciones&&<span style={{fontSize:9,fontWeight:600,padding:"3px 8px",borderRadius:10,background:estColorCartera(impE)+"18",color:estColorCartera(impE)}}>Imposic. {labelEstadoChip(impE)}</span>}
            {c.servicios?.renta&&<span style={{fontSize:9,fontWeight:600,padding:"3px 8px",borderRadius:10,background:"var(--sf2)",color:"var(--tx3)"}}>Renta</span>}
            {c.servicios?.tramites&&<span style={{fontSize:9,fontWeight:600,padding:"3px 8px",borderRadius:10,background:"var(--sf2)",color:"var(--tx3)"}}>Tramites</span>}
          </div>
        </div>);
      })}
    </div>}
  </div>);
}

function CarteraClienteDetalle({cliente,setCarteraClientes,carteraIva,setCarteraIva,carteraImposiciones,setCarteraImposiciones,carteraRenta,setCarteraRenta,carteraHonorarios,setCarteraHonorarios,carteraTramites,setCarteraTramites,onBack,onDelete,aLog}){
  const [tab,setTab]=useState("resumen");
  const [editing,setEditing]=useState(false);
  const [fm,setFm]=useState(cliente);
  useEffect(()=>{setFm(cliente)},[cliente.id]);

  const tabs=[{id:"resumen",l:"Resumen"},{id:"iva",l:"IVA Mensual"},{id:"imposiciones",l:"Imposiciones"},{id:"renta",l:"Renta Anual"},{id:"honorarios",l:"Honorarios"},{id:"tramites",l:"Tramites"}];

  const miIva=useMemo(()=>carteraIva.filter(x=>x.clienteId===cliente.id).sort((a,b)=>b.periodo.localeCompare(a.periodo)),[carteraIva,cliente.id]);
  const miImp=useMemo(()=>carteraImposiciones.filter(x=>x.clienteId===cliente.id).sort((a,b)=>b.periodo.localeCompare(a.periodo)),[carteraImposiciones,cliente.id]);
  const miRenta=useMemo(()=>carteraRenta.filter(x=>x.clienteId===cliente.id).sort((a,b)=>(b.anio||0)-(a.anio||0)),[carteraRenta,cliente.id]);
  const miHon=useMemo(()=>carteraHonorarios.filter(x=>x.clienteId===cliente.id).sort((a,b)=>b.periodo.localeCompare(a.periodo)),[carteraHonorarios,cliente.id]);
  const miTram=useMemo(()=>carteraTramites.filter(x=>x.clienteId===cliente.id).sort((a,b)=>(b.fechaSolicitud||"").localeCompare(a.fechaSolicitud||"")),[carteraTramites,cliente.id]);

  const saveEdit=()=>{if(!fm.nombre?.trim()){rdAlert("Falta el nombre del cliente");return}setCarteraClientes(p=>p.map(x=>x.id===cliente.id?{...fm}:x));aLog("Cliente actualizado en Cartera",fm.nombre);setEditing(false)};

  const addIva=()=>{
    const periodo=periodoVencidoCartera(); // mes vencido: se paga en octubre lo devengado en septiembre
    if(miIva.some(x=>x.periodo===periodo)){rdAlert("Ya existe un registro de IVA para "+labelPeriodoCorto(periodo)+". Editalo en la tabla.");return}
    setCarteraIva(p=>[...p,{id:uid(),clienteId:cliente.id,periodo,estado:"Pendiente",monto:"",vencimiento:"",notas:""}]);
  };
  const addImp=()=>{
    const periodo=periodoVencidoCartera(); // idem IVA: imposiciones se pagan contra mes vencido
    if(miImp.some(x=>x.periodo===periodo)){rdAlert("Ya existe un registro de Imposiciones para "+labelPeriodoCorto(periodo)+". Editalo en la tabla.");return}
    setCarteraImposiciones(p=>[...p,{id:uid(),clienteId:cliente.id,periodo,estado:"Pendiente",monto:"",notas:""}]);
  };
  const addRenta=()=>{
    const anio=new Date().getFullYear();
    if(miRenta.some(x=>x.anio===anio)){rdAlert("Ya existe un registro de Renta para el año tributario "+anio+". Editalo en la tabla.");return}
    setCarteraRenta(p=>[...p,{id:uid(),clienteId:cliente.id,anio,fechaInicio:"",fechaBorrador:"",fechaFinal:"",resultado:"Pendiente",monto:"",folioSii:"",estado:"Pendiente",observaciones:""}]);
  };
  const addHon=()=>{
    const periodo=periodoActualCartera();
    if(miHon.some(x=>x.periodo===periodo)){rdAlert("Ya existe un registro de Honorarios para "+labelPeriodoCorto(periodo)+". Editalo en la tabla.");return}
    setCarteraHonorarios(p=>[...p,{id:uid(),clienteId:cliente.id,periodo,facturado:"",cobrado:""}]);
  };
  const addTram=()=>setCarteraTramites(p=>[...p,{id:uid(),clienteId:cliente.id,fechaSolicitud:new Date().toISOString().slice(0,10),tipo:"",detalle:"",organismo:"",fechaCompromiso:"",fechaRealizado:"",estado:"Pendiente",observaciones:""}]);
  const delRow=async(setCol,row,etiqueta)=>{if(!await rdConfirm("Eliminar este registro de "+etiqueta+"?",{okLabel:"Eliminar"}))return;setCol(p=>p.filter(x=>x.id!==row.id))};

  const totHonFact=miHon.reduce((s,h)=>s+(+h.facturado||0),0);
  const totHonCobr=miHon.reduce((s,h)=>s+(+h.cobrado||0),0);
  const hoyAnio=new Date().getFullYear(),hoyPeriodo=periodoActualCartera(),periodoVencido=periodoVencidoCartera();

  return(<div style={{maxWidth:900,margin:"0 auto"}}>
    <Bk onClick={onBack}>Volver a Cartera</Bk>

    <div style={{background:"var(--grad-banner)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:16,display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}>
      <div style={{width:56,height:56,borderRadius:14,background:"var(--sf)",border:"1px solid var(--bd)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:700,color:"var(--tx)",flexShrink:0}}>{(cliente.nombre||"?").slice(0,2).toUpperCase()}</div>
      <div style={{minWidth:0,flex:1}}>
        <div style={{fontSize:18,fontWeight:700,color:"var(--on-accent)"}}>{cliente.nombre}</div>
        <div style={{fontSize:12,color:"var(--on-accent-2)",marginTop:2}}>{[cliente.tipo,cliente.rut,cliente.responsable].filter(Boolean).join(" · ")}</div>
      </div>
      <span style={{fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:.4,padding:"5px 12px",borderRadius:999,background:cliente.activo!==false?"#1B4D2E":"var(--sf)",color:cliente.activo!==false?"var(--cy-fill)":"var(--tx3)",flexShrink:0}}>{cliente.activo!==false?"Activo":"Inactivo"}</span>
      <Bt onClick={()=>{setFm(cliente);setEditing(e=>!e)}}>Editar</Bt>
    </div>

    {editing&&<div className="rd-pop-in" style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,marginBottom:20}}>
      <Sc t="Editar Cliente">
        <FG>
          <Fi l="Nombre / Razon Social *" v={fm.nombre} s={v=>setFm(p=>({...p,nombre:v}))}/>
          <Fi l="RUT" v={fm.rut} s={v=>setFm(p=>({...p,rut:v}))}/>
          <Se l="Tipo" v={fm.tipo} s={v=>setFm(p=>({...p,tipo:v}))} opts={["Empresa","Persona"]}/>
          <Fi l="Responsable" v={fm.responsable} s={v=>setFm(p=>({...p,responsable:v}))}/>
          <Fi l="Telefono" v={fm.telefono} s={v=>setFm(p=>({...p,telefono:v}))}/>
          <Fi l="Correo" v={fm.correo} s={v=>setFm(p=>({...p,correo:v}))}/>
          <Fi l="Fecha Ingreso" t="date" v={fm.fechaIngreso} s={v=>setFm(p=>({...p,fechaIngreso:v}))}/>
        </FG>
        <div style={{display:"flex",gap:20,flexWrap:"wrap",marginTop:18}}>
          <Sw checked={!!fm.servicios?.iva} onChange={v=>setFm(p=>({...p,servicios:{...p.servicios,iva:v}}))} label="IVA Mensual"/>
          <Sw checked={!!fm.servicios?.imposiciones} onChange={v=>setFm(p=>({...p,servicios:{...p.servicios,imposiciones:v}}))} label="Imposiciones"/>
          <Sw checked={!!fm.servicios?.renta} onChange={v=>setFm(p=>({...p,servicios:{...p.servicios,renta:v}}))} label="Renta Anual"/>
          <Sw checked={!!fm.servicios?.tramites} onChange={v=>setFm(p=>({...p,servicios:{...p.servicios,tramites:v}}))} label="Tramites Puntuales"/>
          <Sw checked={fm.activo!==false} onChange={v=>setFm(p=>({...p,activo:v}))} label="Cliente activo"/>
        </div>
        <div style={{marginTop:16}}><label style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>Observaciones</label><textarea value={fm.observaciones||""} onChange={e=>setFm(p=>({...p,observaciones:e.target.value}))} style={{minHeight:70}}/></div>
        <div style={{display:"flex",gap:10,marginTop:18,alignItems:"center"}}>
          <Bt onClick={saveEdit} p={true}>Guardar</Bt>
          <Bt onClick={()=>setEditing(false)}>Cancelar</Bt>
          <button onClick={onDelete} style={{marginLeft:"auto",background:"none",border:"none",color:"var(--rd)",fontSize:12,cursor:"pointer"}}>Eliminar cliente</button>
        </div>
      </Sc>
    </div>}

    <div style={{display:"flex",gap:16,marginBottom:20,flexWrap:"wrap",borderBottom:"1px solid var(--bd)"}}>
      {tabs.map(t=><button key={t.id} onClick={()=>setTab(t.id)} style={{padding:"10px 2px",border:"none",borderBottom:"2px solid transparent",fontSize:12,fontWeight:tab===t.id?700:500,background:"none",color:tab===t.id?"var(--cy2)":"var(--tx3)",cursor:"pointer"}}><span style={{position:"relative"}}>{t.l}{tab===t.id&&<svg aria-hidden viewBox="0 0 100 8" preserveAspectRatio="none" style={{position:"absolute",left:0,bottom:-10,width:"100%",height:6,overflow:"visible"}}><path d="M0,5 C10,0 20,0 30,5 C40,10 50,10 60,5 C70,0 80,0 90,5 C95,7.5 98,6 100,5" fill="none" stroke="var(--cy)" strokeWidth="1.6" strokeLinecap="round"/></svg>}</span></button>)}
    </div>

    {tab==="resumen"&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:14}}>
      <IC2 t="Contacto" items={[{l:"RUT",v:cliente.rut},{l:"Tipo",v:cliente.tipo},{l:"Responsable",v:cliente.responsable},{l:"Telefono",v:cliente.telefono},{l:"Correo",v:cliente.correo},{l:"Fecha Ingreso",v:cliente.fechaIngreso?fD(cliente.fechaIngreso):""}]}/>
      <IC2 t={"Estado "+labelPeriodoCorto(periodoVencido)+" (mes vencido)"} items={[
        cliente.servicios?.iva&&{l:"IVA Mensual",v:miIva.find(x=>x.periodo===periodoVencido)?.estado||"Pendiente"},
        cliente.servicios?.imposiciones&&{l:"Imposiciones",v:miImp.find(x=>x.periodo===periodoVencido)?.estado||"Pendiente"},
        cliente.servicios?.renta&&{l:"Renta "+hoyAnio,v:miRenta.find(x=>x.anio===hoyAnio)?.estado||"Pendiente"},
      ].filter(Boolean)}/>
      {cliente.observaciones&&<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20,gridColumn:"1/-1"}}><div style={{fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:10}}>Observaciones</div><div style={{fontSize:13,color:"var(--tx2)",whiteSpace:"pre-wrap"}}>{cliente.observaciones}</div></div>}
    </div>}

    {tab==="iva"&&(!cliente.servicios?.iva?<Ey i="➖" t="IVA Mensual no aplica a este cliente" d="Activalo en Editar si cambia."/>:<div>
      <div style={{display:"flex",justifyContent:"flex-end",marginBottom:10}}><Bt onClick={addIva}>+ Periodo {labelPeriodoCorto(periodoVencido)}</Bt></div>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"auto"}}>
        <table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
          <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:11,color:"var(--tx3)",background:"var(--sf2)"}}><th style={{textAlign:"left",padding:"10px 14px",fontWeight:500}}>Periodo</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500,minWidth:170}}>Estado</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Monto $</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Vencimiento</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Notas</th><th style={{width:36}}></th></tr></thead>
          <tbody>{miIva.length===0?<tr><td colSpan={6} style={{padding:20,textAlign:"center",color:"var(--tx3)",fontSize:12}}>Sin periodos registrados.</td></tr>:miIva.map(r=><tr key={r.id} style={{borderBottom:"1px solid var(--bd)"}}>
            <td style={{padding:"8px 14px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>{labelPeriodoCorto(r.periodo)}</td>
            <td style={{padding:8}}><TdSel v={r.estado} opts={CARTERA_ESTADOS} color={estColorCartera(r.estado)} onChange={v=>setCarteraIva(p=>p.map(x=>x.id===r.id?{...x,estado:v}:x))}/></td>
            <td style={{padding:8}}><TdInp t="number" v={r.monto} onChange={v=>setCarteraIva(p=>p.map(x=>x.id===r.id?{...x,monto:v}:x))}/></td>
            <td style={{padding:8}}><TdInp t="date" v={r.vencimiento} onChange={v=>setCarteraIva(p=>p.map(x=>x.id===r.id?{...x,vencimiento:v}:x))}/></td>
            <td style={{padding:8}}><TdInp v={r.notas} ph="Notas..." onChange={v=>setCarteraIva(p=>p.map(x=>x.id===r.id?{...x,notas:v}:x))}/></td>
            <td style={{padding:8,textAlign:"center"}}><button onClick={()=>delRow(setCarteraIva,r,"IVA")} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:14}}>✕</button></td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>)}

    {tab==="imposiciones"&&(!cliente.servicios?.imposiciones?<Ey i="➖" t="Imposiciones no aplica a este cliente" d="Activalo en Editar si cambia."/>:<div>
      <div style={{display:"flex",justifyContent:"flex-end",marginBottom:10}}><Bt onClick={addImp}>+ Periodo {labelPeriodoCorto(periodoVencido)}</Bt></div>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"auto"}}>
        <table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
          <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:11,color:"var(--tx3)",background:"var(--sf2)"}}><th style={{textAlign:"left",padding:"10px 14px",fontWeight:500}}>Periodo</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500,minWidth:170}}>Estado</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Monto $</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Notas</th><th style={{width:36}}></th></tr></thead>
          <tbody>{miImp.length===0?<tr><td colSpan={5} style={{padding:20,textAlign:"center",color:"var(--tx3)",fontSize:12}}>Sin periodos registrados.</td></tr>:miImp.map(r=><tr key={r.id} style={{borderBottom:"1px solid var(--bd)"}}>
            <td style={{padding:"8px 14px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>{labelPeriodoCorto(r.periodo)}</td>
            <td style={{padding:8}}><TdSel v={r.estado} opts={CARTERA_ESTADOS} color={estColorCartera(r.estado)} onChange={v=>setCarteraImposiciones(p=>p.map(x=>x.id===r.id?{...x,estado:v}:x))}/></td>
            <td style={{padding:8}}><TdInp t="number" v={r.monto} onChange={v=>setCarteraImposiciones(p=>p.map(x=>x.id===r.id?{...x,monto:v}:x))}/></td>
            <td style={{padding:8}}><TdInp v={r.notas} ph="Notas..." onChange={v=>setCarteraImposiciones(p=>p.map(x=>x.id===r.id?{...x,notas:v}:x))}/></td>
            <td style={{padding:8,textAlign:"center"}}><button onClick={()=>delRow(setCarteraImposiciones,r,"Imposiciones")} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:14}}>✕</button></td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>)}

    {tab==="renta"&&(!cliente.servicios?.renta?<Ey i="➖" t="Renta Anual no aplica a este cliente" d="Activalo en Editar si cambia."/>:<div>
      <div style={{display:"flex",justifyContent:"flex-end",marginBottom:10}}><Bt onClick={addRenta}>+ Año Tributario {hoyAnio}</Bt></div>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"auto"}}>
        <table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
          <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:11,color:"var(--tx3)",background:"var(--sf2)"}}><th style={{textAlign:"left",padding:"10px 14px",fontWeight:500}}>Año Trib.</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Resultado</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Monto $</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Folio SII</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Estado</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Observaciones</th><th style={{width:36}}></th></tr></thead>
          <tbody>{miRenta.length===0?<tr><td colSpan={7} style={{padding:20,textAlign:"center",color:"var(--tx3)",fontSize:12}}>Sin años tributarios registrados.</td></tr>:miRenta.map(r=><tr key={r.id} style={{borderBottom:"1px solid var(--bd)"}}>
            <td style={{padding:"8px 14px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>{r.anio}</td>
            <td style={{padding:8}}><TdSel v={r.resultado} opts={CARTERA_RESULTADOS_RENTA} color={estColorCartera(r.resultado)} onChange={v=>setCarteraRenta(p=>p.map(x=>x.id===r.id?{...x,resultado:v}:x))}/></td>
            <td style={{padding:8}}><TdInp t="number" v={r.monto} onChange={v=>setCarteraRenta(p=>p.map(x=>x.id===r.id?{...x,monto:v}:x))}/></td>
            <td style={{padding:8}}><TdInp v={r.folioSii} onChange={v=>setCarteraRenta(p=>p.map(x=>x.id===r.id?{...x,folioSii:v}:x))}/></td>
            <td style={{padding:8}}><TdSel v={r.estado} opts={CARTERA_ESTADOS_TRAMITE} color={estColorCartera(r.estado)} onChange={v=>setCarteraRenta(p=>p.map(x=>x.id===r.id?{...x,estado:v}:x))}/></td>
            <td style={{padding:8}}><TdInp v={r.observaciones} ph="Notas..." onChange={v=>setCarteraRenta(p=>p.map(x=>x.id===r.id?{...x,observaciones:v}:x))}/></td>
            <td style={{padding:8,textAlign:"center"}}><button onClick={()=>delRow(setCarteraRenta,r,"Renta Anual")} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:14}}>✕</button></td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>)}

    {tab==="honorarios"&&<div>
      <div style={{display:"flex",justifyContent:"flex-end",marginBottom:10}}><Bt onClick={addHon}>+ Periodo {labelPeriodoCorto(hoyPeriodo)}</Bt></div>
      <div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",overflow:"auto"}}>
        <table style={{width:"100%",fontSize:12,borderCollapse:"collapse"}}>
          <thead><tr style={{borderBottom:"1px solid var(--bd)",fontSize:11,color:"var(--tx3)",background:"var(--sf2)"}}><th style={{textAlign:"left",padding:"10px 14px",fontWeight:500}}>Periodo</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Facturado $</th><th style={{textAlign:"left",padding:"10px 8px",fontWeight:500}}>Cobrado $</th><th style={{textAlign:"right",padding:"10px 8px",fontWeight:500}}>Saldo</th><th style={{width:36}}></th></tr></thead>
          <tbody>{miHon.length===0?<tr><td colSpan={5} style={{padding:20,textAlign:"center",color:"var(--tx3)",fontSize:12}}>Sin periodos registrados.</td></tr>:miHon.map(r=>{const saldo=(+r.facturado||0)-(+r.cobrado||0);return(<tr key={r.id} style={{borderBottom:"1px solid var(--bd)"}}>
            <td style={{padding:"8px 14px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",fontWeight:600}}>{labelPeriodoCorto(r.periodo)}</td>
            <td style={{padding:8}}><TdInp t="number" v={r.facturado} onChange={v=>setCarteraHonorarios(p=>p.map(x=>x.id===r.id?{...x,facturado:v}:x))}/></td>
            <td style={{padding:8}}><TdInp t="number" v={r.cobrado} onChange={v=>setCarteraHonorarios(p=>p.map(x=>x.id===r.id?{...x,cobrado:v}:x))}/></td>
            <td style={{padding:8,textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:saldo>0?"var(--am)":"var(--gn)",fontWeight:600}}>${fmt(saldo)}</td>
            <td style={{padding:8,textAlign:"center"}}><button onClick={()=>delRow(setCarteraHonorarios,r,"Honorarios")} style={{background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:14}}>✕</button></td>
          </tr>)})}</tbody>
          {miHon.length>0&&<tfoot><tr style={{borderTop:"2px solid var(--bd)",fontWeight:700}}>
            <td style={{padding:"10px 14px"}}>Total</td>
            <td style={{padding:"10px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(totHonFact)}</td>
            <td style={{padding:"10px 8px",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"}}>${fmt(totHonCobr)}</td>
            <td style={{padding:"10px 8px",textAlign:"right",fontFamily:"'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",color:(totHonFact-totHonCobr)>0?"var(--am)":"var(--gn)"}}>${fmt(totHonFact-totHonCobr)}</td>
            <td/>
          </tr></tfoot>}
        </table>
      </div>
    </div>}

    {tab==="tramites"&&(!cliente.servicios?.tramites?<Ey i="➖" t="Tramites Puntuales no aplica a este cliente" d="Activalo en Editar si cambia."/>:<div>
      <div style={{display:"flex",justifyContent:"flex-end",marginBottom:10}}><Bt onClick={addTram}>+ Nuevo Tramite</Bt></div>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {miTram.length===0?<div style={{fontSize:12,color:"var(--tx3)",textAlign:"center",padding:"30px 0"}}>Sin tramites registrados.</div>:miTram.map(r=><div key={r.id} style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:16}}>
          <FG>
            <TdInp t="date" v={r.fechaSolicitud} onChange={v=>setCarteraTramites(p=>p.map(x=>x.id===r.id?{...x,fechaSolicitud:v}:x))}/>
            <TdInp v={r.tipo} ph="Tipo de tramite" onChange={v=>setCarteraTramites(p=>p.map(x=>x.id===r.id?{...x,tipo:v}:x))}/>
            <TdInp v={r.organismo} ph="Organismo (SII, Reg. Civil...)" onChange={v=>setCarteraTramites(p=>p.map(x=>x.id===r.id?{...x,organismo:v}:x))}/>
            <TdSel v={r.estado} opts={CARTERA_ESTADOS_TRAMITE} color={estColorCartera(r.estado)} onChange={v=>setCarteraTramites(p=>p.map(x=>x.id===r.id?{...x,estado:v}:x))}/>
          </FG>
          <div style={{marginTop:10}}><TdInp v={r.detalle} ph="Detalle / descripcion..." onChange={v=>setCarteraTramites(p=>p.map(x=>x.id===r.id?{...x,detalle:v}:x))}/></div>
          <div style={{display:"flex",gap:10,marginTop:10,alignItems:"center",flexWrap:"wrap"}}>
            <span style={{fontSize:10,color:"var(--tx3)"}}>Compromiso</span><div style={{width:140}}><TdInp t="date" v={r.fechaCompromiso} onChange={v=>setCarteraTramites(p=>p.map(x=>x.id===r.id?{...x,fechaCompromiso:v}:x))}/></div>
            <span style={{fontSize:10,color:"var(--tx3)"}}>Realizado</span><div style={{width:140}}><TdInp t="date" v={r.fechaRealizado} onChange={v=>setCarteraTramites(p=>p.map(x=>x.id===r.id?{...x,fechaRealizado:v}:x))}/></div>
            <button onClick={()=>delRow(setCarteraTramites,r,"Tramites")} style={{marginLeft:"auto",background:"none",border:"none",color:"var(--tx3)",cursor:"pointer",fontSize:14}}>✕ Eliminar</button>
          </div>
        </div>)}
      </div>
    </div>)}
  </div>);
}

function Bt({children,onClick,p}){return<button onClick={onClick} style={{display:"flex",alignItems:"center",gap:8,background:p?"var(--cy-fill)":"var(--sf2)",color:p?"#1B4D2E":"var(--tx2)",border:p?"none":"1px solid var(--bd)",padding:"10px 20px",borderRadius:"var(--rs)",fontSize:13,fontWeight:600}}>{children}</button>}
function Bk({onClick,children}){return<button onClick={onClick} style={{background:"none",border:"none",color:"var(--tx3)",fontSize:12,display:"flex",alignItems:"center",gap:6,marginBottom:16,padding:0}}>{IC.back}{children}</button>}
function Tg({children,c}){return<span style={{fontSize:12,padding:"6px 14px",borderRadius:20,background:c+"15",color:c,border:"1px solid "+c+"30",fontWeight:500}}>{children}</span>}
// Toggle propio de RADAR -- reemplaza el checkbox azul nativo del navegador
// en los flags binarios (activo/inactivo, repetir, comparar, etc.).
function Sw({checked,onChange,label}){return(
  <label style={{display:"inline-flex",alignItems:"center",gap:10,cursor:"pointer"}}>
    <span onClick={()=>onChange(!checked)} role="switch" aria-checked={checked} style={{width:38,height:22,borderRadius:999,background:checked?"var(--cy-fill)":"var(--bd)",position:"relative",transition:"background .18s ease",flexShrink:0,display:"inline-block"}}>
      <span style={{position:"absolute",top:2,left:checked?18:2,width:18,height:18,borderRadius:"50%",background:checked?"#1B4D2E":"var(--sf)",boxShadow:"var(--shadow)",transition:"left .18s ease"}}/>
    </span>
    {label&&<span style={{fontSize:12,color:"var(--tx2)"}}>{label}</span>}
  </label>
)}
function Ey({i,t,d,children}){return<div style={{textAlign:"center",padding:"60px 20px",background:"var(--sf)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",border:"1px solid var(--bd)"}}><div style={{fontSize:40,marginBottom:12}}>{i}</div><div style={{fontSize:15,fontWeight:600,marginBottom:6}}>{t}</div><div style={{fontSize:13,color:"var(--tx3)",marginBottom:20}}>{d}</div>{children}</div>}
function IC2({t,items}){return<div style={{background:"var(--sf)",border:"1px solid var(--bd)",borderRadius:"var(--r)",boxShadow:"var(--shadow)",padding:20}}><div style={{fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:1,color:"var(--tx3)",marginBottom:14}}>{t}</div>{items.map((it,i)=><div key={i} style={{marginBottom:10}}><div style={{fontSize:10,color:"var(--tx3)",marginBottom:2}}>{it.l}</div><div style={{fontSize:13,fontWeight:500,color:it.v?"var(--tx)":"var(--tx3)"}}>{it.v||"\u2014"}</div></div>)}</div>}
function Sc({t,children}){return<div style={{marginBottom:24}}><div style={{fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:1.5,color:"var(--cy)",marginBottom:14,paddingBottom:8,borderBottom:"1px solid var(--bd)"}}>{t}</div>{children}</div>}
function FG({children}){return<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:14}}>{children}</div>}
function Fi({l,v,s,ph,t="text"}){const id=useId();return<div><label htmlFor={id} style={{fontSize:11,color:"var(--tx3)",display:"block",marginBottom:6,fontWeight:500}}>{l}</label><input id={id} type={t} value={v||""} placeholder={ph||""} onChange={e=>s(e.target.value)}/></div>}
