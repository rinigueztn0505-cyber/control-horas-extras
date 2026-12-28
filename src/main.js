// =========================================
// IMPORTACION SUPABASE
// =========================================
import { supabase } from "./supabase.js";

// PAGINACION
let paginaRegistrosHorasActual = 1;
const registrosHorasPorPagina = 10;

// ELEMENTOS
const loginContainer = document.getElementById("login-container");
const dashboardContainer = document.getElementById("dashboard-container");
const loginForm = document.getElementById("login-form");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const loginMessage = document.getElementById("login-message");
const loginButton = document.getElementById("login-button");
const logoutButton = document.getElementById("logout-button");
const welcomeName = document.getElementById("welcome-name");
const welcomeRole = document.getElementById("welcome-role");
const changePasswordContainer = document.getElementById("change-password-container");
const changePasswordForm = document.getElementById("change-password-form");
const newPasswordInput = document.getElementById("new-password");
const confirmPasswordInput = document.getElementById("confirm-password");
const changePasswordButton = document.getElementById("change-password-button");
const passwordChangeMessage = document.getElementById("password-change-message");
const allTechniciansRecordsSection = document.getElementById("all-technicians-records-section");
const hoursRecordsSection = document.getElementById("hours-records-section");
const newActivitySection = document.getElementById("new-activity-section");
const techniciansListSection = document.getElementById("technicians-list-section");
const technicianManagementSection = document.getElementById("technician-management-section");
const exportAreaFilter = document.getElementById("export-area-filter");
const exportHoursCsvButton = document.getElementById("export-hours-csv-button");
const exportMessage = document.getElementById("export-message");
const techniciansListTableBody = document.getElementById("technicians-list-table-body");
const techniciansPagination = document.getElementById("technicians-pagination");
const techniciansPrevPageButton = document.getElementById("technicians-prev-page");
const techniciansNextPageButton = document.getElementById("technicians-next-page");
const techniciansPageInfo = document.getElementById("technicians-page-info");
const techniciansTableBody = document.getElementById("technicians-table-body");
const showTechnicianFormButton = document.getElementById("show-technician-form");
const technicianFormContainer = document.getElementById("technician-form-container");
const technicianForm = document.getElementById("technician-form");
const technicianFormTitle = document.getElementById("technician-form-title");
const technicianNameInput = document.getElementById("technician-name");
const technicianUsernameInput = document.getElementById("technician-username");
const technicianCedulaInput = document.getElementById("technician-cedula");
const technicianAreaInput = document.getElementById("technician-area");
const saveTechnicianButton = document.getElementById("save-technician-button");
const cancelTechnicianButton = document.getElementById("cancel-technician-button");
const technicianMessage = document.getElementById("technician-message");
const hoursModule = document.getElementById("hours-module");
const hoursFormContainer = document.getElementById("hours-form-container");
const hoursForm = document.getElementById("hours-form");
const technicianSelectContainer = document.getElementById("technician-select-container");
const hoursTechnicianSelect = document.getElementById("hours-technician");
const activityAreaInput = document.getElementById("activity-area");
const caseNumberInput = document.getElementById("case-number");
const caseGenerationDateInput = document.getElementById("case-generation-date");
const hoursDeadlineMessage = document.getElementById("hours-deadline-message");
const activityDateInput = document.getElementById("activity-date");
const startTimeInput = document.getElementById("start-time");
const endTimeInput = document.getElementById("end-time");
const activityDescriptionInput = document.getElementById("activity-description");
const activityObservationsInput = document.getElementById("activity-observations");
const saveHoursButton = document.getElementById("save-hours-button");
const resetHoursButton = document.getElementById("reset-hours-button");
const hoursMessage = document.getElementById("hours-message");
const hoursTableBody = document.getElementById("hours-table-body");
const hoursModuleDescription = document.getElementById("hours-module-description");
const hoursListTitle = document.getElementById("hours-list-title");
const adminHoursSummary = document.getElementById("admin-hours-summary");
const summaryMonthInput = document.getElementById("summary-month");
const summaryAreaFilter = document.getElementById("summary-area-filter");
const adminSummaryTableBody = document.getElementById("admin-summary-table-body");
const adminSummaryTotal = document.getElementById("admin-summary-total");
const technicianHoursSummary = document.getElementById("technician-hours-summary");
const technicianSummaryMonthInput = document.getElementById("technician-summary-month");
const technicianHoursTotal = document.getElementById("technician-hours-total");
const technicianHoursTotalValue = document.getElementById("technician-hours-total-value");
const hoursAreaFilterContainer = document.getElementById("hours-area-filter-container");
const hoursAreaFilter = document.getElementById("hours-area-filter");
const hoursTechnicianFilterContainer = document.getElementById("hours-technician-filter-container");
const hoursTechnicianFilter = document.getElementById("hours-technician-filter");
const hoursMonthFilter = document.getElementById("hours-month-filter");
const hoursMonthText = document.getElementById("hours-month-text");
const hoursIngresadoFilter = document.getElementById("hours-ingresado-filter");
// NUEVO - PESTANAS Y KPIs (SIN FERIADOS)
const tabButtons = document.querySelectorAll(".tab-button");
const tabContents = document.querySelectorAll(".tab-content");
const headerMonthBadge = document.getElementById("header-month-badge");
const headerAvatar = document.getElementById("header-avatar");
const panelTitle = document.getElementById("panel-title");
const summaryMonthLabel = document.getElementById("summary-month-label");
const kpiTotalHorasMes = document.getElementById("kpi-total-horas-mes");
const kpiTotalHorasMesSub = document.getElementById("kpi-total-horas-mes-sub");
const kpiTecnicosActivos = document.getElementById("kpi-tecnicos-activos");
const kpiCasosPendientes = document.getElementById("kpi-casos-pendientes");
const kpiAlertasEnviadas = document.getElementById("kpi-alertas-enviadas");

let usuarioActual = null;
let perfilActual = null;
let tecnicosCargados = [];
let perfilesExportacion = [];
let registrosCargados = [];
let nombresUsuarios = new Map();
let perfilesCargados = new Map();
let registroEnEdicion = null;
let tecnicoEnEdicion = null;
let cancelEditButton = null;
let paginaTecnicosActual = 1;
let paginaTecnicosGestionActual = 1;
let filtroBusquedaTecnicos = "";
let filtroBusquedaGestion = "";
let feriadosCache = new Set();
let feriadosNombres = new Map();
let mesSeleccionadoRegistros = "";
let pestaActual = "panel";
const TECNICOS_POR_PAGINA = 10;

