/* ===== REPORTES Y ANÁLISIS + HOJA DE RUTA (JL) =====
   Pantallas que se abren desde el menú lateral.
   - Las que necesitan historial muestran el aviso "Requiere base de datos"
     y una VISTA DE EJEMPLO (datos inventados) de cómo se verán.
   - Las que tratan datos de personas piden primero la autorización
     (Ley Orgánica de Protección de Datos Personales del Ecuador).
*/
(function () {
  var V = (window.SB_VISTAS = window.SB_VISTAS || {});

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function abrir(id) { if (window.SB_ABRIR) window.SB_ABRIR(id); }

  function encabezado(titulo, subtitulo, icono) {
    return '<div class="iv-head"><h2>' + (icono ? icono + ' ' : '') + esc(titulo) + '</h2><p>' + esc(subtitulo) + '</p></div>';
  }

  /* ---------- Avisos reutilizables ---------- */
  function avisoBD(queFalta) {
    return '<div class="rp-aviso rp-aviso-bd"><div class="rp-aviso-ico">🗄️</div><div>' +
      '<strong>Este módulo requiere una base de datos</strong>' +
      '<p>' + esc(queFalta) + '</p>' +
      '<p class="rp-pend">Pendiente de implementar · Lo que ves abajo es una <b>vista de ejemplo</b> con datos inventados.</p>' +
      '</div></div>';
  }

  function sello(texto) { return '<span class="rp-sello">' + esc(texto || 'EJEMPLO') + '</span>'; }

  /* ---------- Autorización (LOPDP) ---------- */
  var VIGENCIA_MIN = 30; // la autorización se vuelve a pedir después de 30 minutos

  function autorizacionVigente() {
    try {
      var a = JSON.parse(sessionStorage.getItem('rp-aut') || 'null');
      if (a && Date.now() - a.t < VIGENCIA_MIN * 60000) return a;
    } catch (e) {}
    return null;
  }

  function franjaAutorizacion(a) {
    return '<div class="rp-franja">🔒 <b>Datos personales – uso restringido.</b> Autorizado por <b>' + esc(a.autorizo) +
      '</b> · Solicitud <b>' + esc(a.solicitud) + '</b> · ' + esc(a.hora) +
      ' <button type="button" class="rp-link" id="rp-revocar">Cerrar acceso</button></div>';
  }

  // Muestra el aviso legal y pide los datos de autorización antes de "pintar" la vista
  function conAutorizacion(cont, pintar) {
    var a = autorizacionVigente();
    if (a) {
      pintar(a);
      var r = cont.querySelector('#rp-revocar');
      if (r) r.addEventListener('click', function () {
        try { sessionStorage.removeItem('rp-aut'); } catch (e) {}
        abrir('proyecto-ruta');
      });
      return;
    }
    cont.innerHTML =
      '<div class="rp-modal-fondo"><div class="rp-modal" role="dialog" aria-modal="true">' +
      '<div class="rp-modal-top">⚖️ <span>Protección de Datos Personales</span></div>' +
      '<p>Este módulo trata <b>datos personales</b> (MAC, horarios, ubicación aproximada por AP y consumo) y puede constituir ' +
      '<b>monitoreo de personas</b>. Según la <b>Ley Orgánica de Protección de Datos Personales del Ecuador</b>, debe existir una ' +
      'finalidad legítima y las personas monitoreadas deben estar informadas.</p>' +
      '<div class="rp-modal-alerta">La conexión a un AP es una <b>ubicación aproximada</b> y <b>no indica si la persona estaba trabajando</b>. ' +
      'Los resultados son solo un patrón de red y no reemplazan la supervisión directa.</div>' +
      '<label>Autorizado por (jefatura) *<input id="rp-a1" placeholder="Nombre de quien autoriza"></label>' +
      '<label>N° de ticket / correo / oficio del cliente *<input id="rp-a2" placeholder="Ej. TCK-1234"></label>' +
      '<label class="rp-check"><input type="checkbox" id="rp-a3"> <span>Cuento con la <b>autorización de mi jefatura</b> para este análisis.</span></label>' +
      '<label class="rp-check"><input type="checkbox" id="rp-a4"> <span>El cliente confirmó que <b>informó a sus trabajadores</b> sobre el monitoreo de la red.</span></label>' +
      '<label class="rp-check"><input type="checkbox" id="rp-a5"> <span>Entiendo que es una ubicación aproximada y que <b>no mide productividad</b>.</span></label>' +
      '<div class="rp-modal-botones"><button type="button" class="iv-btn iv-btn-sec" id="rp-cancelar">Cancelar</button>' +
      '<button type="button" class="iv-btn" id="rp-continuar" disabled>Continuar</button></div>' +
      '<p class="rp-modal-nota">Cada acceso debe quedar registrado (quién, cuándo y con qué autorización). ' +
      'Hoy el registro lo guarda el script en <code>registro_analisis.csv</code>; en la página quedará pendiente hasta tener base de datos.</p>' +
      '</div></div>';

    var campos = ['#rp-a1', '#rp-a2', '#rp-a3', '#rp-a4', '#rp-a5'].map(function (s) { return cont.querySelector(s); });
    var btn = cont.querySelector('#rp-continuar');
    function validar() {
      btn.disabled = !(campos[0].value.trim() && campos[1].value.trim() && campos[2].checked && campos[3].checked && campos[4].checked);
    }
    campos.forEach(function (c) { c.addEventListener('input', validar); c.addEventListener('change', validar); });
    cont.querySelector('#rp-cancelar').addEventListener('click', function () { abrir('proyecto-ruta'); });
    btn.addEventListener('click', function () {
      var ahora = new Date();
      var aut = {
        autorizo: campos[0].value.trim(), solicitud: campos[1].value.trim(), t: ahora.getTime(),
        hora: ahora.toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })
      };
      try { sessionStorage.setItem('rp-aut', JSON.stringify(aut)); } catch (e) {}
      conAutorizacion(cont, pintar);
    });
    campos[0].focus();
  }

  /* ---------- Datos de ejemplo ---------- */
  var USUARIOS_EJEMPLO = [
    { disp: 'Laptop-Contabilidad', fab: 'Dell · Windows 11', mac: 'a4:5e:60:xx:xx:01', ap: 'AP-PISO2-OFICINAS', apSerie: 'Q2XX-XXXX-0001', mb: 2350, sube: 310, desde: '07:58', hasta: '17:42', min: 584, desc: 1 },
    { disp: 'iPhone', fab: 'Apple · iOS', mac: 'de:ad:be:xx:xx:02', ap: 'AP-PISO1-RECEPCION', apSerie: 'Q2XX-XXXX-0002', mb: 820, sube: 95, desde: '08:15', hasta: '16:30', min: 495, desc: 4 },
    { disp: 'Galaxy-A54', fab: 'Samsung · Android', mac: '7a:11:3c:xx:xx:03', ap: 'AP-PISO1-COMEDOR', apSerie: 'Q2XX-XXXX-0003', mb: 1430, sube: 120, desde: '09:02', hasta: '18:10', min: 548, desc: 2 },
    { disp: 'Laptop-Gerencia', fab: 'Lenovo · Windows 11', mac: 'f0:2f:74:xx:xx:04', ap: 'AP-PISO3-GERENCIA', apSerie: 'Q2XX-XXXX-0004', mb: 3120, sube: 640, desde: '08:30', hasta: '19:05', min: 635, desc: 0 },
    { disp: 'Impresora-P2', fab: 'HP', mac: '3c:52:82:xx:xx:05', ap: 'AP-PISO2-OFICINAS', apSerie: 'Q2XX-XXXX-0001', mb: 45, sube: 12, desde: '00:00', hasta: '23:59', min: 1439, desc: 0 },
    { disp: '(sin nombre)', fab: 'Xiaomi · Android', mac: '9e:41:0a:xx:xx:06', ap: 'AP-BODEGA', apSerie: 'Q2XX-XXXX-0005', mb: 260, sube: 30, desde: '10:20', hasta: '12:05', min: 105, desc: 1 }
  ];

  function mb(n) { return n >= 1024 ? (n / 1024).toFixed(2) + ' GB' : n + ' MB'; }
  function hm(min) { var h = Math.floor(min / 60), m = min % 60; return h ? h + ' h ' + (m < 10 ? '0' : '') + m + ' min' : m + ' min'; }

  /* ---------- Usuarios por día ---------- */
  V['rep-usuarios-dia'] = function (cont) {
    conAutorizacion(cont, function (aut) {
      var u = USUARIOS_EJEMPLO;
      var total = u.reduce(function (t, x) { return t + x.mb + x.sube; }, 0);
      var prom = Math.round(u.reduce(function (t, x) { return t + x.min; }, 0) / u.length);
      var desc = u.reduce(function (t, x) { return t + x.desc; }, 0);
      cont.innerHTML =
        franjaAutorizacion(aut) +
        encabezado('Usuarios por día', 'Quién se conectó, a qué AP, cuánto consumió, cuánto tiempo y si se desconectó', '👥') +
        avisoBD('Meraki solo guarda el detalle de usuarios por 31 días. Para consultar fechas anteriores hay que guardar los datos ' +
          'todos los días en una base de datos, con un equipo que esté siempre encendido.') +
        '<div class="rp-tip">💡 <b>Mientras tanto:</b> para días dentro del último mes, en Meraki ve a <b>Network-wide → Clients</b>, ' +
          'elige la fecha y exporta a CSV.</div>' +
        '<div class="iv-card rp-filtros-card"><div class="iv-filtros">' +
          '<select disabled><option>RADIOENLACE · Interagua</option></select>' +
          '<input type="date" disabled value="2026-12-10">' +
          '<input type="search" disabled placeholder="Buscar MAC, dispositivo o AP…">' +
          '<button class="iv-btn" disabled>Consultar</button></div></div>' +
        '<div class="iv-kpis">' +
          kpiSimple('Usuarios conectados', u.length, 'dispositivos distintos ese día') +
          kpiSimple('Consumo total', mb(total), 'bajada + subida') +
          kpiSimple('Tiempo promedio', hm(prom), 'conectados por dispositivo') +
          kpiSimple('Desconexiones', desc, 'en todo el día', desc ? 'alerta' : 'ok') +
        '</div>' +
        '<div class="iv-card"><h3>Detalle por dispositivo ' + sello() + '</h3><div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr>' +
          '<th>Dispositivo</th><th>MAC</th><th>AP (serie)</th><th>Consumo</th><th>Conectado</th><th>Tiempo</th><th>Desconexiones</th>' +
          '</tr></thead><tbody>' + u.map(function (x) {
            return '<tr><td><strong>' + esc(x.disp) + '</strong><br><small class="iv-muted">' + esc(x.fab) + '</small></td>' +
              '<td><code>' + esc(x.mac) + '</code></td>' +
              '<td>' + esc(x.ap) + '<br><small class="iv-muted">' + esc(x.apSerie) + '</small></td>' +
              '<td>↓ ' + mb(x.mb) + '<br><small class="iv-muted">↑ ' + mb(x.sube) + '</small></td>' +
              '<td>' + x.desde + ' – ' + x.hasta + '</td><td>' + hm(x.min) + '</td>' +
              '<td>' + (x.desc ? '<span class="iv-badge iv-alerta">' + x.desc + '</span>' : '<span class="iv-badge iv-ok">0</span>') + '</td></tr>';
          }).join('') + '</tbody></table></div>' +
        '<p class="iv-muted rp-nota">ℹ️ <b>MAC o serie:</b> Meraki no ve el número de serie del celular o laptop del usuario; lo identifica por la <b>MAC</b>. ' +
          'Sí se muestra la <b>serie del AP</b>. Muchos celulares usan <b>MAC aleatoria</b>, por lo que un mismo equipo puede aparecer con otra MAC.</p></div>';
    });
  };

  function kpiSimple(etq, val, det, tono) {
    return '<div class="iv-kpi' + (tono ? ' iv-' + tono : '') + '"><span class="iv-kpi-lbl">' + esc(etq) + '</span><strong>' +
      esc(val) + '</strong><small>' + esc(det) + '</small></div>';
  }

  /* ---------- Análisis de usuario (patrón de conexión) ---------- */
  V['rep-analisis-usuario'] = function (cont) {
    conAutorizacion(cont, function (aut) {
      var tramos = [
        { ap: 'AP-PISO2-OFICINAS', d: 8.08, h: 11.75, c: '#2b5a85' }, { ap: 'AP-PISO1-COMEDOR', d: 11.75, h: 12.5, c: '#22a85a' },
        { ap: 'AP-PISO2-OFICINAS', d: 12.5, h: 15.17, c: '#2b5a85' }, { ap: 'AP-BODEGA', d: 15.17, h: 15.67, c: '#e0a100' },
        { ap: 'AP-PISO2-OFICINAS', d: 15.67, h: 17.5, c: '#2b5a85' }
      ];
      cont.innerHTML =
        franjaAutorizacion(aut) +
        encabezado('Análisis de usuario', 'Patrón de conexión WiFi de un dispositivo durante un día', '🔍') +
        '<div class="iv-card"><h3>¿A quién analizar?</h3><div class="iv-filtros">' +
          '<input id="rp-red" placeholder="Red (ej. Interagua)">' +
          '<input id="rp-mac" placeholder="MAC (ej. aa:bb:cc:dd:ee:ff)">' +
          '<input id="rp-fecha" type="date">' +
          '<button class="iv-btn" disabled title="Pendiente: conectar la página con el script">Analizar</button></div>' +
          '<div class="rp-tip">🛠️ <b>Hoy se hace con el script</b> <code>meraki_analisis_usuario.py</code> (también pide la autorización y guarda el registro). ' +
          'Copia este comando en PowerShell desde <code>D:\\Documentos\\meraki</code>:' +
          '<pre id="rp-cmd"></pre><button type="button" class="iv-btn iv-btn-sec" id="rp-copiar">Copiar comando</button></div></div>' +
        '<div class="iv-card"><h3>Así se ve el resultado ' + sello() + '</h3>' +
          '<div class="iv-kpis rp-kpis-mini">' +
            kpiSimple('AP principal', 'AP-PISO2-OFICINAS', '81 % del tiempo') +
            kpiSimple('Cambios de AP', '4', 'en el día') +
            kpiSimple('Desconexiones', '1', '17:30') +
            kpiSimple('Patrón', 'Estable', 'mayormente en una zona', 'ok') +
          '</div>' +
          '<div class="rp-tl">' + tramos.map(function (t) {
            return '<div title="' + esc(t.ap) + '" style="left:' + (t.d / 24 * 100) + '%;width:' + ((t.h - t.d) / 24 * 100) + '%;background:' + t.c + '"></div>';
          }).join('') + '</div>' +
          '<div class="rp-ejes">' + [0, 3, 6, 9, 12, 15, 18, 21, 24].map(function (h) {
            return '<span style="left:' + (h / 24 * 100) + '%">' + (h < 10 ? '0' : '') + h + 'h</span>';
          }).join('') + '</div>' +
          '<div class="rp-ley"><span><i style="background:#2b5a85"></i>Oficinas</span><span><i style="background:#22a85a"></i>Comedor</span><span><i style="background:#e0a100"></i>Bodega</span></div>' +
          '<p class="iv-muted rp-nota">⚠️ Indicador aproximado: un equipo puede cambiar de AP sin que la persona se mueva, o seguir conectado sin que esté presente. ' +
          '<b>No mide productividad.</b> Meraki conserva este detalle solo 31 días; para fechas anteriores se necesita la base de datos.</p></div>';

      function actualizarCmd() {
        var red = cont.querySelector('#rp-red').value.trim() || 'NOMBRE_RED';
        var mac = cont.querySelector('#rp-mac').value.trim() || 'aa:bb:cc:dd:ee:ff';
        var f = cont.querySelector('#rp-fecha').value || 'AAAA-MM-DD';
        cont.querySelector('#rp-cmd').textContent =
          'python meraki_analisis_usuario.py --red "' + red.replace(/"/g, '') + '" --mac "' + mac.replace(/"/g, '') + '" --fecha ' + f;
      }
      cont.querySelectorAll('#rp-red, #rp-mac, #rp-fecha').forEach(function (el) { el.addEventListener('input', actualizarCmd); });
      actualizarCmd();
      cont.querySelector('#rp-copiar').addEventListener('click', function (ev) {
        var txt = cont.querySelector('#rp-cmd').textContent;
        var b = ev.currentTarget;
        function listo() { b.textContent = '✔ Copiado'; setTimeout(function () { b.textContent = 'Copiar comando'; }, 1800); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(listo, function () {});
        }
      });
    });
  };

  /* ---------- Reporte mensual por cliente ---------- */
  V['rep-mensual'] = function (cont) {
    var dias = [], i, base = [210, 225, 240, 238, 190, 60, 45];
    for (i = 0; i < 30; i++) dias.push(base[i % 7] + ((i * 37) % 25));
    var max = Math.max.apply(null, dias);
    var horas = [5, 20, 120, 210, 235, 228, 190, 205, 230, 220, 160, 60];
    var maxH = Math.max.apply(null, horas);
    cont.innerHTML =
      encabezado('Reporte mensual por cliente', 'Resumen del servicio WiFi para enviar al cliente cada mes', '📊') +
      avisoBD('Para armar el mes completo (disponibilidad diaria, usuarios por día, horas pico) hay que guardar los datos ' +
        'todos los días. Con base de datos, este reporte se generaría solo y se podría enviar en PDF.') +
      '<div class="iv-card rp-reporte">' +
        '<div class="rp-rep-top"><div><h3>Interagua · Noviembre 2026 ' + sello() + '</h3>' +
        '<p class="iv-muted">Red WiFi administrada · 103 access points</p></div>' +
        '<button class="iv-btn" disabled>Descargar PDF</button></div>' +
        '<div class="iv-kpis">' +
          kpiSimple('Disponibilidad', '99.6 %', 'meta del contrato: 99 %', 'ok') +
          kpiSimple('Incidentes', '3', 'APs caídos en el mes', 'alerta') +
          kpiSimple('Usuarios promedio', '198', 'dispositivos por día') +
          kpiSimple('Consumo del mes', '4.8 TB', 'bajada + subida') +
        '</div>' +
        '<div class="iv-grid2">' +
          '<div><h4 class="rp-h4">Usuarios por día</h4><div class="rp-barras">' + dias.map(function (d, j) {
            return '<div title="Día ' + (j + 1) + ': ' + d + ' usuarios" style="height:' + (d / max * 100) + '%"></div>';
          }).join('') + '</div><div class="rp-eje-x"><span>1</span><span>15</span><span>30</span></div></div>' +
          '<div><h4 class="rp-h4">Horas pico (promedio)</h4><div class="rp-barras rp-barras-h">' + horas.map(function (h, j) {
            return '<div title="' + (7 + j) + ':00 · ' + h + ' usuarios" style="height:' + (h / maxH * 100) + '%"></div>';
          }).join('') + '</div><div class="rp-eje-x"><span>07h</span><span>12h</span><span>18h</span></div></div>' +
        '</div>' +
        '<h4 class="rp-h4">Incidentes del mes</h4><div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr>' +
          '<th>Fecha</th><th>AP</th><th>Duración</th><th>Causa</th><th>Ticket</th></tr></thead><tbody>' +
          '<tr><td>04/11</td><td>AP-PISO2-01</td><td>2 h 10 min</td><td>Corte de energía en el piso</td><td>TCK-0912</td></tr>' +
          '<tr><td>15/11</td><td>AP-BODEGA</td><td>45 min</td><td>Puerto PoE del switch</td><td>TCK-0950</td></tr>' +
          '<tr><td>27/11</td><td>AP-LOBBY</td><td>20 min</td><td>Reinicio por actualización</td><td>TCK-0988</td></tr>' +
        '</tbody></table></div></div>';
  };

  /* ---------- Uso por zonas ---------- */
  V['rep-zonas'] = function (cont) {
    var zonas = ['Recepción', 'Oficinas P2', 'Gerencia P3', 'Comedor', 'Bodega', 'Sala de reuniones'];
    var horas = ['08h', '09h', '10h', '11h', '12h', '13h', '14h', '15h', '16h', '17h'];
    var val = function (z, h) {
      if (z === 3) return h === 4 || h === 5 ? 95 : 15;
      if (z === 5) return h === 2 || h === 7 ? 80 : 20;
      return 30 + ((z * 13 + h * 7) % 45);
    };
    cont.innerHTML =
      encabezado('Uso por zonas', 'Qué áreas se llenan y a qué hora: sin seguir a ninguna persona', '🗺️') +
      avisoBD('Se necesita guardar cuántos usuarios tiene cada AP a lo largo del día. Cada AP se agrupa en una zona (Recepción, Comedor…).') +
      '<div class="rp-tip">✅ <b>Ventaja:</b> muestra el uso de los espacios y la carga de la red <b>sin identificar personas</b>; es mucho menos delicado que el análisis individual. ' +
        'Sirve para detectar APs saturados y decidir dónde reforzar cobertura.</div>' +
      '<div class="iv-card"><h3>Ocupación por zona y hora ' + sello() + '</h3><div class="iv-tabla-wrap"><table class="rp-calor"><thead><tr><th></th>' +
        horas.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
        zonas.map(function (z, zi) {
          return '<tr><th>' + esc(z) + '</th>' + horas.map(function (h, hi) {
            var v = val(zi, hi);
            return '<td style="background:rgba(43,90,133,' + (0.08 + v / 100 * 0.85).toFixed(2) + ');color:' + (v > 55 ? '#fff' : '#17344f') + '">' + v + '%</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="iv-muted rp-nota">En el ejemplo: el <b>Comedor</b> se satura de 12h a 13h y la <b>Sala de reuniones</b> a las 10h y 15h.</p></div>';
  };

  /* ---------- Diagnóstico rápido para L1 ---------- */
  V['rep-diagnostico'] = function (cont) {
    cont.innerHTML =
      encabezado('Diagnóstico rápido', 'Cuando un usuario reporta "se me cae el internet": revisar su conexión con la MAC', '🩺') +
      '<div class="rp-aviso rp-aviso-idea"><div class="rp-aviso-ico">💡</div><div><strong>Idea en diseño</strong>' +
        '<p>Para los últimos días se puede consultar directo a Meraki (sin base de datos). Requiere conectar la página con un servicio seguro que guarde la API key.</p></div></div>' +
      '<div class="iv-card"><h3>Buscar usuario</h3><div class="iv-filtros"><input disabled placeholder="MAC del usuario"><select disabled><option>Últimas 24 horas</option></select>' +
        '<button class="iv-btn" disabled>Diagnosticar</button></div></div>' +
      '<div class="iv-card"><h3>Resultado ' + sello() + '</h3>' +
        '<div class="rp-diag"><div class="rp-diag-item rp-ok">✅ <b>El AP funciona bien</b><span>AP-PISO2-OFICINAS en línea, 32 usuarios</span></div>' +
        '<div class="rp-diag-item rp-alerta">⚠️ <b>Señal débil</b><span>El equipo se conecta con señal baja (−78 dBm). Posible zona sin buena cobertura.</span></div>' +
        '<div class="rp-diag-item rp-alerta">⚠️ <b>5 desconexiones hoy</b><span>Motivo principal: "Client association expired" (el equipo deja de responder: ahorro de energía).</span></div>' +
        '<div class="rp-diag-item rp-info">💬 <b>Sugerencia para L1</b><span>Pedir al usuario desactivar el ahorro de energía del WiFi y acercarse al AP. Si sigue, escalar al equipo WiFi.</span></div></div>' +
        '<p class="iv-muted rp-nota">Esta consulta también trata datos personales; si se implementa, debe registrar quién la hizo y por qué ticket.</p></div>';
  };

  /* ---------- Hoja de ruta ---------- */
  var RUTA = [
    { estado: 'hecho', titulo: 'Hecho', items: [
      ['Menú lateral con submenús', 'Secciones General, Administrativo, Operativo, Infraestructura'],
      ['Infraestructura con datos de ejemplo', 'Vista general, por marca, por cliente, APs caídos, accesos y checklist'],
      ['Meraki en vivo', 'Script de solo lectura; se actualiza cada 5 min; 361 APs reales'],
      ['Meraki unificado', 'Las organizaciones reales entran en vista general, por cliente y APs caídos'],
      ['Clientes (dispositivos conectados)', 'Misma pantalla que Puntos de Acceso con los dispositivos finales de Meraki: IP, MAC, hostname, AP, SSID, VLAN, consumo'],
      ['Ficha del AP', 'Clic en un AP: datos, radios, SSID con VLAN, usuarios y conexión al switch (puerto, PoE, VLAN, errores)'],
      ['APs detectados por switch', 'APs de otras marcas (ej. Cisco 107) vistos por CDP/LLDP en los switches Meraki'],
      ['Controladoras', 'Tabla de cajas con nombre editable, recargar, IPs, licencias y ficha de detalle; inventario en controladoras.local.js'],
      ['Puntos de Acceso', 'Una sola pantalla para todas las controladoras: busca por login, MAC, IP, serial, grupo, modelo, versión o estado; árbol por grupo y exportar'],
      ['Datos reales protegidos', 'meraki-datos.local.js excluido de Git; la API key nunca va en archivos']
    ] },
    { estado: 'pruebas', titulo: 'En pruebas', items: [
      ['Análisis de patrón de conexión', 'Script meraki_analisis_usuario.py con aviso LOPDP, autorización y registro. Probar primero con un celular propio.']
    ] },
    { estado: 'bd', titulo: 'Pendiente · requiere base de datos', items: [
      ['Usuarios por día', 'Cuántos se conectaron, MAC, AP y su serie, consumo en MB, tiempo conectado, desconexiones'],
      ['Historial mayor a 31 días', 'Meraki solo guarda 31 días: hay que guardar los datos a diario'],
      ['Reporte mensual por cliente', 'Disponibilidad, incidentes, usuarios por día, horas pico; descargar en PDF'],
      ['Uso por zonas', 'Ocupación por área y hora, sin identificar personas'],
      ['Registro de accesos en la página', 'Quién consultó datos personales, cuándo y con qué autorización']
    ] },
    { estado: 'pend', titulo: 'Pendiente', items: [
      ['Inventario real', 'Reemplazar los datos de ejemplo de infra-datos.js (Huawei, Ruckus, Cisco…)'],
      ['Grandstream en vivo', 'Activar "API Developer Mode" en GWN Cloud (APP ID y Secret Key)'],
      ['Ruckus SmartZone en vivo', 'Necesita el colector dentro de la red'],
      ['Huawei, Cisco 9800, TP-Link Omada, Ruckus One', 'Una por una, con el colector'],
      ['Aruba Instant On', 'Confirmar si existe API pública'],
      ['Meraki: clientes por AP, señal, canal y motivo de alertas', 'Columnas marcadas como pendientes en el script'],
      ['Ocultar organizaciones sin APs', 'Ej. Adelca-servicio-gestionado'],
      ['Reiniciar AP desde la página', 'Primera función de gestión: con confirmación, permisos y registro. Aprobar con jefatura.'],
      ['Controladoras en vivo (colector)', 'Ping, principal/backup, balanceo, alarmas de ventiladores y fuentes, CPU, memoria, último reinicio'],
      ['Diagnóstico rápido para L1', 'Buscar por MAC y ver desconexiones, señal y motivo'],
      ['Alertas de APs caídos', 'Por Telegram: coordinar con Ricardo (es su módulo)'],
      ['Exportar a Excel o PDF', 'Desde las tablas'],
      ['Vista para celular', '']
    ] },
    { estado: 'req', titulo: 'Requisitos para avanzar', items: [
      ['Base de datos', 'Supabase u otra. Crear tablas requiere autorización de Ricardo.'],
      ['Equipo siempre encendido', 'Para el colector: hoy corre en la laptop de JL'],
      ['Guardar la API key de forma segura', 'Nunca en el repositorio (es público)'],
      ['Autorización legal', 'Jefatura + solicitud del cliente + trabajadores informados (LOPDP Ecuador)']
    ] }
  ];

  V['proyecto-ruta'] = function (cont) {
    var cuenta = function (e) { var g = RUTA.filter(function (x) { return x.estado === e; })[0]; return g ? g.items.length : 0; };
    cont.innerHTML =
      encabezado('Hoja de ruta', 'Todo lo planificado para la sección de Infraestructura, para no olvidar nada', '🧭') +
      '<div class="iv-kpis">' +
        kpiSimple('Hecho', cuenta('hecho'), 'funcionando', 'ok') +
        kpiSimple('En pruebas', cuenta('pruebas'), 'por validar') +
        kpiSimple('Requiere base de datos', cuenta('bd'), 'pantallas de ejemplo listas', 'alerta') +
        kpiSimple('Pendientes', cuenta('pend'), 'siguientes pasos') +
      '</div>' +
      RUTA.map(function (g) {
        return '<div class="iv-card rp-ruta rp-ruta-' + g.estado + '"><h3>' + esc(g.titulo) + ' <small class="iv-muted">(' + g.items.length + ')</small></h3><ul>' +
          g.items.map(function (it) {
            return '<li><b>' + esc(it[0]) + '</b>' + (it[1] ? '<span>' + esc(it[1]) + '</span>' : '') + '</li>';
          }).join('') + '</ul></div>';
      }).join('');
  };
})();
