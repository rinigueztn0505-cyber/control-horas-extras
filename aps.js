/* ===== PUNTOS DE ACCESO y CLIENTES (JL) =====
   Dos pantallas con el mismo diseño, al estilo de las controladoras:
   - Puntos de Acceso: los APs (meraki-datos.local.js).
   - Clientes: los dispositivos finales conectados (meraki-clientes.local.js).
   Ambas tienen árbol de controladoras, buscador por campo, ruedita para
   elegir columnas, columnas que se arrastran y exportar a Excel.
   Las controladoras sin datos aparecen como "sin conectar".
*/
(function () {
  var V = (window.SB_VISTAS = window.SB_VISTAS || {});

  /* ESTRUCTURA: marcas y sus controladoras, en el orden del árbol.
     Para agregar o renombrar una controladora, edita solo esta lista.
     Las de Meraki se toman solas de tus organizaciones reales. */
  var ESTRUCTURA = [
    ['Huawei', ['139', '129', '110', '111', 'safe', 'BSC', 'Piñas', 'Utmach', 'Arenillas', 'NCE']],
    ['Meraki', []],
    ['Ruckus', ['SZ 2', 'Ruckus One', 'Virtual']],
    ['Cisco', ['107', '133']],
    ['Aruba', ['Aruba Central', 'Aruba Instant On']],
    ['Grandstream', []],
    ['Omada', []],
    ['WLC de cliente', ['UG', 'Ecotec']]
  ];

  // Nombre que se muestra (la clave interna de la marca no cambia)
  var NOMBRE_MARCA = { 'Omada': 'Omada · TP-Link' };
  function nombreMarca(m) { return NOMBRE_MARCA[m] || m; }
  window.AP_NOMBRE_MARCA = nombreMarca;

  var COLOR_MARCA = {
    'Huawei': '#5b6b7c', 'Meraki': '#67b346', 'Ruckus': '#f28c00', 'Cisco': '#049fd9', 'Aruba': '#ff8300',
    'Grandstream': '#0072bc', 'Omada': '#2bb3a6', 'WLC de cliente': '#7f8c8d'
  };

  /* ---------- Utilidades ---------- */
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  var FMT_NUM = new Intl.NumberFormat('es-EC');
  function num(n) { return FMT_NUM.format(Number(n || 0)); }
  function soloHex(t) { return String(t || '').toLowerCase().replace(/[^0-9a-f]/g, ''); }
  function colorMarca(m) { return COLOR_MARCA[m] || '#5b7a99'; }
  function ipNum(ip) {
    var p = String(ip || '').split('.');
    return p.length === 4 ? ((+p[0] * 256 + +p[1]) * 256 + +p[2]) * 256 + +p[3] : -1;
  }
  // Formatear fechas es lento: se usa un solo formateador y se recuerdan las fechas ya formateadas
  var FMT_FECHA = new Intl.DateTimeFormat('es-EC', { dateStyle: 'short', timeStyle: 'short' }), FECHAS = {}, nFechas = 0;
  function fechaLocal(iso) {
    if (!iso) return '';
    var k = String(iso), r = FECHAS[k];
    if (r !== undefined) return r;
    var d = new Date(iso);
    r = isNaN(d) ? k : FMT_FECHA.format(d);
    if (++nFechas > 100000) { FECHAS = {}; nFechas = 0; }
    return (FECHAS[k] = r);
  }
  function tamano(kb) {
    if (kb == null) return '';
    var mb = kb / 1024;
    return mb >= 1024 ? (mb / 1024).toFixed(2) + ' GB' : mb >= 1 ? mb.toFixed(1) + ' MB' : Math.round(kb) + ' KB';
  }
  // Separa "login_aux/ubicación" (la ubicación es texto libre y opcional)
  function partesNombre(nombre) {
    var m = String(nombre || '').match(/^(.+?)_(\d+)\s*\/?\s*(.*)$/);
    if (!m) return { login: nombre || '', aux: '', ubic: '' };
    return { login: m[1], aux: m[2], ubic: m[3].replace(/_/g, ' ').trim() };
  }
  function nombreAP(nombre) {
    var p = partesNombre(nombre);
    return p.aux
      ? '<span class="ap-nom" title="' + esc(nombre) + '"><strong>' + esc(p.login) + '</strong><span class="ap-aux">_' + esc(p.aux) + '</span>' +
        (p.ubic ? ' <small class="ap-ubic">' + esc(p.ubic) + '</small>' : '') + '</span>'
      : '<span class="ap-nom" title="' + esc(nombre || '') + '"><strong>' + esc(nombre || '—') + '</strong></span>';
  }
  // Páginas numeradas de 10 en 10: ◀ 1 2 3 … 10 … 715 ▶ (clic directo en la página)
  function paginador(actual, total) {
    var ini = Math.floor(actual / 10) * 10, fin = Math.min(total, ini + 10), h = '';
    var b = function (n, txt, clase) {
      return '<button type="button" class="ap-pag-n' + (clase ? ' ' + clase : '') + '" data-pag-ir="' + n + '"' + (n === actual ? ' aria-current="page"' : '') + '>' + txt + '</button>';
    };
    h += '<button type="button" class="ap-pag-n" data-pag="-1"' + (actual === 0 ? ' disabled' : '') + ' title="Anterior">◀</button>';
    if (ini > 0) h += b(0, '1') + (ini > 1 ? b(ini - 1, '…', 'ap-pag-salto') : '');
    for (var n = ini; n < fin; n++) h += b(n, String(n + 1), n === actual ? 'ap-pag-act' : '');
    if (fin < total) h += (fin < total - 1 ? b(fin, '…', 'ap-pag-salto') : '') + b(total - 1, num(total));
    h += '<button type="button" class="ap-pag-n" data-pag="1"' + (actual >= total - 1 ? ' disabled' : '') + ' title="Siguiente">▶</button>';
    return '<div class="ap-pag-nums">' + h + '</div>';
  }
  function badge(def, e, motivo) {
    var x = def.estados[e] || { txt: e || '—', tono: 'gris' };
    return '<span class="iv-badge iv-' + x.tono + '"' + (e === 'alerting' ? ' title="' + esc(motivo || 'La controladora reporta una alarma') + '"' : '') + '>' + esc(x.txt) + '</span>' +
      (e === 'alerting' && motivo ? '<small class="ap-motivo">ⓘ ' + esc(motivo) + '</small>' : '');
  }
  // Motivo de la alarma (cuando la controladora lo dice)
  var MOTIVOS = { Airtime: 'Airtime alto', Latency: 'Latencia alta', Noise: 'Ruido alto', Retry: 'Reintentos altos',
    ConnectionFailure: 'Fallas de conexión', Capacity: 'Capacidad baja', OverallHealthStatus: 'Salud del AP', Client: 'Muchos usuarios' };
  function motivoRuckus(rf) {
    var vistos = {}, out = [];
    ((rf && rf.alertas) || []).forEach(function (k) {
      var banda = /24G/i.test(k) ? ' 2.4 GHz' : /5(0)?G/i.test(k) ? ' 5 GHz' : /6G/i.test(k) ? ' 6 GHz' : '';
      var base = Object.keys(MOTIVOS).filter(function (m) { return k.indexOf(m) === 0; })[0];
      var t = base ? MOTIVOS[base] + banda : k;
      if (!vistos[t]) { vistos[t] = 1; out.push(t); }
    });
    return out.join(' · ');
  }

  /* ---------- Fuentes de datos ---------- */
  /* ---------- Switches (LLDP/CDP) ---------- */
  function puertosSwitch() {
    var W = window.MERAKI_SWITCHES;
    return W && W.puertos ? W.puertos : null;
  }
  function nombreBase(n) { return String(n || '').split('/')[0].split('(')[0].trim().toLowerCase(); }
  // Busca en qué switch y puerto está un AP: primero por MAC, luego por nombre
  function buscarPuerto(ap) {
    var pts = puertosSwitch();
    if (!pts || !ap) return null;
    var mac = soloHex(ap.mac);
    if (mac.length === 12) {
      var porMac = pts.filter(function (p) { return soloHex(p.vecino && p.vecino.mac) === mac; })[0];
      if (porMac) return porMac;
    }
    var base = nombreBase(ap.nombre);
    if (!base) return null;
    return pts.filter(function (p) {
      var v = String(p.vecino && p.vecino.nombre || '').toLowerCase();
      return v === base || v.indexOf(' - ' + base) !== -1 || v.split(' - ').pop().split('/')[0].trim() === base;
    })[0] || null;
  }
  function pareceAP(v) {
    var txt = [v.capacidades, v.modelo, v.nombre].join(' ');
    return /wlan|access point/i.test(String(v.capacidades || '')) || /AIR-|C91\d\d|C92\d\d|CW9\d|\bAP\b|^AP[-_]/i.test(txt);
  }
  // APs de otras marcas (ej. Cisco) que solo vemos porque están conectados a un switch Meraki
  function apsDetectadosPorSwitch(conocidos) {
    var pts = puertosSwitch();
    if (!pts) return [];
    var macs = {}, nombres = {};
    conocidos.forEach(function (a) { macs[soloHex(a.mac)] = 1; nombres[nombreBase(a.nombre)] = 1; });
    return pts.filter(function (p) {
      var v = p.vecino || {};
      if (!pareceAP(v) || /meraki/i.test(String(v.modelo || '') + ' ' + String(v.nombre || ''))) return false;
      if (v.mac && macs[soloHex(v.mac)]) return false;
      return !nombres[nombreBase(v.nombre)];
    }).map(function (p) {
      var v = p.vecino;
      return {
        marca: /cisco|AIR-|C91|C92/i.test(String(v.modelo || '') + ' ' + v.protocolo) ? 'Cisco' : 'Otra marca',
        controladora: 'Detectados por switch', grupo: p.switch.red, vivo: true, porSwitch: true,
        nombre: v.nombre || 'AP sin nombre', ubic: '', mac: v.mac || '', ip: v.ip || '',
        modelo: String(v.modelo || '').replace(/^cisco\s+/i, ''), version: '', serial: 'sw:' + (soloHex(v.mac) || v.nombre),
        estado: p.estado === 'Connected' ? 'online' : 'offline', clientes: null, etiquetas: '',
        ultimo: '', ultimoOrden: ''
      };
    });
  }

  // Cuántos dispositivos conectados tiene cada AP (según Clientes)
  function usuariosPorAp() {
    var n = {}, C = window.MERAKI_CLIENTES;
    if (!C || !C.organizaciones) return null;
    C.organizaciones.forEach(function (o) {
      o.clientes.forEach(function (c) {
        if (c.apSerial && c.estado === 'online') n[c.apSerial] = (n[c.apSerial] || 0) + 1;
      });
    });
    return n;
  }

  /* Ruta del árbol debajo de la controladora.
     Meraki: [red] · Ruckus: [dominio, zona, grupo de AP] (como en la SmartZone). */
  var SEP = ' › ';
  function conRuta(o, partes) {
    o.ruta = partes.filter(function (x) { return x[1]; });
    o.rutaTxt = o.ruta.map(function (x) { return x[1]; }).join(SEP);
    return o;
  }
  function esDominioRaiz(d) { return !d || /^administration domain$/i.test(String(d).trim()); }
  // dominio puede ser un texto o la lista completa de dominios (padre › hijo) que entrega sz_estado.py
  function rutaRuckus(o, dominio, zona, grupoAp) {
    var doms = Array.isArray(dominio) ? dominio : [esDominioRaiz(dominio) ? '' : dominio];
    return conRuta(o, doms.map(function (d) { return ['D', d]; }).concat([['Z', zona || 'Staging Zone'], ['AG', grupoAp]]));
  }
  function domRuckus(x) { return Array.isArray(x.dominioRuta) ? x.dominioRuta : x.dominio; }

  /* Los datos se calculan una sola vez y se reutilizan hasta que llegue un archivo nuevo
     (con miles de APs y usuarios, recalcular en cada clic ponía lenta la página). */
  var FUENTES_AP = ['MERAKI_DATOS', 'MERAKI_CLIENTES', 'SZ_DATOS', 'HW_DATOS', 'CISCO_DATOS', 'R1_DATOS', 'R1_CLIENTES', 'GWN_DATOS', 'GWN_CLIENTES', 'OMADA_DATOS', 'OMADA_CLIENTES', 'ARUBA_DATOS', 'ARUBA_CLIENTES', 'MERAKI_SWITCHES', 'AP_HISTORIAL'];
  var FUENTES_CL = ['MERAKI_CLIENTES', 'SZ_CLIENTES', 'SZ_DATOS', 'HW_CLIENTES', 'HW_DATOS', 'CISCO_CLIENTES', 'CISCO_DATOS', 'R1_CLIENTES', 'R1_DATOS', 'GWN_CLIENTES', 'GWN_DATOS', 'OMADA_CLIENTES', 'OMADA_DATOS', 'ARUBA_CLIENTES', 'ARUBA_DATOS'];
  function memo(fuentes, calcular) {
    var antes = null, valor = null;
    return function () {
      var ahora = fuentes.map(function (f) { return window[f]; });
      if (!antes || ahora.some(function (x, i) { return x !== antes[i]; })) { valor = calcular(); antes = ahora; }
      return valor;
    };
  }
  var datosAps = memo(FUENTES_AP, calcularAps);
  var datosClientes = memo(FUENTES_CL, calcularClientes);
  // Usuarios agrupados por AP (para abrir el detalle sin recorrer los 20.000 cada vez)
  var clientesPorAp = memo(FUENTES_CL, function () {
    var m = {};
    datosClientes().forEach(function (c) {
      if (c.apSerial) (m['s:' + c.apSerial] = m['s:' + c.apSerial] || []).push(c);
      var mac = soloHex(c.apMac);
      if (mac.length === 12) (m['m:' + mac] = m['m:' + mac] || []).push(c);
    });
    return m;
  });
  // La serie interna (hw:…, rk:…, sw:…) es solo una clave: no se muestra
  function serieVisible(v) { return v && !/^(hw|rk|sw|gw|cs|r1|om|ar):/.test(String(v)) ? v : ''; }

  /* Historial propio (lo lleva acciones.py): hora de caída, última IP y APs que la controladora ya no muestra */
  var TAG_FANTASMA = { Huawei: 'AG', Cisco: 'ST' };
  function unirHistorial(lista) {
    var HI = window.AP_HISTORIAL;
    if (!HI || !HI.aps) return lista;
    var vistos = {}, bor = HI.borrados || {};
    lista.forEach(function (a) {
      var k = a.marca + '|' + a.serial, r = HI.aps[k];
      vistos[k] = 1;
      if (bor[k] && a.estado !== 'online' && a.estado !== 'alerting') { a._borrado = true; return; }
      if (!r) return;
      a.hist = r;
      if (a.estado === 'offline' || a.estado === 'dormant') {
        if (r.est === 'off' && r.val && r.desde) a.caidaDesde = r.desde;
        if (!a.ip && r.ip) { a.ip = r.ip; a.ipUltima = true; }
      } else if (a.uptimeSeg == null && r.est === 'on' && r.val && r.desde) {
        a.conectadoDesde = r.desde;
      }
    });
    lista = lista.filter(function (a) { return !a._borrado; });
    Object.keys(HI.aps).forEach(function (k) {
      var r = HI.aps[k];
      if (vistos[k] || !r.fantasma || !r.m || bor[k]) return;
      var g = r.g || 'Sin grupo', tag = TAG_FANTASMA[r.m] || (r.c === 'Ruckus One' ? 'V' : r.m === 'Ruckus' ? 'Z' : 'red');
      lista.push({
        marca: r.m, controladora: r.c || r.m, cuenta: r.cu || '', grupo: g, vivo: true, fantasma: true, r1: r.c === 'Ruckus One',
        _r: r.m === 'Aruba' ? [['cuenta', r.cu || 'Sin cuenta'], ['red', g]] : [[tag, g]],
        nombre: r.n || r.mac, ubic: partesNombre(r.n).ubic, mac: r.mac || '', ip: r.ip || '', ipUltima: !!r.ip, modelo: r.mo || '', version: '',
        serial: r.s, estado: 'offline', motivo: 'La controladora ya no lo muestra', clientes: null, etiquetas: '', hist: r,
        caidaDesde: r.val ? r.desde : null, ultimo: fechaLocal(r.visto), ultimoOrden: r.visto || ''
      });
    });
    return lista;
  }
  function fechaCorta(t) {
    var m = String(t || '').match(/^\d{4}-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    return m ? m[2] + '/' + m[1] + ' ' + m[3] + ':' + m[4] : '';
  }
  function segConectado(a) {
    if (a.uptimeSeg != null) return a.uptimeSeg;
    if (!a.conectadoDesde) return null;
    var t = new Date(String(a.conectadoDesde).replace(' ', 'T'));
    return isNaN(t) ? null : Math.max(0, (Date.now() - t) / 1000);
  }

  function calcularAps() {
    var lista = [];
    var M = window.MERAKI_DATOS;
    var usuarios = usuariosPorAp();
    if (M && M.organizaciones) {
      M.organizaciones.forEach(function (o) {
        o.aps.forEach(function (a) {
          var p = partesNombre(a.nombre);
          lista.push({
            marca: 'Meraki', controladora: o.nombre, grupo: a.red, vivo: true, _r: [['red', a.red]],
            nombre: a.nombre, ubic: p.ubic, mac: a.mac || '', ip: a.ip || '', modelo: a.modelo || '',
            version: a.version || '', serial: a.serial || '', estado: a.estado, motivo: a.motivo || '',
            clientes: usuarios ? (usuarios[a.serial] || 0) : null, etiquetas: (a.etiquetas || []).join(', '),
            ultimo: fechaLocal(a.ultimoReporte), ultimoOrden: a.ultimoReporte || ''
          });
        });
      });
    }
    var H = window.HW_DATOS;
    if (H && H.controladoras) {
      H.controladoras.forEach(function (c) {
        var ocultas = {};
        (c.ocultas || []).forEach(function (sid) { ocultas[sid] = 1; });
        (c.aps || []).forEach(function (a) {
          var p = partesNombre(a.nombre);
          lista.push({
            marca: 'Huawei', controladora: c.nombre, grupo: a.grupo || 'Sin grupo', vivo: true, _r: [['AG', a.grupo || 'Sin grupo']], ocultas: ocultas,
            nombre: a.nombre, ubic: p.ubic, mac: a.mac || '', ip: a.ip || '', modelo: a.modelo || '',
            version: a.version ? a.version + (a.parche ? ' · ' + a.parche : '') : '',
            serial: a.serie || 'hw:' + c.nombre + ':' + soloHex(a.mac), hwId: a.id, estado: a.estado, motivo: a.motivo || '', wlans: a.wlans || null,
            clientes: a.clientes == null ? null : Number(a.clientes), etiquetas: '', uptimeSeg: a.uptimeSeg,
            ultimo: fechaLocal(H.generadoEn), ultimoOrden: H.generadoEn || ''
          });
        });
      });
    }
    // Grandstream (GDMS) y Omada (TP-Link) entregan el mismo formato: APs por red/sitio
    [['GWN_DATOS', 'GWN_CLIENTES', 'Grandstream', 'Grandstream', 'gw'], ['OMADA_DATOS', 'OMADA_CLIENTES', 'Omada', 'Omada TP-Link', 'om'], ['ARUBA_DATOS', 'ARUBA_CLIENTES', 'Aruba', 'Aruba Central', 'ar']].forEach(function (nb) {
      var GW = window[nb[0]];
      if (!GW || !GW.aps) return;
      var gwPorAp = {}, gwPorNom = {};
      ((window[nb[1]] && window[nb[1]].clientes) || []).forEach(function (c) { var k = soloHex(c.apMac); if (k) gwPorAp[k] = (gwPorAp[k] || 0) + 1; else if (c.ap) gwPorNom[c.ap] = (gwPorNom[c.ap] || 0) + 1; });
      GW.aps.forEach(function (a) {
        var p = partesNombre(a.nombre || '');
        lista.push({
          marca: nb[2], controladora: nb[3], grupo: a.red || 'Sin red', vivo: true,
          cuenta: nb[2] === 'Aruba' ? a.ctrl || '' : '',
          _r: nb[2] === 'Aruba' ? [['cuenta', a.ctrl || 'Sin cuenta'], ['red', a.red || 'Sin grupo']] : [['red', a.red || 'Sin red']], nombre: a.nombre || a.mac, ubic: p.ubic || a.notas || '', mac: a.mac || '', ip: a.ip || '',
          gps: a.gps || null, gwn: a, wlans: a.wlans || null,
          modelo: a.modelo || '', version: a.version || '', serial: a.serie || nb[4] + ':' + soloHex(a.mac), estado: a.estado, motivo: a.motivo || '',
          clientes: a.clientes != null ? Number(a.clientes) : (gwPorAp[soloHex(a.mac)] || gwPorNom[a.nombre] || null), etiquetas: '', uptimeSeg: a.uptimeSeg,
          ultimo: fechaLocal(GW.generadoEn), ultimoOrden: GW.generadoEn || ''
        });
      });
    });
    var R1 = window.R1_DATOS;
    if (R1 && R1.aps) {
      var r1PorAp = {};
      ((window.R1_CLIENTES && window.R1_CLIENTES.clientes) || []).forEach(function (c) { var k = soloHex(c.apMac); if (k) r1PorAp[k] = (r1PorAp[k] || 0) + 1; });
      R1.aps.forEach(function (a) {
        var p = partesNombre(a.nombre || '');
        lista.push({
          marca: 'Ruckus', controladora: 'Ruckus One', grupo: a.venue || 'Sin venue', vivo: true, r1: true,
          _r: [['V', a.venue || 'Sin venue'], ['AG', a.grupo]],
          nombre: a.nombre || a.serie, ubic: p.ubic || a.descripcion || '', mac: a.mac || '', ip: a.ip || '', modelo: a.modelo || '',
          version: a.version || '', serial: a.serie || 'r1:' + soloHex(a.mac), estado: a.estado, motivo: a.motivo || '',
          clientes: a.clientes != null ? a.clientes : (r1PorAp[soloHex(a.mac)] || (window.R1_CLIENTES ? 0 : null)), etiquetas: '',
          ultimo: fechaLocal(a.ultimo || R1.generadoEn), ultimoOrden: a.ultimo || R1.generadoEn || ''
        });
      });
    }
    var CD = window.CISCO_DATOS;
    if (CD && CD.controladoras) {
      var csCuenta = {};
      ((window.CISCO_CLIENTES && window.CISCO_CLIENTES.clientes) || []).forEach(function (cl) {
        if (cl.ap) { var k = (cl.controladora || '') + '|' + cl.ap; csCuenta[k] = (csCuenta[k] || 0) + 1; }
      });
      CD.controladoras.forEach(function (c) {
        (c.aps || []).forEach(function (a) {
          lista.push({
            marca: 'Cisco', controladora: c.nombre, grupo: a.grupo || 'Sin site tag', vivo: true, _r: [['ST', a.grupo || 'Sin site tag']],
            nombre: a.nombre, ubic: a.ubicacion || '', mac: a.mac || '', ip: a.ip || '', modelo: a.modelo || '', version: a.version || '',
            serial: a.serie || 'cs:' + c.nombre + ':' + soloHex(a.macRadio || a.mac), estado: a.estado, motivo: a.motivo || '',
            clientes: a.estado === 'offline' ? null : (csCuenta[c.nombre + '|' + a.nombre] || 0), etiquetas: '', uptimeSeg: a.uptimeSeg, cisco: a, wlans: a.wlans || null,
            ultimo: fechaLocal(a.visto || CD.generadoEn), ultimoOrden: a.visto || CD.generadoEn || ''
          });
        });
      });
    }
    var Z = window.SZ_DATOS;
    if (Z && Z.aps) {
      Z.aps.forEach(function (a) {
        var p = partesNombre(a.nombre);
        lista.push({
          marca: 'Ruckus', controladora: Z.controladora || 'SZ 2', grupo: a.zona || 'Sin zona', vivo: true,
          dominio: esDominioRaiz(a.dominio) ? '' : a.dominio, dominioRuta: a.dominioRuta, zona: a.zona || '', grupoAp: a.grupoAp || '', rf: a.rf || null,
          wlans: a.wlans || null, gps: a.gps || null,
          nombre: a.nombre || a.mac, ubic: p.ubic || a.ubicacion || '', mac: a.mac || '', ip: a.ip || '',
          modelo: a.modelo || '', version: a.version || '', serial: a.serial || ('rk:' + soloHex(a.mac)), estado: a.estado,
          clientes: a.clientes == null ? null : Number(a.clientes), etiquetas: '',
          ultimo: fechaLocal(a.ultimoReporte), ultimoOrden: a.ultimoReporte || ''
        });
      });
    }
    lista = unirHistorial(lista);
    lista = lista.concat(apsDetectadosPorSwitch(lista));
    lista.forEach(function (a) {
      if (a.estado === 'dormant') a.estado = 'offline';          // "sin uso" de Meraki también cuenta como caído
      if (a.marca === 'Ruckus' && a.rf && a.estado === 'alerting') a.motivo = motivoRuckus(a.rf);
      if (a.marca === 'Ruckus' && !a.porSwitch && !a.r1 && !a.fantasma) rutaRuckus(a, domRuckus(a), a.zona, a.grupoAp);
      else conRuta(a, a._r || [['red', a.grupo]]);
    });
    marcarRepetidos(lista);
    return lista;
  }

  // Un AP (misma MAC) no puede estar en dos controladoras a la vez: si aparece en dos (139 y 129, 139 y safe…)
  // es que lo migraron y no borraron el registro viejo. El registro caído es el viejo.
  function marcarRepetidos(lista) {
    var porMac = {};
    lista.forEach(function (a) {
      if (a.porSwitch) return;
      var m = soloHex(a.mac);
      if (m.length !== 12) return;
      (porMac[m] = porMac[m] || []).push(a);
    });
    Object.keys(porMac).forEach(function (m) {
      var g = porMac[m];
      if (g.length < 2) return;
      var ctrls = {};
      g.forEach(function (a) { ctrls[a.marca + '|' + (a.cuenta || a.controladora)] = 1; });
      if (Object.keys(ctrls).length < 2) return;               // repetido solo si son controladoras distintas
      var hayVivo = g.some(function (a) { return a.estado === 'online' || a.estado === 'alerting'; });
      g.forEach(function (a) {
        a.repetido = {
          viejo: hayVivo && a.estado === 'offline',            // el registro viejo: caído, con otra copia operativa
          otras: g.filter(function (b) { return b !== a; }).map(function (b) {
            return { ctrl: b.cuenta || b.controladora, marca: b.marca, estado: b.estado };
          })
        };
      });
    });
  }
  function tituloRepetido(a) {
    if (!a.repetido) return '';
    var ESTT = { online: 'En línea', alerting: 'En línea con alarma', offline: 'Caído' };
    var donde = a.repetido.otras.map(function (o) { return o.ctrl + ' (' + (ESTT[o.estado] || o.estado) + ')'; }).join(', ');
    return a.repetido.viejo ? 'Registro viejo: el mismo AP está operativo en ' + donde + '. Se puede borrar.'
      : 'El mismo AP (misma MAC) también está en: ' + donde;
  }
  window.AP_TITULO_REPETIDO = tituloRepetido;

  function calcularClientes() {
    var lista = [];
    [['GWN_DATOS', 'GWN_CLIENTES', 'Grandstream', 'Grandstream', 'gw'], ['OMADA_DATOS', 'OMADA_CLIENTES', 'Omada', 'Omada TP-Link', 'om'], ['ARUBA_DATOS', 'ARUBA_CLIENTES', 'Aruba', 'Aruba Central', 'ar']].forEach(function (nb) {
      var GWC = window[nb[1]], GWD = window[nb[0]];
      if (!GWC || !GWC.clientes) return;
      var apGw = {};
      ((GWD && GWD.aps) || []).forEach(function (a) { apGw[soloHex(a.mac)] = a; if (a.serie) apGw['s' + a.serie] = a; if (a.nombre) apGw['n' + a.nombre] = a; });
      GWC.clientes.forEach(function (c) {
        var suAp = apGw[soloHex(c.apMac)] || apGw['s' + c.apSerie] || (c.ap ? apGw['n' + c.ap] : null) || {};
        lista.push(conRuta({
          marca: nb[2], controladora: nb[3], grupo: c.red || 'Sin red', vivo: true,
          nombre: c.nombre || '', mac: c.mac || '', ip: c.ip || '', usuario: '', so: c.so || '', fabricante: '',
          ap: suAp.nombre || c.ap || '', apSerial: suAp.serie || (suAp.mac ? nb[4] + ':' + soloHex(suAp.mac) : ''), apMac: c.apMac || suAp.mac || '',
          ssid: c.ssid || '', vlan: c.vlan == null ? '' : String(c.vlan), kb: null, banda: c.banda || '',
          estado: 'online', senal: c.senal == null || c.senal === '' ? '' : (Number(c.senal) < 0 ? c.senal + ' dBm' : c.senal + ' dB'), canal: c.canal == null ? '' : String(c.canal) + (c.banda ? ' (' + c.banda + ')' : ''),
          desde: fechaLocal(c.desde), desdeOrden: c.desde || '', ultimo: '', ultimoOrden: ''
        }, nb[2] === 'Aruba' ? [['cuenta', c.ctrl || 'Sin cuenta'], ['red', c.red || 'Sin grupo']] : [['red', c.red || 'Sin red']]));
      });
    });
    var R1C = window.R1_CLIENTES, R1D = window.R1_DATOS;
    if (R1C && R1C.clientes) {
      var apR1 = {};
      ((R1D && R1D.aps) || []).forEach(function (a) { apR1[soloHex(a.mac)] = a; if (a.serie) apR1['s' + a.serie] = a; });
      R1C.clientes.forEach(function (c) {
        var suAp = apR1[soloHex(c.apMac)] || apR1['s' + c.apSerie] || {};
        lista.push(conRuta({
          marca: 'Ruckus', controladora: 'Ruckus One', grupo: suAp.venue || 'Sin venue', vivo: true,
          nombre: c.nombre || '', mac: c.mac || '', ip: c.ip || '', usuario: c.usuario || '', so: c.so || '', fabricante: '',
          ap: suAp.nombre || c.ap || '', apSerial: suAp.serie || (suAp.mac ? 'r1:' + soloHex(suAp.mac) : ''), apMac: c.apMac || '',
          ssid: c.ssid || '', vlan: c.vlan == null ? '' : String(c.vlan), kb: c.kb == null ? null : Number(c.kb),
          estado: 'online', senal: c.senal == null ? '' : c.senal + ' dBm', canal: c.canal == null ? '' : String(c.canal),
          desde: fechaLocal(c.desde), desdeOrden: c.desde || '', ultimo: '', ultimoOrden: ''
        }, [['V', suAp.venue || 'Sin venue'], ['AG', suAp.grupo]]));
      });
    }
    var CC = window.CISCO_CLIENTES, CDd = window.CISCO_DATOS;
    if (CC && CC.clientes) {
      var apCs = {};
      ((CDd && CDd.controladoras) || []).forEach(function (c) {
        (c.aps || []).forEach(function (a) { apCs[c.nombre + '|' + a.nombre] = { serial: a.serie || 'cs:' + c.nombre + ':' + soloHex(a.macRadio || a.mac), grupo: a.grupo, mac: a.mac }; });
      });
      CC.clientes.forEach(function (c) {
        var suAp = apCs[c.controladora + '|' + c.ap] || {};
        lista.push(conRuta({
          marca: 'Cisco', controladora: c.controladora, grupo: suAp.grupo || 'Sin site tag', vivo: true,
          nombre: '', mac: c.mac || '', ip: c.ip || '', usuario: c.usuario || '', so: '', fabricante: '',
          ap: c.ap || '', apSerial: suAp.serial || '', apMac: suAp.mac || '',
          ssid: c.ssid || '', vlan: c.vlan == null ? '' : String(c.vlan), kb: c.kb == null ? null : Number(c.kb),
          estado: c.estado || 'online', senal: c.senal == null ? '' : c.senal + ' dBm', canal: c.canal == null ? '' : String(c.canal) + (c.banda ? ' (' + c.banda + ')' : ''),
          desde: fechaLocal(c.desde), desdeOrden: c.desde || '', ultimo: '', ultimoOrden: ''
        }, [['ST', suAp.grupo || 'Sin site tag']]));
      });
    }
    var HC = window.HW_CLIENTES, HD = window.HW_DATOS;
    if (HC && HC.clientes) {
      var apHw = {};
      ((HD && HD.controladoras) || []).forEach(function (c) {
        (c.aps || []).forEach(function (a) { apHw[c.nombre + '|' + a.id] = { serial: a.serie || 'hw:' + c.nombre + ':' + soloHex(a.mac), grupo: a.grupo, mac: a.mac }; });
      });
      HC.clientes.forEach(function (c) {
        var suAp = apHw[c.controladora + '|' + c.apId] || {};
        lista.push(conRuta({
          marca: 'Huawei', controladora: c.controladora, grupo: suAp.grupo || 'Sin grupo', vivo: true,
          nombre: '', mac: c.mac || '', ip: c.ip || '', usuario: '', so: '', fabricante: '',
          ap: c.ap || '', apSerial: suAp.serial || '', apMac: suAp.mac || '',
          ssid: c.ssid || '', vlan: c.vlan == null ? '' : String(c.vlan), kb: null,
          estado: 'online', senal: c.senal == null ? '' : c.senal + ' dBm', canal: c.banda || '',
          desde: fechaLocal(c.desde), desdeOrden: c.desde || '', ultimo: '', ultimoOrden: ''
        }, [['AG', suAp.grupo || 'Sin grupo']]));
      });
    }
    var Z = window.SZ_CLIENTES, ZD = window.SZ_DATOS;
    if (Z && Z.clientes) {
      var serialPorMac = {}, apPorMac = {};
      ((ZD && ZD.aps) || []).forEach(function (a) {
        serialPorMac[soloHex(a.mac)] = a.serial || ('rk:' + soloHex(a.mac));
        apPorMac[soloHex(a.mac)] = a;
      });
      Z.clientes.forEach(function (c) {
        var suAp = apPorMac[soloHex(c.apMac)] || {};
        var zona = c.zona || suAp.zona || '', gap = c.grupoAp || suAp.grupoAp || '';
        var dom = Array.isArray(suAp.dominioRuta) ? suAp.dominioRuta : Array.isArray(c.dominioRuta) ? c.dominioRuta : (c.dominio || suAp.dominio || '');
        lista.push(rutaRuckus({
          marca: 'Ruckus', controladora: (ZD && ZD.controladora) || 'SZ 2', grupo: zona || 'Sin zona', vivo: true,
          dominio: Array.isArray(dom) ? (dom[dom.length - 1] || '') : (esDominioRaiz(dom) ? '' : dom), zona: zona, grupoAp: gap,
          nombre: c.nombre || '', mac: c.mac || '', ip: c.ip || '', usuario: c.usuario || '', so: c.so || '',
          fabricante: c.fabricante || '', ap: c.ap || '', apSerial: serialPorMac[soloHex(c.apMac)] || '', apMac: c.apMac || '',
          ssid: c.ssid || '', vlan: c.vlan == null ? '' : String(c.vlan), kb: c.kb == null ? null : c.kb,
          estado: 'online', senal: c.senal == null ? '' : c.senal + ' dBm', canal: c.canal == null ? '' : String(c.canal),
          desde: fechaLocal(c.desde), desdeOrden: c.desde || '', ultimo: '', ultimoOrden: ''
        }, dom, zona, gap));
      });
    }
    var C = window.MERAKI_CLIENTES;
    if (C && C.organizaciones) {
      C.organizaciones.forEach(function (o) {
        o.clientes.forEach(function (c) {
          lista.push(conRuta({
            marca: 'Meraki', controladora: o.nombre, grupo: c.red, vivo: true,
            nombre: c.nombre || '', mac: c.mac || '', ip: c.ip || '', usuario: c.usuario || '',
            so: c.so || '', fabricante: c.fabricante || '', ap: c.ap || '', apSerial: c.apSerial || '',
            apMac: c.apMac || '', ssid: c.ssid || '', vlan: c.vlan == null ? '' : String(c.vlan),
            kb: c.kb == null ? null : c.kb, estado: c.estado === 'online' ? 'online' : 'offline', canal: c.canal == null ? '' : String(c.canal), senal: c.senal == null ? '' : c.senal + ' dBm',
            desde: fechaLocal(c.desde), desdeOrden: c.desde || '', ultimo: fechaLocal(c.ultimo), ultimoOrden: c.ultimo || ''
          }, [['red', c.red]]));
        });
      });
    }
    return lista;
  }

  /* ---------- Definición de cada pantalla ---------- */
  var PANTALLAS = {
    'aps-buscar': {
      titulo: '📶 Puntos de Acceso', unidad: 'APs', clave: 'aps-config',
      datos: datosAps, globos: true,
      tipoFila: 'ap',
      generado: function () { return window.MERAKI_DATOS && window.MERAKI_DATOS.generadoEn; },
      placeholder: 'Escribe nombre, MAC, IP, serial…',
      estados: {
        // Solo dos palabras: el color dice si hay alarma (verde sin alarma, naranja con alarma)
        online: { txt: 'En línea', tono: 'ok', orden: 2, busca: 'en línea en linea' },
        alerting: { txt: 'En línea', tono: 'alerta', orden: 1, busca: 'en línea en linea con alarma' },
        offline: { txt: 'Caído', tono: 'error', orden: 0, busca: 'caído caido' }
      },
      chips: [['', 'Total', 'total'], ['online', 'En línea', 'ok'], ['alerting', 'En línea con alarma', 'alerta'],
        ['offline', 'Caídos', 'error'], ['repetidos', 'Repetidos', 'rep']],
      campos: [['todo', 'Todos los campos'], ['nombre', 'Nombre'], ['mac', 'MAC'], ['grupo', 'Grupo / cliente'],
        ['dominio', 'Dominio'], ['zona', 'Zona'], ['grupoAp', 'Grupo AP'], ['ip', 'IP'], ['modelo', 'Modelo'], ['version', 'Versión'], ['serial', 'Serial'], ['estado', 'Estado']],
      cols: [
        { k: 'mac', t: 'MAC' }, { k: 'nombre', t: 'Nombre' }, { k: 'estado', t: 'Estado' },
        { k: 'conexion', t: 'Conectado / Caída' },
        { k: 'clientes', t: 'Clientes' }, { k: 'modelo', t: 'Modelo' },
        { k: 'ultimo', t: 'Último reporte' }, { k: 'ip', t: 'IP' }, { k: 'serial', t: 'Serial' },
        { k: 'version', t: 'Versión' }, { k: 'grupo', t: 'Red / grupo' }, { k: 'ubic', t: 'Ubicación' },
        { k: 'etiquetas', t: 'Etiquetas' }, { k: 'controladora', t: 'Controladora' },
        { k: 'dominio', t: 'Dominio', nota: 'Ruckus' }, { k: 'zona', t: 'Zona', nota: 'Ruckus' }, { k: 'grupoAp', t: 'Grupo AP', nota: 'Ruckus' }
      ],
      defecto: ['mac', 'nombre', 'estado', 'conexion', 'modelo', 'ultimo', 'ip'],
      macs: ['mac'],
      orden: 'estado',
      celda: function (k, a) {
        if (k === 'nombre') return '<button type="button" class="ap-link" data-ficha="' + esc(a.serial) + '" title="Ver detalle abajo">' + nombreAP(a.nombre) + '</button>';
        if (k === 'clientes') return a.clientes == null ? '<span class="iv-muted">—</span>' : '<span class="ap-clientes">' + num(a.clientes) + '</span>';
        if (k === 'ubic') return a.ubic ? esc(a.ubic) : '';
        if (k === 'conexion') {
          if (a.estado === 'offline') return a.caidaDesde ? '<span class="ap-caida" title="' + esc(a.caidaDesde) + '">' + esc(fechaCorta(a.caidaDesde)) + '</span>' : '';
          var sg = segConectado(a);
          return sg == null ? '' : '<span class="ap-conectado">' + esc(duracion(sg)) + '</span>';
        }
        if (k === 'ip') return a.ip ? esc(a.ip) + (a.ipUltima ? ' <small class="iv-muted" title="Última IP conocida antes de caer">(última)</small>' : '') : '<span class="iv-muted">—</span>';
        if (k === 'estado') return badge(PANTALLAS['aps-buscar'], a.estado) +
          (a.repetido ? ' <span class="ap-rep' + (a.repetido.viejo ? ' ap-rep-viejo' : '') + '" title="' + esc(tituloRepetido(a)) + '">⧉ Repetido</span>' : '') +
          (a.estado === 'offline' && !a.porSwitch
          ? ' <button type="button" class="ap-borrar" data-borrar="' + esc(a.marca + '|' + a.serial) + '" title="Borrar este AP de la plataforma">🗑</button>' : '');
        return null;
      }
    },
    'clientes-buscar': {
      titulo: '🏢 Clientes', unidad: 'dispositivos', clave: 'clientes-config',
      datos: datosClientes, globos: false,
      tipoFila: 'cli',
      generado: function () { return (window.MERAKI_CLIENTES && window.MERAKI_CLIENTES.generadoEn) || (window.SZ_CLIENTES && window.SZ_CLIENTES.generadoEn) || (window.HW_CLIENTES && window.HW_CLIENTES.generadoEn) || (window.CISCO_CLIENTES && window.CISCO_CLIENTES.generadoEn) || (window.R1_CLIENTES && window.R1_CLIENTES.generadoEn) || (window.GWN_CLIENTES && window.GWN_CLIENTES.generadoEn); },
      sinDatos: 'Todavía no hay datos de dispositivos. Actualiza el script de Meraki (trae los dispositivos cada 15 min).',
      placeholder: 'Escribe IP, MAC, hostname, AP, SSID, VLAN…',
      estados: {
        online: { txt: 'Conectado', tono: 'ok', orden: 0 },
        offline: { txt: 'Desconectado', tono: 'gris', orden: 1 }
      },
      chips: [['', 'Vistos última hora', 'total'], ['online', 'Conectados', 'ok'], ['offline', 'Desconectados', 'gris']],
      extras: function (lista) {
        var ssid = {}, kb = 0;
        lista.forEach(function (c) { if (c.ssid) ssid[c.ssid] = 1; kb += c.kb || 0; });
        return [['SSID', num(Object.keys(ssid).length)], ['Consumo (última hora)', tamano(kb) || '0 KB']];
      },
      campos: [['todo', 'Todos los campos'], ['ip', 'IP'], ['mac', 'MAC'], ['nombre', 'Hostname'], ['ap', 'AP'],
        ['ssid', 'SSID'], ['vlan', 'VLAN'], ['grupo', 'Red / grupo'], ['dominio', 'Dominio'], ['zona', 'Zona'],
        ['grupoAp', 'Grupo AP'], ['usuario', 'Usuario'], ['so', 'Sistema']],
      cols: [
        { k: 'nombre', t: 'Hostname' }, { k: 'ip', t: 'IP' }, { k: 'mac', t: 'MAC' }, { k: 'ap', t: 'AP' },
        { k: 'ssid', t: 'SSID' }, { k: 'vlan', t: 'VLAN' }, { k: 'kb', t: 'Consumo' }, { k: 'estado', t: 'Estado' },
        { k: 'apMac', t: 'AP MAC' }, { k: 'apSerial', t: 'AP serial' }, { k: 'desde', t: 'Conectado desde' },
        { k: 'ultimo', t: 'Última vez' }, { k: 'usuario', t: 'Usuario' }, { k: 'so', t: 'Sistema' },
        { k: 'fabricante', t: 'Fabricante' }, { k: 'grupo', t: 'Red / grupo' }, { k: 'controladora', t: 'Controladora' },
        { k: 'senal', t: 'Señal', nota: 'Ruckus' }, { k: 'canal', t: 'Canal', nota: 'Ruckus' },
        { k: 'dominio', t: 'Dominio', nota: 'Ruckus' }, { k: 'zona', t: 'Zona', nota: 'Ruckus' }, { k: 'grupoAp', t: 'Grupo AP', nota: 'Ruckus' }
      ],
      defecto: ['nombre', 'ip', 'mac', 'ap', 'ssid', 'vlan', 'kb', 'estado'],
      macs: ['mac', 'apMac'],
      orden: 'estado',
      celda: function (k, a) {
        if (k === 'nombre') return a.nombre ? '<strong>' + esc(a.nombre) + '</strong>' : '<span class="iv-muted">—</span>';
        if (k === 'ap') {
          var suAp = a.ap ? apDeCliente(a) : null;
          return a.ap ? (suAp ? '<button type="button" class="ap-link" data-ir-ap="' + esc(suAp.serial) + '" title="Ir al AP en Puntos de Acceso">' + nombreAP(a.ap) + '</button>' : nombreAP(a.ap)) : '<span class="iv-muted">—</span>';
        }
        if (k === 'kb') return a.kb == null ? '<span class="iv-muted">—</span>' : esc(tamano(a.kb));
        if (k === 'apMac') return '<code>' + esc(a.apMac || '—') + '</code>';
        if (k === 'senal' || k === 'canal') return a[k] ? esc(a[k]) : '<span class="iv-muted">—</span>';
        return null;
      }
    }
  };

  /* ---------- Configuración guardada (columnas, orden y filas) ---------- */
  function cargarCFG(def) {
    var c = null;
    try { c = JSON.parse(localStorage.getItem(def.clave) || 'null'); } catch (e) {}
    var validas = def.cols.map(function (x) { return x.k; });
    if (c && Array.isArray(c.cols)) c.cols = c.cols.filter(function (k) { return validas.indexOf(k) !== -1; });
    if (!c || !c.cols || !c.cols.length) c = { cols: def.defecto.slice(), porPagina: 20, v2: 1 };
    if (!c.v2 && def.clave === 'aps-config' && c.cols.indexOf('conexion') < 0) {     // columna nueva: se agrega una sola vez
      var ie = c.cols.indexOf('estado');
      c.cols.splice(ie < 0 ? c.cols.length : ie + 1, 0, 'conexion');
    }
    c.v2 = 1;
    return c;
  }
  function guardarCFG(def) { try { localStorage.setItem(def.clave, JSON.stringify(def.CFG)); } catch (e) {} }
  function colsVisibles(def) {
    return def.CFG.cols.map(function (k) {
      return def.cols.filter(function (c) { return c.k === k; })[0];
    }).filter(Boolean);
  }

  /* ---------- Búsqueda, filtro y orden ---------- */
  function coincide(def, a, campo, q) {
    if (!q) return true;
    var t = q.toLowerCase().trim(), hexQ = soloHex(q);
    function en(v) { return String(v == null ? '' : v).toLowerCase().indexOf(t) !== -1; }
    function enMac(k) { return hexQ.length >= 2 && soloHex(a[k]).indexOf(hexQ) !== -1; }
    var estadoTxt = (def.estados[a.estado] || {}).txt || a.estado;
    if (campo === 'estado') return en(estadoTxt) || en(a.estado) || en((def.estados[a.estado] || {}).busca);
    if (campo === 'grupo') return en(a.grupo) || en(a.controladora) || en(a.rutaTxt);
    if (campo !== 'todo') return en(a[campo]) || (def.macs.indexOf(campo) !== -1 && enMac(campo));
    if (def.macs.some(enMac)) return true;
    if (en(estadoTxt) || en(a.marca) || en(a.controladora)) return true;
    return def.campos.some(function (c) { return c[0] !== 'todo' && en(a[c[0]]); });
  }

  function filtrar(def, lista, ignorarEstado) {
    var S = def.S;
    return lista.filter(function (a) {
      if (S.ctrl && a.marca !== S.ctrl) return false;
      if (S.arbol) {
        if (a.marca !== S.arbol.m) return false;
        if (S.arbol.c && a.controladora !== S.arbol.c) return false;
        if (S.arbol.r && a.rutaTxt !== S.arbol.r && String(a.rutaTxt).indexOf(S.arbol.r + SEP) !== 0) return false;
      }
      if (!ignorarEstado && S.estado) {
        if (S.estado === 'repetidos') { if (!a.repetido) return false; }
        else if (a.estado !== S.estado) return false;
      }
      return coincide(def, a, S.campo, S.q);
    });
  }

  function ordenar(def, lista) {
    var k = def.S.orden, f = def.S.asc ? 1 : -1;
    function valor(a) {
      if (k === 'estado') return (def.estados[a.estado] || {}).orden;
      if (k === 'ip') return ipNum(a.ip);
      if (k === 'clientes' || k === 'kb') return a[k] == null ? -1 : a[k];
      if (k === 'vlan') return Number(a.vlan) || -1;
      if (k === 'ultimo') return a.ultimoOrden;
      if (k === 'desde') return a.desdeOrden;
      if (k === 'conexion') {
        if (a.estado === 'offline') {
          var dig = String(a.caidaDesde || '').replace(/\D/g, '').slice(0, 14);
          return dig ? '0|' + String(99999999999999 - Number(dig)).padStart(14, '0') : '0|z';   // la caída más reciente primero
        }
        var sg = segConectado(a);
        return '1|' + (sg == null ? 'z' : String(Math.round(sg)).padStart(12, '0'));
      }
      return String(a[k] == null ? '' : a[k]).toLowerCase();
    }
    return lista.slice().sort(function (a, b) {
      var x = valor(a), y = valor(b);
      if (x < y) return -1 * f;
      if (x > y) return 1 * f;
      return String(a.nombre).localeCompare(String(b.nombre));
    });
  }

  /* ---------- Partes de la pantalla ---------- */
  function contadores(def, base) {
    var S = def.S;
    var html = def.chips.map(function (ch) {
      var n = ch[0] === 'repetidos' ? base.filter(function (a) { return a.repetido; }).length
        : ch[0] ? base.filter(function (a) { return a.estado === ch[0]; }).length : base.length;
      return '<button type="button" class="ap-cnt ap-cnt-' + ch[2] + ((S.estado || '') === ch[0] ? ' activo' : '') +
        '" data-estado="' + ch[0] + '"><strong>' + num(n) + '</strong><span>' + ch[1] + '</span></button>';
    }).join('');
    if (def.extras) html += def.extras(base).map(function (x) {
      return '<div class="ap-cnt ap-cnt-info"><strong>' + esc(x[1]) + '</strong><span>' + esc(x[0]) + '</span></div>';
    }).join('');
    return '<div class="ap-cnts" style="grid-template-columns:repeat(' + (def.chips.length + (def.extras ? 2 : 0)) + ',1fr)">' + html + '</div>';
  }

  // Árbol: Marca → Controladora → niveles de la controladora
  //   Meraki: red · Ruckus SZ: dominio → zona → grupo de AP (igual que en la SmartZone)
  function nodoNuevo() { return { total: 0, off: 0, al: 0, hijos: {} }; }
  function sumar(x, a) {
    x.total++;
    if (a.estado === 'offline') x.off++;
    if (a.estado === 'alerting') x.al++;
  }
  function comparar(a, b) { return a.localeCompare(b, 'es', { sensitivity: 'base', numeric: true }); }

  function arbol(def, lista) {
    var S = def.S, marcas = {}, orden = [];
    function marca(m) {
      if (!marcas[m]) { marcas[m] = { total: 0, off: 0, al: 0, ctrls: {}, ordenC: [] }; orden.push(m); }
      return marcas[m];
    }
    function ctrl(mm, c) {
      if (!mm.ctrls[c]) { mm.ctrls[c] = nodoNuevo(); mm.ordenC.push(c); }
      return mm.ctrls[c];
    }
    ESTRUCTURA.forEach(function (e) {
      if (S.ctrl && e[0] !== S.ctrl) return;
      var mm = marca(e[0]);
      e[1].forEach(function (c) { ctrl(mm, c); });
    });
    lista.forEach(function (a) {
      var mm = marca(a.marca), cc = ctrl(mm, a.controladora);
      sumar(mm, a); sumar(cc, a);
      var nodo = cc;
      (a.ruta || []).forEach(function (paso) {
        var k = paso[0] + '\u0001' + paso[1];
        if (!nodo.hijos[k]) { nodo.hijos[k] = nodoNuevo(); nodo.hijos[k].tipo = paso[0]; nodo.hijos[k].nombre = paso[1]; }
        nodo = nodo.hijos[k];
        sumar(nodo, a);
      });
    });

    function globos(x) {
      if (!def.globos) return '';
      return (x.al ? '<span class="ap-glob ap-glob-al" title="En línea con alarma">' + num(x.al) + '</span>' : '') +
        (x.off ? '<span class="ap-glob ap-glob-off" title="Caídos">' + num(x.off) + '</span>' : '');
    }
    // Controladoras conectadas (aunque todavía no tengan APs)
    var vivas = {};
    controladorasVivas().forEach(function (v) { vivas[v.marca + '|' + (v.ctrl || v.marca)] = 1; });
    function total(x, clave) {
      return x.total ? '<small>' + num(x.total) + '</small>'
        : vivas[clave] ? '<small class="ap-sinconec" title="Conectada, todavía sin APs">0 APs</small>' : '<small class="ap-sinconec">sin conectar</small>';
    }
    function activo(m, c, r) {
      return S.arbol && S.arbol.m === m && (S.arbol.c || '') === (c || '') && (S.arbol.r || '') === (r || '');
    }
    function attrs(m, c, r) {
      return ' data-arbol="' + esc(m) + '"' + (c ? ' data-ctrl="' + esc(c) + '"' : '') + (r ? ' data-ruta="' + esc(r) + '"' : '');
    }
    function toggle(clave, abierto, vacio) {
      return vacio ? '<span class="ap-toggle ap-toggle-vacio"></span>'
        : '<button type="button" class="ap-toggle" data-toggle="' + esc(clave) + '">' + (abierto ? '−' : '+') + '</button>';
    }
    var ETIQ = { D: ['D', 'Dominio'], Z: ['Z', 'Zona'], AG: ['AG', 'Grupo de AP'], ST: ['ST', 'Site tag'], V: ['V', 'Venue'] };
    function etiqueta(tipo) {
      return ETIQ[tipo] ? '<em class="ap-tag ap-tag-' + tipo + '">' + ETIQ[tipo][0] + '</em>' : '📁 ';
    }
    // Ordena los hijos: dominios primero, luego zonas, luego grupos; cada uno alfabético (como la SZ)
    var PESO = { D: 0, V: 0, Z: 1, AG: 2 };
    function hijosOrdenados(n) {
      return Object.keys(n.hijos).map(function (k) { return n.hijos[k]; }).sort(function (a, b) {
        return ((PESO[a.tipo] || 0) - (PESO[b.tipo] || 0)) || comparar(a.nombre, b.nombre);
      });
    }
    function ramas(m, c, n, prefijo) {
      return hijosOrdenados(n).map(function (h) {
        var r = prefijo ? prefijo + SEP + h.nombre : h.nombre;
        var kR = 'r:' + m + '|' + c + '|' + r, abierto = S.abiertos[kR], tieneHijos = Object.keys(h.hijos).length > 0;
        var titulo = (ETIQ[h.tipo] || ['', 'Grupo'])[1];
        var out = '<div class="ap-nodo-fila">' + toggle(kR, abierto, !tieneHijos) +
          '<button type="button" class="ap-nodo ap-hoja' + (activo(m, c, r) ? ' activo' : '') + '"' + attrs(m, c, r) + ' title="' + titulo + '">' +
          etiqueta(h.tipo) + '<span>' + esc(h.nombre) + '</span>' + globos(h) + '<small>' + num(h.total) + '</small></button></div>';
        if (abierto && tieneHijos) out += '<div class="ap-hojas">' + ramas(m, c, h, r) + '</div>';
        return out;
      }).join('');
    }

    var html = '<button type="button" class="ap-nodo ap-raiz' + (!S.arbol ? ' activo' : '') + '" data-arbol="">' +
      '<span>Todas las controladoras</span><small>' + num(lista.length) + '</small></button>';
    orden.forEach(function (m) {
      var mm = marcas[m], kM = 'm:' + m, abiertoM = S.abiertos[kM];
      if (m === 'WLC de cliente') html += '<div class="ap-separador">En el cliente</div>';
      html += '<div class="ap-rama"><div class="ap-nodo-fila">' + toggle(kM, abiertoM, !mm.ordenC.length) +
        '<button type="button" class="ap-nodo ap-marca' + (activo(m) ? ' activo' : '') + '"' + attrs(m) + '>' +
        '<i style="background:' + colorMarca(m) + '"></i><span>' + esc(nombreMarca(m)) + '</span>' + globos(mm) + total(mm, m + '|' + m) + '</button></div>';
      if (abiertoM) {
        html += '<div class="ap-hojas">';
        mm.ordenC.forEach(function (c) {
          var cc = mm.ctrls[c], kC = 'c:' + m + '|' + c, abiertoC = S.abiertos[kC];
          var tieneHijos = Object.keys(cc.hijos).length > 0;
          html += '<div class="ap-nodo-fila">' + toggle(kC, abiertoC, !tieneHijos) +
            '<button type="button" class="ap-nodo ap-ctrl-nodo' + (activo(m, c) ? ' activo' : '') + (cc.total ? '' : ' ' + (cc.total || vivas[m + '|' + c] ? '' : ' ap-apagado')) + '"' + attrs(m, c) + ' title="Controladora">' +
            '<span>🖥️ ' + esc(c) + '</span>' + globos(cc) + total(cc, m + '|' + c) + '</button></div>';
          if (abiertoC && tieneHijos) html += '<div class="ap-hojas">' + ramas(m, c, cc, '') + '</div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    return html;
  }

  function celda(def, c, a) {
    var propia = def.celda(c.k, a);
    if (propia != null) return propia;
    switch (c.k) {
      case 'estado': return badge(def, a.estado);          // el motivo se ve solo en el detalle
      case 'mac': return '<code>' + esc(a.mac || '—') + '</code>';
      case 'ultimo': case 'desde': return '<small class="iv-muted">' + esc(a[c.k] || '—') + '</small>';
      case 'version': case 'serial': case 'apSerial': return '<small>' + esc(serieVisible(a[c.k]) || '—') + '</small>';
      case 'controladora':
        return '<span class="ap-ctrl" style="--c:' + colorMarca(a.marca) + '">' + esc(a.marca) + '</span><br><small>' + esc(a.controladora) + '</small>' +
          (a.vivo ? '<br><span class="iv-vivo">● en vivo</span>' : '');
      default: return a[c.k] === '' || a[c.k] == null ? '<span class="iv-muted">—</span>' : esc(a[c.k]);
    }
  }

  function claveFila(def, a) { return def.tipoFila === 'ap' ? a.serial : a.marca + '|' + soloHex(a.mac); }

  function filas(def, lista, cols) {
    var S = def.S;
    if (!lista.length) {
      var msg = S.arbol && S.arbol.c && !S.q && !S.estado
        ? '🔌 La controladora <b>' + esc(S.arbol.m) + ' · ' + esc(S.arbol.c) + '</b> todavía no está conectada: sin datos.'
        : (!def.generado() && def.sinDatos ? esc(def.sinDatos) : 'No se encontró nada con esa búsqueda.');
      return '<tr><td colspan="' + cols.length + '" class="ap-vacio">' + msg + '</td></tr>';
    }
    var desde = S.pagina * def.CFG.porPagina;
    var sel = S.detalle && S.detalle.tipo === def.tipoFila ? S.detalle.key : null;
    return lista.slice(desde, desde + def.CFG.porPagina).map(function (a) {
      var k = claveFila(def, a);
      return '<tr data-key="' + esc(k) + '"' + (k === sel ? ' class="ap-fila-sel"' : '') + '>' +
        cols.map(function (c) { return '<td>' + celda(def, c, a) + '</td>'; }).join('') + '</tr>';
    }).join('');
  }

  function panelAjustes(def) {
    var CFG = def.CFG;
    return '<div class="ap-ajustes"><div class="ap-aj-top"><b>⚙️ Ajustes de la tabla</b><span class="ap-aj-pp">Mostrar ' +
      '<select id="ap-pp">' + [10, 20, 50, 100].map(function (n) {
        return '<option' + (n === CFG.porPagina ? ' selected' : '') + '>' + n + '</option>';
      }).join('') + '</select> por página</span></div>' +
      '<div class="ap-aj-cols">' + def.cols.map(function (c) {
        return '<label><input type="checkbox" value="' + c.k + '"' + (CFG.cols.indexOf(c.k) !== -1 ? ' checked' : '') + '> ' +
          esc(c.t) + (c.nota ? ' <small class="iv-muted">(' + c.nota + ')</small>' : '') + '</label>';
      }).join('') + '</div>' +
      '<p class="ap-aj-tip">💡 Para cambiar el orden, arrastra los encabezados. Para el ancho, arrastra el borde derecho del encabezado. «Restablecer» vuelve todo a como estaba.</p>' +
      '<div class="ap-aj-bot"><button type="button" class="iv-btn iv-btn-sec" id="ap-aj-reset">Restablecer</button>' +
      '<button type="button" class="iv-btn" id="ap-aj-ok">Aplicar</button></div></div>';
  }

  function exportarCSV(def, lista) {
    var cols = colsVisibles(def);
    var texto = function (c, a) {
      if (c.k === 'estado') return a.estado === 'alerting' ? 'En línea con alarma' + (a.motivo ? ' (' + a.motivo + ')' : '') : (def.estados[a.estado] || {}).txt || a.estado;
      if (c.k === 'serial' || c.k === 'apSerial') return serieVisible(a[c.k]);
      if (c.k === 'controladora') return a.marca + ' · ' + a.controladora;
      if (c.k === 'kb') return a.kb == null ? '' : tamano(a.kb);
      if (c.k === 'conexion') return a.estado === 'offline' ? (a.caidaDesde || '') : (segConectado(a) == null ? '' : duracion(segConectado(a)));
      return a[c.k] == null ? '' : a[c.k];
    };
    var lineas = [cols.map(function (c) { return c.t; }).join(';')].concat(lista.map(function (a) {
      return cols.map(function (c) { return '"' + String(texto(c, a)).replace(/"/g, '""') + '"'; }).join(';');
    }));
    var blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = def.clave.replace('-config', '') + '_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(enlace); enlace.click();
    setTimeout(function () { URL.revokeObjectURL(enlace.href); enlace.remove(); }, 500);
  }

  /* ---------- Pantalla (la misma para APs y Clientes) ---------- */
  function crearPantalla(id) {
    var def = PANTALLAS[id];
    def.id = id;
    def.CFG = cargarCFG(def);
    def.S = { ctrl: '', campo: 'todo', q: '', estado: '', arbol: null, orden: def.orden, asc: true, pagina: 0, abiertos: {}, ajustes: false, detalle: null };

    V[id] = function (cont) {
      def.cont = cont;
      var S = def.S, todos = def.datos();
      var marcasSel = ESTRUCTURA.map(function (e) { return e[0]; });
      var gen = def.generado();

      cont.innerHTML =
        '<div class="iv-head"><h2>' + def.titulo + '</h2><p>Todas las controladoras en una sola pantalla' +
          (gen ? ' · Meraki actualizado ' + esc(gen) : '') +
          (window.SZ_DATOS ? ' · SZ 2 actualizado ' + esc(window.SZ_DATOS.generadoEn) : '') + '</p></div>' +
        '<div id="ap-cnts"></div>' +
        '<div class="iv-card ap-barra">' +
          '<label class="ap-ctrl-sel">Controladora<select id="ap-ctrl"><option value="">Todas</option>' +
            marcasSel.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
          '<div class="ap-busq"><select id="ap-campo">' +
            def.campos.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('') +
            '</select><input type="search" id="ap-q" placeholder="' + esc(def.placeholder) + '" autocomplete="off"></div>' +
          '<button type="button" class="iv-btn iv-btn-sec" id="ap-limpiar">Limpiar</button>' +

        '</div>' +
        '<div id="ap-modal"></div>' +
        '<div class="ap-cuerpo">' +
          '<aside class="iv-card ap-arbol"><div class="ap-arbol-tit">Grupos</div><div id="ap-arbol"></div></aside>' +
          '<div class="iv-card ap-tabla-card">' +
            '<div class="ap-panel-top"><span class="ap-panel-tit" id="ap-tit"></span><span id="ap-mini"></span><span class="ap-esp"></span>' +
              '<button type="button" class="ap-ico" id="ap-refrescar" title="Actualizar">⟳</button>' +
              '<button type="button" class="ap-ico" id="ap-export" title="Exportar a Excel (CSV)">⬇</button>' +
              (def.tipoFila === 'ap' ? '<button type="button" class="ap-ico" data-excel-abrir="1" title="Subir switches y puertos (Excel)">📥</button>' +
                '<button type="button" class="ap-ico" data-borrados="1" title="APs borrados de la plataforma">🗑</button>' : '') +
              '<button type="button" class="ap-ico" id="ap-engrane" title="Elegir columnas">⚙️</button></div>' +
            '<div id="ap-aj"></div>' +
            '<div class="ap-info" id="ap-info"></div>' +
            '<div class="iv-tabla-wrap"><table class="iv-tabla ap-tabla"><thead><tr id="ap-cab"></tr></thead><tbody id="ap-filas"></tbody></table></div>' +
            '<div class="ap-pag" id="ap-pag"></div></div>' +
        '</div>' +
        '<div id="ap-detalle"></div>';

      var $ = function (s) { return cont.querySelector(s); };
      $('#ap-ctrl').value = S.ctrl; $('#ap-campo').value = S.campo; $('#ap-q').value = S.q;

      function pintar() {
        var base = filtrar(def, todos, true);
        var lista = ordenar(def, filtrar(def, todos, false));
        var cols = colsVisibles(def);
        var paginas = Math.max(1, Math.ceil(lista.length / def.CFG.porPagina));
        if (S.pagina >= paginas) S.pagina = paginas - 1;

        $('#ap-cnts').innerHTML = contadores(def, base);
        $('#ap-arbol').innerHTML = arbol(def, S.ctrl ? todos.filter(function (a) { return a.marca === S.ctrl; }) : todos);
        $('#ap-tit').textContent = S.arbol ? S.arbol.m + (S.arbol.c ? ' › ' + S.arbol.c : '') + (S.arbol.r ? ' › ' + S.arbol.r : '')
          : (S.ctrl || 'Todas las controladoras');
        $('#ap-mini').innerHTML = '<span class="ap-mini ap-mini-t">' + num(lista.length) + '</span>' +
          def.chips.slice(1).map(function (ch) {
            var tono = { ok: 'ok', alerta: 'al', error: 'off', gris: 'gr' }[ch[2]];
            return '<span class="ap-mini ap-mini-' + tono + '" title="' + ch[1] + '">' +
              num(lista.filter(function (a) { return a.estado === ch[0]; }).length) + '</span>';
          }).join('');
        $('#ap-aj').innerHTML = S.ajustes ? panelAjustes(def) : S.excel ? panelExcel(def) : '';
        $('#ap-engrane').classList.toggle('activo', S.ajustes);
        var anchos = def.CFG.anchos || {}, fijo = cols.some(function (c) { return anchos[c.k]; });
        $('#ap-cab').innerHTML = cols.map(function (c) {
          var w = anchos[c.k] || 150;
          return '<th draggable="true" data-orden="' + c.k + '" data-col="' + c.k + '"' + (c.k === S.orden ? ' class="ordenado"' : '') +
            (fijo ? ' style="width:' + w + 'px"' : '') +
            ' title="Clic para ordenar · arrastra para mover · arrastra el borde para cambiar el ancho"><span class="ap-grip">⠿</span>' + esc(c.t) +
            '<span class="ap-flecha">' + (c.k === S.orden ? (S.asc ? ' ▲' : ' ▼') : '') + '</span>' +
            '<span class="ap-redim" data-redim="' + c.k + '" draggable="false"></span></th>';
        }).join('');
        var tabla = cont.querySelector('.ap-tabla');
        tabla.classList.toggle('ap-tabla-fija', fijo);
        tabla.style.width = fijo ? cols.reduce(function (t, c) { return t + (anchos[c.k] || 150); }, 0) + 'px' : '';
        $('#ap-filas').innerHTML = filas(def, lista, cols);
        $('#ap-info').innerHTML = '<b>' + num(lista.length) + '</b> de ' + num(todos.length) + ' ' + def.unidad;
        $('#ap-pag').innerHTML = paginas > 1 ? paginador(S.pagina, paginas) : '';
        cont._lista = lista;
        $('#ap-detalle').innerHTML = S.detalle ? panelDetalle(def, todos) : '';
      }

      var espera;
      $('#ap-q').addEventListener('input', function (e) {
        clearTimeout(espera);
        espera = setTimeout(function () { S.q = e.target.value; S.pagina = 0; pintar(); }, 150);
      });
      $('#ap-campo').addEventListener('change', function (e) { S.campo = e.target.value; pintar(); $('#ap-q').focus(); });
      $('#ap-ctrl').addEventListener('change', function (e) { S.ctrl = e.target.value; S.arbol = null; S.pagina = 0; pintar(); });
      $('#ap-limpiar').addEventListener('click', function () {
        S.ctrl = ''; S.campo = 'todo'; S.q = ''; S.estado = ''; S.arbol = null; S.pagina = 0;
        $('#ap-ctrl').value = ''; $('#ap-campo').value = 'todo'; $('#ap-q').value = ''; pintar();
      });
      $('#ap-export').addEventListener('click', function () { exportarCSV(def, cont._lista || []); });
      $('#ap-refrescar').addEventListener('click', function () { V[id](cont); });
      $('#ap-engrane').addEventListener('click', function () { S.ajustes = !S.ajustes; S.excel = false; pintar(); });

      cont._pintar = pintar;
      cont._def = def;
      if (!cont._apsEventos) {
        cont._apsEventos = true;
        cont.addEventListener('click', alClic);
        cont.addEventListener('dragstart', alArrastrar);
        cont.addEventListener('dragover', alPasarEncima);
        cont.addEventListener('dragleave', alSalir);
        cont.addEventListener('drop', alSoltar);
        cont.addEventListener('dragend', alTerminar);
        cont.addEventListener('mousedown', alRedimensionar);
        cont.addEventListener('change', function (e) {
          if (e.target.id === 'ap-excel-archivo') cargarArchivoExcel(cont, cont._def, e.target.files[0]);
        });
        cont.addEventListener('dragover', function (e) {
          var z = e.target.closest && e.target.closest('#ap-excel-zona');
          if (z && e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') !== -1) { e.preventDefault(); z.classList.add('sobre'); }
        });
        cont.addEventListener('drop', function (e) {
          var z = e.target.closest && e.target.closest('#ap-excel-zona');
          if (z && e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
            e.preventDefault(); cargarArchivoExcel(cont, cont._def, e.dataTransfer.files[0]);
          }
        });
      }
      pintar();
      $('#ap-q').focus();
    };
  }

  /* ---------- Clics (un solo manejador por panel) ---------- */
  function alClic(e) {
    var cont = e.currentTarget, def = cont._def, S = def.S, CFG = def.CFG;
    var pintar = function () { cont._pintar(); };
    var t;
    if (cont._sinClic) { cont._sinClic = false; return; }      // se acaba de cambiar el ancho de una columna
    if (e.target.closest('[data-reiniciar]')) { pedirReinicio(cont, def); return; }
    if ((t = e.target.closest('[data-borrar]'))) { pedirBorrado(cont, t.getAttribute('data-borrar')); return; }
    if ((t = e.target.closest('[data-borrar-si]'))) { ejecutarBorrado(cont, t); return; }
    if (e.target.closest('[data-borrados]')) { verBorrados(cont); return; }
    if ((t = e.target.closest('[data-restaurar]'))) { restaurarAp(cont, t); return; }
    if (e.target.closest('[data-rein-no]')) { cont.querySelector('#ap-modal').innerHTML = ''; return; }
    if ((t = e.target.closest('[data-rein-si]'))) { ejecutarReinicio(cont, def, t); return; }
    if ((t = e.target.closest('[data-cerrar-det]'))) { S.detalle = null; pintar(); return; }
    if (e.target.closest('[data-excel-abrir]')) { S.excel = !S.excel; S.ajustes = false; S.excelMsg = ''; pintar(); return; }
    if (e.target.closest('[data-excel-cerrar]')) { S.excel = false; pintar(); return; }
    if (e.target.closest('[data-excel-plantilla]')) { descargarPlantilla(); return; }
    if (e.target.closest('[data-excel-borrar]')) { localStorage.removeItem(CLAVE_EXCEL); S.excelMsg = 'Datos del Excel borrados.'; pintar(); return; }
    if ((t = e.target.closest('[data-tab]'))) { S.detalle.tab = t.getAttribute('data-tab'); pintar(); return; }
    if ((t = e.target.closest('[data-recargar-det]'))) {
      t.disabled = true; t.textContent = '⟳ Recargando…';
      recargarArchivos(function () { if (cont._def === def) V[def.id](cont); });
      return;
    }
    if ((t = e.target.closest('[data-export-det]'))) { exportarUsuariosAp(cont._detUsuarios || [], cont._detNombre); return; }
    if ((t = e.target.closest('[data-ir-ap]'))) { window.AP_ABRIR(t.getAttribute('data-ir-ap')); return; }
    if ((t = e.target.closest('[data-ficha]'))) { abrirDetalle(cont, def, 'ap', t.getAttribute('data-ficha')); return; }
    if ((t = e.target.closest('#ap-filas tr[data-key]')) && !e.target.closest('button, a, input')) {
      abrirDetalle(cont, def, def.tipoFila, t.getAttribute('data-key'));
      return;
    }
    if ((t = e.target.closest('.ap-cnt[data-estado]'))) { S.estado = t.getAttribute('data-estado'); S.pagina = 0; pintar(); return; }
    if ((t = e.target.closest('[data-toggle]'))) { var k = t.getAttribute('data-toggle'); S.abiertos[k] = !S.abiertos[k]; pintar(); return; }
    if ((t = e.target.closest('[data-arbol]'))) {
      var m = t.getAttribute('data-arbol'), c = t.getAttribute('data-ctrl') || '';
      var r = t.getAttribute('data-ruta') || '';
      S.arbol = m ? { m: m, c: c, r: r } : null;
      if (m) S.abiertos['m:' + m] = true;
      if (c) S.abiertos['c:' + m + '|' + c] = true;
      if (r) S.abiertos['r:' + m + '|' + c + '|' + r] = true;
      S.pagina = 0; pintar(); return;
    }
    if ((t = e.target.closest('th[data-orden]'))) {
      var o = t.getAttribute('data-orden');
      if (S.orden === o) S.asc = !S.asc; else { S.orden = o; S.asc = true; }
      pintar(); return;
    }
    if ((t = e.target.closest('[data-pag-ir]'))) { S.pagina = Number(t.getAttribute('data-pag-ir')); pintar(); return; }
    if ((t = e.target.closest('[data-pag]'))) { S.pagina += Number(t.getAttribute('data-pag')); pintar(); return; }
    if (e.target.id === 'ap-aj-reset') {
      CFG.cols = def.defecto.slice(); CFG.porPagina = 20; delete CFG.anchos; guardarCFG(def); S.ajustes = false; S.pagina = 0; pintar(); return;
    }
    if (e.target.id === 'ap-aj-ok') {
      var marcadas = Array.prototype.map.call(cont.querySelectorAll('.ap-aj-cols input:checked'), function (i) { return i.value; });
      if (!marcadas.length) {
        var bot = cont.querySelector('.ap-aj-bot');
        if (bot && !bot.querySelector('.ap-aj-err')) {
          var msg = document.createElement('span');
          msg.className = 'ap-aj-err'; msg.textContent = 'Elige al menos una columna';
          bot.insertBefore(msg, bot.firstChild);
        }
        return;
      }
      // Mantiene el orden que ya tenías y agrega al final las columnas nuevas
      var nuevo = CFG.cols.filter(function (k) { return marcadas.indexOf(k) !== -1; });
      marcadas.forEach(function (k) { if (nuevo.indexOf(k) === -1) nuevo.push(k); });
      CFG.cols = nuevo; CFG.porPagina = Number(cont.querySelector('#ap-pp').value) || 20;
      guardarCFG(def); S.ajustes = false; S.pagina = 0; pintar();
    }
  }

  /* ---------- Arrastrar columnas ---------- */
  var arrastrando = null;
  function alArrastrar(e) {
    if (e.target.closest && e.target.closest('[data-redim]')) { e.preventDefault(); return; }
    var th = e.target.closest && e.target.closest('th[data-col]');
    if (!th) return;
    arrastrando = th.getAttribute('data-col');
    th.classList.add('ap-arrastrando');
    try { e.dataTransfer.setData('text/plain', arrastrando); e.dataTransfer.effectAllowed = 'move'; } catch (x) {}
  }
  function alPasarEncima(e) {
    var th = e.target.closest && e.target.closest('th[data-col]');
    if (!th || !arrastrando) return;
    e.preventDefault();
    var r = th.getBoundingClientRect(), izq = e.clientX < r.left + r.width / 2;
    th.classList.toggle('ap-drop-izq', izq);
    th.classList.toggle('ap-drop-der', !izq);
  }
  function alSalir(e) {
    var th = e.target.closest && e.target.closest('th[data-col]');
    if (th) th.classList.remove('ap-drop-izq', 'ap-drop-der');
  }
  function alSoltar(e) {
    var th = e.target.closest && e.target.closest('th[data-col]');
    if (!th || !arrastrando) return;
    e.preventDefault();
    var cont = e.currentTarget, def = cont._def, cols = def.CFG.cols.slice();
    var destino = th.getAttribute('data-col');
    var r = th.getBoundingClientRect(), izq = e.clientX < r.left + r.width / 2;
    if (destino !== arrastrando) {
      cols.splice(cols.indexOf(arrastrando), 1);
      var i = cols.indexOf(destino);
      cols.splice(izq ? i : i + 1, 0, arrastrando);
      def.CFG.cols = cols;
      guardarCFG(def);
    }
    arrastrando = null;
    cont._pintar();
  }
  function alTerminar(e) {
    arrastrando = null;
    var cont = e.currentTarget;
    cont.querySelectorAll('.ap-arrastrando, .ap-drop-izq, .ap-drop-der').forEach(function (x) {
      x.classList.remove('ap-arrastrando', 'ap-drop-izq', 'ap-drop-der');
    });
  }

  /* ---------- Ficha de un AP ---------- */
  var fichaOrigen = 'aps-buscar';

  function recargarArchivos(listo) {
    var archivos = ['meraki-datos.local.js', 'meraki-clientes.local.js', 'meraki-radios.local.js', 'meraki-switches.local.js',
      'sz-datos.local.js', 'sz-clientes.local.js', 'hw-datos.local.js', 'hw-clientes.local.js',
      'cisco-datos.local.js', 'cisco-clientes.local.js', 'r1-datos.local.js', 'r1-clientes.local.js',
      'gwn-datos.local.js', 'gwn-clientes.local.js', 'omada-datos.local.js', 'omada-clientes.local.js', 'aruba-datos.local.js', 'aruba-clientes.local.js', 'historial.local.js'];
    var n = archivos.length;
    archivos.forEach(function (f) {
      var s = document.createElement('script');
      s.src = f + '?t=' + Date.now();
      s.onload = s.onerror = function () { s.remove(); if (--n === 0) listo(); };
      document.head.appendChild(s);
    });
  }

  // Fallas de conexión que reporta Meraki para este AP (vienen con los dispositivos, cada 15 min)
  function fallasAp(ap, cls) {
    var F = window.MERAKI_CLIENTES && window.MERAKI_CLIENTES.fallas;
    var f = (F && F[ap.serial]) || null;
    var sinIp = cls.filter(function (c) { return /^169\.254\./.test(String(c.ip || '')); }).length;
    return { dhcp: f && f.dhcp ? f.dhcp : null, otras: f ? f : null, sinIp: sinIp, hayDatos: !!F };
  }

  // Caja "Errores": primero DHCP (lo más importante), luego el resto
  function cajaErrores(ap, cls, p) {
    var fa = fallasAp(ap, cls), lineas = [];
    if (fa.dhcp && fa.dhcp.n) {
      lineas.push('<div class="apf-err-dhcp">DHCP: ' + num(fa.dhcp.n) + (fa.dhcp.n === 1 ? ' falla' : ' fallas') +
        ' · ' + num(fa.dhcp.usuarios) + (fa.dhcp.usuarios === 1 ? ' usuario' : ' usuarios') + '</div>');
    }
    if (fa.sinIp) lineas.push('<div class="apf-err-dhcp">Sin IP (169.254): ' + num(fa.sinIp) + (fa.sinIp === 1 ? ' usuario' : ' usuarios') + '</div>');
    if (fa.otras) {
      [['auth', 'Autenticación'], ['assoc', 'Asociación'], ['dns', 'DNS']].forEach(function (x) {
        var o = fa.otras[x[0]];
        if (o && o.n) lineas.push('<div class="apf-err-otro">' + x[1] + ': ' + num(o.n) + ' · ' + num(o.usuarios) + ' usu.</div>');
      });
    }
    if (p && (p.errores || []).length) lineas.push('<div class="apf-err-otro">Puerto: ' + p.errores.map(esc).join(', ') + '</div>');
    if (!lineas.length) return 'Ninguno' + (fa.hayDatos ? '' : ' <small class="iv-muted">(DHCP: actualiza el script)</small>');
    return lineas.join('');
  }

  function bloqueSwitch(ap, cls) {
    var W = window.MERAKI_SWITCHES;
    var cab = '<div class="apf-sw"><div class="apf-sw-top"><span class="apf-sw-tit">🔌 Conexión al switch</span>' +
      (W ? '<span class="iv-vivo">● en vivo</span><span class="ap-esp"></span><span class="iv-muted">actualizado ' + esc(String(W.generadoEn || '').slice(11, 16)) + '</span>' : '') + '</div>';
    var p = W ? buscarPuerto(ap) : null;
    var x = p ? null : excelDe(ap);
    if (!p && x) {
      return '<div class="apf-sw"><div class="apf-sw-top"><span class="apf-sw-tit">🔌 Conexión al switch</span><i class="dt-tag dt-tag-xl">según Excel</i></div>' +
        '<div class="apf-sw-camino"><span class="apf-sw-nodo">🗄️ ' + esc(x.sw) + '</span><span class="iv-muted">—</span>' +
        '<span class="apf-sw-puerto">' + (/^\d+$/.test(x.puerto) ? 'Puerto ' : '') + esc(x.puerto || '—') + '</span><span class="iv-muted">—</span>' +
        '<span class="apf-sw-nodo">📶 ' + esc(String(ap.nombre).split('/')[0]) + '</span></div>' +
        '<div class="apf-sw-grid">' +
          '<div><span>Errores</span><b>' + cajaErrores(ap, cls, null) + '</b></div>' +
          '<div><span>IP del switch</span><b>' + esc(x.ip || '—') + '</b></div>' +
          '<div><span>VLAN</span><b>' + esc(x.vlan || '—') + '</b></div>' +
          '<div><span>Enlace y PoE</span><b class="iv-muted">Solo en vivo (switch Meraki)</b></div>' +
        '</div></div>';
    }
    if (!p && ap.marca !== 'Meraki') return '';   // Ruckus u otra marca sin switch Meraki ni Excel: no se muestra el bloque
    if (!p) {
      var motivo = !W ? 'Todavía no hay datos de switches. Se cargan junto con los radios (cada 30 min o lo que hayas configurado).'
        : 'Sin información de switch: este AP no aparece en ningún switch Meraki (puede estar en un switch de otra marca o con LLDP/CDP apagado).';
      return cab + '<div class="apf-sw-nada">' + motivo + '</div>' +
        '<div class="apf-sw-grid apf-sw-grid1"><div><span>Errores</span><b>' + cajaErrores(ap, cls, null) + '</b></div></div></div>';
    }

    var fa = fallasAp(ap, cls), problemas = [];
    if (fa.dhcp && fa.dhcp.n) problemas.push(['error', 'Fallas de DHCP: ' + fa.dhcp.n]);
    if (fa.sinIp) problemas.push(['error', 'Usuarios sin IP (169.254): ' + fa.sinIp]);
    if (p.estado !== 'Connected') problemas.push(['error', 'Enlace caído']);
    if (/^(10|100) Mbps/.test(String(p.velocidad || ''))) problemas.push(['alerta', 'Negoció a ' + p.velocidad + ' (revisar cable)']);
    (p.errores || []).forEach(function (e) { problemas.push(['error', e]); });
    (p.avisos || []).forEach(function (e) { problemas.push(['alerta', e]); });

    var vlan = p.tipo === 'trunk' ? 'Troncal · nativa ' + (p.vlan == null ? '—' : p.vlan)
      : p.tipo === 'access' ? 'Acceso · VLAN ' + (p.vlan == null ? '—' : p.vlan) : '—';
    var enlace = p.estado === 'Connected' ? '<span class="ct-ok-txt">Conectado</span> · ' + esc(p.velocidad || '—')
      : '<span class="iv-rojo">Desconectado</span>';
    // PoE: si el puerto no entrega energía, se dice claramente (en vez de "0 W")
    var poe = p.poeW != null && p.poeW > 0 ? esc(String(p.poeW).replace('.', ',')) + ' W'
      : p.poeActivo === false ? 'No entrega PoE <small class="iv-muted">(¿inyector o fuente?)</small>'
      : p.poeActivo === true ? 'Activo <small class="iv-muted">(sin consumo reportado)</small>'
      : p.poeW === 0 ? '0 W <small class="iv-muted">(¿inyector o fuente?)</small>' : '—';
    return cab +
      '<div class="apf-sw-camino"><span class="apf-sw-nodo">🗄️ ' + esc(p.switch.nombre) + '</span><span class="iv-muted">—</span>' +
        '<span class="apf-sw-puerto">Puerto ' + esc(p.puerto) + '</span><span class="iv-muted">—</span>' +
        '<span class="apf-sw-nodo">📶 ' + esc(String(ap.nombre).split('/')[0]) + '</span></div>' +
      '<div class="apf-sw-grid">' +
        '<div><span>Errores</span><b>' + cajaErrores(ap, cls, p) + '</b></div>' +
        '<div><span>Enlace</span><b>' + enlace + '</b></div>' +
        '<div><span>PoE (promedio última hora)</span><b>' + poe + '</b></div>' +
        '<div><span>VLAN del puerto</span><b>' + esc(vlan) + '</b></div>' +
      '</div>' +
      (problemas.length ? '<div class="apf-sw-prob">' + problemas.map(function (x) {
        return '<span class="ct-al ct-al-' + x[0] + '">' + esc(x[1]) + '</span>';
      }).join('') + '</div>' : '') +
      '<div class="iv-muted apf-sw-pie">Red ' + esc(p.switch.red) + (p.switch.ip ? ' · IP ' + esc(p.switch.ip) : '') +
        ' · visto por ' + esc(p.vecino.protocolo) + '</div></div>';
  }

  // ----- Ruckus: radios y salud del RF (todo viene en la misma consulta de APs de la SZ)
  function duracion(seg) {
    seg = Number(seg);
    if (!seg && seg !== 0) return '—';
    var d = Math.floor(seg / 86400), h = Math.floor(seg % 86400 / 3600), m = Math.floor(seg % 3600 / 60);
    return d ? d + ' d ' + h + ' h' : h ? h + ' h ' + m + ' min' : m + ' min';
  }
  function valor(v, suf) { return v == null || v === '' ? '—' : esc(String(v)) + (suf || ''); }
  function radiosRuckus(ap, conectados) {
    var rf = ap.rf;
    if (!rf) return { radios: '<div class="iv-muted">Actualiza <b>sz_estado.py</b> para ver canales, potencia y salud del RF.</div>', ap: '', ssids: '' };
    var bandas = (rf.bandas || []).filter(function (b) { return b.canal != null || b.clientes != null || b.eirp != null; });
    var radios = bandas.length
      ? '<table class="apf-mini"><tr><th>Banda</th><th>Canal</th><th>Potencia</th><th>Usuarios</th></tr>' +
        bandas.map(function (b) {
          return '<tr><td>' + esc(b.banda) + '</td><td>' + valor(b.canal) + '</td><td>' + valor(b.eirp, b.eirp != null ? ' dBm' : '') + '</td><td>' + valor(b.clientes) + '</td></tr>';
        }).join('') + '</table>'
      : '<div class="iv-muted">' + (ap.estado === 'offline' ? 'El AP está sin conexión: no está transmitiendo.' : 'La SZ no reportó datos de radio para este AP.') + '</div>';
    var conSalud = bandas.filter(function (b) { return b.airtime != null || b.ruido != null || b.latencia != null || b.reintentos != null || b.fallas != null; });
    var salud = conSalud.length
      ? '<div class="ct-f-borde apf-bloque"><h4>Salud del RF</h4><div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr><th>Banda</th><th>Airtime (ocupación)</th><th>Ruido</th><th>Latencia</th><th>Reintentos</th><th>Fallas de conexión</th></tr></thead><tbody>' +
        conSalud.map(function (b) {
          function m(v, suf, flag) { return (flag ? '<span class="iv-rojo">⚠ ' : '') + valor(v, v != null ? suf : '') + (flag ? '</span>' : ''); }
          return '<tr><td>' + esc(b.banda) + '</td><td>' + m(b.airtime, ' %', b.flagAirtime) + '</td><td>' + m(b.ruido, ' dBm', b.flagRuido) +
            '</td><td>' + m(b.latencia, ' ms', b.flagLatencia) + '</td><td>' + m(b.reintentos, '', b.flagReintentos) + '</td><td>' + m(b.fallas, '', b.flagFallas) + '</td></tr>';
        }).join('') + '</tbody></table></div><div class="iv-muted ct-chico">⚠ = la SmartZone lo marca como problema</div></div>'
      : '';
    var marcas = (rf.alertas || []).map(function (x) { return '<span class="ct-al ct-al-alerta">' + esc(x) + '</span>'; }).join('');
    var datos = '<div>Encendido hace: ' + duracion(rf.uptimeSeg) + '</div>' +
      '<div>PoE: ' + valor(rf.poe) + '</div>' +
      '<div>Configuración: ' + valor(rf.configuracion) + '</div>' +
      (rf.vlanGestion != null ? '<div>VLAN de gestión: ' + valor(rf.vlanGestion) + '</div>' : '') +
      (rf.fallasConexion != null ? '<div>Fallas de conexión: ' + valor(rf.fallasConexion) + '</div>' : '') +
      (rf.gruposWlan ? '<div>Grupos WLAN: ' + valor(rf.gruposWlan) + '</div>' : '') +
      (marcas ? '<div class="apf-sw-prob">' + marcas + '</div>' : '');
    // SSID: se arman con los usuarios conectados a este AP
    var porSsid = {};
    conectados.forEach(function (c) {
      if (!c.ssid) return;
      var x = porSsid[c.ssid] = porSsid[c.ssid] || { n: 0, vl: {} };
      x.n++; if (c.vlan) x.vl[c.vlan] = (x.vl[c.vlan] || 0) + 1;
    });
    var ssids = Object.keys(porSsid).sort(comparar).map(function (k) {
      var x = porSsid[k], vlan = Object.keys(x.vl).sort(function (a, b) { return x.vl[b] - x.vl[a]; })[0];
      return '<span class="apf-ssid"><b>' + esc(k) + '</b>' + (vlan ? ' · VLAN ' + esc(vlan) : '') + ' · ' + x.n + (x.n === 1 ? ' usuario' : ' usuarios') + '</span>';
    }).join('');
    return { radios: radios, ap: datos, ssids: ssids, salud: salud };
  }

  /* ================= Switch y puerto desde Excel (proyectos documentados) =================
     Se guarda solo en este navegador (localStorage), nunca en GitHub. */
  var CLAVE_EXCEL = 'aps-switches-excel';
  function excelCargado() {
    try { return JSON.parse(localStorage.getItem(CLAVE_EXCEL) || 'null'); } catch (e) { return null; }
  }
  function clavesAp(ap) {
    var k = [], mac = soloHex(ap.mac), base = nombreBase(ap.nombre);
    if (mac.length === 12) k.push('m:' + mac);
    if (ap.serial && ap.serial.indexOf(':') === -1) k.push('s:' + String(ap.serial).toUpperCase());
    if (base) k.push('n:' + base);
    return k;
  }
  function excelDe(ap) {
    var X = excelCargado();
    if (!X || !X.filas) return null;
    var ks = clavesAp(ap);
    for (var i = 0; i < ks.length; i++) if (X.filas[ks[i]]) return X.filas[ks[i]];
    return null;
  }
  function claveDeTexto(v) {
    v = String(v == null ? '' : v).trim();
    if (!v) return null;
    var hex = soloHex(v);
    if (hex.length === 12 && /^[0-9a-f:\-\.\s]+$/i.test(v)) return 'm:' + hex;
    if (/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(v) || /^\d{9,14}$/.test(v)) return 's:' + v.toUpperCase();
    return 'n:' + nombreBase(v);
  }
  // Dónde está conectado el AP: en vivo (switch Meraki) y/o según Excel
  function switchDeAp(ap) {
    var p = buscarPuerto(ap), x = excelDe(ap);
    var vivo = p ? { sw: p.switch.nombre, puerto: String(p.puerto) } : null;
    var excel = x ? { sw: x.sw, puerto: String(x.puerto || ''), ip: x.ip, vlan: x.vlan } : null;
    var distinto = vivo && excel && (vivo.sw.toLowerCase() !== String(excel.sw).toLowerCase() ||
      vivo.puerto.replace(/\D+/g, '') !== excel.puerto.replace(/^.*?(\d+)$/, '$1'));
    return { vivo: vivo, excel: excel, distinto: distinto };
  }

  // --- Lector de .xlsx sin librerías (el .xlsx es un zip con XML adentro)
  function leerXlsx(buf) {
    var dv = new DataView(buf), u8 = new Uint8Array(buf);
    var fin = -1;
    for (var i = buf.byteLength - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
    if (fin < 0) return Promise.reject(new Error('El archivo no es un Excel válido (.xlsx).'));
    var n = dv.getUint16(fin + 10, true), pos = dv.getUint32(fin + 16, true), archivos = {};
    for (var k = 0; k < n; k++) {
      var metodo = dv.getUint16(pos + 10, true), tam = dv.getUint32(pos + 20, true);
      var ln = dv.getUint16(pos + 28, true), le = dv.getUint16(pos + 30, true), lc = dv.getUint16(pos + 32, true);
      var off = dv.getUint32(pos + 42, true);
      var nombre = new TextDecoder().decode(u8.subarray(pos + 46, pos + 46 + ln));
      archivos[nombre] = { metodo: metodo, tam: tam, off: off };
      pos += 46 + ln + le + lc;
    }
    function abrir(nombre) {
      var a = archivos[nombre];
      if (!a) return Promise.resolve(null);
      var ini = a.off + 30 + dv.getUint16(a.off + 26, true) + dv.getUint16(a.off + 28, true);
      var datos = u8.subarray(ini, ini + a.tam);
      if (a.metodo === 0) return Promise.resolve(new TextDecoder().decode(datos));
      if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Este navegador no puede leer .xlsx: guarda el archivo como CSV.'));
      var flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(flujo).text();
    }
    var hoja = Object.keys(archivos).filter(function (x) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(x); }).sort()[0];
    return Promise.all([abrir('xl/sharedStrings.xml'), abrir(hoja)]).then(function (r) {
      var xml = new DOMParser(), textos = [];
      if (r[0]) {
        var sst = xml.parseFromString(r[0], 'application/xml').getElementsByTagName('si');
        for (var i = 0; i < sst.length; i++) {
          var ts = sst[i].getElementsByTagName('t'), t = '';
          for (var j = 0; j < ts.length; j++) t += ts[j].textContent;
          textos.push(t);
        }
      }
      var filas = [], rows = xml.parseFromString(r[1] || '', 'application/xml').getElementsByTagName('row');
      for (var a = 0; a < rows.length; a++) {
        var fila = [], cs = rows[a].getElementsByTagName('c');
        for (var b = 0; b < cs.length; b++) {
          var ref = cs[b].getAttribute('r') || '', col = 0, letras = ref.replace(/\d+/g, '');
          for (var c = 0; c < letras.length; c++) col = col * 26 + (letras.charCodeAt(c) - 64);
          var tipo = cs[b].getAttribute('t'), v = cs[b].getElementsByTagName('v')[0], is = cs[b].getElementsByTagName('t')[0];
          var val = tipo === 's' ? textos[Number(v && v.textContent)] : tipo === 'inlineStr' ? (is && is.textContent) : (v && v.textContent);
          fila[(col || b + 1) - 1] = val == null ? '' : String(val);
        }
        filas.push(fila);
      }
      return filas;
    });
  }
  function leerCsv(texto) {
    var sep = (texto.split('\n')[0].match(/;/g) || []).length >= (texto.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    return texto.replace(/^\ufeff/, '').split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (l) {
      var out = [], cur = '', q = false;
      for (var i = 0; i < l.length; i++) {
        var ch = l[i];
        if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
        else if (ch === sep && !q) { out.push(cur); cur = ''; }
        else cur += ch;
      }
      out.push(cur);
      return out;
    });
  }
  function procesarTabla(filas, archivo) {
    if (!filas.length) throw new Error('El archivo está vacío.');
    var cab = filas[0].map(function (h) { return String(h || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); });
    function col(re) { for (var i = 0; i < cab.length; i++) if (re.test(cab[i])) return i; return -1; }
    var cAp = col(/^(ap|nombre|name|mac|serie|serial|equipo|punto)/), cSw = col(/switch|^sw\b|^sw /), cPt = col(/puerto|port|interfa/);
    var cIp = col(/^ip|ip del sw|ip sw|ip switch/), cVl = col(/vlan/);
    if (cAp < 0 || cSw < 0 || cPt < 0) throw new Error('No encontré las columnas. La primera fila debe tener: AP, Switch y Puerto.');
    var datos = {}, total = 0;
    filas.slice(1).forEach(function (f) {
      var k = claveDeTexto(f[cAp]);
      if (!k || !String(f[cSw] || '').trim()) return;
      total++;
      datos[k] = { ap: String(f[cAp]).trim(), sw: String(f[cSw]).trim(), puerto: String(f[cPt] || '').trim(),
        ip: cIp >= 0 ? String(f[cIp] || '').trim() : '', vlan: cVl >= 0 ? String(f[cVl] || '').trim() : '' };
    });
    // ¿Cuáles APs del Excel existen en las controladoras?
    var claves = {};
    datosAps().forEach(function (a) { clavesAp(a).forEach(function (k) { claves[k] = 1; }); });
    var noEncontrados = Object.keys(datos).filter(function (k) { return !claves[k]; }).map(function (k) { return datos[k].ap; });
    var X = { archivo: archivo, cargado: new Date().toLocaleString('es-EC'), filas: datos, total: total, noEncontrados: noEncontrados };
    localStorage.setItem(CLAVE_EXCEL, JSON.stringify(X));
    return X;
  }
  function panelExcel(def) {
    var X = excelCargado(), res = def.S.excelMsg || '';
    return '<div class="ap-ajustes ap-excel"><div class="ap-aj-top"><b>📥 Switches y puertos desde Excel</b>' +
      '<span class="ap-esp"></span><button type="button" class="ap-ico" data-excel-cerrar="1" title="Cerrar">✕</button></div>' +
      '<p class="ap-aj-tip">La primera fila debe tener los títulos <b>AP</b> (nombre, MAC o serie), <b>Switch</b> y <b>Puerto</b>. Opcional: <b>IP switch</b> y <b>VLAN</b>. ' +
        'Sirve .xlsx o .csv. Los datos se quedan solo en esta computadora.</p>' +
      '<label class="ap-excel-zona" id="ap-excel-zona"><input type="file" id="ap-excel-archivo" accept=".xlsx,.csv" hidden>' +
        'Arrastra el archivo aquí o <u>haz clic para elegirlo</u></label>' +
      (res ? '<div class="ap-excel-res">' + res + '</div>' : '') +
      (X ? '<div class="ap-excel-res">Cargado: <b>' + esc(X.archivo) + '</b> (' + esc(X.cargado) + ') · ' + num(X.total) + ' filas' +
        (X.noEncontrados && X.noEncontrados.length ? ' · <span class="iv-rojo">' + num(X.noEncontrados.length) + ' APs no encontrados</span>' +
          '<details><summary>Ver cuáles</summary><small>' + X.noEncontrados.slice(0, 200).map(esc).join(', ') + '</small></details>' : ' · todos encontrados ✔') + '</div>' : '') +
      '<div class="ap-aj-bot"><button type="button" class="iv-btn iv-btn-sec" data-excel-plantilla="1">⬇ Descargar plantilla</button>' +
        (X ? '<button type="button" class="iv-btn iv-btn-sec" data-excel-borrar="1">Borrar datos cargados</button>' : '') + '</div></div>';
  }
  function cargarArchivoExcel(cont, def, file) {
    if (!file) return;
    var esCsv = /\.csv$/i.test(file.name);
    def.S.excelMsg = 'Leyendo ' + esc(file.name) + '…'; cont._pintar();
    var lect = esCsv ? file.text().then(leerCsv) : file.arrayBuffer().then(leerXlsx);
    lect.then(function (filas) {
      var X = procesarTabla(filas, file.name);
      def.S.excelMsg = '✔ Listo: ' + num(X.total) + ' APs con switch y puerto.';
      cont._pintar();
    }).catch(function (e) { def.S.excelMsg = '<span class="iv-rojo">❌ ' + esc(e.message || e) + '</span>'; cont._pintar(); });
  }
  function descargarPlantilla() {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeffAP;Switch;Puerto;IP switch;VLAN\r\njbg-alberguesanchezaguilar_4;SW-ALB-PISO1;Gi1/0/12;10.98.212.1;80\r\n'], { type: 'text/csv;charset=utf-8' }));
    a.download = 'plantilla_switches_aps.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ================= Reinicio de AP (lo ejecuta acciones.py en esta máquina) ================= */
  var REINICIABLES = { Meraki: 1, Ruckus: 1, Huawei: 1, Omada: 1, Aruba: 1 };
  function apSeleccionado(def) {
    var D = def.S.detalle;
    if (!D || D.tipo !== 'ap') return null;
    return datosAps().filter(function (a) { return a.serial === D.key; })[0] || null;
  }
  function modal(cont, html) { cont.querySelector('#ap-modal').innerHTML = '<div class="ap-modal-fondo"><div class="ap-modal">' + html + '</div></div>'; }
  function cargarAcciones(listo) {
    // El token lo deja acciones.py en acciones.local.js cada vez que arranca
    var s = document.createElement('script');
    s.src = 'acciones.local.js?t=' + Date.now();
    s.onload = function () { s.remove(); listo(window.ACCIONES || null); };
    s.onerror = function () { s.remove(); listo(null); };
    document.head.appendChild(s);
  }
  function pedirReinicio(cont, def) {
    var ap = apSeleccionado(def);
    if (!ap) {
      modal(cont, '<div class="ap-modal-tit">ℹ️ Selecciona un AP</div><p class="ap-modal-txt">Haz clic en un AP de la tabla y luego en <b>Reiniciar AP</b>.</p>' +
        '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Entendido</button></div>');
      return;
    }
    if (!REINICIABLES[ap.marca] || ap.porSwitch || ap.r1) {
      modal(cont, '<div class="ap-modal-tit">ℹ️ No disponible</div><p class="ap-modal-txt">Reiniciar APs de <b>' + esc(ap.r1 ? 'Ruckus One' : ap.marca) + '</b> todavía no está disponible.</p>' +
        '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Entendido</button></div>');
      return;
    }
    var n = infoAp(ap).conectados.length;
    modal(cont, '<div class="ap-modal-tit">⚠️ ¿Se procederá con el reinicio?</div>' +
      '<p class="ap-modal-txt">AP: <b>' + esc(nombreBase(ap.nombre) ? String(ap.nombre).split('/')[0] : ap.nombre) + '</b><br>' +
      '<span class="iv-muted">' + esc(ap.marca + ' · ' + ap.controladora) + '</span><br>' +
      (ap.estado === 'offline' ? '<span class="iv-rojo">El AP figura como caído: es posible que no reciba la orden.</span>'
        : n ? '<span class="iv-rojo">' + n + (n === 1 ? ' usuario conectado perderá' : ' usuarios conectados perderán') + ' el WiFi unos 2 a 3 minutos.</span>'
        : 'No tiene usuarios conectados en este momento.') + '</p>' +
      '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">No</button>' +
      '<button type="button" class="iv-btn ap-btn-peligro" data-rein-si="1">Sí, reiniciar</button></div>');
    cont._reinAp = ap; cont._reinN = n;
  }
  function ejecutarReinicio(cont, def, boton) {
    var ap = cont._reinAp;
    if (!ap) return;
    boton.disabled = true; boton.textContent = 'Enviando…';
    var fin = function (ok, msg) {
      modal(cont, '<div class="ap-modal-tit">' + (ok ? '✔ Orden enviada' : '❌ No se pudo reiniciar') + '</div>' +
        '<p class="ap-modal-txt">' + esc(msg) + (ok ? '<br><span class="iv-muted">El AP volverá en 2 a 3 minutos. El estado se actualiza en la próxima consulta de la controladora.</span>' : '') + '</p>' +
        '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Cerrar</button></div>');
    };
    cargarAcciones(function (A) {
      if (!A || !A.token) {
        fin(false, 'El programa de acciones no está corriendo. En una terminal: cd D:\\Documentos\\Meraki y luego python acciones.py');
        return;
      }
      fetch(A.url + '/reiniciar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: A.token, marca: ap.marca, controladora: ap.cuenta || ap.controladora, nombre: ap.nombre,
          mac: ap.mac, serial: serieVisible(ap.serial), hwId: ap.hwId || null, sitio: (ap.gwn && ap.gwn.redId) || null, usuarios: cont._reinN })
      }).then(function (r) { return r.json(); })
        .then(function (r) { fin(!!r.ok, r.ok ? r.mensaje : r.error); })
        .catch(function () { fin(false, 'El programa de acciones no responde. Revisa que esté corriendo: python acciones.py'); });
    });
  }

  /* ---------- Borrar APs caídos (quedan en "Borrados" con su motivo y se pueden restaurar) ---------- */
  var MOTIVOS_BAJA = ['Cliente canceló', 'AP retirado', 'Reemplazado por otro', 'Otro'];
  function apPorClave(clave) {
    return datosAps().filter(function (a) { return a.marca + '|' + a.serial === clave; })[0] || null;
  }
  function recargarHistorial(listo) {
    var s = document.createElement('script');
    s.src = 'historial.local.js?t=' + Date.now();
    s.onload = s.onerror = function () { s.remove(); if (listo) listo(); };
    document.head.appendChild(s);
  }
  function pedirBorrado(cont, clave) {
    var ap = apPorClave(clave);
    if (!ap) return;
    modal(cont, '<div class="ap-modal-tit">🗑 ¿Borrar este AP?</div>' +
      '<p class="ap-modal-txt"><b>' + esc(ap.nombre) + '</b><br><span class="iv-muted">' + esc(ap.marca + ' · ' + ap.controladora) +
        (ap.caidaDesde ? ' · caído desde ' + esc(fechaCorta(ap.caidaDesde)) : '') + '</span></p>' +
      '<label class="ap-modal-campo">Motivo<select id="ap-baja-motivo">' + MOTIVOS_BAJA.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select></label>' +
      '<label class="ap-modal-campo">Comentario (opcional)<input id="ap-baja-com" maxlength="300" placeholder="Ej.: ticket 4821"></label>' +
      '<p class="ap-modal-txt iv-muted">Queda guardado en 🗑 Borrados, con su motivo, y se puede restaurar.</p>' +
      '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Cancelar</button>' +
      '<button type="button" class="iv-btn ap-btn-peligro" data-borrar-si="' + esc(clave) + '">Borrar</button></div>');
  }
  function enviarAccion(ruta, datos, listo) {
    cargarAcciones(function (A) {
      if (!A || !A.token) return listo(false, 'El programa de acciones no está corriendo. En una terminal: cd D:\\Documentos\\Meraki y luego python acciones.py');
      datos.token = A.token;
      fetch(A.url + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
        .then(function (r) { return r.json(); })
        .then(function (r) { listo(!!r.ok, r.error || '', r); })
        .catch(function () { listo(false, 'El programa de acciones no responde. Revisa que esté corriendo: python acciones.py'); });
    });
  }
  function ejecutarBorrado(cont, boton) {
    var clave = boton.getAttribute('data-borrar-si'), ap = apPorClave(clave) || {};
    var motivo = cont.querySelector('#ap-baja-motivo').value, com = cont.querySelector('#ap-baja-com').value.trim();
    boton.disabled = true; boton.textContent = 'Borrando…';
    enviarAccion('/borrar', { clave: clave, motivo: motivo, comentario: com, nombre: ap.nombre, marca: ap.marca, controladora: ap.controladora, mac: ap.mac },
      function (ok, err) {
        if (!ok) {
          modal(cont, '<div class="ap-modal-tit">❌ No se pudo borrar</div><p class="ap-modal-txt">' + esc(err) + '</p>' +
            '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Cerrar</button></div>');
          return;
        }
        cont.querySelector('#ap-modal').innerHTML = '';
        if (cont._def && cont._def.S.detalle && cont._def.S.detalle.key === (ap.serial || '')) cont._def.S.detalle = null;
        recargarHistorial(function () { cont._pintar(); });
      });
  }
  function verBorrados(cont) {
    recargarHistorial(function () {
      var B = (window.AP_HISTORIAL || {}).borrados || {};
      var ks = Object.keys(B).sort(function (a, b) { return String((B[b].baja || {}).fecha).localeCompare(String((B[a].baja || {}).fecha)); });
      modal(cont, '<div class="ap-modal-tit">🗑 APs borrados (' + ks.length + ')</div>' +
        (ks.length ? '<div class="ap-borrados"><table class="iv-tabla"><thead><tr><th>AP</th><th>Borrado</th><th>Motivo</th><th></th></tr></thead><tbody>' +
          ks.map(function (k) {
            var r = B[k], b = r.baja || {};
            return '<tr><td><b>' + esc(r.n || k) + '</b><br><small class="iv-muted">' + esc((r.m || '') + ' · ' + (r.c || '') + (r.ip ? ' · ' + r.ip : '')) + '</small></td>' +
              '<td>' + esc(fechaCorta(b.fecha)) + '</td><td>' + esc(b.motivo || '') + (b.comentario ? '<br><small class="iv-muted">' + esc(b.comentario) + '</small>' : '') + '</td>' +
              '<td><button type="button" class="iv-btn iv-btn-sec" data-restaurar="' + esc(k) + '">Restaurar</button></td></tr>';
          }).join('') + '</tbody></table></div>'
          : '<p class="ap-modal-txt iv-muted">No hay APs borrados.</p>') +
        '<p class="ap-modal-txt iv-muted">Si un AP borrado vuelve a conectarse, regresa solo a la lista.</p>' +
        '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Cerrar</button></div>');
      var m = cont.querySelector('.ap-modal'); if (m) m.classList.add('ap-modal-ancho');
    });
  }
  function restaurarAp(cont, boton) {
    var clave = boton.getAttribute('data-restaurar'), r = (((window.AP_HISTORIAL || {}).borrados || {})[clave]) || {};
    boton.disabled = true; boton.textContent = 'Restaurando…';
    enviarAccion('/restaurar', { clave: clave, nombre: r.n, marca: r.m, controladora: r.c, mac: r.mac }, function (ok, err) {
      if (!ok) { boton.textContent = 'Error'; boton.title = err; return; }
      recargarHistorial(function () { cont._pintar(); verBorrados(cont); });
    });
  }

  /* ================= Detalle abajo de la tabla (formato tipo SmartZone, igual para todas las marcas) ================= */
  function abrirDetalle(cont, def, tipo, key) {
    var S = def.S;
    var tab = S.detalle && S.detalle.tipo === tipo ? S.detalle.tab : 'general';
    if (tipo === 'cli') tab = 'general';
    S.detalle = { tipo: tipo, key: key, tab: tab };
    cont._pintar();
    var d = cont.querySelector('#ap-detalle');
    if (d && d.scrollIntoView) d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function infoAp(ap) {
    var R = window.MERAKI_RADIOS, rd = R && R.aps ? R.aps[ap.serial] : null;
    var macAp = soloHex(ap.mac);
    var idx = clientesPorAp(), vistos = {}, cls = [];
    (idx['s:' + ap.serial] || []).concat(macAp.length === 12 ? idx['m:' + macAp] || [] : []).forEach(function (c) {
      var k = c.marca + '|' + c.mac;
      if (!vistos[k]) { vistos[k] = 1; cls.push(c); }
    });
    cls.sort(function (a, b) { return (b.estado === 'online') - (a.estado === 'online') || (b.kb || 0) - (a.kb || 0); });
    var conectados = cls.filter(function (c) { return c.estado === 'online'; });
    var kb = cls.reduce(function (t, c) { return t + (c.kb || 0); }, 0);
    // SSID: VLAN y usuarios según los dispositivos conectados
    var porSsid = {};
    conectados.forEach(function (c) {
      if (!c.ssid) return;
      var x = porSsid[c.ssid] = porSsid[c.ssid] || { n: 0, vl: {}, bd: {} };
      x.n++; if (c.vlan) x.vl[c.vlan] = (x.vl[c.vlan] || 0) + 1;
      if (c.banda) x.bd[c.banda] = 1;
    });
    function vlanDe(n) {
      var x = porSsid[n]; if (!x) return '';
      return Object.keys(x.vl).sort(function (a, b) { return x.vl[b] - x.vl[a]; })[0] || '';
    }
    function bandaDe(n) {
      var x = porSsid[n]; if (!x) return '';
      return ['2.4G', '5G', '6G'].filter(function (b) { return x.bd[b]; }).join(' · ');
    }
    // Una sola línea por SSID, con sus bandas al lado
    var oc = ap.ocultas || {};
    var ssids = ap.wlans && ap.wlans.length
      ? ap.wlans.map(function (w) { return { nombre: w.ssid, bandas: (w.bandas || []).join(' · '), vlan: (w.vlan != null && w.vlan !== '') ? String(w.vlan) : (vlanDe(w.ssid) || ''), n: porSsid[w.ssid] ? porSsid[w.ssid].n : 0, oculto: w.oculto != null ? w.oculto : !!oc[w.ssid] }; })
      : rd && rd.ssids && rd.ssids.length
      ? rd.ssids.map(function (s) { return { nombre: s.nombre, bandas: (s.bandas || []).join(' · '), vlan: (s.vlan != null && s.vlan !== '') ? String(s.vlan) : (vlanDe(s.nombre) || ''), n: porSsid[s.nombre] ? porSsid[s.nombre].n : 0, oculto: s.visible === false || !!oc[s.nombre] }; })
      : Object.keys(porSsid).sort(comparar).map(function (k) { return { nombre: k, bandas: bandaDe(k), vlan: vlanDe(k), n: porSsid[k].n, oculto: !!oc[k] }; });
    return { R: R, rd: rd, cls: cls, conectados: conectados, kb: kb, ssids: ssids, completos: !!((ap.wlans && ap.wlans.length) || (rd && rd.ssids && rd.ssids.length)) };
  }

  function filasSwitch(ap) {
    var W = switchDeAp(ap), d = W.vivo || W.excel;
    var tag = W.vivo ? ' <i class="dt-tag dt-tag-vivo">en vivo</i>' : W.excel ? ' <i class="dt-tag dt-tag-xl">Excel</i>' : '';
    var aviso = W.distinto ? '<div class="iv-rojo ct-chico">⚠ El Excel dice ' + esc(W.excel.sw) + ' · ' + esc(W.excel.puerto) + '</div>' : '';
    return fila('Switch', d ? esc(d.sw) + tag : '') +
      fila('Puerto', d && d.puerto ? (/^\d+$/.test(d.puerto) ? 'Puerto ' : '') + esc(d.puerto) + aviso : '');
  }
  function fila(et, v) { return '<div class="dt-f"><span>' + et + '</span><b>' + (v == null || v === '' ? '<i class="iv-muted">—</i>' : v) + '</b></div>'; }
  function seccion(titulo, cuerpo, extra) {
    return '<div class="dt-sec' + (extra ? ' ' + extra : '') + '"><div class="dt-sec-tit">' + titulo + '</div><div class="dt-sec-cuerpo">' + cuerpo + '</div></div>';
  }
  function tablaUsuarios(cls) {
    if (!cls.length) return '<div class="iv-muted">Sin usuarios en la última hora' + (window.MERAKI_CLIENTES || window.SZ_CLIENTES ? '.' : ' (los dispositivos se cargan cada 15 minutos).') + '</div>';
    return '<div class="iv-tabla-wrap"><table class="iv-tabla dt-tabla"><thead><tr><th>Hostname</th><th>IP</th><th>MAC</th><th>SSID</th><th>VLAN</th><th>Canal</th><th>Señal</th><th>Conectado desde</th><th>Consumo</th><th>Estado</th></tr></thead><tbody>' +
      cls.map(function (c) {
        return '<tr><td>' + (c.nombre ? '<b>' + esc(c.nombre) + '</b>' : '<span class="iv-muted">—</span>') + '</td><td>' + esc(c.ip || '—') +
          '</td><td><code>' + esc(c.mac) + '</code></td><td>' + esc(c.ssid || '—') + '</td><td>' + esc(c.vlan || '—') +
          '</td><td>' + esc(c.canal || '—') + '</td><td>' + esc(c.senal || '—') + '</td><td><small>' + esc(c.desde || '—') +
          '</small></td><td>' + esc(tamano(c.kb) || '—') + '</td><td>' + badge(PANTALLAS['clientes-buscar'], c.estado) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function exportarUsuariosAp(cls, nombre) {
    var cab = ['Hostname', 'IP', 'MAC', 'SSID', 'VLAN', 'Canal', 'Señal', 'Conectado desde', 'Consumo', 'Estado'];
    var lineas = [cab.join(';')].concat(cls.map(function (c) {
      return [c.nombre, c.ip, c.mac, c.ssid, c.vlan, c.canal, c.senal, c.desde, tamano(c.kb), c.estado === 'online' ? 'Conectado' : 'Desconectado']
        .map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';');
    }));
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'usuarios_' + String(nombre || 'ap').split('/')[0] + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function detalleAp(cont, def, ap) {
    var S = def.S, tab = S.detalle.tab || 'general';
    var I = infoAp(ap), rk = ap.marca === 'Ruckus' && !ap.porSwitch && !ap.r1 ? radiosRuckus(ap, I.conectados) : null, rf = ap.rf || {};
    var p = partesNombre(ap.nombre);
    var fa = fallasAp(ap, I.cls);
    cont._detUsuarios = I.cls; cont._detNombre = ap.nombre;
    var gen = ((ap.r1 ? window.R1_DATOS : ap.marca === 'Grandstream' ? window.GWN_DATOS : ap.marca === 'Omada' ? window.OMADA_DATOS : ap.marca === 'Aruba' ? window.ARUBA_DATOS : ap.marca === 'Ruckus' ? window.SZ_DATOS : ap.marca === 'Huawei' ? window.HW_DATOS : ap.marca === 'Cisco' && !ap.porSwitch ? window.CISCO_DATOS : window.MERAKI_DATOS) || {}).generadoEn;

    var tabs = [['general', 'General'], ['usuarios', 'Usuarios (' + num(I.conectados.length) + ')'], ['radios', 'Radios y RF'],
      ['switch', 'Switch y errores'], ['eventos', 'Eventos']];
    var cab = '<div class="dt-cab"><span class="dt-ico">📶</span><b class="dt-nom">' + esc(p.aux ? p.login + '_' + p.aux : ap.nombre) + '</b>' +
      (p.ubic ? '<span class="apf-ubic">' + esc(p.ubic) + '</span>' : '') + badge(PANTALLAS['aps-buscar'], ap.estado, ap.motivo) +
      '<span class="iv-muted">' + esc(ap.marca + ' · ' + ap.controladora) + (gen ? ' · actualizado ' + esc(String(gen).slice(11, 16) || gen) : '') + '</span><span class="ap-esp"></span>' +
      '<button type="button" class="iv-btn iv-btn-sec" data-recargar-det="1">⟳ Recargar</button>' +
      (ap.marca === 'Meraki' ? '<a class="iv-btn iv-btn-sec" href="https://dashboard.meraki.com" target="_blank" rel="noopener">Abrir Meraki ↗</a>' : '') +
      '<button type="button" class="ap-ico" data-cerrar-det="1" title="Cerrar">✕</button></div>' +
      '<div class="dt-tabs">' + tabs.map(function (t) {
        return '<button type="button" data-tab="' + t[0] + '"' + (t[0] === tab ? ' class="activo"' : '') + '>' + t[1] + '</button>';
      }).join('') + '</div>';

    var cuerpo = '';
    if (tab === 'general') {
      var dhcpTxt = fa.dhcp && fa.dhcp.n ? '<span class="iv-rojo">' + num(fa.dhcp.n) + ' fallas · ' + num(fa.dhcp.usuarios) + ' usuarios</span>' : (fa.hayDatos ? 'Ninguna' : '');
      var info = fila('Nombre', esc(ap.nombre)) + fila('MAC', '<code>' + esc(ap.mac || '') + '</code>') + fila('Serie', esc(serieVisible(ap.serial))) +
        fila('Modelo', esc(ap.modelo)) + fila('Firmware', esc(ap.version)) + fila('IP', esc(ap.ip)) +
        fila('Ubicación', esc(p.ubic || ap.ubic || '')) +
        fila('Coordenadas GPS', ap.gps ? '<a class="dt-link" href="https://www.google.com/maps?q=' + ap.gps[0] + ',' + ap.gps[1] + '" target="_blank" rel="noopener">' +
          ap.gps[0] + ', ' + ap.gps[1] + ' ↗</a>' : '') + filasSwitch(ap) + (ap.etiquetas ? fila('Etiquetas', esc(ap.etiquetas)) : '');
      var estado = fila('Conexión', badge(PANTALLAS['aps-buscar'], ap.estado, ap.motivo)) + fila('Último reporte', esc(ap.ultimo || '')) +
        (ap.marca === 'Ruckus' ? fila('Encendido hace', rf.uptimeSeg != null ? duracion(rf.uptimeSeg) : '') + fila('Configuración', esc(rf.configuracion || '')) +
          fila('PoE', esc(rf.poe || '')) + fila('VLAN de gestión', rf.vlanGestion == null ? '' : esc(rf.vlanGestion)) : '') +
        (ap.marca === 'Huawei' ? fila('Encendido hace', ap.uptimeSeg != null ? duracion(ap.uptimeSeg) : '') + fila('ID en la AC', esc(ap.hwId)) : '') +
        (ap.gwn ? fila('Encendido hace', ap.gwn.uptimeSeg != null ? duracion(ap.gwn.uptimeSeg) : (segConectado(ap) != null ? duracion(segConectado(ap)) : '')) + fila('IP pública', esc(ap.gwn.ipPublica || '')) +
          fila('Canales', esc([ap.gwn.canal24 ? '2.4 GHz: ' + ap.gwn.canal24 : '', ap.gwn.canal5 ? '5 GHz: ' + ap.gwn.canal5 : ''].filter(Boolean).join(' · '))) +
          fila(ap.marca === 'Omada' ? 'Consumo (Omada)' : ap.marca === 'Aruba' ? 'Consumo (Central)' : 'Consumo (GDMS)', esc(tamano(ap.gwn.kb) || '')) +
          fila('CPU / memoria', ap.gwn.cpu != null ? esc(ap.gwn.cpu + ' % · ' + (ap.gwn.memoria != null ? ap.gwn.memoria + ' %' : '—')) : '') : '') +
        (ap.cisco ? fila('Encendido hace', ap.uptimeSeg != null ? duracion(ap.uptimeSeg) : '') + fila('Modo', esc(ap.cisco.modo || '')) +
          fila('Último reinicio por', esc(ap.cisco.motivoReinicio || '')) : '') +
        fila('Usuarios conectados', num(I.conectados.length)) + fila('Vistos última hora', num(I.cls.length)) +
        fila('Consumo última hora', tamano(I.kb) || '0 KB') + (ap.marca === 'Meraki' ? fila('Fallas DHCP (1 h)', dhcpTxt) : '');
      var ubic = ap.r1
        ? fila('Controladora', 'Ruckus One (nube)') + fila('Venue', esc(ap.grupo || '')) + fila('Grupo AP', esc((ap.ruta[1] || [])[1] || ''))
        : ap.marca === 'Ruckus'
        ? fila('Controladora', 'Ruckus ' + esc(ap.controladora)) + fila('Dominio', esc((ap.dominioRuta && ap.dominioRuta.length ? ap.dominioRuta.join(' › ') : ap.dominio) || 'System')) +
          fila('Zona', esc(ap.zona || '')) + fila('Grupo AP', esc(ap.grupoAp || '')) + (rf.gruposWlan ? fila('Grupos WLAN', esc(rf.gruposWlan)) : '')
        : fila('Marca', esc(ap.marca)) + fila(ap.marca === 'Meraki' ? 'Organización' : 'Controladora', esc(ap.controladora)) +
          fila(ap.marca === 'Huawei' ? 'Grupo AP' : ap.cisco ? 'Site tag' : 'Red', esc(ap.grupo || '')) +
          (ap.cisco ? fila('Policy tag', esc(ap.cisco.policyTag || '')) + fila('RF tag', esc(ap.cisco.rfTag || '')) : '') +
          (p.login ? fila('Login (sede)', esc(p.login)) : '') + (p.aux ? fila('Auxiliar', esc(p.aux)) : '');
      var wlans = I.ssids.length
        ? '<table class="iv-tabla dt-tabla"><thead><tr><th>SSID (' + I.ssids.length + ')</th><th>Bandas</th><th>VLAN</th><th>Usuarios</th></tr></thead><tbody>' +
          I.ssids.map(function (x) {
            return '<tr><td><b>' + esc(x.nombre) + '</b>' + (x.oculto ? ' <span class="dt-oculta">Oculta</span>' : '') + '</td><td>' + esc(x.bandas || '—') +
              '</td><td>' + esc(x.vlan || '—') + '</td><td>' + num(x.n) + '</td></tr>';
          }).join('') + '</tbody></table>' +
          (I.completos ? '' : '<div class="iv-muted ct-chico">Solo se ven los SSID con usuarios: actualiza el script para ver todos.</div>')
        : '<div class="iv-muted">' + (ap.estado === 'offline' ? 'El AP está sin conexión: no está transmitiendo.' : 'Sin SSID con usuarios en este momento.') + '</div>';
      cuerpo = '<div class="dt-grid2">' + seccion('Datos del AP', '<div class="dt-cols">' + info + '</div>') +
        seccion('Resumen de estado', '<div class="dt-cols">' + estado + '</div>') + '</div>' +
        '<div class="dt-grid2">' + seccion('Ubicación en la controladora', '<div class="dt-cols">' + ubic + '</div>') +
        seccion('WLANs / SSID', wlans) + '</div>' +
        (rk && rk.ap.indexOf('ct-al') !== -1 ? seccion('Marcas de la SmartZone', rk.ap.slice(rk.ap.indexOf('<div class="apf-sw-prob">'))) : '');
    } else if (tab === 'usuarios') {
      cuerpo = seccion('Usuarios en este AP <span class="ap-esp"></span><button type="button" class="ap-ico" data-export-det="1" title="Exportar a Excel (CSV)">⬇</button>',
        tablaUsuarios(I.cls), 'dt-sec-flex');
    } else if (tab === 'radios') {
      var radios = rk ? rk.radios : I.rd && I.rd.radios && I.rd.radios.length
        ? '<table class="iv-tabla dt-tabla"><thead><tr><th>Banda</th><th>Canal</th><th>Ancho</th><th>Potencia</th></tr></thead><tbody>' +
          I.rd.radios.map(function (r) {
            return '<tr><td>' + esc(r.banda) + '</td><td>' + esc(r.canal == null ? '—' : r.canal) + '</td><td>' + esc(r.ancho || '—') + '</td><td>' + esc(r.potencia || '—') + '</td></tr>';
          }).join('') + '</tbody></table>' + (I.R && I.R.generadoEn ? '<div class="iv-muted ct-chico">Radios actualizados ' + esc(I.R.generadoEn) + '</div>' : '')
        : '<div class="iv-muted">' + (ap.estado === 'offline' ? 'El AP está sin conexión: no está transmitiendo.'
          : ap.marca === 'Meraki' ? 'Todavía no hay datos de radios para este AP. El script los trae cada 30 minutos.' : 'Radios de ' + esc(ap.marca) + ': próximamente.') + '</div>';
      if (ap.marca === 'Huawei' && I.conectados.length) {
        var porBanda = {};
        I.conectados.forEach(function (c) { var b = c.canal || '—'; porBanda[b] = (porBanda[b] || 0) + 1; });
        radios += '<div class="ct-chico" style="margin-top:6px">Usuarios por banda: ' + Object.keys(porBanda).sort().map(function (b) { return esc(b) + ': <b>' + porBanda[b] + '</b>'; }).join(' · ') + '</div>';
      }
      cuerpo = seccion('Radios', radios) + (rk && rk.salud ? rk.salud.replace('ct-f-borde apf-bloque', 'dt-sec').replace('<h4>Salud del RF</h4>', '<div class="dt-sec-tit">Salud del RF</div>') : '');
    } else if (tab === 'switch') {
      var sw = bloqueSwitch(ap, I.cls);
      cuerpo = sw || seccion('Conexión y errores', '<div class="dt-cols">' +
        fila('Switch', '<span class="iv-muted">La controladora no informa el switch; si el AP cuelga de un switch Meraki o está en el Excel, saldrá aquí.</span>') +
        fila('PoE', esc(rf.poe || '')) + fila('Fallas de conexión', rf.fallasConexion == null ? '' : esc(rf.fallasConexion)) + '</div>');
    } else {
      var ev = ((ap.hist || {}).ev || []).slice().reverse();
      var TXT_EV = { caida: '🔴 Se cayó', subida: '🟢 Volvió', volvio: '↩️ Volvió después de borrado', restaurado: '↩️ Restaurado' };
      cuerpo = seccion('Eventos del AP', ev.length ? '<table class="iv-tabla dt-eventos"><tbody>' + ev.map(function (e) {
          return '<tr><td>' + esc(fechaCorta(e[1])) + '</td><td>' + (TXT_EV[e[0]] || esc(e[0])) +
            (e[0] === 'subida' && typeof e[2] === 'number' ? ' <span class="iv-muted">· estuvo caído ' + esc(duracion(e[2])) + '</span>'
              : typeof e[2] === 'string' ? ' <span class="iv-muted">· ' + esc(e[2]) + '</span>' : '') + '</td></tr>';
        }).join('') + '</tbody></table><p class="iv-muted ct-chico">Registro propio de la plataforma (últimos 90 días).</p>'
        : '<div class="iv-muted">Sin caídas registradas desde que se activó el historial.</div>');
    }
    return '<div class="iv-card dt">' + cab + '<div class="dt-cuerpo">' + cuerpo + '</div></div>';
  }

  function detalleCliente(cont, def, c) {
    var ap = apDeCliente(c);
    var disp = fila('Hostname', esc(c.nombre || '')) + fila('MAC', '<code>' + esc(c.mac) + '</code>') + fila('IP', esc(c.ip || '')) +
      fila('Usuario', esc(c.usuario || '')) + fila('Sistema', esc(c.so || c.fabricante || ''));
    var con = fila('Estado', badge(PANTALLAS['clientes-buscar'], c.estado)) + fila('SSID', esc(c.ssid || '')) + fila('VLAN', esc(c.vlan || '')) +
      fila('Canal', esc(c.canal || canalesAp(ap))) + fila('Señal', esc(c.senal || '')) + fila('Conectado desde', esc(c.desde || '')) +
      fila('Última vez visto', esc(c.ultimo || '')) + fila('Consumo', esc(tamano(c.kb) || '')) +
      (/^169\.254\./.test(String(c.ip || '')) ? fila('Aviso', '<span class="iv-rojo">Sin IP del DHCP (169.254)</span>') : '');
    var apTxt = c.ap || ap ? (ap ? '<button type="button" class="ap-link dt-link" data-ir-ap="' + esc(ap.serial) + '" title="Ir al AP en Puntos de Acceso">' + esc(c.ap || ap.nombre) + ' ›</button>' : esc(c.ap)) : '';
    var enAp = fila('AP', apTxt) + fila('Marca', esc(c.marca)) + fila(c.marca === 'Meraki' ? 'Organización' : 'Controladora', esc(c.controladora)) +
      (c.marca === 'Ruckus' ? fila('Dominio', esc(c.dominio || 'System')) + fila('Zona', esc(c.zona || '')) + fila('Grupo AP', esc(c.grupoAp || ''))
        : fila('Red', esc(c.grupo || ''))) + (ap ? fila('Estado del AP', badge(PANTALLAS['aps-buscar'], ap.estado)) : '');
    return '<div class="iv-card dt"><div class="dt-cab"><span class="dt-ico">📱</span><b class="dt-nom">' + esc(c.nombre || c.mac) + '</b>' +
      badge(PANTALLAS['clientes-buscar'], c.estado) + '<span class="iv-muted">' + esc(c.marca + ' · ' + c.controladora) + '</span><span class="ap-esp"></span>' +
      '<button type="button" class="iv-btn iv-btn-sec" data-recargar-det="1">⟳ Recargar</button>' +
      '<button type="button" class="ap-ico" data-cerrar-det="1" title="Cerrar">✕</button></div>' +
      '<div class="dt-tabs"><button type="button" class="activo">General</button></div>' +
      '<div class="dt-cuerpo"><div class="dt-grid3">' + seccion('Dispositivo', disp) + seccion('Conexión', con) + seccion('Punto de acceso', enAp) + '</div></div></div>';
  }

  function panelDetalle(def, todos) {
    var D = def.S.detalle, cont = def.cont;
    if (D.tipo === 'ap') {
      var lista = def.tipoFila === 'ap' ? todos : datosAps();
      var ap = lista.filter(function (a) { return a.serial === D.key; })[0];
      return ap ? detalleAp(cont, def, ap)
        : '<div class="iv-card dt"><div class="dt-cab"><b>No se encontró el AP</b><span class="ap-esp"></span><button type="button" class="ap-ico" data-cerrar-det="1">✕</button></div></div>';
    }
    var c = todos.filter(function (x) { return claveFila(def, x) === D.key; })[0];
    return c ? detalleCliente(cont, def, c)
      : '<div class="iv-card dt"><div class="dt-cab"><b>Ese dispositivo ya no está conectado</b><span class="ap-esp"></span><button type="button" class="ap-ico" data-cerrar-det="1">✕</button></div></div>';
  }

  /* ================= Ancho de columnas: arrastrar el borde derecho del encabezado ================= */
  function alRedimensionar(e) {
    var h = e.target.closest('[data-redim]');
    if (!h || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    var cont = e.currentTarget, def = cont._def, CFG = def.CFG;
    var tabla = cont.querySelector('.ap-tabla');
    var ths = Array.prototype.slice.call(cont.querySelectorAll('#ap-cab th'));
    // La primera vez se toman los anchos actuales de todas las columnas
    CFG.anchos = CFG.anchos || {};
    ths.forEach(function (th) { var k = th.getAttribute('data-col'); if (!CFG.anchos[k]) CFG.anchos[k] = Math.round(th.getBoundingClientRect().width); });
    ths.forEach(function (th) { th.style.width = CFG.anchos[th.getAttribute('data-col')] + 'px'; });
    tabla.classList.add('ap-tabla-fija');
    var k = h.getAttribute('data-redim'), th = h.parentNode, x0 = e.clientX, w0 = CFG.anchos[k];
    function total() { return ths.reduce(function (t, x) { return t + CFG.anchos[x.getAttribute('data-col')]; }, 0); }
    tabla.style.width = total() + 'px';
    document.body.classList.add('ap-redimensionando');
    function mover(ev) {
      CFG.anchos[k] = Math.max(50, Math.min(800, w0 + ev.clientX - x0));
      th.style.width = CFG.anchos[k] + 'px';
      tabla.style.width = total() + 'px';
    }
    function soltar() {
      document.removeEventListener('mousemove', mover);
      document.removeEventListener('mouseup', soltar);
      document.body.classList.remove('ap-redimensionando');
      cont._sinClic = true; setTimeout(function () { cont._sinClic = false; }, 50);
      guardarCFG(def);
    }
    document.addEventListener('mousemove', mover);
    document.addEventListener('mouseup', soltar);
  }

  V['ap-ficha'] = function (cont, serial) {
    var ap = datosAps().filter(function (a) { return a.serial === serial; })[0];
    var R = window.MERAKI_RADIOS, rd = R && R.aps ? R.aps[serial] : null;
    var macAp = ap ? soloHex(ap.mac) : '';
    var cls = datosClientes().filter(function (c) { return c.apSerial === serial || (macAp && soloHex(c.apMac) === macAp); })
      .sort(function (a, b) { return (b.estado === 'online') - (a.estado === 'online') || (b.kb || 0) - (a.kb || 0); });
    var conectados = cls.filter(function (c) { return c.estado === 'online'; });
    var kb = cls.reduce(function (t, c) { return t + (c.kb || 0); }, 0);
    var est = PANTALLAS['aps-buscar'].estados;
    var volver = fichaOrigen === 'clientes-buscar' ? 'Clientes' : 'Puntos de Acceso';

    if (!ap) {
      cont.innerHTML = '<button type="button" class="iv-btn iv-btn-sec" data-volver="1">← Volver a ' + volver + '</button>' +
        '<div class="iv-card ap-vacio" style="margin-top:14px">No se encontró el AP con serial ' + esc(serial) + '. Puede que ya no esté en Meraki.</div>';
    } else {
      var p = partesNombre(ap.nombre);
      // SSID: lo que transmite el AP + VLAN y usuarios según los dispositivos conectados
      var ssids = (rd && rd.ssids || []).map(function (s) {
        var deEste = conectados.filter(function (c) { return c.ssid === s.nombre; });
        var vl = {};
        deEste.forEach(function (c) { if (c.vlan) vl[c.vlan] = (vl[c.vlan] || 0) + 1; });
        var vlan = Object.keys(vl).sort(function (a, b) { return vl[b] - vl[a]; })[0];
        return '<span class="apf-ssid"><b>' + esc(s.nombre) + '</b> · ' + esc(s.bandas.join(' y ') || '—') +
          (vlan ? ' · VLAN ' + esc(vlan) : '') + ' · ' + deEste.length + (deEste.length === 1 ? ' usuario' : ' usuarios') +
          (s.visible === false ? ' · <i>oculto</i>' : '') + '</span>';
      }).join('');
      var rk = ap.marca === 'Ruckus' ? radiosRuckus(ap, conectados) : null;
      if (rk && rk.ssids) ssids = rk.ssids;
      var aviso = ap.estado === 'offline' ? 'El AP está sin conexión: no está transmitiendo.'
        : rk ? 'Sin usuarios conectados en este momento: los SSID se ven según los usuarios.'
        : ap.marca !== 'Meraki' ? 'Radios y SSID de ' + ap.marca + ': próximamente.'
        : 'Todavía no hay datos de radios para este AP. El script los trae cada 30 minutos.';
      var radios = rk ? rk.radios : rd && rd.radios && rd.radios.length
        ? '<table class="apf-mini"><tr><th>Banda</th><th>Canal</th><th>Ancho</th><th>Potencia</th></tr>' +
          rd.radios.map(function (r) {
            return '<tr><td>' + esc(r.banda) + '</td><td>' + esc(r.canal == null ? '—' : r.canal) + '</td><td>' +
              esc(r.ancho || '—') + '</td><td>' + esc(r.potencia || '—') + '</td></tr>';
          }).join('') + '</table>'
        : '<div class="iv-muted">' + aviso + '</div>';

      cont.innerHTML =
        '<button type="button" class="iv-btn iv-btn-sec" data-volver="1">← Volver a ' + volver + '</button>' +
        '<div class="iv-card ct-ficha apf">' +
          '<div class="ct-f-top"><span class="ct-f-ico">📶</span><b class="ct-f-nom">' + esc(p.aux ? p.login + '_' + p.aux : ap.nombre) + '</b>' +
            (p.ubic ? '<span class="apf-ubic">' + esc(p.ubic) + '</span>' : '') + badge(PANTALLAS['aps-buscar'], ap.estado) +
            '<span class="iv-muted">actualizado ' + esc(((ap.marca === 'Ruckus' ? window.SZ_DATOS : window.MERAKI_DATOS) || {}).generadoEn || '—') + '</span><span class="ap-esp"></span>' +
            '<button type="button" class="iv-btn iv-btn-sec" data-recargar-ap="1">⟳ Recargar</button>' +
            (ap.marca === 'Meraki' ? '<a class="iv-btn" href="https://dashboard.meraki.com" target="_blank" rel="noopener">Abrir Meraki ↗</a>' : '') + '</div>' +
          bloqueSwitch(ap, cls) +
          (ap.porSwitch
            ? '<div class="ct-f-grid">' +
                '<div class="ct-f-caja"><h4>Datos del AP</h4><div>Marca: ' + esc(ap.marca) + '</div><div>Modelo: ' + esc(ap.modelo || '—') + '</div>' +
                  '<div>MAC: ' + esc(ap.mac || '—') + '</div><div>IP: ' + esc(ap.ip || '—') + '</div><div>Red del switch: ' + esc(ap.grupo || '—') + '</div></div>' +
                '<div class="ct-f-caja"><h4>Radios y SSID</h4><div class="iv-muted">Disponibles cuando conectemos la controladora ' + esc(ap.marca) + '.</div></div>' +
                '<div class="ct-f-caja"><h4>Usuarios conectados</h4><div class="iv-muted">Disponibles cuando conectemos la controladora ' + esc(ap.marca) + '.</div></div>' +
              '</div><p class="iv-muted rp-nota">Este AP se detectó por el switch Meraki: su estado se basa en el puerto del switch.</p></div>'
            : '') +
          (ap.porSwitch ? '' : '<div class="ct-f-grid">' +
            '<div class="ct-f-caja"><h4>Datos del AP</h4>' +
              '<div>Modelo: ' + esc(ap.modelo || '—') + '</div><div>MAC: ' + esc(ap.mac || '—') + '</div>' +
              '<div>Serie: ' + esc(ap.serial || '—') + '</div><div>IP: ' + esc(ap.ip || '—') + '</div>' +
              '<div>Firmware: ' + esc(ap.version || '—') + '</div>' +
              (ap.marca === 'Ruckus'
                ? '<div>Controladora: Ruckus ' + esc(ap.controladora) + '</div>' +
                  (ap.dominio ? '<div>Dominio: ' + esc(ap.dominio) + '</div>' : '') +
                  '<div>Zona: ' + esc(ap.zona || '—') + '</div><div>Grupo AP: ' + esc(ap.grupoAp || '—') + '</div>' + (rk ? rk.ap : '')
                : '<div>Red: ' + esc(ap.grupo || '—') + '</div><div>Organización: ' + esc(ap.controladora) + '</div>') + '</div>' +
            '<div class="ct-f-caja"><h4>Radios</h4>' + radios +
              (!rk && R && R.generadoEn ? '<div class="iv-muted ct-chico">Radios actualizados ' + esc(R.generadoEn) + '</div>' : '') + '</div>' +
            '<div class="ct-f-caja"><h4>Usuarios conectados</h4><div class="apf-num">' + num(conectados.length) + '</div>' +
              '<div>Vistos en la última hora: ' + num(cls.length) + '</div><div>Consumo última hora: ' + (tamano(kb) || '0 KB') + '</div></div>' +
          '</div>' +
          (rk ? rk.salud : '') +
          '<div class="ct-f-borde apf-bloque"><h4>' + (rk ? 'SSID con usuarios' : 'SSID que está transmitiendo' + (rd ? ' (' + (rd.ssids || []).length + ')' : '')) + '</h4>' +
            (ssids || '<div class="iv-muted">' + aviso + '</div>') + '</div>' +
          '<div class="ct-f-borde apf-bloque"><div class="apf-tit"><h4>Usuarios en este AP</h4><span class="ap-esp"></span>' +
            '<button type="button" class="ap-ico" data-export-ap="1" title="Exportar a Excel (CSV)">⬇</button></div>' +
            (cls.length ? '<div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr><th>Hostname</th><th>IP</th><th>MAC</th><th>SSID</th><th>VLAN</th><th>Consumo</th><th>Estado</th></tr></thead><tbody>' +
              cls.map(function (c) {
                return '<tr><td>' + (c.nombre ? '<b>' + esc(c.nombre) + '</b>' : '<span class="iv-muted">—</span>') + '</td><td>' + esc(c.ip || '—') +
                  '</td><td><code>' + esc(c.mac) + '</code></td><td>' + esc(c.ssid || '—') + '</td><td>' + esc(c.vlan || '—') +
                  '</td><td>' + esc(tamano(c.kb) || '—') + '</td><td>' + badge(PANTALLAS['clientes-buscar'], c.estado) + '</td></tr>';
              }).join('') + '</tbody></table></div>'
              : '<div class="iv-muted">Sin usuarios en la última hora' + (window.MERAKI_CLIENTES ? '.' : ' (los dispositivos se cargan cada 15 minutos).') + '</div>') +
          '</div>' +
        '</div>');
    }

    cont._ficha = { serial: serial, cls: cls, ap: ap };
    if (!cont._fichaClic) {
      cont._fichaClic = true;
      cont.addEventListener('click', function (e) {
        var F = cont._ficha;
        if (e.target.closest('[data-volver]')) { if (window.SB_ABRIR) window.SB_ABRIR(fichaOrigen); return; }
        var r = e.target.closest('[data-recargar-ap]');
        if (r) { r.disabled = true; r.textContent = '⟳ Recargando…'; recargarArchivos(function () { V['ap-ficha'](cont, F.serial); }); return; }
        if (e.target.closest('[data-export-ap]')) {
          var cab = ['Hostname', 'IP', 'MAC', 'SSID', 'VLAN', 'Consumo', 'Estado'];
          var lineas = [cab.join(';')].concat(F.cls.map(function (c) {
            return [c.nombre, c.ip, c.mac, c.ssid, c.vlan, tamano(c.kb), c.estado === 'online' ? 'Conectado' : 'Desconectado']
              .map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';');
          }));
          var a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob(['\ufeff' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
          a.download = 'usuarios_' + (F.ap ? F.ap.nombre.split('/')[0] : F.serial) + '.csv';
          document.body.appendChild(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        }
      });
    }
  };

  crearPantalla('aps-buscar');
  crearPantalla('clientes-buscar');

  /* ---------- Compartido con la pantalla Controladoras ---------- */
  window.AP_ESTRUCTURA = ESTRUCTURA;
  window.AP_COLOR = colorMarca;
  window.AP_DATOS = datosAps;
  // Abre Puntos de Acceso filtrado por una controladora
  window.AP_CLIENTES = datosClientes;
  // Desde Clientes: abre Puntos de Acceso con ese AP buscado y su detalle abierto
  window.AP_ABRIR = function (serial) {
    var ap = datosAps().filter(function (a) { return a.serial === serial; })[0];
    if (!ap) return;
    window.APS_IR(ap.marca, ap.controladora);
    var S = PANTALLAS['aps-buscar'].S;
    S.q = ap.mac || ap.nombre; S.campo = 'todo'; S.detalle = { tipo: 'ap', key: ap.serial };
    var c = PANTALLAS['aps-buscar'].cont;
    if (c && c._pintar) c._pintar();
    var q = c && c.querySelector('#ap-q'); if (q) q.value = S.q;
  };
  // El AP de un usuario: por serie, por MAC o por nombre (algunas marcas solo dan el nombre)
  function apDeCliente(c) {
    var aps = datosAps(), mac = soloHex(c.apMac);
    return (c.apSerial && aps.filter(function (a) { return a.serial === c.apSerial; })[0]) ||
      (mac.length === 12 && aps.filter(function (a) { return soloHex(a.mac) === mac; })[0]) ||
      (c.ap && aps.filter(function (a) { return a.marca === c.marca && a.nombre === c.ap; })[0]) || null;
  }
  // Canales del AP (cuando la marca no da el canal de cada usuario)
  function canalesAp(ap) {
    if (!ap) return '';
    var R = window.MERAKI_RADIOS, rd = R && R.aps ? R.aps[ap.serial] : null, c = [];
    if (rd && rd.bandas) Object.keys(rd.bandas).forEach(function (b) { if (rd.bandas[b].canal) c.push(rd.bandas[b].canal); });
    if (!c.length && ap.rf && ap.rf.bandas) ap.rf.bandas.forEach(function (b) { if (b.canal) c.push(b.canal); });
    if (!c.length && ap.gwn) [ap.gwn.canal24, ap.gwn.canal5].forEach(function (x) { if (x) c.push(x); });
    return c.length ? c.join(' · ') + ' (canales del AP)' : '';
  }

  window.APS_IR = function (marca, controladora, ruta) {
    var S = PANTALLAS['aps-buscar'].S;
    S.ctrl = ''; S.q = ''; S.estado = ''; S.campo = 'todo'; S.pagina = 0; S.detalle = null;
    S.arbol = { m: marca, c: controladora || '', r: ruta || '' };
    S.abiertos['m:' + marca] = true;
    if (controladora) S.abiertos['c:' + marca + '|' + controladora] = true;
    if (ruta) {
      var partes = ruta.split(SEP), acc = '';
      partes.forEach(function (x) { acc = acc ? acc + SEP + x : x; S.abiertos['r:' + marca + '|' + controladora + '|' + acc] = true; });
    }
    if (window.SB_ABRIR) window.SB_ABRIR('aps-buscar');
  };


  /* ================= Troubleshooting: buscar APs y reiniciar en lote (máximo 20, escalonados) ================= */
  var TS = { q: '', sel: {}, corriendo: false, log: [], sop: null };
  var TS_MAX = 20, TS_PAUSA_MS = 5000;
  var AYUDA_SOPORTE = '• Ping al AP\n• Ping a la controladora\n• DNS\n• IPs de usuario (revisa IPs basura)\n' +
    '• DHCP: fallas de entrega de IP\n• Estado del AP y caídas en los últimos 7 días';
  function puedeReiniciar(a) {
    if (a.fantasma) return 'La controladora ya no muestra este AP';
    if (!REINICIABLES[a.marca] || a.porSwitch || a.r1) return 'Reiniciar ' + (a.r1 ? 'Ruckus One' : a.marca) + ' todavía no está disponible';
    return '';
  }
  function ipEnRed(ip, cidr) {
    var m = String(cidr).match(/^(\d+\.\d+\.\d+\.\d+)\/(\d{1,2})$/);
    if (!m || ipNum(ip) < 0) return false;
    var bits = +m[2], mask = bits === 0 ? 0 : (0xFFFFFFFF << (32 - bits)) >>> 0;
    return ((ipNum(ip) & mask) >>> 0) === ((ipNum(m[1]) & mask) >>> 0);
  }
  function buscarTS(q) {
    q = String(q || '').trim();
    if (!q) return [];
    var t = q.toLowerCase(), hexQ = soloHex(q), esRed = /^\d+\.\d+\.\d+\.\d+\/\d{1,2}$/.test(q);
    return datosAps().filter(function (a) {
      if (esRed) return ipEnRed(a.ip, q);
      if (hexQ.length >= 4 && /^[0-9a-f:.\-]+$/i.test(q) && soloHex(a.mac).indexOf(hexQ) !== -1) return true;
      return [a.nombre, a.ip, a.grupo, a.rutaTxt, a.controladora, a.serial].some(function (v) { return String(v || '').toLowerCase().indexOf(t) !== -1; });
    }).sort(function (a, b) { return ipNum(a.ip) - ipNum(b.ip) || String(a.nombre).localeCompare(String(b.nombre)); });
  }
  V['troubleshooting'] = function (cont) {
    var lista = buscarTS(TS.q), MOSTRAR = 300;
    var clave = function (a) { return a.marca + '|' + a.serial; };
    var porClave = {}; lista.forEach(function (a) { porClave[clave(a)] = a; });
    Object.keys(TS.sel).forEach(function (k) { if (!porClave[k] && !TS.corriendo) delete TS.sel[k]; });
    var sel = Object.keys(TS.sel).map(function (k) { return porClave[k]; }).filter(Boolean);
    var usuarios = sel.reduce(function (n, a) { return n + infoAp(a).conectados.length; }, 0);
    var elegibles = lista.slice(0, MOSTRAR).filter(function (a) { return !puedeReiniciar(a); });
    var todos = elegibles.length && elegibles.slice(0, TS_MAX).every(function (a) { return TS.sel[clave(a)]; });
    cont.innerHTML =
      '<div class="iv-head"><h2>🧪 Troubleshooting</h2><p class="iv-sub">Busca APs por nombre, MAC, IP, red con máscara (ej. 172.17.48.0/24) o grupo · reinicia hasta ' + TS_MAX + ' a la vez</p></div>' +
      '<div class="iv-card ts-buscar"><input type="search" id="ts-q" placeholder="Nombre, MAC, IP, 172.17.48.0/24 o grupo" value="' + esc(TS.q) + '" autocomplete="off">' +
        '<button type="button" class="iv-btn" id="ts-ir">Buscar</button></div>' +
      '<div class="iv-card">' +
        '<div class="ts-top"><span>' + (TS.q ? '<b>' + num(lista.length) + '</b> APs encontrados' + (lista.length > MOSTRAR ? ' · se muestran los primeros ' + MOSTRAR + ', afina la búsqueda' : '') : 'Busca APs para seleccionarlos') + '</span>' +
            '<span class="ap-esp"></span><span class="ts-cuenta">' + sel.length + ' de ' + TS_MAX + ' seleccionados · ' + num(usuarios) + ' usuarios afectados</span>' +
            '<button type="button" class="iv-btn ts-btn" id="ts-soporte" title="' + esc(AYUDA_SOPORTE) + '">🩺 Soporte</button>' +
            '<button type="button" class="iv-btn ts-btn" id="ts-reiniciar"' + (TS.corriendo ? ' disabled' : '') + '>⟳ Reiniciar seleccionados</button></div>' +
        (TS.q ? (lista.length ? '<div class="iv-tabla-wrap"><table class="iv-tabla ts-tabla"><thead><tr>' +
              '<th><input type="checkbox" id="ts-todos" title="Seleccionar los primeros ' + TS_MAX + '"' + (todos ? ' checked' : '') + '></th>' +
              '<th>Nombre</th><th>IP</th><th>Estado</th><th>Usuarios</th><th>Controladora</th><th>Grupo</th></tr></thead><tbody>' +
              lista.slice(0, MOSTRAR).map(function (a) {
                var no = puedeReiniciar(a), k = clave(a), n = infoAp(a).conectados.length;
                return '<tr class="' + (no ? 'ts-no' : '') + (TS.sel[k] ? ' ts-sel' : '') + '"><td><input type="checkbox" data-ts="' + esc(k) + '"' +
                    (TS.sel[k] ? ' checked' : '') + (no || TS.corriendo ? ' disabled' : '') + (no ? ' title="' + esc(no) + '"' : '') + '></td>' +
                  '<td><b>' + esc(a.nombre) + '</b></td><td>' + esc(a.ip || '—') + '</td><td>' + badge(PANTALLAS['aps-buscar'], a.estado) + '</td>' +
                  '<td>' + (n ? num(n) : '<span class="iv-muted">0</span>') + '</td><td>' + esc(a.marca + ' · ' + (a.cuenta || a.controladora)) +
                  (no ? '<br><small class="iv-muted">' + esc(no) + '</small>' : '') + '</td><td>' + esc(a.grupo || '') + '</td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<p class="iv-muted">No se encontró ningún AP con "' + esc(TS.q) + '".</p>')
          : '<p class="iv-muted">Escribe arriba qué buscar. Ejemplos: <code>nirsaposorja</code>, <code>172.17.48.0/24</code>, <code>10.245.41.236</code>, <code>d4:46:49</code>.</p>') +
      '</div>' +
      (TS.sop ? tarjetaSoporte(TS.sop) : '') +
      (TS.log.length ? '<div class="iv-card"><h3>Reinicios de esta sesión</h3><table class="iv-tabla"><tbody>' + TS.log.map(function (l) {
          return '<tr><td>' + esc(l.hora) + '</td><td><b>' + esc(l.nombre) + '</b></td><td>' + (l.ok === null ? '⏳ En cola' : l.ok ? '✔ ' + esc(l.msg) : '❌ ' + esc(l.msg)) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '') +
      '<div id="ap-modal"></div>';
    if (cont._ts) return;
    cont._ts = true;
    var repintar = function () { var y = window.scrollY; V['troubleshooting'](cont); window.scrollTo(0, y); };
    var buscar = function () { TS.q = cont.querySelector('#ts-q').value; if (TS.sop && !TS.sop.cargando) TS.sop = null; repintar(); var i = cont.querySelector('#ts-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };
    cont.addEventListener('keydown', function (e) { if (e.target.id === 'ts-q' && e.key === 'Enter') buscar(); });
    cont.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'ts-todos') {
        var res = buscarTS(TS.q).slice(0, MOSTRAR).filter(function (a) { return !puedeReiniciar(a); });
        if (t.checked) { TS.sel = {}; res.slice(0, TS_MAX).forEach(function (a) { TS.sel[clave(a)] = 1; }); }
        else TS.sel = {};
        repintar(); return;
      }
      var k = t.getAttribute && t.getAttribute('data-ts');
      if (!k) return;
      if (t.checked && Object.keys(TS.sel).length >= TS_MAX) {
        t.checked = false;
        modal(cont, '<div class="ap-modal-tit">ℹ️ Máximo ' + TS_MAX + ' APs</div><p class="ap-modal-txt">Por seguridad se reinician hasta ' + TS_MAX + ' APs a la vez.</p>' +
          '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Entendido</button></div>');
        return;
      }
      if (t.checked) TS.sel[k] = 1; else delete TS.sel[k];
      repintar();
    });
    cont.addEventListener('click', function (e) {
      var t = e.target;
      if (t.id === 'ts-ir') { buscar(); return; }
      if (t.closest('[data-rein-no]')) { cont.querySelector('#ap-modal').innerHTML = ''; return; }
      if (t.id === 'ts-soporte' || t.closest('#ts-soporte')) {
        var mapa = {}; buscarTS(TS.q).forEach(function (a) { mapa[clave(a)] = a; });
        var elegido = Object.keys(TS.sel).map(function (k) { return mapa[k]; }).filter(Boolean);
        if (elegido.length !== 1) {
          modal(cont, '<div class="ap-modal-tit">🩺 Soporte</div><p class="ap-modal-txt">' +
            (elegido.length ? 'Soporte revisa <b>un AP a la vez</b>: deja marcado solo uno.' : 'Busca el AP y márcalo con el cuadrito; luego pulsa <b>Soporte</b>.') + '</p>' +
            '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Entendido</button></div>');
          return;
        }
        correrSoporte(elegido[0], repintar);
        return;
      }
      if (t.closest('[data-sop-cerrar]')) { TS.sop = null; repintar(); return; }
      if (t.closest('[data-sop-repetir]') && TS.sop) { correrSoporte(TS.sop.ap, repintar); return; }
      if (t.id === 'ts-reiniciar') {
        var lista = buscarTS(TS.q), m = {}; lista.forEach(function (a) { m[clave(a)] = a; });
        var aps = Object.keys(TS.sel).map(function (k) { return m[k]; }).filter(Boolean);
        if (!aps.length) {
          modal(cont, '<div class="ap-modal-tit">ℹ️ Selecciona APs</div><p class="ap-modal-txt">Marca con el cuadrito los APs que quieres reiniciar.</p>' +
            '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Entendido</button></div>');
          return;
        }
        var us = aps.reduce(function (n, a) { return n + infoAp(a).conectados.length; }, 0), caidos = aps.filter(function (a) { return a.estado === 'offline'; }).length;
        modal(cont, '<div class="ap-modal-tit">⚠️ ¿Se procederá con el reinicio?</div>' +
          '<p class="ap-modal-txt"><b>' + aps.length + (aps.length === 1 ? ' AP' : ' APs') + '</b> · ' + num(us) + ' usuarios perderán el WiFi unos 2 a 3 minutos.<br>' +
          '<span class="iv-muted">Se envían uno por uno, cada ' + (TS_PAUSA_MS / 1000) + ' segundos.</span>' +
          (caidos ? '<br><span class="iv-rojo">' + caidos + ' figuran como caídos: es posible que no reciban la orden.</span>' : '') + '</p>' +
          '<div class="ts-lista-conf">' + aps.map(function (a) { return esc(a.nombre); }).join('<br>') + '</div>' +
          '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">No</button>' +
          '<button type="button" class="iv-btn ap-btn-peligro" id="ts-si">Sí, reiniciar</button></div>');
        cont._tsAps = aps;
        return;
      }
      if (t.id === 'ts-si') { cont.querySelector('#ap-modal').innerHTML = ''; reiniciarLote(cont._tsAps || [], repintar); }
    });
  };

  /* ---------- Consulta de clave por SSID (solo administrador; en vivo, no se guarda) ---------- */
  var CL = { q: '', apKey: null, ver: {} };
  V['clave-ssid'] = function (cont) {
    var lista = buscarTS(CL.q), MOSTRAR = 200;
    var apClave = function (a) { return a.marca + '|' + a.serial; };
    var ap = CL.apKey ? apPorClave(CL.apKey) : null;
    var ssids = ap ? infoAp(ap).ssids : [];
    cont.innerHTML =
      '<div class="iv-head"><h2>\uD83D\uDD11 Consulta de clave</h2><p class="iv-sub">Busca un AP, elige el SSID y consulta su clave. Solo administrador \u00b7 se pide en vivo al equipo y no se guarda.</p></div>' +
      '<div class="iv-card ts-buscar"><input type="search" id="cl-q" placeholder="Nombre, MAC, IP, grupo o login" value="' + esc(CL.q) + '" autocomplete="off">' +
        '<button type="button" class="iv-btn" id="cl-ir">Buscar</button>' +
        '<button type="button" class="iv-btn iv-btn-sec" id="cl-limpiar">Limpiar</button></div>' +
      '<div class="iv-card">' +
        (CL.q ? (lista.length ? '<div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr><th>Nombre</th><th>Marca</th><th>Controladora</th><th>Grupo</th><th></th></tr></thead><tbody>' +
            lista.slice(0, MOSTRAR).map(function (a) { var k = apClave(a); return '<tr class="' + (CL.apKey === k ? 'ts-sel' : '') + '"><td><b>' + esc(a.nombre) + '</b></td><td>' + esc(a.marca) + '</td><td>' + esc(a.cuenta || a.controladora || '') + '</td><td>' + esc(a.grupo || '') + '</td>' +
              '<td><button type="button" class="iv-btn iv-btn-sec" data-cl-ap="' + esc(k) + '">Elegir</button></td></tr>'; }).join('') +
            '</tbody></table></div>' + (lista.length > MOSTRAR ? '<p class="iv-muted">Se muestran los primeros ' + MOSTRAR + ', afina la b\u00fasqueda.</p>' : '')
          : '<p class="iv-muted">No se encontr\u00f3 ning\u00fan AP con "' + esc(CL.q) + '".</p>')
        : '<p class="iv-muted">Escribe arriba qu\u00e9 AP buscar.</p>') +
      '</div>' +
      (ap ? tarjetaClave(ap, ssids) : '') +
      '<div id="ap-modal"></div>';
    if (cont._cl) return;
    cont._cl = true;
    var repintar = function () { var y = window.scrollY; V['clave-ssid'](cont); window.scrollTo(0, y); };
    var buscar = function () { CL.q = cont.querySelector('#cl-q').value; repintar(); var i = cont.querySelector('#cl-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };
    cont.addEventListener('keydown', function (e) { if (e.target.id === 'cl-q' && e.key === 'Enter') buscar(); });
    cont.addEventListener('click', function (e) {
      var t = e.target;
      if (t.id === 'cl-ir') { buscar(); return; }
      if (t.id === 'cl-limpiar') { CL.q = ''; CL.apKey = null; CL.ver = {}; repintar(); return; }
      var pick = t.closest('[data-cl-ap]');
      if (pick) { CL.apKey = pick.getAttribute('data-cl-ap'); CL.ver = {}; repintar(); return; }
      var ver = t.closest('[data-cl-ssid]');
      if (ver) { consultarClave(apPorClave(CL.apKey), ver.getAttribute('data-cl-ssid'), repintar); return; }
      var cop = t.closest('[data-cl-copiar]');
      if (cop) { var v = cop.getAttribute('data-cl-copiar'); if (navigator.clipboard) navigator.clipboard.writeText(v); cop.textContent = '\u2714 Copiado'; setTimeout(function () { cop.textContent = '\uD83D\uDCCB Copiar'; }, 1500); return; }
    });
  };
  function tarjetaClave(ap, ssids) {
    var filas = ssids.length ? ssids.map(function (s) {
      var st = CL.ver[s.nombre] || {};
      var der = st.cargando ? '<span class="iv-muted">Consultando\u2026</span>'
        : st.error ? '<span class="iv-rojo">' + esc(st.error) + '</span>'
        : st.clave != null ? '<code style="font-size:15px">' + esc(st.clave || '(sin clave)') + '</code> <button type="button" class="iv-btn iv-btn-sec" data-cl-copiar="' + esc(st.clave) + '">\uD83D\uDCCB Copiar</button>'
        : '<button type="button" class="iv-btn iv-btn-sec" data-cl-ssid="' + esc(s.nombre) + '">\uD83D\uDC41 Ver clave</button>';
      return '<tr><td><b>' + esc(s.nombre) + '</b>' + (s.oculto ? ' <span class="dt-oculta">Oculta</span>' : '') + '</td><td>' + esc(s.bandas || '\u2014') + '</td><td>' + (s.vlan ? ('VLAN ' + esc(s.vlan)) : '\u2014') + '</td><td style="text-align:right">' + der + '</td></tr>';
    }).join('') : '<tr><td colspan="4" class="iv-muted">Este AP no tiene SSID detectados todav\u00eda.</td></tr>';
    return '<div class="iv-card">' +
      '<h3>' + esc(ap.nombre) + '</h3>' +
      '<p class="iv-sub">' + esc(ap.marca) + ' \u00b7 ' + esc(ap.cuenta || ap.controladora || '') + (ap.mac ? ' \u00b7 ' + esc(ap.mac) : '') + '</p>' +
      '<table class="iv-tabla"><thead><tr><th>SSID</th><th>Bandas</th><th>VLAN</th><th></th></tr></thead><tbody>' + filas + '</tbody></table>' +
      '<p class="iv-muted" style="margin-top:8px">La clave se pide en vivo al equipo y no se guarda.</p></div>';
  }
  function consultarClave(ap, ssid, repintar) {
    if (!ap) return;
    CL.ver[ssid] = { cargando: true }; repintar();
    enviarAccion('/clave', { marca: ap.marca, controladora: ap.controladora, cuenta: ap.cuenta, serial: ap.serial, mac: ap.mac, nombre: ap.nombre, sitio: ap.sitio, zona: ap.zona, grupo: ap.grupo, hwId: ap.hwId, ssid: ssid },
      function (ok, err, r) {
        CL.ver[ssid] = ok ? { clave: (r && r.clave) || '' } : { error: err || 'No se pudo consultar' };
        repintar();
      });
  }
  /* ---------- Cambiar clave de un SSID (solo administrador; con historial de quién y cuándo) ---------- */
  var CM = { q: '', apKey: null, hist: null, marcasClave: null };
  function cargarHistorialClave(listo) {
    cargarAcciones(function (A) {
      if (!A || !A.url) { listo([]); return; }
      fetch(A.url + '/historial-clave').then(function (r) { return r.json(); }).then(function (r) { listo((r && r.cambios) || []); }).catch(function () { listo([]); });
    });
  }
  V['cambiar-clave'] = function (cont) {
    var lista = buscarTS(CM.q), MOSTRAR = 200;
    var apClave = function (a) { return a.marca + '|' + a.serial; };
    var ap = CM.apKey ? apPorClave(CM.apKey) : null;
    var ssids = ap ? infoAp(ap).ssids : [];
    var hist = CM.hist || [];
    cont.innerHTML =
      '<div class="iv-head"><h2>🔑 Cambiar clave</h2><p class="iv-sub">Busca un AP, elige el SSID y cámbiale la clave. Solo administrador · cada cambio queda en el historial (quién y cuándo, nunca la clave).</p></div>' +
      '<div class="iv-card ts-buscar"><input type="search" id="cm-q" placeholder="Nombre, MAC, IP, grupo o login" value="' + esc(CM.q) + '" autocomplete="off">' +
        '<button type="button" class="iv-btn" id="cm-ir">Buscar</button>' +
        '<button type="button" class="iv-btn iv-btn-sec" id="cm-limpiar">Limpiar</button></div>' +
      '<div class="iv-card">' +
        (CM.q ? (lista.length ? '<div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr><th>Nombre</th><th>Marca</th><th>Controladora</th><th>Grupo</th><th></th></tr></thead><tbody>' +
            lista.slice(0, MOSTRAR).map(function (a) { var k = apClave(a); return '<tr class="' + (CM.apKey === k ? 'ts-sel' : '') + '"><td><b>' + esc(a.nombre) + '</b></td><td>' + esc(a.marca) + '</td><td>' + esc(a.cuenta || a.controladora || '') + '</td><td>' + esc(a.grupo || '') + '</td>' +
              '<td><button type="button" class="iv-btn iv-btn-sec" data-cm-ap="' + esc(k) + '">Elegir</button></td></tr>'; }).join('') +
            '</tbody></table></div>' + (lista.length > MOSTRAR ? '<p class="iv-muted">Se muestran los primeros ' + MOSTRAR + ', afina la búsqueda.</p>' : '')
          : '<p class="iv-muted">No se encontró ningún AP con "' + esc(CM.q) + '".</p>')
        : '<p class="iv-muted">Escribe arriba qué AP buscar.</p>') +
      '</div>' +
      (ap ? ('<div class="iv-card"><h3>' + esc(ap.nombre) + '</h3><p class="iv-sub">' + esc(ap.marca) + ' · ' + esc(ap.cuenta || ap.controladora || '') + (ap.mac ? ' · ' + esc(ap.mac) : '') + '</p>' +
        '<table class="iv-tabla"><thead><tr><th>SSID</th><th>Bandas</th><th>VLAN</th><th>Usuarios</th><th></th></tr></thead><tbody>' +
        (ssids.length ? ssids.map(function (s) {
          return '<tr><td><b>' + esc(s.nombre) + '</b>' + (s.oculto ? ' <span class="dt-oculta">Oculta</span>' : '') + '</td><td>' + esc(s.bandas || '—') + '</td><td>' + (s.vlan ? ('VLAN ' + esc(s.vlan)) : '—') + '</td><td>' + num(s.n || 0) + '</td>' +
            '<td style="text-align:right"><button type="button" class="iv-btn iv-btn-sec" data-cm-ssid="' + esc(s.nombre) + '">✏️ Cambiar clave</button></td></tr>';
        }).join('') : '<tr><td colspan="5" class="iv-muted">Este AP no tiene SSID detectados todavía.</td></tr>') +
        '</tbody></table></div>') : '') +
      '<div class="iv-card"><h3>🕘 Historial de cambios</h3>' +
        (CM.hist === null ? '<p class="iv-muted">Cargando…</p>'
          : hist.length ? '<div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr><th>Fecha</th><th>Quién</th><th>SSID</th><th>Controladora</th><th>Resultado</th></tr></thead><tbody>' +
            hist.map(function (h) { return '<tr><td>' + esc(h.fecha || '') + '</td><td>' + esc(h.usuario || '') + '</td><td>' + esc(h.detalle || '') + '</td><td>' + esc((h.marca || '') + (h.controladora ? ' · ' + h.controladora : '')) + '</td><td>' + (h.resultado === 'Cambiada' ? '<span style="color:#1d9e75">✔ Cambiada</span>' : '<span class="iv-rojo">' + esc(h.resultado || '') + '</span>') + '</td></tr>'; }).join('') +
            '</tbody></table></div>' : '<p class="iv-muted">Todavía no hay cambios registrados.</p>') +
        '<p class="iv-muted" style="margin-top:8px">El historial guarda quién y cuándo, nunca la clave.</p></div>' +
      '<div id="ap-modal"></div>';
    if (CM.hist === null && !cont._cmCargando) { cont._cmCargando = true; cargarHistorialClave(function (c) { CM.hist = c; cont._cmCargando = false; if (cont.isConnected) V['cambiar-clave'](cont); }); }
    if (CM.marcasClave == null && !cont._cmEstado) { cont._cmEstado = true; cargarAcciones(function (A) { if (A && A.url) { fetch(A.url + '/estado').then(function (r) { return r.json(); }).then(function (r) { CM.marcasClave = (r && r.marcasClave) || []; }).catch(function () { CM.marcasClave = []; }); } else { CM.marcasClave = []; } }); }
    if (cont._cm) return;
    cont._cm = true;
    var repintar = function () { var y = window.scrollY; V['cambiar-clave'](cont); window.scrollTo(0, y); };
    var buscar = function () { CM.q = cont.querySelector('#cm-q').value; repintar(); var i = cont.querySelector('#cm-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };
    cont.addEventListener('keydown', function (e) { if (e.target.id === 'cm-q' && e.key === 'Enter') buscar(); });
    cont.addEventListener('click', function (e) {
      var t = e.target;
      if (t.id === 'cm-ir') { buscar(); return; }
      if (t.id === 'cm-limpiar') { CM.q = ''; CM.apKey = null; repintar(); return; }
      if (t.closest('[data-rein-no]')) { cont.querySelector('#ap-modal').innerHTML = ''; repintar(); return; }
      var pick = t.closest('[data-cm-ap]');
      if (pick) { CM.apKey = pick.getAttribute('data-cm-ap'); repintar(); return; }
      var cam = t.closest('[data-cm-ssid]');
      if (cam) { abrirCambio(cont, apPorClave(CM.apKey), cam.getAttribute('data-cm-ssid'), repintar); return; }
      if (t.id === 'cm-aplicar') { aplicarCambio(cont, repintar); return; }
    });
  };
  function controladorasConSsid(ssid) {
    var grupos = {}, orden = [];
    buscarTS(CM.q).forEach(function (a) {
      if (!infoAp(a).ssids.some(function (x) { return x.nombre === ssid; })) return;
      var ctrl = a.cuenta || a.controladora || '';
      var k = a.marca + '|' + ctrl;
      if (!grupos[k]) { grupos[k] = { marca: a.marca, ctrl: ctrl, controladora: a.controladora, cuenta: a.cuenta, n: 0, ap: a }; orden.push(k); }
      grupos[k].n++;
    });
    return orden.map(function (k) { return grupos[k]; });
  }
  function abrirCambio(cont, ap, ssid, repintar) {
    if (!ap) return;
    cont._cmAp = ap; cont._cmSsid = ssid;
    var grupos = controladorasConSsid(ssid);
    if (!grupos.length) grupos = [{ marca: ap.marca, ctrl: ap.cuenta || ap.controladora || '', controladora: ap.controladora, cuenta: ap.cuenta, n: 1, ap: ap }];
    cont._cmGrupos = grupos;
    var wired = CM.marcasClave || [];
    var cliente = CM.q || partesNombre(ap.nombre).login || ap.nombre;
    var filas = grupos.map(function (g, i) {
      var ok = wired.indexOf(g.marca) >= 0;
      return '<label style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:0.5px solid #e5e7eb">' +
        '<input type="checkbox" data-cm-ctrl="' + i + '" checked>' +
        '<span style="flex:1"><b>' + esc(g.marca) + ' · ' + esc(g.ctrl) + '</b> <span class="iv-muted">· ' + num(g.n) + ' AP' + (g.n === 1 ? '' : 's') + '</span></span>' +
        (ok ? '<span style="font-size:12px;color:#17803f">conectado</span>' : '<span style="font-size:12px;color:#9a6700">pendiente de conectar</span>') + '</label>';
    }).join('');
    modal(cont,
      '<div class="ap-modal-tit">✏️ Cambiar clave · ' + esc(ssid) + '</div>' +
      '<p class="ap-modal-txt iv-muted" style="margin:0 0 10px">Cliente <b>' + esc(cliente) + '</b> · se cambiará en las controladoras marcadas.</p>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><span style="min-width:95px" class="iv-muted">Clave actual</span><code id="cm-actual" style="font-size:15px">Consultando…</code></div>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><label for="cm-n1" style="min-width:95px">Clave nueva</label><input id="cm-n1" type="text" autocomplete="off" placeholder="8 a 63 caracteres" style="flex:1"></div>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><label for="cm-n2" style="min-width:95px">Repetir</label><input id="cm-n2" type="text" autocomplete="off" style="flex:1"></div>' +
      '<div style="border:0.5px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:10px">' + filas + '</div>' +
      '<p class="ap-modal-txt iv-rojo" style="margin:0">⚠️ Los equipos conectados a <b>' + esc(ssid) + '</b> en esas controladoras se desconectarán y deberán reconfigurarse.</p>' +
      '<div id="cm-err" class="iv-rojo" aria-live="polite" style="font-size:13px"></div>' +
      '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Cancelar</button>' +
      '<button type="button" class="iv-btn ap-btn-peligro" id="cm-aplicar">Cambiar en las marcadas</button></div>');
    enviarAccion('/clave', { marca: ap.marca, controladora: ap.controladora, cuenta: ap.cuenta, serial: serieVisible(ap.serial), mac: ap.mac, nombre: ap.nombre, sitio: ap.sitio, ssid: ssid },
      function (ok, err, r) { var el = cont.querySelector('#cm-actual'); if (el) el.textContent = ok ? ((r && r.clave) || '(sin clave)') : (err || 'No se pudo leer'); });
  }
  function aplicarCambio(cont, repintar) {
    var ssid = cont._cmSsid, grupos = cont._cmGrupos || [], err = cont.querySelector('#cm-err');
    var n1 = (cont.querySelector('#cm-n1') || {}).value || '', n2 = (cont.querySelector('#cm-n2') || {}).value || '';
    var poner = function (m) { if (err) err.textContent = m; };
    if (n1.length < 8 || n1.length > 63) return poner('La clave debe tener entre 8 y 63 caracteres.');
    if (n1 !== n2) return poner('Las dos claves no coinciden.');
    var sel = [], marcados = cont.querySelectorAll('[data-cm-ctrl]');
    for (var j = 0; j < marcados.length; j++) { if (marcados[j].checked) sel.push(grupos[+marcados[j].getAttribute('data-cm-ctrl')]); }
    if (!sel.length) return poner('Marca al menos una controladora.');
    var btn = cont.querySelector('#cm-aplicar'); if (btn) { btn.disabled = true; btn.textContent = 'Cambiando…'; }
    poner('');
    var res = [], i = 0;
    (function siguiente() {
      if (i >= sel.length) {
        CM.hist = null;
        modal(cont, '<div class="ap-modal-tit">Resultado del cambio · ' + esc(ssid) + '</div>' +
          '<table class="iv-tabla" style="margin-top:8px"><tbody>' + res.map(function (x) {
            return '<tr><td><b>' + esc(x.ctrl) + '</b></td><td>' + (x.ok ? '<span style="color:#1d9e75">✔ Cambiada</span>' : '<span class="iv-rojo">' + esc(x.err) + '</span>') + '</td></tr>';
          }).join('') + '</tbody></table>' +
          '<div class="ap-modal-bot"><button type="button" class="iv-btn iv-btn-sec" data-rein-no="1">Entendido</button></div>');
        return;
      }
      var g = sel[i++];
      enviarAccion('/cambiar-clave', { marca: g.marca, controladora: g.controladora, cuenta: g.cuenta, serial: serieVisible(g.ap.serial), mac: g.ap.mac, nombre: g.ap.nombre, sitio: g.ap.sitio, usuarios: infoAp(g.ap).conectados.length, ssid: ssid, nueva: n1 },
        function (ok, e2) { res.push({ ctrl: g.marca + ' · ' + (g.ctrl || ''), ok: ok, err: e2 || 'No se pudo' }); siguiente(); });
    })();
  }
    /* ---------- Soporte: pruebas de un AP y resumen de qué hacer ---------- */
  function pruebasLocales(ap) {
    var I = infoAp(ap), fa = fallasAp(ap, I.cls), out = [];
    var malas = I.conectados.filter(function (c) { var ip = String(c.ip || ''); return /^169\.254\./.test(ip) || ip === '0.0.0.0'; });
    var sinIp = I.conectados.filter(function (c) { return !c.ip; });
    if (!I.conectados.length) out.push({ id: 'ipmal', titulo: 'IP de los usuarios', estado: 'na', detalle: 'No hay usuarios conectados para revisar' });
    else if (malas.length) out.push({ id: 'ipmal', titulo: 'IP de los usuarios', estado: 'error', detalle: malas.length + ' de ' + I.conectados.length + ' usuarios con IP inválida (169.254 / 0.0.0.0)', dato: malas.length });
    else out.push({ id: 'ipmal', titulo: 'IP de los usuarios', estado: sinIp.length > I.conectados.length / 2 ? 'alerta' : 'ok',
      detalle: sinIp.length > I.conectados.length / 2 ? sinIp.length + ' de ' + I.conectados.length + ' usuarios todavía sin IP' : 'Los ' + I.conectados.length + ' usuarios tienen IP válida' });
    if (fa.hayDatos && ap.marca === 'Meraki') {
      var nd = fa.dhcp ? fa.dhcp.n : 0;
      out.push({ id: 'dhcp', titulo: 'DHCP', estado: nd ? (nd > 5 ? 'error' : 'alerta') : 'ok',
        detalle: nd ? nd + ' fallas de DHCP en la última hora' + (fa.dhcp.usuarios ? ' · ' + fa.dhcp.usuarios + ' usuarios' : '') : 'Sin fallas de DHCP en la última hora', dato: nd });
    } else {
      out.push({ id: 'dhcp', titulo: 'DHCP', estado: malas.length ? 'error' : I.conectados.length ? 'ok' : 'na',
        detalle: malas.length ? 'Hay usuarios sin IP del DHCP (ver arriba)' : I.conectados.length ? 'Los usuarios están recibiendo IP' : 'Sin usuarios para comprobarlo' });
    }
    var hace7 = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    var caidas = ((ap.hist || {}).ev || []).filter(function (e) { return e[0] === 'caida' && String(e[1]) >= hace7; }).length;
    var est = ap.estado === 'offline'
      ? { estado: 'error', detalle: 'Caído' + (ap.caidaDesde ? ' desde ' + fechaCorta(ap.caidaDesde) : '') + (ap.motivo ? ' · ' + ap.motivo : '') }
      : { estado: ap.estado === 'alerting' ? 'alerta' : 'ok', detalle: 'En línea' + (segConectado(ap) != null ? ' hace ' + duracion(segConectado(ap)) : '') + (ap.motivo ? ' · ' + ap.motivo : '') };
    out.push({ id: 'estado', titulo: 'Estado del AP', estado: est.estado, detalle: est.detalle });
    out.push({ id: 'caidas', titulo: 'Caídas en 7 días', estado: caidas >= 3 ? 'alerta' : 'ok', detalle: caidas ? caidas + (caidas === 1 ? ' caída registrada' : ' caídas registradas') : 'Sin caídas registradas', dato: caidas });
    return out;
  }
  function recomendaciones(ap, P) {
    var p = {}; P.forEach(function (x) { p[x.id] = x; });
    var r = [];
    if (p.ctrl && p.ctrl.estado === 'error') r.push(['error', 'No hay conexión con la controladora desde tu PC: revisa que la VPN esté conectada. Si la VPN está bien, reporta la controladora al NOC.']);
    if (p.dns && p.dns.estado === 'error') r.push(['error', 'Tu PC no resuelve nombres: es un problema de tu equipo o la VPN, no del cliente.']);
    if (p.ap && p.ap.estado === 'error') r.push(['error', 'El AP no responde y la controladora lo ve caído: revisar el puerto del switch (enlace y PoE) y la energía en sitio. Si el puerto está bien y sigue sin responder, escalar a campo.']);
    if (p.ap && p.ap.enLinea) r.push(['ok', 'El AP no responde al ping, pero está conectado a la controladora: es normal cuando su IP está en la red del cliente (NAT) o el ping está bloqueado. No es una falla.']);
    if (p.ap && p.ap.estado === 'alerta') r.push(['alerta', 'El AP pierde paquetes: revisar el cable y el puerto del switch (errores CRC, negociación de velocidad).']);
    if (p.ipmal && p.ipmal.estado === 'error') r.push(['error', 'Usuarios con IP inválida: revisar que el pool DHCP de la VLAN del SSID tenga direcciones libres y que esa VLAN esté permitida en el puerto del switch del AP.']);
    if (p.dhcp && p.dhcp.estado !== 'ok' && p.dhcp.estado !== 'na' && !(p.ipmal && p.ipmal.estado === 'error')) r.push([p.dhcp.estado, 'Fallas de DHCP: si se repiten, escalar a Redes con la VLAN y la hora de las fallas.']);
    if (p.estado && p.estado.estado === 'error' && (!p.ap || p.ap.estado !== 'ok') && !(p.ap && p.ap.estado === 'error')) r.push(['error', 'El AP figura caído en la controladora: confirmar energía/PoE en sitio antes de reiniciar.']);
    if (p.estado && p.estado.estado === 'error' && p.ap && p.ap.estado === 'ok') r.push(['alerta', 'El AP responde al ping pero la controladora lo ve caído: revisar que llegue a la controladora (VLAN de gestión, CAPWAP/firewall) o reiniciarlo desde aquí.']);
    if (p.caidas && p.caidas.estado === 'alerta') r.push(['alerta', 'El AP se cae seguido: revisar energía estable (UPS/PoE del switch) y el cableado.']);
    if (/PoE/i.test(ap.motivo || '')) r.push(['alerta', 'Energía PoE insuficiente: revisar que el switch entregue el PoE que pide el modelo del AP (802.3at/bt) o usar inyector.']);
    if (!r.some(function (x) { return x[0] !== 'ok'; })) r.push(['ok', 'Todo está bien en lo que se pudo revisar. Si el cliente sigue con problemas, revisar con él el dispositivo afectado (señal, SSID, contraseña).']);
    return r;
  }
  function correrSoporte(ap, repintar) {
    TS.sop = { ap: ap, cargando: true, pruebas: pruebasLocales(ap), hora: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }) };
    repintar();
    cargarAcciones(function (A) {
      var fin = function (remotas, error) {
        if (!TS.sop || TS.sop.ap !== ap) return;
        TS.sop.cargando = false;
        (remotas || []).forEach(function (x) {
          // Si la controladora lo ve en línea, que no responda al ping no es falla (IP detrás de NAT o ping bloqueado)
          if (x.id === 'ap' && x.estado !== 'ok' && ap.estado !== 'offline') {
            x.estado = 'na';
            x.detalle += ' · pero el AP sigue conectado a la controladora';
            x.enLinea = true;
          }
        });
        TS.sop.pruebas = (remotas || []).concat(pruebasLocales(ap));
        TS.sop.error = error || '';
        repintar();
      };
      if (!A || !A.token) return fin([], 'acciones.py no está corriendo: no se pudieron hacer los pings ni la prueba de DNS.');
      fetch(A.url + '/diagnostico', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: A.token, marca: ap.marca, controladora: ap.cuenta || ap.controladora, nombre: ap.nombre, ip: ap.ip, mac: ap.mac, serial: serieVisible(ap.serial) })
      }).then(function (r) { return r.json(); })
        .then(function (r) { fin(r.pruebas || [], r.ok ? '' : r.error); })
        .catch(function () { fin([], 'acciones.py no responde.'); });
    });
  }
  function tarjetaSoporte(S) {
    var ICO = { ok: '✔', alerta: '⚠', error: '✖', na: '–' };
    var P = S.pruebas || [];
    return '<div class="iv-card ts-sop"><div class="ts-sop-top"><h3>🩺 Soporte · ' + esc(S.ap.nombre) + '</h3><span class="iv-muted">' +
        esc(S.ap.marca + ' · ' + (S.ap.cuenta || S.ap.controladora) + (S.ap.ip ? ' · ' + S.ap.ip : '')) + ' · ' + esc(S.hora) + '</span><span class="ap-esp"></span>' +
        (S.cargando ? '' : '<button type="button" class="iv-btn iv-btn-sec" data-sop-repetir="1">⟳ Repetir</button>') +
        '<button type="button" class="ap-ico" data-sop-cerrar="1" title="Cerrar">✕</button></div>' +
      (S.cargando ? '<p class="ts-sop-cargando">⏳ Haciendo ping al AP y a la controladora… (puede tardar hasta 30 segundos)</p>' : '') +
      '<div class="ts-sop-grid">' + P.map(function (x) {
        return '<div class="ts-prueba ts-' + x.estado + '"><b>' + ICO[x.estado] + ' ' + esc(x.titulo) + '</b><span>' + esc(x.detalle) + '</span></div>';
      }).join('') + '</div>' +
      (S.error ? '<p class="iv-rojo">' + esc(S.error) + '</p>' : '') +
      (S.cargando ? '' : '<div class="ts-resumen"><h4>Resumen y qué hacer</h4>' + recomendaciones(S.ap, P).map(function (r) {
        return '<div class="ts-rec ts-rec-' + r[0] + '">' + ICO[r[0]] + ' ' + esc(r[1]) + '</div>';
      }).join('') + '</div>') + '</div>';
  }
  function reiniciarLote(aps, repintar) {
    if (!aps.length || TS.corriendo) return;
    TS.corriendo = true;
    var hora = function () { return new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
    var filas = aps.map(function (a) { var l = { hora: hora(), nombre: a.nombre, ok: null, msg: '' }; TS.log.unshift(l); return l; });
    repintar();
    cargarAcciones(function (A) {
      if (!A || !A.token) {
        filas.forEach(function (l) { l.ok = false; l.msg = 'acciones.py no está corriendo'; });
        TS.corriendo = false; repintar(); return;
      }
      var i = 0;
      (function siguiente() {
        if (i >= aps.length) { TS.corriendo = false; TS.sel = {}; repintar(); return; }
        var a = aps[i], l = filas[i];
        fetch(A.url + '/reiniciar', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: A.token, marca: a.marca, controladora: a.cuenta || a.controladora, nombre: a.nombre, mac: a.mac,
            serial: serieVisible(a.serial), hwId: a.hwId || null, sitio: (a.gwn && a.gwn.redId) || null, usuarios: infoAp(a).conectados.length })
        }).then(function (r) { return r.json(); })
          .then(function (r) { l.ok = !!r.ok; l.msg = r.ok ? r.mensaje || 'Orden enviada' : r.error || 'Error'; })
          .catch(function () { l.ok = false; l.msg = 'acciones.py no responde'; })
          .then(function () { l.hora = hora(); i++; repintar(); setTimeout(siguiente, i < aps.length ? TS_PAUSA_MS : 0); });
      })();
    });
  }

  /* ================= Resumen general (todas las marcas en una sola pantalla) ================= */
  function edadMin(gen) {
    if (!gen) return null;
    var t = new Date(String(gen).replace(' ', 'T'));
    return isNaN(t) ? null : (Date.now() - t) / 60000;
  }
  function estadoFuente(gen, error, ms) {
    var e = edadMin(gen);
    if (e == null) return ['gris', 'sin datos'];
    if (e > 20) return ['rojo', 'sin datos hace ' + Math.round(e) + ' min'];
    if (error) return ['ambar', 'con aviso'];
    return ['verde', ms != null ? (ms >= 1000 ? (ms / 1000).toFixed(1).replace('.', ',') + ' s' : ms + ' ms') : 'en vivo'];
  }
  function controladorasVivas() {
    var out = [], M = window.MERAKI_DATOS, Z = window.SZ_DATOS, R1 = window.R1_DATOS;
    if (M) out.push({ marca: 'Meraki', nombre: 'Meraki · nube', ctrl: '', st: estadoFuente(M.generadoEn, null, M.servicio && M.servicio.respuestaMs) });
    if (Z) out.push({ marca: 'Ruckus', nombre: 'Ruckus ' + (Z.controladora || 'SZ 2'), ctrl: Z.controladora || 'SZ 2',
      st: estadoFuente(Z.generadoEn, null, Z.servicio && Z.servicio.respuestaMs), extra: Z.nodos ? Z.nodos.length + ' nodos' : '' });
    if (R1) out.push({ marca: 'Ruckus', nombre: 'Ruckus One', ctrl: 'Ruckus One', st: estadoFuente(R1.generadoEn, R1.error, R1.respuestaMs) });
    var GW = window.GWN_DATOS;
    if (GW) out.push({ marca: 'Grandstream', nombre: 'Grandstream', ctrl: 'Grandstream',
      st: estadoFuente(GW.generadoEn, GW.error, GW.respuestaMs), extra: GW.redes ? GW.redes + ' redes' : '' });
    var OM = window.OMADA_DATOS;
    if (OM) out.push({ marca: 'Omada', nombre: 'Omada TP-Link', ctrl: 'Omada TP-Link',
      st: estadoFuente(OM.generadoEn, OM.error, OM.respuestaMs), extra: OM.redes ? OM.redes + ' sitios' : '' });
    var AR = window.ARUBA_DATOS;
    ((AR && AR.controladoras) || []).forEach(function (c) {
      out.push({ marca: 'Aruba', nombre: 'Aruba Central · ' + c.nombre, ctrl: 'Aruba Central', ruta: c.nombre, st: estadoFuente(AR.generadoEn, c.error, c.respuestaMs),
        extra: c.redes ? c.redes + ' grupos' : '' });
    });
    [['Huawei', window.HW_DATOS], ['Cisco', window.CISCO_DATOS]].forEach(function (x) {
      ((x[1] && x[1].controladoras) || []).forEach(function (c) {
        out.push({ marca: x[0], nombre: x[0] + ' ' + c.nombre, ctrl: c.nombre, st: estadoFuente(x[1].generadoEn, c.error, c.respuestaMs) });
      });
    });
    return out;
  }
  // Grupo que representa al "cliente": zona en Ruckus SZ, grupo en Huawei, red en Meraki, site tag en Cisco
  function rutaCliente(a) {
    var r = a.ruta || [];
    if (a.marca === 'Ruckus' && !a.porSwitch) {
      var i = r.map(function (x) { return x[0]; }).indexOf('Z');
      if (i === -1) i = Math.max(0, r.length - 2);
      return r.slice(0, i + 1).map(function (x) { return x[1]; }).join(SEP);
    }
    return r.length ? r[0][1] : (a.grupo || '');
  }
  function cargarReinicios(listo) {
    var s = document.createElement('script');
    s.src = 'acciones.local.js?t=' + Date.now();
    s.onload = function () {
      s.remove();
      var A = window.ACCIONES;
      if (!A || !A.url) return listo(null);
      fetch(A.url + '/estado').then(function (r) { return r.json(); })
        .then(function (r) { listo(r && r.reiniciosHoy != null ? r.reiniciosHoy : null); })
        .catch(function () { listo(null); });
    };
    s.onerror = function () { s.remove(); listo(null); };
    document.head.appendChild(s);
  }

  var RS_ABIERTAS = {};    // marcas abiertas en "APs por marca"
  var POR_CONTROLADORA = { Huawei: 1, Ruckus: 1, Cisco: 1, Aruba: 1 };   // las demás son una sola plataforma
  V['resumen-general'] = function (cont) {
    contResumen = cont;
    var aps = datosAps(), cls = datosClientes();
    var tot = { n: aps.length, on: 0, al: 0, off: 0 }, porMarca = {}, ordenM = [], grupos = {};
    aps.forEach(function (a) {
      var k = a.estado === 'online' ? 'on' : a.estado === 'alerting' ? 'al' : 'off';
      tot[k]++;
      if (a.marca !== 'Otra marca') {
        var m = porMarca[a.marca] = porMarca[a.marca] || (ordenM.push(a.marca), { n: 0, on: 0, al: 0, off: 0, ctrls: {} });
        m.n++; m[k]++;
        if (!a.porSwitch) {
          var mc = m.ctrls[a.controladora] = m.ctrls[a.controladora] || { n: 0, on: 0, al: 0, off: 0 };
          mc.n++; mc[k]++;
        }
      }
      if (a.porSwitch) return;
      var rc = rutaCliente(a), kg = a.marca + '|' + a.controladora + '|' + rc;
      var gr = grupos[kg] = grupos[kg] || { marca: a.marca, ctrl: a.controladora, ruta: rc, nombre: rc.split(SEP).pop(), n: 0, off: 0 };
      gr.n++; if (k === 'off') gr.off++;
    });
    var usuarios = cls.filter(function (c) { return c.estado === 'online'; }).length;
    var vivas = controladorasVivas();
    var totalCtrl = ESTRUCTURA.reduce(function (t, e) { return t + (e[1].length || 1); }, 0);
    var nombresVivos = {}; vivas.forEach(function (v) { nombresVivos[v.marca + '|' + (v.ctrl || v.marca)] = 1; });
    var sinConectar = 0;
    ESTRUCTURA.forEach(function (e) {
      (e[1].length ? e[1] : [e[0]]).forEach(function (c) { if (!nombresVivos[e[0] + '|' + c]) sinConectar++; });
    });
    var gens = ['MERAKI_DATOS', 'SZ_DATOS', 'HW_DATOS', 'CISCO_DATOS', 'R1_DATOS', 'GWN_DATOS', 'OMADA_DATOS', 'ARUBA_DATOS'].map(function (f) { return (window[f] || {}).generadoEn; })
      .filter(Boolean).sort();
    var ultima = gens.length ? String(gens[gens.length - 1]).slice(11, 16) : '—';
    var top = Object.keys(grupos).map(function (k) { return grupos[k]; }).filter(function (g) { return g.off > 0; })
      .sort(function (a, b) { return b.off - a.off || b.n - a.n; }).slice(0, 10);
    function pct(x, n) { return n ? (x * 100 / n).toFixed(1) : 0; }
    function kpi(t, v, cls_, dato) {
      return '<button type="button" class="rs-kpi' + (cls_ ? ' rs-' + cls_ : '') + '"' + (dato ? ' data-rs-estado="' + dato + '"' : '') + '><span>' + t + '</span><b>' + v + '</b></button>';
    }
    cont.innerHTML =
      '<div class="iv-head"><h2>📊 Resumen general</h2><p class="iv-sub">Todas las controladoras conectadas en una sola vista · se actualiza solo</p></div>' +
      '<div class="rs-kpis">' +
        kpi('APs en total', num(tot.n), '', '') + kpi('En línea', num(tot.on), 'verde', 'online') +
        kpi('En línea con alarma', num(tot.al), 'ambar', 'alerting') + kpi('Caídos', num(tot.off), 'rojo', 'offline') +
        kpi('Usuarios conectados', num(usuarios), '', '') + kpi('Controladoras en vivo', vivas.length + ' de ' + (vivas.length + sinConectar), '', '') +
        '<div class="rs-kpi"><span>Reinicios hoy</span><b id="rs-reinicios">—</b></div>' + kpi('Actualizado', ultima, '', '') +
      '</div>' +
      (function () {
        var reps = aps.filter(function (a) { return a.repetido; }), viejos = reps.filter(function (a) { return a.repetido.viejo; }).length;
        if (!reps.length) return '';
        return '<button type="button" class="rs-aviso" data-rs-estado="repetidos">' +
          '<span class="rs-aviso-ico">⧉</span><span><b>' + num(reps.length) + ' APs repetidos entre controladoras</b>' +
          (viejos ? ' · ' + num(viejos) + ' son registros viejos que se pueden borrar' : '') +
          '<br><span class="rs-aviso-sub">Mismo AP en dos controladoras (migrado sin borrar el registro anterior). Clic para verlos.</span></span>' +
          '<span class="rs-aviso-ir">Ver ›</span></button>';
      })() +
      '<div class="rs-fila rs-fila-una">' +
        '<div class="iv-card rs-card"><h3>APs por marca</h3>' +
          (ordenM.length ? ordenM.sort(function (a, b) { return porMarca[b].n - porMarca[a].n; }).map(function (m) {
            var x = porMarca[m], abierta = RS_ABIERTAS[m], divide = POR_CONTROLADORA[m];
            // Controladoras de la marca: las que tienen APs, las conectadas (aunque tengan 0) y, en Aruba, sus dos plataformas
            var ks = Object.keys(x.ctrls);
            vivas.forEach(function (v) { if (v.marca === m && v.ctrl && ks.indexOf(v.ctrl) < 0) ks.push(v.ctrl); });
            if (m === 'Aruba') ['Aruba Central', 'Aruba Instant On'].forEach(function (c) { if (ks.indexOf(c) < 0) ks.push(c); });
            var conectada = {}; vivas.forEach(function (v) { if (v.marca === m) conectada[v.ctrl] = 1; });
            var barra = function (y) {
              return '<span class="rs-barra"><i class="rs-v" style="width:' + pct(y.on, y.n) + '%"></i><i class="rs-a" style="width:' + pct(y.al, y.n) + '%"></i><i class="rs-r" style="width:' + pct(y.off, y.n) + '%"></i></span>';
            };
            var out = '<div class="rs-barra-grupo">' + (divide ? '<button type="button" class="rs-abrir" data-rs-abrir="' + esc(m) + '" title="Ver por controladora">' +
                (abierta ? '▾' : '▸') + '</button>' : '<span class="rs-abrir"></span>') +
              '<button type="button" class="rs-barra-fila" data-rs-marca="' + esc(m) + '" title="Ver los APs de ' + esc(m) + '">' +
              '<span class="rs-m"><i style="background:' + colorMarca(m) + '"></i>' + esc(nombreMarca(m)) + '</span>' + barra(x) +
              '<span class="rs-n">' + num(x.n) + '</span><span class="rs-caidos">' + (x.off ? num(x.off) + ' caídos' : '') + '</span></button></div>';
            if (divide && abierta) out += ks.sort(function (a, b) { return ((x.ctrls[b] || {}).n || 0) - ((x.ctrls[a] || {}).n || 0); }).map(function (kc) {
              var y = x.ctrls[kc] || { n: 0, on: 0, al: 0, off: 0 };
              var sin = !y.n && !conectada[kc];
              return '<div class="rs-barra-grupo rs-sub"><span class="rs-abrir"></span><button type="button" class="rs-barra-fila' + (sin ? ' rs-sin' : '') + '" data-rs-marca="' + esc(m) + '" data-rs-ctrl="' + esc(kc) + '">' +
                '<span class="rs-m rs-m-sub">' + esc(kc) + '</span>' + barra(y) +
                '<span class="rs-n">' + (sin ? '<small>sin conectar</small>' : num(y.n)) + '</span><span class="rs-caidos">' + (y.off ? num(y.off) : '') + '</span></button></div>';
            }).join('');
            return out;
          }).join('') : '<p class="iv-muted">Todavía no hay datos de ninguna controladora.</p>') +
          '<div class="rs-ley"><i class="rs-v"></i>En línea <i class="rs-a"></i>Con alarma <i class="rs-r"></i>Caídos</div></div>' +
      '</div>' +
      '<div class="iv-card rs-card"><h3>Clientes con más APs caídos</h3>' +
        (top.length ? '<table class="iv-tabla rs-top"><tbody>' + top.map(function (g, i) {
          return '<tr data-rs-marca="' + esc(g.marca) + '" data-rs-ctrl="' + esc(g.ctrl) + '" data-rs-ruta="' + esc(g.ruta) + '"><td class="rs-pos">' + (i + 1) + '</td>' +
            '<td><b>' + esc(g.nombre) + '</b></td><td class="iv-muted">' + esc(g.marca + ' · ' + g.ctrl) + '</td>' +
            '<td class="rs-de">' + num(g.off) + ' de ' + num(g.n) + '</td><td class="rs-caidos">' + num(g.off) + (g.off === 1 ? ' caído' : ' caídos') + '</td></tr>';
        }).join('') + '</tbody></table><p class="iv-muted ct-chico">Clic en un cliente para ver sus APs.</p>'
          : '<p class="iv-muted">No hay APs caídos. 🎉</p>') +
      '</div>';
    cargarReinicios(function (n) { var e = cont.querySelector('#rs-reinicios'); if (e) e.textContent = n == null ? '—' : num(n); });
    if (!cont._rsClic) {
      cont._rsClic = true;
      cont.addEventListener('click', function (ev) {
        var ab = ev.target.closest('[data-rs-abrir]');
        if (ab) { var mm = ab.getAttribute('data-rs-abrir'); RS_ABIERTAS[mm] = !RS_ABIERTAS[mm]; V['resumen-general'](cont); return; }
        var t = ev.target.closest('[data-rs-estado], [data-rs-marca], [data-sb-ir]');
        if (!t || !cont.querySelector('.rs-kpis')) return;
        if (t.hasAttribute('data-sb-ir')) { if (window.SB_ABRIR) window.SB_ABRIR(t.getAttribute('data-sb-ir')); return; }
        if (t.hasAttribute('data-rs-estado')) {
          var S = PANTALLAS['aps-buscar'].S;
          S.arbol = null; S.ctrl = ''; S.q = ''; S.campo = 'todo'; S.pagina = 0; S.estado = t.getAttribute('data-rs-estado');
          if (window.SB_ABRIR) window.SB_ABRIR('aps-buscar');
          return;
        }
        window.APS_IR(t.getAttribute('data-rs-marca'), t.getAttribute('data-rs-ctrl') || '', t.getAttribute('data-rs-ruta') || '');
      });
    }
  };
  // El resumen se repinta solo cuando llegan datos nuevos
  var contResumen = null;
  window.addEventListener('meraki-actualizado', function () {
    if (contResumen && contResumen.isConnected && !contResumen.hidden && contResumen.querySelector('.rs-kpis')) V['resumen-general'](contResumen);
  });

  /* ---------- Actualización automática ---------- */
  // APs: infra.js avisa cuando llegan datos nuevos de Meraki
  window.addEventListener('meraki-actualizado', function (e) { if (!e.desdeAps) refrescarSiAbierta('aps-buscar'); });
  // Clientes: se revisa el archivo cada minuto
  setInterval(function () {
    ['meraki-radios.local.js', 'meraki-switches.local.js'].forEach(function (f) { cargarSiCambio(f, function () {}); });
  }, 300000);
  /* Cada minuto se revisan los archivos de datos. Para no trabar la página:
     - solo se vuelve a cargar un archivo si cambió (se pregunta su fecha al servidor, sin descargarlo);
     - se espera a que terminen todos y se refresca la pantalla UNA sola vez;
     - si estás haciendo clic o escribiendo, se espera a que dejes de hacerlo. */
  var ARCHIVOS_DATOS = ['meraki-clientes.local.js', 'sz-datos.local.js', 'sz-clientes.local.js', 'hw-datos.local.js', 'hw-clientes.local.js',
    'cisco-datos.local.js', 'cisco-clientes.local.js', 'r1-datos.local.js', 'r1-clientes.local.js',
    'gwn-datos.local.js', 'gwn-clientes.local.js', 'omada-datos.local.js', 'omada-clientes.local.js', 'aruba-datos.local.js', 'aruba-clientes.local.js',
    'historial.local.js'];
  var DE_CLIENTES = /clientes/;
  var firmas = {};
  function cargarSiCambio(f, listo) {
    var inyectar = function () {
      var s = document.createElement('script');
      s.src = f + '?t=' + Date.now();
      s.onload = function () { s.remove(); listo(true); };
      s.onerror = function () { s.remove(); listo(false); };
      document.head.appendChild(s);
    };
    if (location.protocol === 'file:' || !window.fetch) return inyectar();
    fetch(f, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      if (!r.ok) return listo(false);
      var firma = (r.headers.get('last-modified') || '') + '|' + (r.headers.get('content-length') || '') + '|' + (r.headers.get('etag') || '');
      if (firma !== '||' && firmas[f] === firma) return listo(false);
      firmas[f] = firma;
      inyectar();
    }).catch(inyectar);
  }
  window.AP_CARGAR_SI_CAMBIO = cargarSiCambio;
  var ultimaAccion = 0;
  ['pointerdown', 'keydown', 'wheel'].forEach(function (ev) { window.addEventListener(ev, function () { ultimaAccion = Date.now(); }, true); });
  function cuandoEsteQuieto(fn) {
    var espera = 1500 - (Date.now() - ultimaAccion);
    if (espera > 0) return setTimeout(function () { cuandoEsteQuieto(fn); }, espera);
    (window.requestIdleCallback || function (f) { setTimeout(f, 0); })(fn);
  }
  setInterval(function () {
    var pendientes = ARCHIVOS_DATOS.length, cambioAps = false, cambioCl = false;
    ARCHIVOS_DATOS.forEach(function (f) {
      cargarSiCambio(f, function (cambio) {
        if (cambio) { if (DE_CLIENTES.test(f)) cambioCl = true; else cambioAps = true; }
        if (--pendientes) return;
        if (!cambioAps && !cambioCl) return;
        cuandoEsteQuieto(function () {
          if (cambioAps) {
            refrescarSiAbierta('aps-buscar');
            try { var ev = new Event('meraki-actualizado'); ev.desdeAps = true; window.dispatchEvent(ev); } catch (e) {}
          }
          if (cambioCl) refrescarSiAbierta('clientes-buscar');
          if (cambioCl && !cambioAps) refrescarSiAbierta('aps-buscar');
        });
      });
    });
  }, 60000);

  function refrescarSiAbierta(id) {
    var cont = PANTALLAS[id].cont;
    if (cont && cont.isConnected && !cont.hidden && cont._def === PANTALLAS[id]) {
      var scroll = cont.scrollTop;
      V[id](cont);
      cont.scrollTop = scroll;
    }
  }
})();