function obtenerFechaLocal(){const f=new Date();return `${f.getFullYear()}-${String(f.getMonth()+1).padStart(2,"0")}-${String(f.getDate()).padStart(2,"0")}`;}
function obtenerMesActual(){const f=new Date();return `${f.getFullYear()}-${String(f.getMonth()+1).padStart(2,"0")}`;}
function obtenerNombreMes(mesYYYYMM){if(!mesYYYYMM||mesYYYYMM==="todos")return "Todos los meses";const [a,m]=mesYYYYMM.split("-");const n=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];return `${n[Number(m)-1]||""} ${a}`;}
function actualizarTextoMesRegistros(){if(!hoursMonthText)return;if(!mesSeleccionadoRegistros||mesSeleccionadoRegistros==="todos"){hoursMonthText.textContent="Mostrando todos los meses.";}else{hoursMonthText.textContent=`Mostrando solo ${obtenerNombreMes(mesSeleccionadoRegistros)}. Cambia el mes para ver meses anteriores.`;}}
function llenarFiltroMesRegistros(){if(!hoursMonthFilter)return;if(!mesSeleccionadoRegistros)mesSeleccionadoRegistros=obtenerMesActual();const meses=[...new Set((registrosCargados||[]).map(r=>(r.fecha_actividad||"").slice(0,7)))].filter(Boolean).sort().reverse();const mesActual=obtenerMesActual();if(!meses.includes(mesActual))meses.unshift(mesActual);meses.sort().reverse();const valorActual=mesSeleccionadoRegistros;hoursMonthFilter.innerHTML='<option value="todos">Todos los meses</option>';meses.forEach(mes=>{const o=document.createElement("option");o.value=mes;o.textContent=mes===mesActual?`${obtenerNombreMes(mes)} • Mes actual`:obtenerNombreMes(mes);if(mes===valorActual)o.selected=true;hoursMonthFilter.appendChild(o);});if(valorActual==="todos")hoursMonthFilter.value="todos";actualizarTextoMesRegistros();}
function filtrarRegistrosPorMes(lista){if(!mesSeleccionadoRegistros||mesSeleccionadoRegistros==="todos")return lista;return lista.filter(r=>(r.fecha_actividad||"").slice(0,7)===mesSeleccionadoRegistros);}
function mostrarMensaje(el,msg,tipo="error"){if(!el)return;el.textContent=msg;el.className=`form-message ${tipo}`;}
function crearCelda(fila,contenido){const c=document.createElement("td");c.textContent=contenido??"";fila.appendChild(c);return c;}
function formatearFecha(fecha){if(!fecha)return "—";const [a,m,d]=fecha.split("-");return `${d}/${m}/${a}`;}
function convertirHoraAMinutos(h){if(!h)return 0;const [hh,mm]=String(h).slice(0,5).split(":").map(Number);return hh*60+mm;}
function calcularHoras(inicio,fin){if(!inicio||!fin)return 0;const mi=convertirHoraAMinutos(inicio);let mf=convertirHoraAMinutos(fin);if(mf<mi)mf+=24*60;const d=mf-mi;if(d<=0)return 0;return Number((d/60).toFixed(2));}
function calcularMinutos(inicio,fin){if(!inicio||!fin)return 0;const mi=convertirHoraAMinutos(inicio);let mf=convertirHoraAMinutos(fin);if(mf<mi)mf+=24*60;const d=mf-mi;return d>0?d:0;}
function formatearDuracionRegistro(registro){const minutosHorario=calcularMinutos(registro?.hora_inicio,registro?.hora_fin);const total=Number(registro?.total_horas);const totalValido=Number.isFinite(total)?total:0;const minutos=minutosHorario>0?minutosHorario:Math.round(totalValido*60);const horas=minutosHorario>0?minutosHorario/60:totalValido;const horasEnteras=Math.floor(minutos/60);const minutosRestantes=minutos%60;const textoDuracion=horasEnteras>0?(minutosRestantes>0?`${horasEnteras} h ${minutosRestantes} min`:`${horasEnteras} h`):`${minutosRestantes} min`;return `${textoDuracion} (${horas.toFixed(2)} h)`;}
function escaparCSV(v){if(v===null||v===undefined)v="";return `"${String(v).replace(/"/g,'""')}"`;}
// --- PESTANAS ---
function activarPestana(nombre){
  if(perfilActual?.rol==="tecnico" && nombre==="tecnicos") nombre="panel";
  pestaActual=nombre;
  tabButtons.forEach(b=>b.classList.toggle("active", b.dataset.tab===nombre));
  tabContents.forEach(c=>{
    const es = c.id===`tab-content-${nombre}`;
    c.hidden = !es;
    if(es) c.classList.add("active"); else c.classList.remove("active");
  });
  // Si es tecnico y entra a resumen, asegurar que solo vea sus registros (ya lo hace mostrarRegistrosEnTabla)
}
tabButtons.forEach(b=>b.addEventListener("click",()=>activarPestana(b.dataset.tab)));
// --- BADGE MES + FERIADO (solo visual, sin seccion Feriados) ---
function actualizarBadgeMes(){
  if(!headerMonthBadge) return;
  const mes = summaryMonthInput?.value || mesSeleccionadoRegistros || obtenerMesActual();
  let texto = obtenerNombreMes(mes);
  // Buscar feriados de ese mes
  const feriadosMes = [...feriadosCache].filter(f=>f.slice(0,7)===mes).sort();
  if(feriadosMes.length>0){
    const dia = feriadosMes[0].slice(8,10);
    texto += ` · Feriado ${dia}/${mes.slice(5,7)}`;
    if(feriadosMes.length>1) texto += ` (+${feriadosMes.length-1})`;
  }
  headerMonthBadge.textContent = texto;
  if(summaryMonthLabel) summaryMonthLabel.textContent = obtenerNombreMes(mes);
  if(kpiTotalHorasMesSub) kpiTotalHorasMesSub.textContent = `Horas autorizadas de ${obtenerNombreMes(mes)}`;
}
function obtenerTextoEstado(total){
  const t=Number(total||0);
  if(t>30) return "Negro";
  if(t>25) return "Granate";
  if(t>20) return "Naranja";
  if(t>15) return "Rojo";
  if(t>10) return "Amarillo";
  return "Verde";
}
// --- KPIs ---
async function actualizarKPIs(){
  if(!kpiTotalHorasMes) return;
  const mes = summaryMonthInput?.value || mesSeleccionadoRegistros || obtenerMesActual();
  // Total horas mes: solo revisadas, mismo criterio que resumen
  let registrosMes = [];
  try{ registrosMes = await obtenerRegistrosDelMes(mes); }catch(e){ registrosMes = (registrosCargados||[]).filter(r=>(r.fecha_actividad||"").slice(0,7)===mes && r.revisado===true); }
  let total = 0;
  if(perfilActual?.rol==="tecnico"){ total = registrosMes.filter(r=>r.tecnico_id===usuarioActual?.id).reduce((s,r)=>s+Number(r.total_horas||0),0); }
  else { total = registrosMes.reduce((s,r)=>s+Number(r.total_horas||0),0); }
  kpiTotalHorasMes.textContent = `${Number(total.toFixed(2)).toFixed(2)} h`;
  const activos = (tecnicosCargados||[]).filter(t=>t.activo).length;
  kpiTecnicosActivos.textContent = String(activos);
  let pendientes = (registrosCargados||[]).filter(r=>r.revisado!==true);
  if(perfilActual?.rol==="tecnico") pendientes = pendientes.filter(r=>r.tecnico_id===usuarioActual?.id);
  kpiCasosPendientes.textContent = String(pendientes.length);
  // Alertas: contar notificaciones del mes si existe la tabla, si falla dejar en 0 sin romper
  try{
    const {fechaInicio, fechaFin} = obtenerRangoMes(mes);
    const {count, error} = await supabase.from("notificaciones").select("id",{count:"exact",head:true}).gte("created_at",fechaInicio).lt("created_at",fechaFin);
    if(!error && typeof count==="number") kpiAlertasEnviadas.textContent = String(count);
    else {
      // Fallback: alertas = registros revisados del mes (aprox)
      kpiAlertasEnviadas.textContent = String(registrosMes.length);
    }
  }catch(e){ kpiAlertasEnviadas.textContent = String(registrosMes.length); }
}
// --- FERIADOS Y VALIDACION ---
async function cargarFeriados(){const {data,error}=await supabase.from("feriados_ecuador").select("fecha_descanso, nombre");if(error){console.error("Error cargando feriados:",error);feriadosCache=new Set();feriadosNombres=new Map();return;}feriadosCache=new Set((data||[]).map(d=>d.fecha_descanso));feriadosNombres=new Map((data||[]).map(d=>[d.fecha_descanso,d.nombre]));}
function esFeriado(f){return feriadosCache.has(f);}
function esFinDeSemana(f){const d=new Date(f+"T12:00:00");return d.getDay()===0||d.getDay()===6;}
function validarHorarioExtra(fechaISO,horaInicio,horaFin){const inicio=convertirHoraAMinutos(horaInicio);const fin=convertirHoraAMinutos(horaFin);const cruza=fin<=inicio;let fechaFin=fechaISO;if(cruza){const d=new Date(fechaISO+"T12:00:00");d.setDate(d.getDate()+1);fechaFin=d.toISOString().slice(0,10);}const inicioLibre=esFeriado(fechaISO)||esFinDeSemana(fechaISO);const finLibre=esFeriado(fechaFin)||esFinDeSemana(fechaFin);if(!cruza){if(inicioLibre)return{ok:true};const enMadrugada=inicio>=0&&fin<=510;const enNoche=inicio>=1050&&fin<=1439;if(enMadrugada||enNoche)return{ok:true};return{ok:false,mensaje:"De lunes a viernes solo se permiten horas extras de 17:30 a 08:30. El horario 08:30 a 17:30 es laboral."};}if(!inicioLibre&&inicio<1050)return{ok:false,mensaje:"Para cruzar medianoche el inicio debe ser desde las 17:30."};if(!finLibre&&fin>510)return{ok:false,mensaje:"Para cruzar medianoche el fin debe ser hasta las 08:30 del día siguiente."};return{ok:true};}
function actualizarMensajeFechaActividad(){const el=document.getElementById("fecha-feriado-mensaje");const fecha=activityDateInput.value;if(!el)return;if(!fecha){el.textContent="";return;}if(esFeriado(fecha)){const n=feriadosNombres.get(fecha)||"Feriado";el.textContent=`🎉 FERIADO: ${n} - Todo el día cuenta como hora extra.`;el.className="form-message success";return;}if(esFinDeSemana(fecha)){el.textContent="📅 Fin de semana - Todo el día cuenta como hora extra.";el.className="form-message success";return;}el.textContent="💼 Día laboral - Solo se permite horas extras de 17:30 a 08:30.";el.className="form-message info";}
function prepararColumnaAcciones(){if(!hoursTableBody)return;const tabla=hoursTableBody.closest("table");const enc=tabla?.querySelector("thead tr");if(!enc)return;const cols=Array.from(enc.cells);const revExiste=cols.some(c=>c.textContent.trim().toLowerCase()==="autorización");const colAcc=cols.find(c=>c.textContent.trim().toLowerCase()==="acciones");if(!revExiste){const nc=document.createElement("th");nc.textContent="Autorización";if(colAcc)enc.insertBefore(nc,colAcc);else enc.appendChild(nc);}const accExiste=Array.from(enc.cells).some(c=>c.textContent.trim().toLowerCase()==="acciones");if(!accExiste){const nc=document.createElement("th");nc.textContent="Acciones";enc.appendChild(nc);}}
function prepararBotonCancelarEdicion(){if(cancelEditButton||!saveHoursButton)return;cancelEditButton=document.createElement("button");cancelEditButton.type="button";cancelEditButton.id="cancel-edit-button";cancelEditButton.textContent="Cancelar edición";cancelEditButton.hidden=true;cancelEditButton.addEventListener("click",cancelarEdicionRegistro);saveHoursButton.insertAdjacentElement("afterend",cancelEditButton);}
function restablecerFormularioHoras(mostrarFecha=true){hoursForm.reset();const buscar=document.getElementById('buscar-tecnico');if(buscar)buscar.value='';const sel=document.getElementById('hours-technician');if(sel)Array.from(sel.options).forEach(o=>o.hidden=false);registroEnEdicion=null;saveHoursButton.textContent="Registrar horas extras";if(cancelEditButton)cancelEditButton.hidden=true;hoursMessage.textContent="";hoursDeadlineMessage.textContent="";const msg=document.getElementById("fecha-feriado-mensaje");if(msg)msg.textContent="";if(mostrarFecha)activityDateInput.value=obtenerFechaLocal();}
function obtenerRangoMes(mes){const [a,m]=mes.split("-").map(Number);const fi=`${a}-${String(m).padStart(2,"0")}-01`;const sa=m===12?a+1:a;const sm=m===12?1:m+1;const ff=`${sa}-${String(sm).padStart(2,"0")}-01`;return{fechaInicio:fi,fechaFin:ff};}
function obtenerClaseHoras(total){const t=Number(total||0);if(t>30)return "hours-31-40";if(t>25)return "hours-25-30";if(t>20)return "hours-21-25";if(t>15)return "hours-16-20";if(t>10)return "hours-11-15";return "hours-0-10";}

function formatearFechaHora(fechaISO){ if(!fechaISO) return "—"; try{ const d=new Date(fechaISO); if(isNaN(d.getTime())) return "—"; const dia=String(d.getDate()).padStart(2,"0"); const mes=String(d.getMonth()+1).padStart(2,"0"); const anio=d.getFullYear(); const hh=String(d.getHours()).padStart(2,"0"); const mm=String(d.getMinutes()).padStart(2,"0"); return `${dia}/${mes}/${anio} ${hh}:${mm}`; }catch(e){ return "—"; } }

function formatearHoras(total){return `${Number(total||0).toFixed(2)} h`;}
async function obtenerRegistrosDelMes(mes){const {fechaInicio,fechaFin}=obtenerRangoMes(mes);const {data,error}=await supabase.from("registros_horas_extras").select("id, tecnico_id, area, total_horas, fecha_actividad, estado").eq("estado","registrada").eq("revisado",true).gte("fecha_actividad",fechaInicio).lt("fecha_actividad",fechaFin);if(error){console.error("Error consultando resumen:",error);throw error;}return data||[];}

