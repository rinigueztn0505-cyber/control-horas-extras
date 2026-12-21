/* ===== CONTROLADORAS (JL) =====
   Pantalla administrativa de las cajas: datos, alta disponibilidad,
   licencias, alarmas y salud de cada controladora.
   - Datos fijos: controladoras.local.js (no se sube a GitHub).
   - En vivo: Meraki (meraki-datos.local.js).
   - Ping, HA, alarmas y salud de las físicas: pendientes del colector.
   - Los nombres editados se guardan en este navegador.
*/
(function () {
  function gwnComoFuente(v, def) {
    var G = window[v || 'GWN_DATOS'];
    return { generadoEn: G.generadoEn, controladoras: [{ nombre: def || 'Grandstream', ip: G.ip || 'nube', error: G.error, respuestaMs: G.respuestaMs, aps: G.aps }] };
  }

  // Dirección web de la consola de cada controladora (si en el inventario se puso otra, manda esa)
  var CONSOLA_NUBE = { 'Ruckus One': 'https://ruckus.cloud', 'Grandstream': 'https://www.gwn.cloud', 'Aruba Instant On': 'https://portal.instant-on.hpe.com',
    'Aruba': 'https://common.cloud.hpe.com' };
  function consolaDe(f) {
    if (CONSOLA_NUBE[f.nombreOriginal] || CONSOLA_NUBE[f.nombre]) return CONSOLA_NUBE[f.nombreOriginal] || CONSOLA_NUBE[f.nombre];
    if (f.marca === 'Grandstream' || f.marca === 'Aruba') return CONSOLA_NUBE[f.marca];
    var ip = f.ipPrivada || f.ipPublica;
    if (!ip || ip === 'nube' || !/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return '';
    if (f.marca === 'Ruckus') return 'https://' + ip + ':8443';
    if (f.marca === 'Omada') return 'https://' + ip + ':8043';
    return 'https://' + ip;
  }
  // Aruba Central es UNA controladora: sus cuentas (Macromoda, Telconet SA, Experiencia-TN) se suman
  function arubaComoFuente() {
    var A = window.ARUBA_DATOS, cs = A.controladoras || [];
    var ms = cs.map(function (c) { return c.respuestaMs; }).filter(function (x) { return x != null; });
    var errores = cs.filter(function (c) { return c.error; });
    return { generadoEn: A.generadoEn, controladoras: [{
      nombre: 'Aruba Central', ip: 'nube', respuestaMs: ms.length ? Math.max.apply(null, ms) : null,
      error: cs.length && errores.length === cs.length ? errores[0].error : null,
      avisos: errores.length && errores.length < cs.length ? errores.map(function (c) { return c.nombre + ': ' + c.error; }) : [],
      aps: A.aps || []
    }] };
  }

  var V = (window.SB_VISTAS = window.SB_VISTAS || {});

  var COLS = [
    { k: 'nombre', t: 'Nombre' }, { k: 'estado', t: 'Estado' }, { k: 'ipPrivada', t: 'IP privada' },
    { k: 'ipPublica', t: 'IP pública' }, { k: 'ha', t: 'HA' }, { k: 'ping', t: 'Ping' }, { k: 'aps', t: 'APs' },
    { k: 'licencias', t: 'Licencias' }, { k: 'alarmas', t: 'Alarmas' }, { k: 'modelo', t: 'Modelo' },
    { k: 'tipo', t: 'Tipo' }, { k: 'mac', t: 'MAC' }, { k: 'serie', t: 'Serie' }, { k: 'firmware', t: 'Firmware' }
  ];
  // Las alarmas se ven en la ficha de abajo (en la tabla eran demasiada información); se pueden volver a activar con el engrane
  var DEFECTO = ['nombre', 'estado', 'ipPrivada', 'ipPublica', 'ha', 'ping', 'aps', 'licencias'];

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  var FMT_NUM = new Intl.NumberFormat('es-EC');
  function num(n) { return FMT_NUM.format(Number(n || 0)); }
  function leer(clave, porDefecto) {
    try { var v = JSON.parse(localStorage.getItem(clave) || 'null'); return v == null ? porDefecto : v; } catch (e) { return porDefecto; }
  }
  function guardar(clave, v) { try { localStorage.setItem(clave, JSON.stringify(v)); } catch (e) {} }
  function guion(v) { return v === '' || v == null ? '<span class="iv-muted">—</span>' : esc(v); }
  // Punto junto al nombre: verde operativa, gris sin conectar (aún no integrada), rojo conectada que dejó de responder
  var TXT_PUNTO = { enlinea: 'Operativa', lento: 'Operativa (responde lento)', sinrespuesta: 'Dejó de responder', sinconectar: 'Sin conectar (aún no integrada)' };
  function colorEstado(f) {
    return f.estado === 'sinrespuesta' ? '#d64545' : (f.estado === 'enlinea' || f.estado === 'lento') ? '#22a85a' : '#b8c0ca';
  }
  function color(m) { return window.AP_COLOR ? window.AP_COLOR(m) : '#5b7a99'; }

  var alias = leer('ctrl-alias', {});
  var cfg = leer('ctrl-config', { cols: DEFECTO.slice() });
  if (!cfg.v2) { cfg.cols = (cfg.cols || DEFECTO.slice()).filter(function (k) { return k !== 'alarmas'; }); cfg.v2 = 1; guardar('ctrl-config', cfg); }
  var S = { q: '', sel: null, editando: null };

  /* ---------- Armar la lista de controladoras ---------- */
  function lista() {
    var inv = {};
    (window.CONTROLADORAS_INVENTARIO || []).forEach(function (x) { inv[x.id] = x; });
    var aps = window.AP_DATOS ? window.AP_DATOS() : [];
    var M = window.MERAKI_DATOS;
    var edadMin = M && M.generadoEn ? (Date.now() - new Date(String(M.generadoEn).replace(' ', 'T'))) / 60000 : null;
    var filas = [];

    function agregar(marca, nombre) {
      var id = marca + '|' + nombre, d = inv[id] || {};
      var susAps = aps.filter(function (a) { return a.marca === marca && a.controladora === nombre; });
      var f = {
        id: id, marca: marca, nombreOriginal: nombre, nombre: alias[id] || nombre,
        modelo: d.modelo || '', tipo: d.tipo || '', ipPrivada: d.ipPrivada || '', ipPublica: d.ipPublica || '',
        mac: d.mac || '', serie: d.serie || '', firmware: d.firmware || '', consola: d.consola || '',
        haPar: d.haPar || '', notas: d.notas || '',
        licTotal: d.licenciasTotal === '' || d.licenciasTotal == null ? null : Number(d.licenciasTotal),
        licVence: d.licenciasVence || '',
        apsTotal: susAps.length || null,
        apsOn: susAps.filter(function (a) { return a.estado !== 'offline'; }).length,
        apsOff: susAps.filter(function (a) { return a.estado === 'offline'; }).length,
        vivo: false, estado: 'sinconectar', alarmas: []
      };
      var Z = window.SZ_DATOS;
      if (Z && marca === 'Ruckus' && nombre === (Z.controladora || 'SZ 2')) {
        var edadZ = (Date.now() - new Date(String(Z.generadoEn).replace(' ', 'T'))) / 60000;
        f.vivo = true;
        f.respuestaMs = Z.servicio ? Z.servicio.respuestaMs : null;
        f.estado = edadZ > 15 ? 'sinrespuesta' : (f.respuestaMs > 15000 ? 'lento' : 'enlinea');
        if (f.estado === 'sinrespuesta') f.alarmas.push({ tono: 'error', txt: 'Sin datos de la SZ hace ' + Math.round(edadZ) + ' min' });
        var n0 = (Z.nodos || [])[0];
        if (n0) {
          f.modelo = f.modelo || n0.modelo || ''; f.serie = f.serie || n0.serie || ''; f.firmware = f.firmware || n0.version || '';
          f.ipPrivada = f.ipPrivada || n0.ip || ''; f.mac = f.mac || n0.mac || '';
        }
        f.nodos = Z.nodos || [];
        f.cluster = Z.cluster || null;
        var licAp = (Z.licencias || []).filter(function (l) { return /ap/i.test(String(l.tipo || '')); })[0];
        if (licAp && licAp.total != null) {
          f.licTotal = Number(licAp.total);
          f.licUsadas = licAp.usadas != null ? Number(licAp.usadas) : f.apsTotal;
          f.licLibres = f.licTotal - (f.licUsadas || 0);
          if (f.licLibres < 0) f.alarmas.push({ tono: 'error', txt: 'Faltan ' + (-f.licLibres) + ' licencias' });
          else if (f.licTotal && f.licLibres / f.licTotal < 0.05) f.alarmas.push({ tono: 'alerta', txt: 'Quedan pocas licencias (' + f.licLibres + ')' });
        }
        var cs = f.cluster && (f.cluster.clusterState || f.cluster.state);
        if (cs && !/service|normal|ok/i.test(cs)) f.alarmas.push({ tono: 'error', txt: 'Cluster: ' + cs });
      }
      var R1 = window.R1_DATOS;
      var FUENTE = marca === 'Huawei' ? window.HW_DATOS : marca === 'Cisco' ? window.CISCO_DATOS
        : marca === 'Ruckus' && nombre === 'Ruckus One' && R1 ? { generadoEn: R1.generadoEn, controladoras: [{ nombre: 'Ruckus One', ip: 'nube', error: R1.error, respuestaMs: R1.respuestaMs, aps: R1.aps }] }
        : marca === 'Grandstream' && window.GWN_DATOS ? gwnComoFuente() : marca === 'Omada' && window.OMADA_DATOS ? gwnComoFuente('OMADA_DATOS', 'Omada TP-Link') : marca === 'Aruba' && window.ARUBA_DATOS ? arubaComoFuente() : null;
      var HC = FUENTE && (FUENTE.controladoras || []).filter(function (c) { return c.nombre === nombre; })[0];
      if (HC) {
        var edadH = (Date.now() - new Date(String(FUENTE.generadoEn).replace(' ', 'T'))) / 60000;
        f.vivo = true;
        f.respuestaMs = HC.respuestaMs;
        f.ipPrivada = f.ipPrivada || HC.ip || '';
        f.estado = HC.error && !(HC.aps || []).length ? 'sinrespuesta' : edadH > 15 ? 'sinrespuesta' : (f.respuestaMs > 15000 ? 'lento' : 'enlinea');
        (HC.avisos || []).forEach(function (t) { f.alarmas.push({ tono: 'alerta', txt: t }); });
        if (HC.error) f.alarmas.push({ tono: 'error', txt: HC.error });
        else if (edadH > 15) f.alarmas.push({ tono: 'error', txt: 'Sin datos de la controladora hace ' + Math.round(edadH) + ' min' });
        var poe = (HC.aps || []).filter(function (a) { return a.motivo === 'Energía PoE insuficiente'; }).length;
        if (poe) f.alarmas.push({ tono: 'alerta', txt: poe + ' APs con PoE insuficiente' });
        if (HC.ip === 'nube') f.esNube = true;
        var K = HC.caja;
        if (K) {
          f.modelo = f.modelo || K.modelo || ''; f.firmware = K.version || f.firmware; f.serie = K.serie || f.serie;
          f.uptimeSeg = K.uptimeSeg; f.cpu = K.cpu; f.mem = K.memoria; f.ha = K.ha; f.hostname = K.hostname;
          f.alarmasAps = K.alarmasAps || [];
          if (K.licencias && K.licencias.total) {
            f.licTotal = K.licencias.total; f.licUsadas = K.licencias.usadas; f.licLibres = f.licTotal - f.licUsadas;
            if (f.licLibres < 0) f.alarmas.push({ tono: 'error', txt: 'Faltan ' + (-f.licLibres) + ' licencias' });
            else if (f.licLibres / f.licTotal < 0.05) f.alarmas.push({ tono: 'alerta', txt: 'Quedan pocas licencias (' + f.licLibres + ')' });
          }
          f.alarmasAps.forEach(function (a) {
            f.alarmas.push({ tono: /critical|major/i.test(a.nivel) ? 'error' : 'alerta', txt: a.tipo + ': ' + a.cantidad + ' AP' + (a.cantidad === 1 ? '' : 's') });
          });
          (K.alarmas || []).forEach(function (a) {
            f.alarmas.push({ tono: /critical|major/i.test(a.nivel) ? 'error' : 'alerta', txt: (a.fecha ? a.fecha.slice(5, 16) + ' · ' : '') + a.texto });
          });
          if (f.cpu != null && f.cpu >= 85) f.alarmas.push({ tono: 'alerta', txt: 'CPU alta: ' + f.cpu + ' %' });
          if (f.mem != null && f.mem >= 85) f.alarmas.push({ tono: 'alerta', txt: 'Memoria alta: ' + f.mem + ' %' });
        }
      }
      if (/^(Meraki|Grandstream|Aruba)$/.test(marca) || nombre === 'Ruckus One') f.esNube = true;
      if (marca === 'Meraki') {
        // Meraki es UNA controladora en la nube; sus organizaciones van dentro de la ficha
        var propia = window.MERAKI_ORG_PROPIA || 'RADIOENLACE';
        var merakiAps = aps.filter(function (a) { return a.marca === 'Meraki'; });
        f.tipo = 'Nube'; f.ipPublica = 'nube'; f.modelo = 'Cisco Meraki Dashboard';
        f.consola = f.consola || 'https://dashboard.meraki.com';
        f.apsTotal = merakiAps.length || null;
        f.apsOn = merakiAps.filter(function (a) { return a.estado !== 'offline'; }).length;
        f.apsOff = merakiAps.length - f.apsOn;
        f.apsPropios = merakiAps.filter(function (a) { return a.controladora === propia; }).length;
        f.propia = propia;
        if (M) {
          f.vivo = true;
          var srv = M.servicio || {};
          f.respuestaMs = srv.respuestaMs == null ? null : srv.respuestaMs;
          f.estado = edadMin == null || edadMin > 15 ? 'sinrespuesta' : (f.respuestaMs > 2000 ? 'lento' : 'enlinea');
          if (f.estado === 'sinrespuesta') f.alarmas.push({ tono: 'error', txt: 'Sin respuesta de Meraki hace ' + Math.round(edadMin || 0) + ' min' });
          if (f.estado === 'lento') f.alarmas.push({ tono: 'alerta', txt: 'Meraki responde lento (' + f.respuestaMs + ' ms)' });
          if (srv.omitidas) f.alarmas.push({ tono: 'alerta', txt: srv.omitidas + ' organización(es) no respondieron' });
          var orgP = (M.organizaciones || []).filter(function (o) { return o.nombre === propia; })[0];
          var L = orgP && orgP.licencias;
          if (L) {
            var mr = L.dispositivos && (L.dispositivos.MR || L.dispositivos.wireless);
            if (mr != null && f.licTotal == null) f.licTotal = Number(mr);
            if (L.vence && !f.licVence) f.licVence = L.vence;
            if (L.estado && L.estado !== 'OK') f.alarmas.push({ tono: 'alerta', txt: 'Licencias: ' + L.estado });
          }
          f.licUsadas = f.apsPropios;
          // Organizaciones: las que da la API + las que no tienen acceso por API (del inventario)
          var vistas = (M.organizaciones || []).map(function (o) {
            return { nombre: o.nombre, aps: o.aps.length, api: true, propia: o.nombre === propia };
          });
          (window.MERAKI_ORGS_SIN_API || []).forEach(function (n) {
            if (!vistas.some(function (o) { return o.nombre === n; })) vistas.push({ nombre: n, aps: null, api: false, propia: n === propia });
          });
          vistas.sort(function (a, b) { return (b.propia - a.propia) || a.nombre.localeCompare(b.nombre); });
          f.orgs = vistas;
        }
      }
      if (f.licTotal != null && f.marca === 'Meraki' && f.licUsadas != null) {
        f.licLibres = f.licTotal - f.licUsadas;
        if (f.licLibres < 0) f.alarmas.push({ tono: 'error', txt: 'Faltan ' + (-f.licLibres) + ' licencias' });
      } else if (f.licTotal != null && f.apsTotal != null && f.licLibres == null) {
        f.licUsadas = f.apsTotal;
        f.licLibres = f.licTotal - f.apsTotal;
        if (f.licLibres < 0) f.alarmas.push({ tono: 'error', txt: 'Faltan ' + (-f.licLibres) + ' licencias' });
      }
      if (f.licVence) {
        var dias = Math.round((new Date(f.licVence) - Date.now()) / 86400000);
        if (!isNaN(dias) && dias <= 60) f.alarmas.push({ tono: dias < 0 ? 'error' : 'alerta', txt: dias < 0 ? 'Licencias vencidas' : 'Licencias vencen en ' + dias + ' días' });
      }
      filas.push(f);
    }

    (window.AP_ESTRUCTURA || []).forEach(function (e) {
      var marca = e[0], nombres = e[1].slice();
      if (marca === 'Meraki') { agregar('Meraki', 'Meraki'); return; }
      // Controladoras Huawei leídas por SSH que no estén en la lista fija (por su nombre en huawei.local.json)
      var FU = marca === 'Huawei' ? window.HW_DATOS : marca === 'Cisco' ? window.CISCO_DATOS : marca === 'Grandstream' && window.GWN_DATOS ? gwnComoFuente() : marca === 'Omada' && window.OMADA_DATOS ? gwnComoFuente('OMADA_DATOS', 'Omada TP-Link') : marca === 'Aruba' && window.ARUBA_DATOS ? arubaComoFuente() : null;
      if (FU) (FU.controladoras || []).forEach(function (c) {
        if (nombres.indexOf(c.nombre) === -1) nombres.push(c.nombre);
      });
      nombres.forEach(function (n) { agregar(marca, n); });
    });
    filas.forEach(function (f) { if (!f.consola) f.consola = consolaDe(f); });
    return filas;
  }

  var ESTADOS = {
    enlinea: ['En línea', 'ok'], lento: ['Lento', 'alerta'], sinrespuesta: ['Sin respuesta', 'error'],
    viejo: ['Sin datos recientes', 'alerta'], sinping: ['Sin ping', 'error'], sinconectar: ['Sin conectar', 'gris']
  };
  function estadoHtml(f) {
    var e = ESTADOS[f.estado];
    return '<span class="iv-badge iv-' + e[1] + '">' + e[0] + '</span>';
  }
  function pendiente() { return '<span class="ct-pend" title="Se llenará con el colector">sin conectar</span>'; }

  function celda(k, f) {
    switch (k) {
      case 'nombre':
        if (S.editando === f.id) {
          return '<span class="ct-edit"><input id="ct-alias" value="' + esc(f.nombre) + '" maxlength="40">' +
            '<button type="button" class="ct-ok" data-guardar="' + esc(f.id) + '" title="Guardar">✔</button>' +
            '<button type="button" class="ct-no" data-cancelar="1" title="Cancelar">✖</button></span>';
        }
        return '<span class="ct-nom"><i style="background:' + colorEstado(f) + '" title="' + esc(TXT_PUNTO[f.estado] || 'Sin conectar') + '"></i><b>' + esc(f.nombre) + '</b>' +
          (f.nombre !== f.nombreOriginal ? '<small class="iv-muted"> (' + esc(f.marca === f.nombreOriginal ? f.marca : f.marca + ' ' + f.nombreOriginal) + ')</small>'
            : '<small class="iv-muted"> ' + esc(f.marca === f.nombreOriginal ? 'nube' : (window.AP_NOMBRE_MARCA ? window.AP_NOMBRE_MARCA(f.marca) : f.marca)) + '</small>') +
          (f.vivo ? ' <span class="iv-vivo">● en vivo</span>' : '') +
          '<button type="button" class="ct-lapiz" data-editar="' + esc(f.id) + '" title="Editar nombre">✏️</button></span>';
      case 'estado': return estadoHtml(f);
      case 'ha':
        if (f.cluster) return esc(textoCluster(f));
        if (f.ha) return '<span title="' + esc(f.ha.par ? 'Par: ' + f.ha.par : '') + '">' + esc([f.ha.rol, f.ha.estado].filter(Boolean).join(' · ') || '—') + '</span>';
        return f.tipo === 'Nube' || f.esNube ? '<span class="iv-muted">—</span>' : pendiente();
      case 'ping':
        if (f.respuestaMs != null) return '<span title="Tiempo de respuesta de la nube">' + num(f.respuestaMs) + ' ms</span>';
        return f.tipo === 'Nube' ? '<span class="iv-muted">—</span>' : pendiente();
      case 'aps':
        return f.apsTotal == null ? (f.vivo ? '0' : pendiente())
          : num(f.apsOn) + ' / ' + num(f.apsTotal) + (f.apsOff ? ' <span class="iv-rojo">▼' + f.apsOff + '</span>' : '');
      case 'licencias':
        if (f.licLibres != null) return '<span class="' + (f.licLibres < 0 ? 'iv-rojo' : '') + '">' + num(f.licLibres) + ' libres</span>';
        if (f.licTotal != null) return num(f.licTotal) + ' contratadas';
        return '<span class="iv-muted">—</span>';
      case 'alarmas':
        if (f.alarmas.length) return f.alarmas.map(function (a) { return '<span class="ct-al ct-al-' + a.tono + '">' + esc(a.txt) + '</span>'; }).join('');
        return f.vivo ? '<span class="iv-muted">Ninguna</span>' : pendiente();
      default: return guion(f[k]);
    }
  }

  function colsVisibles() {
    return cfg.cols.map(function (k) { return COLS.filter(function (c) { return c.k === k; })[0]; }).filter(Boolean);
  }

  function fichaMeraki(f) {
    var srv = { enlinea: ['ok', '● Funcionando normal'], lento: ['alerta', '● Responde lento'], sinrespuesta: ['error', '● Sin respuesta'] }[f.estado] || ['gris', '● Sin datos'];
    var pct = f.licTotal ? Math.min(100, Math.round((f.licUsadas || 0) / f.licTotal * 100)) : 0;
    var orgs = (f.orgs || []).map(function (o) {
      return '<tr><td>' + (o.propia ? '<b>' + esc(o.nombre) + '</b>' : esc(o.nombre)) + '</td>' +
        '<td>' + (o.propia ? '<span class="ct-tag ct-tag-propia">Propia</span>' : '<span class="ct-tag">Cliente</span>') + '</td>' +
        '<td>' + (o.aps == null ? '<span class="iv-muted">—</span>' : num(o.aps)) + '</td>' +
        '<td>' + (o.api ? '<span class="ct-ok-txt">API activa</span>' : '<span class="ct-warn-txt">Sin acceso por API</span>') + '</td></tr>';
    }).join('');
    return '<div class="iv-card ct-ficha">' +
      '<div class="ct-f-top"><span class="ct-f-ico">☁️</span><b class="ct-f-nom">' + esc(f.nombre) + '</b>' +
        '<button type="button" class="ct-lapiz" data-editar="' + esc(f.id) + '" title="Editar nombre">✏️</button>' +
        '<span class="iv-muted">Cisco Meraki Dashboard · nube · actualizado ' + horaDatos() + '</span><span class="ap-esp"></span>' +
        '<button type="button" class="iv-btn iv-btn-sec" data-recargar="1">⟳ Recargar</button>' +
        '<button type="button" class="iv-btn iv-btn-sec" data-veraps="Meraki|">📶 Ver sus APs</button>' +
        '<a class="iv-btn" href="' + esc(f.consola) + '" target="_blank" rel="noopener">Abrir Dashboard ↗</a></div>' +
      '<div class="ct-f-grid">' +
        '<div class="ct-f-caja ct-srv-' + srv[0] + '"><h4>Servicio en la nube</h4><div><b>' + srv[1] + '</b></div>' +
          '<div>Respuesta: ' + (f.respuestaMs == null ? '—' : num(f.respuestaMs) + ' ms') + '</div>' +
          '<div>Última consulta: ' + horaDatos() + '</div>' +
          '<div class="iv-muted ct-chico">Verde: normal · Amarillo: lento (más de 2 s) · Rojo: sin respuesta en 15 min</div></div>' +
        '<div class="ct-f-caja"><h4>Licencias · ' + esc(f.propia || '') + '</h4>' + (f.licTotal != null
          ? '<div>Usadas ' + num(f.licUsadas || 0) + ' de ' + num(f.licTotal) + '</div>' +
            '<div class="ct-barra"><span style="width:' + pct + '%;background:' + (pct >= 100 ? '#c0392b' : pct >= 85 ? '#e0a100' : '#22a85a') + '"></span></div>' +
            '<div class="iv-muted">' + (f.licLibres != null ? num(f.licLibres) + ' libres' : '') + (f.licVence ? ' · vence ' + esc(fechaCorta(f.licVence)) : '') + '</div>'
          : '<div class="iv-muted">Sin datos de licencias todavía (actualiza el script).</div>') + '</div>' +
        '<div class="ct-f-caja"><h4>APs</h4><div>Total: <b>' + num(f.apsTotal || 0) + '</b></div>' +
          '<div>Nuestros: ' + num(f.apsPropios || 0) + ' · De clientes: ' + num((f.apsTotal || 0) - (f.apsPropios || 0)) + '</div>' +
          '<div><span class="ct-ok-txt">' + num(f.apsOn || 0) + ' en línea</span> · <span class="iv-rojo">' + num(f.apsOff || 0) + ' caídos</span></div></div>' +
      '</div>' +
      '<div class="ct-f-borde ct-orgs"><h4>Organizaciones</h4><table class="iv-tabla"><thead><tr><th>Organización</th><th>Tipo</th><th>APs</th><th>Acceso</th></tr></thead><tbody>' +
        (orgs || '<tr><td colspan="4" class="iv-muted">Sin datos</td></tr>') + '</tbody></table></div>' +
      (f.alarmas.length ? '<div class="ct-f-borde ct-alarmas-m"><h4>Avisos del servicio</h4>' +
        f.alarmas.map(function (a) { return '<div class="ct-al-linea ct-al-' + a.tono + '">● ' + esc(a.txt) + '</div>'; }).join('') + '</div>' : '') +
      '</div>';
  }

  function fechaCorta(v) {
    var d = new Date(v);
    return isNaN(d) ? v : d.toLocaleDateString('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function ficha(f) {
    if (f && f.marca === 'Meraki') return fichaMeraki(f);
    if (!f) return '<div class="iv-card ct-ficha-vacia">👆 Haz clic en una controladora para ver su ficha.</div>';
    var pct = f.licTotal ? Math.min(100, Math.round((f.licUsadas || 0) / f.licTotal * 100)) : 0;
    var lic = f.licTotal != null && f.licUsadas == null
      ? '<div>Contratadas: ' + num(f.licTotal) + '</div><div>Usadas: ' + pendiente() + '</div>' +
        (f.licVence ? '<div class="iv-muted">Vence ' + esc(f.licVence) + '</div>' : '')
      : f.licTotal != null
      ? '<div>Usadas ' + num(f.licUsadas || 0) + ' de ' + num(f.licTotal) + '</div>' +
        '<div class="ct-barra"><span style="width:' + pct + '%;background:' + (pct >= 100 ? '#c0392b' : pct >= 85 ? '#e0a100' : '#22a85a') + '"></span></div>' +
        '<div class="iv-muted">' + (f.licLibres != null ? num(f.licLibres) + ' libres' : '') + (f.licVence ? ' · vence ' + esc(f.licVence) : '') + '</div>'
      : '<div class="iv-muted">Sin datos de licencias. Complétalas en controladoras.local.js.</div>';
    return '<div class="iv-card ct-ficha">' +
      '<div class="ct-f-top"><span class="ct-f-ico">🖥️</span><b class="ct-f-nom">' + esc(f.nombre) + '</b>' +
        '<button type="button" class="ct-lapiz" data-editar="' + esc(f.id) + '" title="Editar nombre">✏️</button>' +
        '<span class="iv-muted">' + esc([f.marca, f.modelo, f.tipo].filter(Boolean).join(' · ')) + ' · actualizado ' + horaDatos() + '</span>' +
        '<span class="ap-esp"></span>' +
        '<button type="button" class="iv-btn iv-btn-sec" data-recargar="1">⟳ Recargar</button>' +
        (f.apsTotal ? '<button type="button" class="iv-btn iv-btn-sec" data-veraps="' + esc(f.id) + '">📶 Ver sus APs</button>' : '') +
        (f.consola ? '<a class="iv-btn" href="' + esc(/^https?:/.test(f.consola) ? f.consola : 'https://' + f.consola) + '" target="_blank" rel="noopener" title="' + esc(f.consola) + '">🔗 Abrir consola ↗</a>' : '') +
      '</div>' +
      '<div class="ct-f-grid">' +
        '<div class="ct-f-caja"><h4>Datos de la caja</h4>' +
          (f.hostname ? '<div>Nombre: ' + esc(f.hostname) + '</div>' : '') +
          '<div>IP privada: ' + guion(f.ipPrivada) + '</div><div>IP pública: ' + guion(f.ipPublica) + '</div>' +
          '<div>MAC: ' + guion(f.mac) + '</div><div>Serie: ' + guion(f.serie) + '</div><div>Firmware: ' + guion(f.firmware) + '</div>' +
          '<div>Último reinicio: ' + (f.uptimeSeg != null ? esc(haceTiempo(f.uptimeSeg)) : f.nodos && f.nodos[0] && f.nodos[0].uptimeSeg != null ? esc(haceTiempo(f.nodos[0].uptimeSeg)) : (f.tipo === 'Nube' || f.esNube ? '<span class="iv-muted">—</span>' : pendiente())) + '</div></div>' +
        '<div class="ct-f-caja"><h4>Alta disponibilidad</h4>' +
          (f.tipo === 'Nube' ? '<div class="iv-muted">No aplica (nube)</div>'
            : f.esNube ? '<div class="iv-muted">No aplica (nube)</div>'
            : f.cluster
              ? '<div>Estado del cluster: <b>' + esc(textoCluster(f)) + '</b></div>' + (f.nodos || []).map(function (n) {
                  var rol = /princ|primar|master/i.test(n.nombre || '') ? 'Principal' : /resp|backup|secund/i.test(n.nombre || '') ? 'Respaldo' : '';
                  return '<div class="ct-nodo">' + (rol ? '<span class="ct-rol ct-rol-' + rol.toLowerCase() + '">' + rol + '</span> ' : '') +
                    esc(n.nombre || '—') + (n.ip ? ' (' + esc(n.ip) + ')' : '') +
                    (n.uptimeSeg != null ? ' · <span class="iv-muted">reinicio ' + esc(haceTiempo(n.uptimeSeg)) + '</span>' : '') + '</div>';
                }).join('') + (f.haPar ? '<div>Par: ' + guion(f.haPar) + '</div>' : '')
            : f.ha
              ? (f.ha.estado ? '<div>Estado: <b>' + esc(f.ha.estado) + '</b></div>' : '') +
                '<div class="ct-nodo">' + (f.ha.rol ? '<span class="ct-rol ct-rol-' + (f.ha.rol === 'Principal' ? 'principal' : 'respaldo') + '">' + esc(f.ha.rol) + '</span> ' : '') +
                  'Esta caja' + (f.ipPrivada ? ' (' + esc(f.ipPrivada) + ')' : '') + '</div>' +
                (f.ha.vip ? '<div class="iv-muted">IP virtual (VRRP): ' + esc(f.ha.vip) + (f.ha.interfaz ? ' · ' + esc(f.ha.interfaz) : '') + '</div>' : '') +
                (f.ha.par ? '<div class="ct-nodo"><span class="ct-rol ct-rol-' + (f.ha.rol === 'Principal' ? 'respaldo' : 'principal') + '">' +
                  (f.ha.rol === 'Principal' ? 'Respaldo' : f.ha.rol === 'Respaldo' ? 'Principal' : 'Par') + '</span> ' + esc(f.ha.par) + '</div>' : '')
              : '<div>Par: ' + guion(f.haPar) + '</div><div>Principal / backup activo: ' + pendiente() + '</div><div>Balanceo / sincronización: ' + pendiente() + '</div>') + '</div>' +
        '<div class="ct-f-caja"><h4>Licencias de AP</h4>' + lic + '</div>' +
      '</div>' +
      '<div class="ct-f-grid2">' +
        '<div class="ct-f-borde"><h4>Alarmas</h4>' + (f.alarmas.length
          ? f.alarmas.map(function (a) { return '<div class="ct-al-linea ct-al-' + a.tono + '">● ' + esc(a.txt) + '</div>'; }).join('')
          : (f.vivo ? '<div class="iv-muted">Sin alarmas</div>' : '<div class="iv-muted">Ventiladores, fuentes, temperatura y ping: se llenan con el colector.</div>')) + '</div>' +
        '<div class="ct-f-borde"><h4>Salud</h4>' + (f.tipo === 'Nube' ? '<div class="iv-muted">Administrada por el fabricante (nube)</div>'
          : f.respuestaMs != null ? '<div>Respuesta: ' + num(f.respuestaMs) + ' ms</div><div>CPU · Memoria: ' +
              (f.cpu != null || f.mem != null ? esc((f.cpu != null ? f.cpu + ' %' : '—') + ' · ' + (f.mem != null ? f.mem + ' %' : '—')) : pendiente()) + '</div>'
          : '<div>CPU · Memoria · Temperatura · Ping: ' + pendiente() + '</div>') +
          (f.notas ? '<div class="ct-notas">📝 ' + esc(f.notas) + '</div>' : '') + '</div>' +
      '</div>' + (f.esNube || f.tipo === 'Nube' ? '' : tarjetaUbicacion(f)) + '</div>';
  }

  // ---------------------------------------------------------------- Ubicación física (se guarda con acciones.py)
  var CAMPOS_UBIC = [['datacenter', 'Datacenter'], ['fila', 'Fila'], ['rack', 'Rack'], ['u', 'U'], ['nexus', 'Puerto Nexus']];
  function ubicaciones() {
    var u = window.UBICACIONES || {};
    var loc = leer('ctrl-ubic', {});
    Object.keys(loc).forEach(function (k) { if (!u[k]) u[k] = loc[k]; });
    return u;
  }
  function tarjetaUbicacion(f) {
    var u = ubicaciones()[f.id] || {}, editando = S.ubicEdit === f.id;
    var fila = function (caja, titulo) {
      var d = u[caja] || {};
      return '<tr><td>' + titulo + '</td>' + CAMPOS_UBIC.map(function (c) {
        if (!editando) return '<td>' + guion(d[c[0]]) + '</td>';
        if (c[0] === 'datacenter') return '<td><select data-ub="' + caja + '.datacenter"><option value=""></option>' +
          ['GYE', 'UIO'].map(function (o) { return '<option' + (d.datacenter === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></td>';
        return '<td><input data-ub="' + caja + '.' + c[0] + '" value="' + esc(d[c[0]] || '') + '" maxlength="60"></td>';
      }).join('') + '</tr>';
    };
    return '<div class="ct-f-borde ct-ubic"><div class="ct-ubic-top"><h4>Ubicación física</h4>' +
      (editando ? '<span><button type="button" class="iv-btn iv-btn-sec" data-ubic-cancelar="1">Cancelar</button> ' +
          '<button type="button" class="iv-btn" data-ubic-guardar="' + esc(f.id) + '">Guardar</button></span>'
        : '<button type="button" class="iv-btn iv-btn-sec" data-ubic-editar="' + esc(f.id) + '">✏️ Editar</button>') + '</div>' +
      '<table class="ct-ubic-t"><thead><tr><th>Caja</th>' + CAMPOS_UBIC.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead>' +
      '<tbody>' + fila('principal', 'Principal') + fila('respaldo', 'Respaldo') + '</tbody></table>' +
      (editando ? '<div class="ct-ubic-notas">Notas: <input data-ub="notas" value="' + esc(u.notas || '') + '" maxlength="300"></div>'
        : u.notas ? '<div class="iv-muted ct-ubic-notas">Notas: ' + esc(u.notas) + '</div>' : '') +
      (S.ubicMsg ? '<div class="ct-ubic-msg">' + esc(S.ubicMsg) + '</div>' : '') + '</div>';
  }
  function cargarScript(nombre, listo) {
    var s = document.createElement('script');
    s.src = nombre + '?t=' + Date.now();
    s.onload = s.onerror = function () { s.remove(); if (listo) listo(); };
    document.head.appendChild(s);
  }
  function guardarUbicacion(cont, id, listo) {
    var datos = { id: id, principal: {}, respaldo: {}, notas: '' };
    Array.prototype.forEach.call(cont.querySelectorAll('[data-ub]'), function (el) {
      var p = el.getAttribute('data-ub').split('.');
      if (p.length === 1) datos[p[0]] = el.value.trim(); else datos[p[0]][p[1]] = el.value.trim();
    });
    function soloLocal(motivo) {
      var loc = leer('ctrl-ubic', {}); loc[id] = datos; guardar('ctrl-ubic', loc);
      window.UBICACIONES = window.UBICACIONES || {}; window.UBICACIONES[id] = datos;
      listo('Guardado solo en este navegador (' + motivo + '). Abre acciones.py para guardarlo en el equipo.');
    }
    cargarScript('acciones.local.js', function () {
      var A = window.ACCIONES;
      if (!A || !A.url) return soloLocal('acciones.py no está abierto');
      datos.token = A.token;
      fetch(A.url + '/ubicacion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r.ok) return soloLocal(r.error || 'error');
          window.UBICACIONES = r.ubicaciones;
          var loc = leer('ctrl-ubic', {}); delete loc[id]; guardar('ctrl-ubic', loc);
          listo('');
        })
        .catch(function () { soloLocal('acciones.py no responde'); });
    });
  }

  function textoCluster(f) {
    var cs = f.cluster && (f.cluster.clusterState || f.cluster.state) || '';
    if (/in_service|service/i.test(cs)) return 'En servicio';
    return cs || '—';
  }
  function haceTiempo(seg) {
    var d = Math.floor(seg / 86400), h = Math.floor((seg % 86400) / 3600);
    return 'hace ' + (d ? d + ' día' + (d === 1 ? '' : 's') + ' ' : '') + h + ' h';
  }

  function horaDatos() {
    var M = window.MERAKI_DATOS;
    return M && M.generadoEn ? esc(String(M.generadoEn).slice(11, 16)) : '—';
  }

  function exportar(filas) {
    var cols = colsVisibles();
    var txt = function (k, f) {
      if (k === 'estado') return ESTADOS[f.estado][0];
      if (k === 'aps') return f.apsTotal == null ? '' : f.apsOn + ' / ' + f.apsTotal;
      if (k === 'licencias') return f.licLibres != null ? f.licLibres + ' libres' : (f.licTotal != null ? f.licTotal + ' contratadas' : '');
      if (k === 'alarmas') return f.alarmas.map(function (a) { return a.txt; }).join(' | ');
      if (k === 'ha' || k === 'ping') return '';
      return f[k] == null ? '' : f[k];
    };
    var lineas = [cols.map(function (c) { return c.t; }).join(';')].concat(filas.map(function (f) {
      return cols.map(function (c) { return '"' + String(txt(c.k, f)).replace(/"/g, '""') + '"'; }).join(';');
    }));
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'controladoras_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // Vuelve a leer los archivos de datos sin recargar la página
  function recargarDatos(listo) {
    var pendientes = ['meraki-datos.local.js', 'controladoras.local.js', 'sz-datos.local.js', 'hw-datos.local.js', 'cisco-datos.local.js', 'r1-datos.local.js', 'gwn-datos.local.js', 'omada-datos.local.js', 'aruba-datos.local.js'];
    var n = pendientes.length;
    pendientes.forEach(function (f) {
      var s = document.createElement('script');
      s.src = f + '?t=' + Date.now();
      s.onload = s.onerror = function () { s.remove(); if (--n === 0) listo(); };
      document.head.appendChild(s);
    });
  }

  /* ---------- Pantalla ---------- */
  V['ctrl-panel'] = function (cont) {
    cont.innerHTML =
      '<div class="iv-head"><h2>🖥️ Controladoras</h2><p>Estado y gestión de las controladoras · uso interno del equipo WiFi</p></div>' +
      '<div class="iv-card">' +
        '<div class="ap-panel-top"><span class="ap-panel-tit">Controladoras</span><span class="iv-muted" id="ct-hora"></span><span class="ap-esp"></span>' +
          '<input type="search" id="ct-q" class="ct-buscar" placeholder="Buscar nombre, IP, serie…">' +
          '<button type="button" class="iv-btn iv-btn-sec ct-recargar" data-recargar="1">⟳ Recargar todo</button>' +
          '<button type="button" class="ap-ico" id="ct-export" title="Exportar a Excel (CSV)">⬇</button>' +
          '<button type="button" class="ap-ico" id="ct-engrane" title="Elegir columnas">⚙️</button></div>' +
        '<div id="ct-aj"></div>' +
        '<div class="iv-tabla-wrap"><table class="iv-tabla ct-tabla"><thead><tr id="ct-cab"></tr></thead><tbody id="ct-filas"></tbody></table></div>' +
      '</div>' +
      '<div id="ct-ficha"></div>' +
      '<p class="iv-muted rp-nota">Los datos fijos (IP, MAC, serie, licencias) se completan en <code>controladoras.local.js</code>. ' +
        'Ping, alta disponibilidad, alarmas y salud de las controladoras físicas se llenarán cuando conectemos el colector.</p>';

    var $ = function (s) { return cont.querySelector(s); };
    var ajustes = false;
    $('#ct-q').value = S.q;

    function pintar() {
      var filas = lista();
      var q = S.q.toLowerCase().trim();
      var vis = q ? filas.filter(function (f) {
        return [f.nombre, f.nombreOriginal, f.marca, f.ipPrivada, f.ipPublica, f.mac, f.serie, f.modelo].join(' ').toLowerCase().indexOf(q) !== -1;
      }) : filas;
      var cols = colsVisibles();
      $('#ct-hora').textContent = '· actualizado ' + horaDatos();
      $('#ct-cab').innerHTML = cols.map(function (c) { return '<th>' + esc(c.t) + '</th>'; }).join('');
      $('#ct-filas').innerHTML = vis.length ? vis.map(function (f) {
        return '<tr data-sel="' + esc(f.id) + '" class="' + (S.sel === f.id ? 'ct-sel' : '') + (f.estado === 'sinconectar' ? ' ct-apag' : '') + '">' +
          cols.map(function (c) { return '<td>' + celda(c.k, f) + '</td>'; }).join('') + '</tr>';
      }).join('') : '<tr><td colspan="' + cols.length + '" class="ap-vacio">Sin resultados.</td></tr>';
      $('#ct-aj').innerHTML = ajustes ? '<div class="ap-ajustes"><div class="ap-aj-top"><b>⚙️ Columnas</b></div><div class="ap-aj-cols">' +
        COLS.map(function (c) {
          return '<label><input type="checkbox" value="' + c.k + '"' + (cfg.cols.indexOf(c.k) !== -1 ? ' checked' : '') + (c.k === 'nombre' ? ' disabled' : '') + '> ' + esc(c.t) + '</label>';
        }).join('') + '</div><div class="ap-aj-bot"><button type="button" class="iv-btn iv-btn-sec" id="ct-aj-reset">Restablecer</button>' +
        '<button type="button" class="iv-btn" id="ct-aj-ok">Aplicar</button></div></div>' : '';
      $('#ct-engrane').classList.toggle('activo', ajustes);
      $('#ct-ficha').innerHTML = ficha(filas.filter(function (f) { return f.id === S.sel; })[0]);
      var inp = $('#ct-alias');
      if (inp) { inp.focus(); inp.select(); }
      cont._filas = vis;
    }

    $('#ct-q').addEventListener('input', function (e) { S.q = e.target.value; pintar(); });
    $('#ct-export').addEventListener('click', function () { exportar(cont._filas || []); });
    $('#ct-engrane').addEventListener('click', function () { ajustes = !ajustes; pintar(); });

    cont.addEventListener('keydown', function (e) {
      if (e.target.id !== 'ct-alias') return;
      if (e.key === 'Enter') { e.preventDefault(); guardarAlias(S.editando, e.target.value); }
      if (e.key === 'Escape') { S.editando = null; pintar(); }
    });

    function guardarAlias(id, valor) {
      var v = String(valor || '').trim();
      var original = id.split('|').slice(1).join('|');
      if (!v || v === original) delete alias[id]; else alias[id] = v;
      guardar('ctrl-alias', alias);
      S.editando = null; pintar();
    }

    cont.addEventListener('click', function (e) {
      var t;
      if ((t = e.target.closest('[data-ubic-editar]'))) { S.ubicEdit = t.getAttribute('data-ubic-editar'); S.ubicMsg = ''; pintar(); return; }
      if (e.target.closest('[data-ubic-cancelar]')) { S.ubicEdit = null; S.ubicMsg = ''; pintar(); return; }
      if ((t = e.target.closest('[data-ubic-guardar]'))) {
        t.disabled = true; t.textContent = 'Guardando…';
        guardarUbicacion(cont, t.getAttribute('data-ubic-guardar'), function (msg) { S.ubicEdit = null; S.ubicMsg = msg; pintar(); });
        return;
      }
      if (e.target.closest('.ct-ubic input, .ct-ubic select')) return;
      if ((t = e.target.closest('[data-editar]'))) { S.editando = t.getAttribute('data-editar'); S.sel = S.editando; pintar(); return; }
      if ((t = e.target.closest('[data-guardar]'))) { guardarAlias(t.getAttribute('data-guardar'), ($('#ct-alias') || {}).value); return; }
      if (e.target.closest('[data-cancelar]')) { S.editando = null; pintar(); return; }
      if (e.target.closest('#ct-alias')) return;
      if ((t = e.target.closest('[data-recargar]'))) {
        t.disabled = true; t.textContent = '⟳ Recargando…';
        recargarDatos(function () { pintar(); });
        return;
      }
      if ((t = e.target.closest('[data-veraps]'))) {
        var p = t.getAttribute('data-veraps').split('|');
        // Las cuentas de Aruba van dentro de "Aruba Central" en el árbol de APs
        if (window.APS_IR) window.APS_IR(p[0], p.slice(1).join('|') || '');
        return;
      }
      if (e.target.id === 'ct-aj-reset') { cfg = { cols: DEFECTO.slice(), v2: 1 }; guardar('ctrl-config', cfg); ajustes = false; pintar(); return; }
      if (e.target.id === 'ct-aj-ok') {
        var marcadas = Array.prototype.map.call(cont.querySelectorAll('.ap-aj-cols input:checked'), function (i) { return i.value; });
        var nuevo = cfg.cols.filter(function (k) { return marcadas.indexOf(k) !== -1; });
        marcadas.forEach(function (k) { if (nuevo.indexOf(k) === -1) nuevo.push(k); });
        if (nuevo.indexOf('nombre') === -1) nuevo.unshift('nombre');
        cfg.cols = nuevo; guardar('ctrl-config', cfg); ajustes = false; pintar(); return;
      }
      if ((t = e.target.closest('tr[data-sel]')) && !e.target.closest('a, button, input')) {
        S.sel = S.sel === t.getAttribute('data-sel') ? null : t.getAttribute('data-sel');
        S.ubicEdit = null; S.ubicMsg = '';
        pintar();
        if (S.sel) { var fi = $('#ct-ficha'); if (fi && fi.scrollIntoView) fi.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      }
    });

    cont._ctPintar = pintar;
    pintar();
    cargarScript('ubicaciones.local.js', function () { if (!S.ubicEdit) pintar(); });
  };

  // Se refresca solo cuando llegan datos nuevos de Meraki
  window.addEventListener('meraki-actualizado', function () {
    var cont = document.querySelector('.sb-vista:not([hidden])');
    if (cont && cont._ctPintar && !S.editando && !S.ubicEdit) cont._ctPintar();
  });
})();