// RESUMEN ADMIN - 6 COLUMNAS: Tecnico, Usuario, Area, Total, Progreso, Estado
async function cargarResumenAdministrador(){
  if(!adminSummaryTableBody||!adminSummaryTotal) return;
  if(!summaryMonthInput||!summaryAreaFilter) return;
  const mesSeleccionado = summaryMonthInput.value;
  const areaSeleccionada = summaryAreaFilter.value || "todos";
  if(!mesSeleccionado) return;
  adminSummaryTableBody.innerHTML = "";
  try{
    const registrosMes = await obtenerRegistrosDelMes(mesSeleccionado);
    const tecnicosPorId = new Map(perfilesExportacion.map(p=>[p.id,p]));
    const registrosFiltrados = registrosMes.filter(r=>{
      if(!tecnicosPorId.has(r.tecnico_id)) return false;
      if(areaSeleccionada==="todos") return true;
      return r.area===areaSeleccionada;
    });
    const areas = areaSeleccionada==="todos" ? ["Radio","WiFi"] : [areaSeleccionada];
    areas.forEach(area=>{
      const registrosArea = registrosFiltrados.filter(r=>{
        const ar = r.area==="Radio"||r.area==="WiFi" ? r.area : "Sin área";
        return ar===area;
      });
      const acumulados = new Map();
      registrosArea.forEach(r=>{
        const cur = acumulados.get(r.tecnico_id)||0;
        acumulados.set(r.tecnico_id, cur + Number(r.total_horas||0));
      });
      const filaArea = adminSummaryTableBody.insertRow();
      const celdaArea = crearCelda(filaArea, `ÁREA: ${area.toUpperCase()}`);
      celdaArea.colSpan = 6;
      celdaArea.classList.add("summary-area-header");
      if(acumulados.size===0){
        const fv = adminSummaryTableBody.insertRow();
        crearCelda(fv, "No hay registros revisados en esta área.").colSpan = 6;
      } else {
        acumulados.forEach((horas, tecnicoId)=>{
          const tecnico = tecnicosPorId.get(tecnicoId);
          if(!tecnico) return;
          const total = Number(horas.toFixed(2));
          const fila = adminSummaryTableBody.insertRow();
          crearCelda(fila, tecnico.nombre_completo);
          crearCelda(fila, tecnico.usuario);
          // Area
          const cArea = crearCelda(fila, "");
          const pillArea = document.createElement("span");
          pillArea.textContent = area;
          pillArea.className = "area-pill";
          cArea.appendChild(pillArea);
          // Total
          const celdaTotal = crearCelda(fila, "");
          celdaTotal.style.textAlign = "center";
          const badge = document.createElement("span");
          badge.textContent = formatearHoras(total);
          badge.className = `hours-total-cell ${obtenerClaseHoras(total)}`;
          celdaTotal.appendChild(badge);
          // Progreso
          const cProg = crearCelda(fila, "");
          const wrap = document.createElement("div");
          wrap.className = "progress-wrap";
          const bar = document.createElement("div");
          bar.className = `progress-bar ${obtenerClaseHoras(total)}`;
          bar.style.width = `${Math.min((total/40)*100,100)}%`;
          wrap.appendChild(bar);
          cProg.appendChild(wrap);
          const pct = document.createElement("small");
          pct.textContent = ` ${Math.round(Math.min((total/40)*100,100))}%`;
          pct.style.color = "#64748b";
          cProg.appendChild(pct);
          // Estado
          const cEst = crearCelda(fila, "");
          cEst.style.textAlign = "center";
          const pillEst = document.createElement("span");
          pillEst.textContent = obtenerTextoEstado(total);
          pillEst.className = `estado-pill ${obtenerClaseHoras(total)}`;
          cEst.appendChild(pillEst);
        });
      }
      const subtotalArea = Number([...acumulados.values()].reduce((s,h)=>s+h,0).toFixed(2));
      const filaSub = adminSummaryTableBody.insertRow();
      filaSub.classList.add("summary-subtotal-row");
      const cLabel = crearCelda(filaSub, `SUBTOTAL ${area.toUpperCase()}`);
      cLabel.colSpan = 3;
      cLabel.style.fontWeight="bold"; cLabel.style.fontStyle="italic"; cLabel.style.fontSize="18px";
      const cSub = crearCelda(filaSub, formatearHoras(subtotalArea));
      cSub.style.textAlign="center"; cSub.style.fontWeight="bold"; cSub.style.fontStyle="italic"; cSub.style.fontSize="18px";
      crearCelda(filaSub, "");
      crearCelda(filaSub, "");
    });
    const totalGeneral = Number(registrosFiltrados.reduce((s,r)=>s+Number(r.total_horas||0),0).toFixed(2));
    adminSummaryTotal.textContent = formatearHoras(totalGeneral);
    adminSummaryTotal.className = "";
    adminSummaryTotal.style.fontWeight="bold"; adminSummaryTotal.style.fontSize="22px"; adminSummaryTotal.style.textAlign="center";
    const filaTotal = adminSummaryTotal.closest("tr");
    if(filaTotal){ filaTotal.querySelectorAll("th").forEach(th=>{ th.style.fontWeight="bold"; th.style.fontSize="22px"; }); }
    actualizarBadgeMes();
    actualizarKPIs();
  }catch(e){
    console.error("Error resumen admin:",e);
    adminSummaryTableBody.innerHTML="";
    const f = adminSummaryTableBody.insertRow();
    crearCelda(f, "No se pudo cargar el resumen mensual.").colSpan = 6;
    adminSummaryTotal.textContent = "0.00 h";
  }
}
async function cargarResumenTecnico(){
  if(!perfilActual||perfilActual.rol!=="tecnico") return;
  if(!technicianSummaryMonthInput||!technicianHoursTotalValue) return;
  const mes = technicianSummaryMonthInput.value;
  if(!mes) return;
  technicianHoursTotalValue.textContent = "Calculando...";
  try{
    const registrosMes = await obtenerRegistrosDelMes(mes);
    const regs = registrosMes.filter(r=>r.tecnico_id===usuarioActual.id);
    const total = Number(regs.reduce((s,r)=>s+Number(r.total_horas||0),0).toFixed(2));
    technicianHoursTotalValue.textContent = formatearHoras(total);
    if(technicianHoursTotal){ technicianHoursTotal.className = `hours-total-cell ${obtenerClaseHoras(total)}`; }
    // KPI para tecnico tambien
    if(kpiTotalHorasMes) kpiTotalHorasMes.textContent = formatearHoras(total);
  }catch(e){ console.error(e); technicianHoursTotalValue.textContent="No disponible"; }
}
async function actualizarResumenHoras(){
  if(!perfilActual) return;
  if(perfilActual.rol==="administrador"){ await cargarResumenAdministrador(); }
  else if(perfilActual.rol==="tecnico"){ await cargarResumenTecnico(); }
}
// PLAZO - DOS FECHAS: generacion + actividad - SE MANTIENE
function calcularFechaLimite(fechaGeneracion){ if(!fechaGeneracion) return null; const [a,m,d]=fechaGeneracion.split("-").map(Number); return new Date(a,m-1,d+2); }
function calcularInicioVencimiento(fechaGeneracion){ if(!fechaGeneracion) return null; const [a,m,d]=fechaGeneracion.split("-").map(Number); return new Date(a,m-1,d+3); }
function convertirFechaISO(fecha){ return `${fecha.getFullYear()}-${String(fecha.getMonth()+1).padStart(2,"0")}-${String(fecha.getDate()).padStart(2,"0")}`; }
function actualizarMensajePlazo(){
  const fechaGeneracion = caseGenerationDateInput.value;
  hoursDeadlineMessage.textContent="";
  if(!fechaGeneracion) return;
  const hoy = obtenerFechaLocal();
  if(fechaGeneracion>hoy){ mostrarMensaje(hoursDeadlineMessage,"La fecha de generación del caso no puede ser futura."); return; }
  const fechaLimite = calcularFechaLimite(fechaGeneracion);
  const fechaBloqueo = calcularInicioVencimiento(fechaGeneracion);
  const texto = fechaLimite.toLocaleDateString("es-EC");
  if(perfilActual?.rol==="administrador"){ mostrarMensaje(hoursDeadlineMessage,`Fecha límite ordinaria: ${texto}. Como administrador puede registrar el caso incluso si está vencido.`,"info"); return; }
  const bloqueoISO = convertirFechaISO(fechaBloqueo);
  if(hoy>=bloqueoISO){ mostrarMensaje(hoursDeadlineMessage,`El plazo para este caso ha vencido. La fecha límite fue ${texto}. Solicite al administrador que realice el registro.`); return; }
  mostrarMensaje(hoursDeadlineMessage,`Puede registrar este caso hasta el ${texto}, a las 23:59.`,"info");
}
caseGenerationDateInput.addEventListener("change", actualizarMensajePlazo);
activityDateInput.addEventListener("change", actualizarMensajeFechaActividad);
// TECNICOS Y PAGINACION
function mostrarErrorTablaTecnicos(mensaje){
  if(techniciansTableBody){ const f=document.createElement("tr"); crearCelda(f,mensaje).colSpan=6; techniciansTableBody.appendChild(f); }
  if(techniciansListTableBody){ const f=document.createElement("tr"); crearCelda(f,mensaje).colSpan=4; techniciansListTableBody.appendChild(f); }
}
function mostrarTecnicosPaginados(){
  if(!techniciansListTableBody) return;
  techniciansListTableBody.innerHTML="";
  const texto = filtroBusquedaTecnicos.trim().toLowerCase();
  const filtrados = texto ? tecnicosCargados.filter(t=>(t.nombre_completo||"").toLowerCase().includes(texto)||(t.usuario||"").toLowerCase().includes(texto)) : [...tecnicosCargados];
  const total = filtrados.length;
  const totalPag = Math.max(1, Math.ceil(total/TECNICOS_POR_PAGINA));
  if(paginaTecnicosActual>totalPag) paginaTecnicosActual=totalPag;
  const inicio=(paginaTecnicosActual-1)*TECNICOS_POR_PAGINA;
  const pagina = filtrados.slice(inicio,inicio+TECNICOS_POR_PAGINA);
  if(total===0){ const f=document.createElement("tr"); crearCelda(f, texto?"No hay técnicos que coincidan con la búsqueda.":"Todavía no hay técnicos registrados.").colSpan=4; techniciansListTableBody.appendChild(f); }
  else{ pagina.forEach(t=>{ const f=document.createElement("tr"); crearCelda(f,t.nombre_completo); crearCelda(f,t.usuario); crearCelda(f,t.area||"Sin asignar"); crearCelda(f,t.activo?"Activo":"Inactivo"); techniciansListTableBody.appendChild(f); }); }
  if(techniciansPageInfo) techniciansPageInfo.textContent=`Página ${paginaTecnicosActual} de ${totalPag} | ${total} técnicos`;
  if(techniciansPrevPageButton) techniciansPrevPageButton.disabled=paginaTecnicosActual<=1;
  if(techniciansNextPageButton) techniciansNextPageButton.disabled=paginaTecnicosActual>=totalPag;
  if(techniciansPagination) techniciansPagination.hidden=total<=TECNICOS_POR_PAGINA;
}
function mostrarTecnicosGestion(){
  if(!techniciansTableBody) return;
  techniciansTableBody.innerHTML="";
  const texto=(filtroBusquedaGestion||"").trim().toLowerCase();
  const filtrados=texto?tecnicosCargados.filter(t=>(t.nombre_completo||"").toLowerCase().includes(texto)||(t.usuario||"").toLowerCase().includes(texto)||(t.cedula||"").toLowerCase().includes(texto)):[...tecnicosCargados];
  const total=filtrados.length; const totalPag=Math.max(1,Math.ceil(total/TECNICOS_POR_PAGINA));
  if(paginaTecnicosGestionActual>totalPag) paginaTecnicosGestionActual=totalPag;
  const inicio=(paginaTecnicosGestionActual-1)*TECNICOS_POR_PAGINA;
  const pagina=filtrados.slice(inicio,inicio+TECNICOS_POR_PAGINA);
  if(total===0){ const f=document.createElement("tr"); crearCelda(f, texto?"No hay técnicos que coincidan con la búsqueda.":"Todavía no hay técnicos registrados.").colSpan=6; techniciansTableBody.appendChild(f); }
  else{ pagina.forEach(t=>{ const f=document.createElement("tr"); crearCelda(f,t.nombre_completo); crearCelda(f,t.usuario); crearCelda(f,t.cedula||"—"); crearCelda(f,t.area||"Sin asignar"); crearCelda(f,t.activo?"Activo":"Inactivo"); const c=document.createElement("td"); const b=document.createElement("button"); b.type="button"; b.textContent="Editar"; b.className="action-button edit-button"; b.addEventListener("click",()=>iniciarEdicionTecnico(t)); c.appendChild(b); f.appendChild(c); techniciansTableBody.appendChild(f); }); }
  const pagInfo=document.getElementById("technicians-management-page-info"); const btnPrev=document.getElementById("technicians-management-prev-page"); const btnNext=document.getElementById("technicians-management-next-page"); const pagCont=document.getElementById("technicians-management-pagination");
  if(pagInfo) pagInfo.textContent=`Página ${paginaTecnicosGestionActual} de ${totalPag} | ${total} técnicos`;
  if(btnPrev) btnPrev.disabled=paginaTecnicosGestionActual<=1;
  if(btnNext) btnNext.disabled=paginaTecnicosGestionActual>=totalPag;
  if(pagCont) pagCont.hidden=total<=TECNICOS_POR_PAGINA;
}
function actualizarFiltroTecnicos(){
  if(!hoursTechnicianFilter) return;
  hoursTechnicianFilter.innerHTML='<option value="">Todos los técnicos</option>';
  perfilesExportacion.forEach(p=>{ const o=document.createElement("option"); o.value=p.id; o.textContent=p.rol==="administrador"?`${p.nombre_completo} (${p.usuario}) - Admin`:`${p.nombre_completo} (${p.usuario})`; hoursTechnicianFilter.appendChild(o); });
}
async function cargarTecnicos(){
  if(techniciansTableBody) techniciansTableBody.innerHTML="";
  if(techniciansListTableBody) techniciansListTableBody.innerHTML="";
  const {data:tecnicos,error}=await supabase.from("perfiles").select("id, nombre_completo, usuario, activo, area, cedula").eq("rol","tecnico").order("nombre_completo",{ascending:true});
  if(error){ console.error(error); mostrarErrorTablaTecnicos("No se pudieron cargar los técnicos."); return; }
  const {data:perfiles,error:errorPerfiles}=await supabase.from("perfiles").select("id, nombre_completo, usuario, rol, activo, area").in("rol",["tecnico","administrador"]).order("nombre_completo",{ascending:true});
  if(errorPerfiles){ console.error(errorPerfiles); mostrarMensaje(exportMessage,"No se pudieron cargar todos los perfiles para exportar.","error"); return; }
  tecnicosCargados=tecnicos||[]; perfilesExportacion=perfiles||[];
  paginaTecnicosActual=1; paginaTecnicosGestionActual=1;
  mostrarTecnicosPaginados(); mostrarTecnicosGestion(); actualizarFiltroTecnicos();
}
if(techniciansPrevPageButton) techniciansPrevPageButton.addEventListener("click",()=>{ if(paginaTecnicosActual>1){ paginaTecnicosActual--; mostrarTecnicosPaginados(); }});
if(techniciansNextPageButton) techniciansNextPageButton.addEventListener("click",()=>{ const tp=Math.ceil(tecnicosCargados.length/TECNICOS_POR_PAGINA); if(paginaTecnicosActual<tp){ paginaTecnicosActual++; mostrarTecnicosPaginados(); }});
const buscarTecnicoListadoInput=document.getElementById("buscar-tecnico-listado");
if(buscarTecnicoListadoInput) buscarTecnicoListadoInput.addEventListener("input",()=>{ filtroBusquedaTecnicos=buscarTecnicoListadoInput.value; paginaTecnicosActual=1; mostrarTecnicosPaginados(); });
const buscarTecnicoGestionInput=document.getElementById("buscar-tecnico-gestion");
if(buscarTecnicoGestionInput) buscarTecnicoGestionInput.addEventListener("input",()=>{ filtroBusquedaGestion=buscarTecnicoGestionInput.value; paginaTecnicosGestionActual=1; mostrarTecnicosGestion(); });
const gestionPrevBtn=document.getElementById("technicians-management-prev-page");
const gestionNextBtn=document.getElementById("technicians-management-next-page");
if(gestionPrevBtn) gestionPrevBtn.addEventListener("click",()=>{ if(paginaTecnicosGestionActual>1){ paginaTecnicosGestionActual--; mostrarTecnicosGestion(); }});
if(gestionNextBtn) gestionNextBtn.addEventListener("click",()=>{ const tp=Math.ceil(tecnicosCargados.length/TECNICOS_POR_PAGINA); if(paginaTecnicosGestionActual<tp){ paginaTecnicosGestionActual++; mostrarTecnicosGestion(); }});
async function cargarTecnicosParaRegistro(){
  hoursTechnicianSelect.innerHTML='<option value="">Seleccione un usuario</option>';
  const {data:perfiles,error}=await supabase.from("perfiles").select("id, nombre_completo, usuario, area, rol").in("rol",["tecnico","administrador"]).eq("activo",true).order("nombre_completo",{ascending:true});
  if(error){ console.error(error); mostrarMensaje(hoursMessage,"No se pudo cargar la lista de usuarios."); return false; }
  (perfiles||[]).forEach(p=>{ const o=document.createElement("option"); o.value=p.id; o.dataset.area=p.area||""; o.textContent=p.rol==="administrador"?`${p.nombre_completo} (${p.usuario}) - Admin`:`${p.nombre_completo} (${p.usuario})`; hoursTechnicianSelect.appendChild(o); });
  return true;
}

// CREAR Y EDITAR TECNICOS
function mostrarFormularioTecnico(){ technicianFormContainer.hidden=false; if(technicianFormTitle) technicianFormTitle.textContent=tecnicoEnEdicion?"Editar técnico":"Registrar nuevo técnico"; technicianNameInput.focus(); }
function ocultarFormularioTecnico(){ technicianFormContainer.hidden=true; technicianForm.reset(); tecnicoEnEdicion=null; technicianUsernameInput.disabled=false; if(technicianCedulaInput) technicianCedulaInput.disabled=false; if(technicianFormTitle) technicianFormTitle.textContent="Registrar nuevo técnico"; saveTechnicianButton.textContent="Guardar técnico"; }
function iniciarEdicionTecnico(tecnico){
  if(perfilActual?.rol!=="administrador") return;
  tecnicoEnEdicion=tecnico;
  technicianNameInput.value=tecnico.nombre_completo||"";
  technicianUsernameInput.value=tecnico.usuario||""; technicianUsernameInput.disabled=true;
  if(technicianCedulaInput){ technicianCedulaInput.value=tecnico.cedula||""; technicianCedulaInput.disabled=true; }
  technicianAreaInput.value=tecnico.area||"";
  saveTechnicianButton.textContent="Guardar cambios";
  mostrarFormularioTecnico(); technicianMessage.textContent="";
}
showTechnicianFormButton.addEventListener("click",()=>{
  if(perfilActual?.rol!=="administrador") return;
  tecnicoEnEdicion=null; technicianForm.reset(); technicianUsernameInput.disabled=false;
  if(technicianCedulaInput) technicianCedulaInput.disabled=false;
  technicianAreaInput.value=""; saveTechnicianButton.textContent="Guardar técnico"; mostrarFormularioTecnico(); technicianMessage.textContent="";
});
cancelTechnicianButton.addEventListener("click",()=>{ ocultarFormularioTecnico(); technicianMessage.textContent=""; });
technicianForm.addEventListener("submit", async event=>{
  event.preventDefault();
  if(perfilActual?.rol!=="administrador"){ mostrarMensaje(technicianMessage,"No tienes permisos para realizar esta operación."); return; }
  const nombre_completo=technicianNameInput.value.trim();
  const usuario=technicianUsernameInput.value.trim().toLowerCase();
  const area=technicianAreaInput.value;
  const cedula=technicianCedulaInput?technicianCedulaInput.value.trim():"";
  if(nombre_completo.length<3||nombre_completo.length>120){ mostrarMensaje(technicianMessage,"El nombre debe tener entre 3 y 120 caracteres."); return; }
  if(!["Radio","WiFi","Ambas"].includes(area)){ mostrarMensaje(technicianMessage,"Selecciona un área válida: Radio, WiFi o Ambas."); return; }
  if(!tecnicoEnEdicion && !/^[0-9]{10}$/.test(cedula)){ mostrarMensaje(technicianMessage,"La cédula debe tener 10 dígitos, incluyendo el 0 inicial. Ej: 0922770516"); return; }
  if(!tecnicoEnEdicion && !usuario){ mostrarMensaje(technicianMessage,"Ingresa el nombre de usuario."); return; }
  saveTechnicianButton.disabled=true;
  try{
    if(tecnicoEnEdicion){
      const {data,error}=await supabase.functions.invoke("actualizar-area-tecnico",{body:{nombre_completo,usuario,area,cedula}});
      if(error) throw new Error(data?.error||error.message||"No se pudo actualizar el técnico.");
      if(data?.error) throw new Error(data.error);
      mostrarMensaje(technicianMessage,"Técnico actualizado correctamente.","success");
    }else{
      const {data,error}=await supabase.functions.invoke("crear-tecnico",{body:{nombre_completo,usuario,area,cedula}});
      if(error) throw new Error(data?.error||error.message||"No se pudo crear el técnico.");
      if(data?.error) throw new Error(data.error);
      const mensaje=data?.password_temporal?`Técnico registrado. Usuario: ${data.usuario||usuario} | Contraseña temporal: ${data.password_temporal} | Debe cambiarla en su primer ingreso.`:"Técnico registrado correctamente.";
      mostrarMensaje(technicianMessage,mensaje,"success");
    }
    ocultarFormularioTecnico(); await cargarTecnicos(); await cargarTecnicosParaRegistro(); await actualizarResumenHoras(); await actualizarKPIs();
  }catch(e){ console.error(e); mostrarMensaje(technicianMessage,e.message||"No se pudo guardar el técnico."); }
  finally{ saveTechnicianButton.disabled=false; if(!tecnicoEnEdicion) saveTechnicianButton.textContent="Guardar técnico"; }
});
// EXPORTAR CSV - POR AREA + MES QUE ESTAS VIENDO
function exportarHorasCSV(){
  if(perfilActual?.rol!=="administrador"){ mostrarMensaje(exportMessage,"No tienes permisos para exportar estos registros."); return; }
  const areaSeleccionada=exportAreaFilter?.value||"todos";
  if(perfilesExportacion.length===0){ mostrarMensaje(exportMessage,"No se encontraron perfiles para exportar.","error"); return; }
  const perfilesPorId=new Map(perfilesExportacion.map(p=>[p.id,p]));
  let registrosFiltrados=registrosCargados.filter(r=>{
    if(areaSeleccionada==="todos") return r.area==="Radio"||r.area==="WiFi";
    return r.area===areaSeleccionada;
  });
  registrosFiltrados=filtrarRegistrosPorMes(registrosFiltrados);
  const filtroIngExp=hoursIngresadoFilter?.value||"todos";
  if(filtroIngExp==="pendientes") registrosFiltrados=registrosFiltrados.filter(r=>r.revisado===true && r.ingresado_aplicativo!==true);
  if(filtroIngExp==="ingresados") registrosFiltrados=registrosFiltrados.filter(r=>r.ingresado_aplicativo===true);
  if(filtroIngExp==="no-marcados") registrosFiltrados=registrosFiltrados.filter(r=>r.ingresado_aplicativo!==true);
  const encabezados=["Fecha de actividad","Número de caso","Nombre","Usuario","Rol","Área","Hora de inicio","Hora de fin","Total de horas","Actividad","Observaciones","Registrado por","Estado","Autorizado","Fecha Autorización","Ingresado en aplicativo","Fecha Ingreso Aplicativo"];
  const filas=[];
  registrosFiltrados.forEach(registro=>{
    const perfil=perfilesPorId.get(registro.tecnico_id);
    if(!perfil){ console.warn("No se encontró perfil:",registro.id); return; }
    const registrador=perfilesCargados.get(registro.registrado_por);
    filas.push([registro.fecha_actividad,registro.numero_caso,perfil.nombre_completo,perfil.usuario,perfil.rol,registro.area||"Sin área",String(registro.hora_inicio||"").slice(0,5),String(registro.hora_fin||"").slice(0,5),Number(registro.total_horas??calcularHoras(registro.hora_inicio,registro.hora_fin)).toFixed(2),registro.actividad||"",registro.observaciones||"",registrador?.nombre_completo||nombresUsuarios.get(registro.registrado_por)||"",registro.estado||"",registro.revisado?"Sí":"No",formatearFechaHora(registro.fecha_autorizacion),registro.ingresado_aplicativo?"Sí":"No",formatearFechaHora(registro.fecha_ingreso_aplicativo)]);
  });
  if(areaSeleccionada==="todos"){
    const conRegistros=new Set(registrosFiltrados.map(r=>r.tecnico_id));
    perfilesExportacion.forEach(perfil=>{ if(conRegistros.has(perfil.id)) return; filas.push(["","",perfil.nombre_completo,perfil.usuario,perfil.rol,perfil.area||"Sin asignar","","","0.00","","","","","No"]); });
  }
  if(filas.length===0){ mostrarMensaje(exportMessage,"No hay registros para el área seleccionada.","info"); return; }
  const contenidoCSV=[encabezados,...filas].map(f=>f.map(escaparCSV).join(";")).join("\r\n");
  const archivo=new Blob(["\uFEFF"+contenidoCSV],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(archivo); const enlace=document.createElement("a");
  const nombreArea=areaSeleccionada==="todos"?"Todos":areaSeleccionada;
  enlace.href=url; enlace.download=`horas_extras_${nombreArea}_${obtenerFechaLocal()}.csv`;
  document.body.appendChild(enlace); enlace.click(); enlace.remove(); URL.revokeObjectURL(url);
  const cantidadPerfiles=new Set(registrosFiltrados.map(r=>r.tecnico_id)).size;
  mostrarMensaje(exportMessage,`Exportación completada: ${filas.length} filas. Perfiles con registros: ${cantidadPerfiles}.`,"success");
}
exportHoursCsvButton.addEventListener("click", exportarHorasCSV);
// CRUCES
function obtenerMinutosAbsolutos(fecha,hora){ const [a,m,d]=fecha.split("-").map(Number); const [hh,mm]=String(hora).slice(0,5).split(":").map(Number); const utc=Date.UTC(a,m-1,d); return Math.floor(utc/60000)+hh*60+mm; }
function intervalosSeCruzanConFecha(fA,iA,fA2,fB,iB,fB2){ let iAmin=obtenerMinutosAbsolutos(fA,iA); let fAmin=obtenerMinutosAbsolutos(fA,fA2); let iBmin=obtenerMinutosAbsolutos(fB,iB); let fBmin=obtenerMinutosAbsolutos(fB,fB2); if(fAmin<=iAmin)fAmin+=1440; if(fBmin<=iBmin)fBmin+=1440; return iAmin<=fBmin && fAmin>=iBmin; }
async function buscarCruceHorario({tecnicoId,fechaActividad,horaInicio,horaFin,registroIdExcluir=null}){
  const [a,m,d]=fechaActividad.split("-").map(Number);
  const fechaAnterior=new Date(Date.UTC(a,m-1,d-1)).toISOString().slice(0,10);
  const {data:registros,error}=await supabase.from("registros_horas_extras").select(`id, numero_caso, actividad, fecha_actividad, hora_inicio, hora_fin`).eq("tecnico_id",tecnicoId).gte("fecha_actividad",fechaAnterior).lte("fecha_actividad",fechaActividad);
  if(error){ console.error(error); throw new Error("No se pudo verificar si el horario está disponible. Intenta nuevamente."); }
  for(const r of (registros||[])){
    if(registroIdExcluir && String(r.id)===String(registroIdExcluir)) continue;
    const hay=intervalosSeCruzanConFecha(fechaActividad,horaInicio,horaFin,r.fecha_actividad,r.hora_inicio,r.hora_fin);
    if(hay) return {hayCruce:true, mensaje:`El horario se cruza con otra actividad registrada. Caso: ${r.numero_caso||"Sin número"}. Actividad: ${r.actividad||"Sin descripción"}. Fecha: ${r.fecha_actividad}. Horario existente: ${String(r.hora_inicio).slice(0,5)} a ${String(r.hora_fin).slice(0,5)}.`};
  }
  return {hayCruce:false,mensaje:""};
}
// CAMBIO OBLIGATORIO - OJITO 3 SEG
function configurarOjito(botonId,input){
  const boton=document.getElementById(botonId); if(!boton||!input) return; let timer=null;
  boton.addEventListener("click",()=>{
    if(input.type==="text"){ input.type="password"; boton.textContent="👁"; if(timer) clearTimeout(timer); }
    else{ input.type="text"; boton.textContent="🙈"; if(timer) clearTimeout(timer); timer=setTimeout(()=>{ input.type="password"; boton.textContent="👁"; },3000); }
  });
}
configurarOjito("toggle-new-password", newPasswordInput);
configurarOjito("toggle-confirm-password", confirmPasswordInput);
configurarOjito("toggle-login-password", document.getElementById("password"));
changePasswordForm.addEventListener("submit", async event=>{
  event.preventDefault();
  const nueva=newPasswordInput.value; const conf=confirmPasswordInput.value;
  if(nueva!==conf){ mostrarMensaje(passwordChangeMessage,"Las contraseñas no coinciden."); return; }
  const valida=nueva.length>=8 && nueva.length<=128 && /[a-z]/.test(nueva) && /[A-Z]/.test(nueva) && /[0-9]/.test(nueva) && /[^a-zA-Z0-9]/.test(nueva);
  if(!valida){ mostrarMensaje(passwordChangeMessage,"La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula, un número y un símbolo."); return; }
  changePasswordButton.disabled=true; changePasswordButton.textContent="Actualizando..."; passwordChangeMessage.textContent="";
  try{
    const {data,error}=await supabase.functions.invoke("cambiar-clave",{body:{password:nueva}});
    if(error) throw new Error(data?.error||error.message||"No se pudo actualizar la contraseña.");
    if(!data||!data.mensaje) throw new Error(data?.error||"No se recibió confirmación de Supabase.");
    changePasswordForm.reset(); mostrarMensaje(passwordChangeMessage,"Contraseña actualizada correctamente.","success"); await mostrarPanel();
  }catch(e){ console.error(e); mostrarMensaje(passwordChangeMessage,e.message||"Ocurrió un error al cambiar la contraseña."); }
  finally{ changePasswordButton.disabled=false; changePasswordButton.textContent="Cambiar contraseña"; }
});
// CONFIGURAR MODULO SEGUN ROL - CON PESTANAS
async function configurarModuloHoras(){
  hoursModule.hidden=false;
  if(allTechniciansRecordsSection) allTechniciansRecordsSection.hidden=false;
  if(hoursRecordsSection) hoursRecordsSection.hidden=false;
  if(newActivitySection) newActivitySection.hidden=false;
  const tabTecnicos=document.getElementById("tab-tecnicos");
  if(perfilActual.rol==="tecnico"){
    if(hoursAreaFilterContainer) hoursAreaFilterContainer.hidden=true;
    hoursFormContainer.hidden=false; technicianSelectContainer.hidden=true; hoursTechnicianSelect.required=false;
    adminHoursSummary.hidden=true; technicianHoursSummary.hidden=false; hoursTechnicianFilterContainer.hidden=true;
    if(techniciansListSection) techniciansListSection.hidden=true;
    technicianManagementSection.hidden=true;
    if(exportAreaFilter) exportAreaFilter.hidden=true;
    if(exportHoursCsvButton) exportHoursCsvButton.hidden=true;
    if(tabTecnicos) tabTecnicos.hidden=true;
    if(panelTitle) panelTitle.textContent="Panel del Técnico";
    hoursModuleDescription.textContent="Puede registrar sus propias horas extras, siempre que el plazo ordinario del caso esté vigente.";
    hoursListTitle.textContent="Mis registros de horas extras";
    activityDateInput.value=obtenerFechaLocal();
    technicianSummaryMonthInput.value=obtenerMesActual();
  } else if(perfilActual.rol==="administrador"){
    if(hoursAreaFilterContainer) hoursAreaFilterContainer.hidden=false;
    hoursFormContainer.hidden=false; technicianSelectContainer.hidden=false; hoursTechnicianSelect.required=true;
    adminHoursSummary.hidden=false; technicianHoursSummary.hidden=true; hoursTechnicianFilterContainer.hidden=false;
    if(techniciansListSection) techniciansListSection.hidden=false;
    technicianManagementSection.hidden=false;
    if(exportAreaFilter) exportAreaFilter.hidden=false;
    if(exportHoursCsvButton) exportHoursCsvButton.hidden=false;
    if(tabTecnicos) tabTecnicos.hidden=false;
    if(panelTitle) panelTitle.textContent="Panel de Administrador";
    hoursModuleDescription.textContent="Puede registrar horas extras a nombre de cualquier técnico activo, incluso cuando el plazo ordinario del caso haya vencido.";
    hoursListTitle.textContent="Registros de todos los técnicos";
    activityDateInput.value=obtenerFechaLocal();
    summaryMonthInput.value=obtenerMesActual();
    await cargarTecnicosParaRegistro();
  } else { hoursModule.hidden=true; hoursFormContainer.hidden=true; }
  actualizarMensajePlazo();
  const buscarTecnicoInput=document.getElementById('buscar-tecnico');
  const tecnicoSelect=document.getElementById('hours-technician');
  if(buscarTecnicoInput && tecnicoSelect && !buscarTecnicoInput.dataset.configurado){
    buscarTecnicoInput.dataset.configurado="1";
    buscarTecnicoInput.addEventListener('input',()=>{
      const texto=buscarTecnicoInput.value.toLowerCase().trim();
      Array.from(tecnicoSelect.options).forEach(o=>{ if(!texto||!o.value){ o.hidden=false; return; } o.hidden=!o.text.toLowerCase().includes(texto); });
      const visibles=Array.from(tecnicoSelect.options).filter(o=>!o.hidden&&o.value);
      if(visibles.length===1) tecnicoSelect.value=visibles[0].value;
    });
  }
}
summaryMonthInput.addEventListener("change", async ()=>{ await cargarResumenAdministrador(); actualizarBadgeMes(); });
if(summaryAreaFilter) summaryAreaFilter.addEventListener("change", cargarResumenAdministrador);
technicianSummaryMonthInput.addEventListener("change", cargarResumenTecnico);
hoursTechnicianFilter.addEventListener("change",()=>{ paginaRegistrosHorasActual=1; mostrarRegistrosEnTabla(); });
if(hoursAreaFilter) hoursAreaFilter.addEventListener("change",()=>{ paginaRegistrosHorasActual=1; mostrarRegistrosEnTabla(); });
if(hoursMonthFilter) hoursMonthFilter.addEventListener("change",()=>{ mesSeleccionadoRegistros=hoursMonthFilter.value; paginaRegistrosHorasActual=1; actualizarTextoMesRegistros(); mostrarRegistrosEnTabla(); actualizarBadgeMes(); });
const hoursSortFilter=document.getElementById("hours-sort-filter");
const hoursPrevPageButton=document.getElementById("hours-prev-page");
const hoursNextPageButton=document.getElementById("hours-next-page");
hoursSortFilter?.addEventListener("change",()=>{ paginaRegistrosHorasActual=1; mostrarRegistrosEnTabla(); });
hoursPrevPageButton?.addEventListener("click",()=>{ if(paginaRegistrosHorasActual>1){ paginaRegistrosHorasActual--; mostrarRegistrosEnTabla(); }});
hoursNextPageButton?.addEventListener("click",()=>{ paginaRegistrosHorasActual++; mostrarRegistrosEnTabla(); });

// EDITAR REGISTRO
async function iniciarEdicionRegistro(registro){
  const esAdmin=perfilActual?.rol==="administrador"; const esTec=perfilActual?.rol==="tecnico";
  if(!esAdmin&&!esTec) return;
  if(esTec && (registro.tecnico_id!==usuarioActual.id || registro.estado!=="registrada" || registro.revisado===true)){ mostrarMensaje(hoursMessage,"No tiene permisos para editar este registro."); return; }
  registroEnEdicion=registro;
  caseNumberInput.value=registro.numero_caso||"";
  caseGenerationDateInput.value=registro.fecha_generacion_caso||"";
  activityDateInput.value=registro.fecha_actividad||"";
  startTimeInput.value=String(registro.hora_inicio||"").slice(0,5);
  activityAreaInput.value=registro.area||"";
  endTimeInput.value=String(registro.hora_fin||"").slice(0,5);
  activityDescriptionInput.value=registro.actividad||"";
  activityObservationsInput.value=registro.observaciones||"";
  if(esAdmin){
    const existe=Array.from(hoursTechnicianSelect.options).some(o=>o.value===registro.tecnico_id);
    if(!existe){ const o=document.createElement("option"); o.value=registro.tecnico_id; o.textContent=nombresUsuarios.get(registro.tecnico_id)||"Técnico del registro"; hoursTechnicianSelect.appendChild(o); }
    hoursTechnicianSelect.value=registro.tecnico_id;
  }
  saveHoursButton.textContent="Guardar cambios"; prepararBotonCancelarEdicion(); cancelEditButton.hidden=false; actualizarMensajePlazo();
  mostrarMensaje(hoursMessage,`Editando el registro del caso ${registro.numero_caso||"sin número"}.`,"info");
  activarPestana("registrar");
  hoursFormContainer.scrollIntoView({behavior:"smooth",block:"start"});
}
function cancelarEdicionRegistro(){ restablecerFormularioHoras(); mostrarMensaje(hoursMessage,"Edición cancelada. El registro original no fue modificado.","info"); }
// ELIMINAR
async function eliminarRegistro(registro){
  const esAdmin=perfilActual?.rol==="administrador"; const esTec=perfilActual?.rol==="tecnico";
  if(!esAdmin&&!esTec) return;
  if(esTec && (registro.tecnico_id!==usuarioActual.id || registro.estado!=="registrada" || registro.revisado===true)){ mostrarMensaje(hoursMessage,"No tiene permisos para eliminar este registro."); return; }
  const conf=confirm(`¿Está seguro de eliminar el registro del caso ${registro.numero_caso||"sin número"}?\n\nEsta acción no se puede deshacer.`);
  if(!conf) return;
  try{
    mostrarMensaje(hoursMessage,"Eliminando registro...","info");
    let consulta=supabase.from("registros_horas_extras").delete().eq("id",registro.id);
    if(esTec) consulta=consulta.eq("tecnico_id",usuarioActual.id).eq("estado","registrada").eq("revisado",false);
    const {data,error}=await consulta.select("id"); if(error) throw error;
    if(!data||data.length===0) throw new Error("No se eliminó el registro. Verifique sus permisos o si el registro ya fue eliminado.");
    if(registroEnEdicion?.id===registro.id) restablecerFormularioHoras();
    await cargarRegistrosHoras(); await actualizarResumenHoras(); await actualizarKPIs();
    mostrarMensaje(hoursMessage,`El registro del caso ${registro.numero_caso||"sin número"} fue eliminado correctamente.`,"success");
  }catch(e){ console.error(e); mostrarMensaje(hoursMessage,e.message||"No se pudo eliminar el registro."); }
}
// AUTORIZAR - antes REVISAR
async function revisarRegistro(registro){
  if(perfilActual?.rol!=="administrador") return;
  if(registro.revisado===true){ mostrarMensaje(hoursMessage,"Este registro ya fue autorizado.","info"); return; }
  const conf=confirm(`¿Confirma que desea marcar como autorizado el registro del caso ${registro.numero_caso||"sin número"}?`);
  if(!conf) return;
  try{
    mostrarMensaje(hoursMessage,"Procesando autorización...","info");
    const {data,error}=await supabase.from("registros_horas_extras").update({revisado:true, fecha_autorizacion:new Date().toISOString()}).eq("id",registro.id).eq("revisado",false).select("id").single();
    if(error) throw error; if(!data?.id) throw new Error("No se pudo confirmar la autorización del registro.");
    const nombreTec=nombresUsuarios.get(registro.tecnico_id)||registro.tecnico_id;
    const usuarioTec=perfilesCargados.get(registro.tecnico_id)?.usuario||"";
    await supabase.functions.invoke("procesar-alertas-horas",{body:{registro_id:registro.id,accion:"revisada",tecnico_nombre:nombreTec,tecnico_usuario:usuarioTec,revisado_por:perfilActual.nombre_completo||""}});
    await cargarRegistrosHoras(); await actualizarResumenHoras(); await actualizarKPIs();
    mostrarMensaje(hoursMessage,`El registro del caso ${registro.numero_caso||"sin número"} fue autorizado correctamente.`,"success");
  }catch(e){ console.error(e); mostrarMensaje(hoursMessage,e.message||"No se pudo autorizar el registro."); }
}

// MARCAR COMO INGRESADO EN EL APLICATIVO EXTERNO
async function marcarComoIngresado(registro){
  if(perfilActual?.rol!=="administrador") return;
  if(registro.revisado!==true){ mostrarMensaje(hoursMessage,"Primero debe autorizar el registro.","info"); return; }
  if(registro.ingresado_aplicativo===true){ mostrarMensaje(hoursMessage,"Este caso ya fue marcado como ingresado.","info"); return; }
  const conf=confirm(`¿Confirma que el caso ${registro.numero_caso||"sin número"} ya fue ingresado en el aplicativo de horas extras?`);
  if(!conf) return;
  try{
    mostrarMensaje(hoursMessage,"Marcando como ingresado...","info");
    const {data,error}=await supabase.from("registros_horas_extras").update({ingresado_aplicativo:true, fecha_ingreso_aplicativo:new Date().toISOString()}).eq("id",registro.id).eq("ingresado_aplicativo",false).select("id").single();
    if(error) throw error; if(!data?.id) throw new Error("No se pudo marcar como ingresado.");
    await cargarRegistrosHoras(); await actualizarResumenHoras(); await actualizarKPIs();
    mostrarMensaje(hoursMessage,`El caso ${registro.numero_caso||"sin número"} fue marcado como ingresado.`,"success");
  }catch(e){ console.error(e); mostrarMensaje(hoursMessage,e.message||"No se pudo marcar como ingresado."); }
}

// REGISTRAR O ACTUALIZAR - DOS FECHAS SE MANTIENEN
hoursForm.addEventListener("submit", async event=>{
  event.preventDefault();
  if(!usuarioActual||!perfilActual){ mostrarMensaje(hoursMessage,"No se pudo verificar el usuario actual."); return; }
  const esAdmin=perfilActual.rol==="administrador"; const esTec=perfilActual.rol==="tecnico"; const estaEditando=registroEnEdicion!==null;
  if(!esAdmin&&!esTec){ mostrarMensaje(hoursMessage,"No tiene permisos para registrar horas extras."); return; }
  if(estaEditando && esTec && (registroEnEdicion.tecnico_id!==usuarioActual.id || registroEnEdicion.estado!=="registrada" || registroEnEdicion.revisado===true)){ mostrarMensaje(hoursMessage,"No tiene permisos para modificar este registro."); return; }
  const numeroCaso=caseNumberInput.value.trim(); const fechaGeneracion=caseGenerationDateInput.value; const fechaActividad=activityDateInput.value; const horaInicio=startTimeInput.value; const horaFin=endTimeInput.value; const actividad=activityDescriptionInput.value.trim(); const observaciones=activityObservationsInput.value.trim(); const area=activityAreaInput.value;
  const tecnicoId=esAdmin?hoursTechnicianSelect.value:usuarioActual.id;
  if(!["Radio","WiFi"].includes(area)){ mostrarMensaje(hoursMessage,"Seleccione el área donde se realizó la actividad."); return; }
  let areaTecnico="";
  if(esTec||tecnicoId===usuarioActual.id){ areaTecnico=perfilActual.area||""; }
  else{ const sel=tecnicosCargados.find(t=>t.id===tecnicoId); areaTecnico=sel?.area||""; }
  if(areaTecnico && areaTecnico!=="Ambas" && areaTecnico!==area){ mostrarMensaje(hoursMessage,`El técnico seleccionado pertenece al área ${areaTecnico}. No puede registrar actividades en ${area}.`); return; }
  if(!numeroCaso||!fechaGeneracion||!fechaActividad||!horaInicio||!horaFin||!actividad||!tecnicoId){ mostrarMensaje(hoursMessage,"Complete todos los campos obligatorios."); return; }
  const hoy=obtenerFechaLocal();
  if(fechaGeneracion>hoy){ mostrarMensaje(hoursMessage,"La fecha de generación del caso no puede ser futura."); return; }
  if(esTec && !estaEditando){
    const fechaBloqueo=convertirFechaISO(calcularInicioVencimiento(fechaGeneracion));
    if(hoy>=fechaBloqueo){ mostrarMensaje(hoursMessage,"El plazo para registrar este caso ha vencido. Solicite al administrador que realice el registro."); return; }
  }
  const totalHoras=calcularHoras(horaInicio,horaFin);
  if(totalHoras<=0){ mostrarMensaje(hoursMessage,"La hora de finalización debe ser diferente a la hora de inicio."); return; }
  if(totalHoras>24){ mostrarMensaje(hoursMessage,"El tiempo registrado no puede superar 24 horas."); return; }
  const validacion=validarHorarioExtra(fechaActividad,horaInicio,horaFin);
  if(!validacion.ok){ mostrarMensaje(hoursMessage,validacion.mensaje); saveHoursButton.disabled=false; saveHoursButton.textContent=estaEditando?"Guardar cambios":"Registrar horas extras"; return; }
  saveHoursButton.disabled=true; saveHoursButton.textContent=estaEditando?"Actualizando...":"Guardando..."; mostrarMensaje(hoursMessage,estaEditando?"Actualizando registro...":"Guardando registro...","info");
  try{
    const cruce=await buscarCruceHorario({tecnicoId,fechaActividad,horaInicio,horaFin,registroIdExcluir:estaEditando?registroEnEdicion.id:null});
    if(cruce.hayCruce){ mostrarMensaje(hoursMessage,cruce.mensaje); return; }
    const nuevoRegistro={ tecnico_id:tecnicoId, registrado_por:usuarioActual.id, area:area, numero_caso:numeroCaso, fecha_generacion_caso:fechaGeneracion, fecha_actividad:fechaActividad, hora_inicio:horaInicio, hora_fin:horaFin, total_horas:totalHoras, tipo_jornada:registroEnEdicion?.tipo_jornada||"fuera_horario", actividad, ubicacion:registroEnEdicion?.ubicacion||null, observaciones:observaciones||null, estado:estaEditando?registroEnEdicion.estado:"registrada", revisado:estaEditando?registroEnEdicion.revisado:false };
    if(estaEditando){
      let consulta=supabase.from("registros_horas_extras").update(nuevoRegistro).eq("id",registroEnEdicion.id);
      if(esTec) consulta=consulta.eq("tecnico_id",usuarioActual.id).eq("estado","registrada").eq("revisado",false);
      const {data:act,error}=await consulta.select("id").single();
      console.log("ERROR UPDATE:",error); if(error) throw error; if(!act?.id) throw new Error("No se recibió confirmación de la actualización.");
      restablecerFormularioHoras(); await cargarRegistrosHoras(); await actualizarResumenHoras(); await actualizarKPIs();
      mostrarMensaje(hoursMessage,`El registro del caso ${numeroCaso} fue actualizado correctamente.`,"success");
    } else {
      const {data:guardado,error}=await supabase.from("registros_horas_extras").insert(nuevoRegistro).select("id").single();
      console.log("ERROR SUPABASE:",error); if(error) throw error; if(!guardado?.id) throw new Error("El registro se guardó, pero no se recibió su identificador.");
      const respuestaAlertas=await supabase.functions.invoke("procesar-alertas-horas",{body:{registro_id:guardado.id}});
      const resultadoAlertas=respuestaAlertas.data; const errorAlertas=respuestaAlertas.error;
      restablecerFormularioHoras(); await cargarRegistrosHoras(); await actualizarResumenHoras(); await actualizarKPIs();
      if(errorAlertas){ console.error(errorAlertas); mostrarMensaje(hoursMessage,`El registro ${numeroCaso} se guardó correctamente con ${totalHoras.toFixed(2)} horas, pero no se pudieron procesar las notificaciones. Informe al administrador.`,"info"); }
      else if(resultadoAlertas?.success===true){
        let msg=`Registro guardado correctamente. Caso: ${numeroCaso}. Total: ${totalHoras.toFixed(2)} horas.`;
        if(esAdmin && resultadoAlertas.telegram){ if(typeof resultadoAlertas.telegram.enviados==="number"){ msg+=` Mensajes de Telegram enviados: ${resultadoAlertas.telegram.enviados}.`; if(resultadoAlertas.telegram.errores>0) msg+=` Mensajes con error: ${resultadoAlertas.telegram.errores}.`; } else if(typeof resultadoAlertas.telegram==="string"){ msg+=` Telegram: ${resultadoAlertas.telegram}`; } }
        mostrarMensaje(hoursMessage,msg,"success"); console.log(resultadoAlertas);
      } else { console.error(resultadoAlertas); mostrarMensaje(hoursMessage,`El registro ${numeroCaso} se guardó, pero no se recibió una confirmación válida del procesamiento de alertas.`,"info"); }
    }
  }catch(e){ console.error(e); mostrarMensaje(hoursMessage,e.message||"No se pudo completar la operación."); }
  finally{ saveHoursButton.disabled=false; saveHoursButton.textContent=registroEnEdicion?"Guardar cambios":"Registrar horas extras"; }
});
if(resetHoursButton) resetHoursButton.addEventListener("click",()=>{
  registroEnEdicion=null; saveHoursButton.textContent="Registrar horas extras"; if(cancelEditButton) cancelEditButton.hidden=true; hoursMessage.textContent=""; hoursDeadlineMessage.textContent="";
  requestAnimationFrame(()=>{ activityDateInput.value=obtenerFechaLocal(); });
});
async function cargarRegistrosHoras(){
  hoursTableBody.innerHTML="";
  let consulta=supabase.from("registros_horas_extras").select(`id, tecnico_id, area, registrado_por, numero_caso, fecha_generacion_caso, fecha_actividad, hora_inicio, hora_fin, total_horas, tipo_jornada, ubicacion, actividad, observaciones, estado, revisado, fecha_autorizacion, ingresado_aplicativo, fecha_ingreso_aplicativo`).order("fecha_actividad",{ascending:false}).order("hora_inicio",{ascending:false});
  if(perfilActual?.rol==="tecnico") consulta=consulta.eq("tecnico_id",usuarioActual.id);
  const {data:registros,error}=await consulta;
  if(error){ console.error(error); const f=document.createElement("tr"); crearCelda(f,"No se pudieron cargar los registros.").colSpan=12; hoursTableBody.appendChild(f); return; }
  registrosCargados=registros||[];
  if(!mesSeleccionadoRegistros) mesSeleccionadoRegistros=obtenerMesActual();
  llenarFiltroMesRegistros();
  if(registrosCargados.length===0){ nombresUsuarios.clear(); perfilesCargados.clear(); const f=document.createElement("tr"); const msg=perfilActual?.rol==="tecnico"?"Todavía no tienes registros de horas extras.":"Todavía no existen registros de horas extras."; crearCelda(f,msg).colSpan=12; hoursTableBody.appendChild(f); mostrarRegistrosEnTabla(); return; }
  const ids=[...new Set(registrosCargados.flatMap(r=>[r.tecnico_id,r.registrado_por]).filter(Boolean))];
  let perfiles=[];
  if(ids.length>0){ const {data,error:errorPerfiles}=await supabase.from("perfiles").select("id, nombre_completo, usuario").in("id",ids); if(errorPerfiles) console.error(errorPerfiles); else perfiles=data||[]; }
  nombresUsuarios=new Map(); perfilesCargados=new Map();
  perfiles.forEach(p=>{ nombresUsuarios.set(p.id,p.nombre_completo); perfilesCargados.set(p.id,p); });
  mostrarRegistrosEnTabla();
}
function mostrarRegistrosEnTabla(){
  prepararColumnaAcciones(); hoursTableBody.innerHTML="";
  const paginacion=document.getElementById("hours-records-pagination"); const paginaInfo=document.getElementById("hours-page-info"); const botonAnterior=document.getElementById("hours-prev-page"); const botonSiguiente=document.getElementById("hours-next-page"); const filtroOrden=document.getElementById("hours-sort-filter");
  let registros=[...registrosCargados];
  if(perfilActual?.rol==="tecnico") registros=registros.filter(r=>r.tecnico_id===usuarioActual.id);
  if(perfilActual?.rol==="administrador"){
    const areaSel=hoursAreaFilter?.value||"todos";
    if(areaSel!=="todos") registros=registros.filter(r=>r.area===areaSel);
    const tecSel=hoursTechnicianFilter.value;
    if(tecSel) registros=registros.filter(r=>r.tecnico_id===tecSel);
  }
  registros=filtrarRegistrosPorMes(registros);
  const filtroIngresado=hoursIngresadoFilter?.value||"todos";
  if(filtroIngresado==="pendientes") registros=registros.filter(r=>r.revisado===true && r.ingresado_aplicativo!==true);
  if(filtroIngresado==="ingresados") registros=registros.filter(r=>r.ingresado_aplicativo===true);
  if(filtroIngresado==="no-marcados") registros=registros.filter(r=>r.ingresado_aplicativo!==true);
  const orden=filtroOrden?.value||"desc";
  registros.sort((a,b)=>{ const ha=Number(a.total_horas)||0; const hb=Number(b.total_horas)||0; return orden==="asc"?ha-hb:hb-ha; });
  if(registros.length===0){
    const fila=document.createElement("tr"); let mensaje;
    if(mesSeleccionadoRegistros && mesSeleccionadoRegistros!=="todos") mensaje=`Sin registros en ${obtenerNombreMes(mesSeleccionadoRegistros)}. Cambia el mes arriba para ver meses anteriores.`;
    else if(perfilActual?.rol==="tecnico") mensaje="Todavía no tienes registros de horas extras.";
    else { const areaSel=hoursAreaFilter?.value||"todos"; const tecSel=hoursTechnicianFilter.value; if(tecSel&&areaSel!=="todos") mensaje="No hay registros para el usuario y el área seleccionados."; else if(tecSel) mensaje="No hay registros para el usuario seleccionado."; else if(areaSel!=="todos") mensaje=`No hay registros para el área ${areaSel}.`; else mensaje="Todavía no existen registros de horas extras."; }
    crearCelda(fila,mensaje).colSpan=12; hoursTableBody.appendChild(fila); if(paginacion) paginacion.hidden=true; return;
  }
  const totalPag=Math.ceil(registros.length/registrosHorasPorPagina);
  paginaRegistrosHorasActual=Math.min(Math.max(1,paginaRegistrosHorasActual),totalPag);
  const inicio=(paginaRegistrosHorasActual-1)*registrosHorasPorPagina;
  const pagina=registros.slice(inicio,inicio+registrosHorasPorPagina);
  pagina.forEach(registro=>{
    const fila=document.createElement("tr");
    crearCelda(fila,registro.numero_caso||"—");
    crearCelda(fila,formatearFecha(registro.fecha_generacion_caso));
    crearCelda(fila,formatearFecha(registro.fecha_actividad));
    crearCelda(fila,nombresUsuarios.get(registro.tecnico_id)||"No disponible");
    const cruza=convertirHoraAMinutos(registro.hora_fin)<=convertirHoraAMinutos(registro.hora_inicio);
    const textoHoras=cruza?`${String(registro.hora_inicio).slice(0,5)} - ${String(registro.hora_fin).slice(0,5)} (+1 día)`:`${String(registro.hora_inicio).slice(0,5)} - ${String(registro.hora_fin).slice(0,5)}`;
    crearCelda(fila,textoHoras);
    crearCelda(fila,formatearDuracionRegistro(registro));
    crearCelda(fila,registro.actividad||"—");
    crearCelda(fila,registro.observaciones||"—");
    crearCelda(fila,nombresUsuarios.get(registro.registrado_por)||"No disponible");
    crearCelda(fila,registro.estado||"—");
    // Autorización: muestra fecha de aprobación y si ya se subió al aplicativo
    {
      const celdaAut=document.createElement("td");
      if(registro.revisado===true){
        const titulo=document.createElement("strong"); titulo.textContent="Autorizada"; celdaAut.appendChild(titulo);
        const f=document.createElement("div"); f.className="fecha-pequena"; f.textContent=formatearFechaHora(registro.fecha_autorizacion); celdaAut.appendChild(f);
        const ing=document.createElement("div"); ing.className="fecha-pequena"; ing.textContent=registro.ingresado_aplicativo===true?`Ingresado: Sí - ${formatearFechaHora(registro.fecha_ingreso_aplicativo)}`:"Ingresado: No"; celdaAut.appendChild(ing);
      } else {
        celdaAut.textContent="Pendiente";
      }
      fila.appendChild(celdaAut);
    }
    const celdaAcc=document.createElement("td");
    const esAdmin=perfilActual?.rol==="administrador";
    const esProp=perfilActual?.rol==="tecnico" && registro.tecnico_id===usuarioActual.id;
    const puede=esAdmin||(esProp && registro.estado==="registrada" && registro.revisado!==true);
    if(esAdmin && registro.revisado!==true){ const b=document.createElement("button"); b.type="button"; b.textContent="Autorizar"; b.className="action-button review-button"; b.addEventListener("click",()=>revisarRegistro(registro)); celdaAcc.appendChild(b); }
    if(esAdmin && registro.revisado===true && registro.ingresado_aplicativo!==true){ const bi=document.createElement("button"); bi.type="button"; bi.textContent="Marcar ingresado"; bi.className="action-button ingresado-button"; bi.addEventListener("click",()=>marcarComoIngresado(registro)); celdaAcc.appendChild(bi); }
    if(puede){ const be=document.createElement("button"); be.type="button"; be.textContent="Editar"; be.className="action-button edit-button"; be.addEventListener("click",()=>iniciarEdicionRegistro(registro)); celdaAcc.appendChild(be); const bd=document.createElement("button"); bd.type="button"; bd.textContent="Eliminar"; bd.className="action-button delete-button"; bd.addEventListener("click",()=>eliminarRegistro(registro)); celdaAcc.appendChild(bd); }
    if(celdaAcc.children.length===0) celdaAcc.textContent="—";
    fila.appendChild(celdaAcc); hoursTableBody.appendChild(fila);
  });
  if(paginacion) paginacion.hidden=false;
  if(paginaInfo) paginaInfo.textContent=`Página ${paginaRegistrosHorasActual} de ${totalPag} | ${registros.length} registros`;
  if(botonAnterior) botonAnterior.disabled=paginaRegistrosHorasActual===1;
  if(botonSiguiente) botonSiguiente.disabled=paginaRegistrosHorasActual===totalPag;
}
async function mostrarPanel(){
  const {data:userData,error:userError}=await supabase.auth.getUser();
  if(userError||!userData.user){ console.error(userError); await supabase.auth.signOut(); usuarioActual=null; perfilActual=null; mostrarLogin(); return; }
  usuarioActual=userData.user;
  const {data:perfil,error:perfilError}=await supabase.from("perfiles").select("nombre_completo, rol, activo, debe_cambiar_clave, area").eq("id",usuarioActual.id).single();
  if(perfilError||!perfil||!perfil.activo){ console.error(perfilError); await supabase.auth.signOut(); usuarioActual=null; perfilActual=null; mostrarLogin(); loginMessage.textContent="No se pudo verificar el perfil o la cuenta está inactiva."; return; }
  perfilActual=perfil;
  if(perfil.debe_cambiar_clave){ loginContainer.hidden=true; dashboardContainer.hidden=true; changePasswordContainer.hidden=false; passwordChangeMessage.textContent="Debe cambiar su contraseña para continuar."; return; }
  changePasswordContainer.hidden=true;
  welcomeName.textContent=`Bienvenido, ${perfil.nombre_completo}`;
  welcomeRole.textContent=perfil.rol==="administrador"?"Rol: Administrador":"Rol: Técnico";
  if(headerAvatar) headerAvatar.textContent=(perfil.nombre_completo||"R").trim().charAt(0).toUpperCase();
  loginContainer.hidden=true; dashboardContainer.hidden=false;
  const subtitle=dashboardContainer.querySelector(".dashboard-header p");
  if(subtitle) subtitle.textContent=perfil.rol==="administrador"?"Panel de administración":"Panel del técnico";
  const esAdmin=perfil.rol==="administrador";
  if(technicianManagementSection) technicianManagementSection.hidden=!esAdmin;
  if(techniciansListSection) techniciansListSection.hidden=!esAdmin;
  if(allTechniciansRecordsSection) allTechniciansRecordsSection.hidden=false;
  if(esAdmin){ await cargarTecnicos(); } else { tecnicosCargados=[]; }
  prepararColumnaAcciones(); prepararBotonCancelarEdicion();
  await cargarFeriados();
  await configurarModuloHoras();
  await cargarRegistrosHoras();
  await actualizarResumenHoras();
  await actualizarKPIs();
  actualizarBadgeMes();
  activarPestana("panel");
}
function mostrarLogin(){ dashboardContainer.hidden=true; changePasswordContainer.hidden=true; loginContainer.hidden=false; }
loginForm.addEventListener("submit", async event=>{
  event.preventDefault();
  const usuario=usernameInput.value.trim(); const password=passwordInput.value;
  if(!usuario||!password){ loginMessage.textContent="Ingrese su usuario y contraseña."; return; }
  loginButton.disabled=true; loginButton.textContent="Verificando..."; loginMessage.textContent="";
  try{
    const {data,error}=await supabase.functions.invoke("iniciar-sesion",{body:{usuario,password}});
    if(error) throw new Error(data?.error||error.message||"No se pudo iniciar sesión.");
    if(!data||!data.access_token||!data.refresh_token) throw new Error(data?.error||"No se recibió una sesión válida.");
    const {error:sessionError}=await supabase.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
    if(sessionError) throw sessionError;
    await mostrarPanel(); passwordInput.value="";
  }catch(e){ console.error(e); loginMessage.textContent=e.message||"No se pudo iniciar sesión."; }
  finally{ loginButton.disabled=false; loginButton.textContent="Iniciar sesión"; }
});
logoutButton.addEventListener("click", async ()=>{
  const {error}=await supabase.auth.signOut(); if(error){ console.error(error); return; }
  usuarioActual=null; perfilActual=null; tecnicosCargados=[]; perfilesExportacion=[]; registrosCargados=[]; nombresUsuarios.clear(); perfilesCargados.clear(); registroEnEdicion=null; tecnicoEnEdicion=null; paginaTecnicosActual=1; paginaTecnicosGestionActual=1; filtroBusquedaTecnicos=""; mesSeleccionadoRegistros=""; pestaActual="panel";
  if(hoursMonthFilter) hoursMonthFilter.value="todos";
  if(hoursIngresadoFilter) hoursIngresadoFilter.value="todos";
  const buscarListado=document.getElementById("buscar-tecnico-listado"); if(buscarListado) buscarListado.value="";
  mostrarLogin(); loginForm.reset(); loginMessage.textContent=""; technicianForm.reset(); technicianFormContainer.hidden=true; technicianMessage.textContent=""; technicianUsernameInput.disabled=false; if(technicianCedulaInput) technicianCedulaInput.disabled=false; changePasswordForm.reset(); passwordChangeMessage.textContent=""; hoursForm.reset(); hoursFormContainer.hidden=true; hoursModule.hidden=true;
  if(allTechniciansRecordsSection) allTechniciansRecordsSection.hidden=true;
  if(techniciansListSection) techniciansListSection.hidden=true;
  if(technicianManagementSection) technicianManagementSection.hidden=true;
  adminHoursSummary.hidden=true; technicianHoursSummary.hidden=true; hoursTechnicianFilterContainer.hidden=true;
  if(hoursAreaFilterContainer) hoursAreaFilterContainer.hidden=true;
  hoursMessage.textContent=""; hoursDeadlineMessage.textContent=""; hoursTableBody.textContent=""; saveHoursButton.textContent="Registrar horas extras";
  if(cancelEditButton) cancelEditButton.hidden=true;
  adminSummaryTableBody.innerHTML=""; adminSummaryTotal.textContent="0.00 h"; technicianHoursTotalValue.textContent="0.00 h";
  hoursTechnicianFilter.innerHTML='<option value="">Todos los técnicos</option>';
  if(hoursAreaFilter) hoursAreaFilter.value="todos";
  if(summaryAreaFilter) summaryAreaFilter.value="todos";
  if(techniciansTableBody) techniciansTableBody.innerHTML="";
  if(techniciansListTableBody) techniciansListTableBody.innerHTML="";
  if(exportMessage) exportMessage.textContent="";
  if(kpiTotalHorasMes) kpiTotalHorasMes.textContent="0.00 h";
  if(kpiTecnicosActivos) kpiTecnicosActivos.textContent="0";
  if(kpiCasosPendientes) kpiCasosPendientes.textContent="0";
  if(kpiAlertasEnviadas) kpiAlertasEnviadas.textContent="0";
});
async function iniciarAplicacion(){
  console.log("Comprobando si existe una sesión activa...");
  const {data,error}=await supabase.auth.getSession();
  if(error){ console.error(error); return; }
  if(data.session){ await mostrarPanel(); } else { console.log("No existe una sesión activa."); mostrarLogin(); }
}
iniciarAplicacion();

if(hoursIngresadoFilter) hoursIngresadoFilter.addEventListener("change",()=>{ paginaRegistrosHorasActual=1; mostrarRegistrosEnTabla(); });

// =========================================
// CAMBIOS 2026-12-28
// - La duracion de cada registro se muestra en horas y minutos, con decimal entre parentesis. Ejemplos: 26 min (0.43 h), 1 h 26 min (1.43 h), 17 h (17.00 h).
// - El filtro de ingresado incluye Marcado ingresado y No marcado ingresado.
// - Se conserva Solo pendientes de subir para registros autorizados que aun no fueron ingresados.
// - No se cambiaron total_horas, sumas, CSV ni consultas o actualizaciones de Supabase.
// =========================================