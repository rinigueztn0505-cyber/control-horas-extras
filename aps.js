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
    ['Aruba', []],
    ['TP-Link', []],
    ['Grandstream', []],
    ['Omada', []],
    ['WLC de cliente', ['UG', 'Ecotec']]
  ];

  var COLOR_MARCA = {
    'Huawei': '#c7000b', 'Meraki': '#67b346', 'Ruckus': '#f28c00', 'Cisco': '#049fd9', 'Aruba': '#ff8300',
    'TP-Link': '#4acbd6', 'Grandstream': '#0072bc', 'Omada': '#2bb3a6', 'WLC de cliente': '#7f8c8d'
  };

  /* ---------- Utilidades ---------- */
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function num(n) { return Number(n || 0).toLocaleString('es-EC'); }
  function soloHex(t) { return String(t || '').toLowerCase().replace(/[^0-9a-f]/g, ''); }
  function colorMarca(m) { return COLOR_MARCA[m] || '#5b7a99'; }
  function ipNum(ip) {
    var p = String(ip || '').split('.');
    return p.length === 4 ? ((+p[0] * 256 + +p[1]) * 256 + +p[2]) * 256 + +p[3] : -1;
  }
  function fechaLocal(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d) ? String(iso) : d.toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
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
      ? '<strong>' + esc(p.login) + '</strong><span class="ap-aux">_' + esc(p.aux) + '</span>' +
        (p.ubic ? '<br><small class="iv-muted">📍 ' + esc(p.ubic) + '</small>' : '<br><small class="ap-sinubic">Sin ubicación</small>')
      : '<strong>' + esc(nombre || '—') + '</strong>';
  }
  function badge(def, e) {
    var x = def.estados[e] || { txt: e || '—', tono: 'gris' };
    return '<span class="iv-badge iv-' + x.tono + '">' + esc(x.txt) + '</span>';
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

  function datosAps() {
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
            version: a.version || '', serial: a.serial || '', estado: a.estado,
            clientes: usuarios ? (usuarios[a.serial] || 0) : null, etiquetas: (a.etiquetas || []).join(', '),
            ultimo: fechaLocal(a.ultimoReporte), ultimoOrden: a.ultimoReporte || ''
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
    lista = lista.concat(apsDetectadosPorSwitch(lista));
    lista.forEach(function (a) {
      if (a.marca === 'Ruckus' && !a.porSwitch) rutaRuckus(a, domRuckus(a), a.zona, a.grupoAp);
      else conRuta(a, a._r || [['red', a.grupo]]);
    });
    return lista;
  }

  function datosClientes() {
    var lista = [];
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
            kb: c.kb == null ? null : c.kb, estado: c.estado === 'online' ? 'online' : 'offline',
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
        online: { txt: 'Funcionando', tono: 'ok', orden: 2 },
        alerting: { txt: 'Con aviso', tono: 'alerta', orden: 1 },
        offline: { txt: 'Sin conexión', tono: 'error', orden: 0 },
        dormant: { txt: 'Sin uso', tono: 'gris', orden: 3 }
      },
      chips: [['', 'Total', 'total'], ['online', 'Funcionando', 'ok'], ['alerting', 'Con aviso', 'alerta'],
        ['offline', 'Sin conexión', 'error'], ['dormant', 'Sin uso', 'gris']],
      campos: [['todo', 'Todos los campos'], ['nombre', 'Nombre'], ['mac', 'MAC'], ['grupo', 'Grupo / cliente'],
        ['dominio', 'Dominio'], ['zona', 'Zona'], ['grupoAp', 'Grupo AP'], ['ip', 'IP'], ['modelo', 'Modelo'], ['version', 'Versión'], ['serial', 'Serial'], ['estado', 'Estado']],
      cols: [
        { k: 'mac', t: 'MAC' }, { k: 'nombre', t: 'Nombre' }, { k: 'estado', t: 'Estado' },
        { k: 'clientes', t: 'Clientes' }, { k: 'modelo', t: 'Modelo' },
        { k: 'ultimo', t: 'Último reporte' }, { k: 'ip', t: 'IP' }, { k: 'serial', t: 'Serial' },
        { k: 'version', t: 'Versión' }, { k: 'grupo', t: 'Red / grupo' }, { k: 'ubic', t: 'Ubicación' },
        { k: 'etiquetas', t: 'Etiquetas' }, { k: 'controladora', t: 'Controladora' },
        { k: 'dominio', t: 'Dominio', nota: 'Ruckus' }, { k: 'zona', t: 'Zona', nota: 'Ruckus' }, { k: 'grupoAp', t: 'Grupo AP', nota: 'Ruckus' }
      ],
      defecto: ['mac', 'nombre', 'estado', 'modelo', 'ultimo', 'ip'],
      macs: ['mac'],
      orden: 'estado',
      celda: function (k, a) {
        if (k === 'nombre') return '<button type="button" class="ap-link" data-ficha="' + esc(a.serial) + '" title="Ver detalle abajo">' + nombreAP(a.nombre) + '</button>';
        if (k === 'clientes') return a.clientes == null ? '<span class="iv-muted">—</span>' : '<span class="ap-clientes">' + num(a.clientes) + '</span>';
        if (k === 'ubic') return a.ubic ? esc(a.ubic) : '<small class="ap-sinubic">Sin ubicación</small>';
        return null;
      }
    },
    'clientes-buscar': {
      titulo: '🏢 Clientes', unidad: 'dispositivos', clave: 'clientes-config',
      datos: datosClientes, globos: false,
      tipoFila: 'cli',
      generado: function () { return (window.MERAKI_CLIENTES && window.MERAKI_CLIENTES.generadoEn) || (window.SZ_CLIENTES && window.SZ_CLIENTES.generadoEn); },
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
        if (k === 'ap') return a.ap ? (a.apSerial ? '<button type="button" class="ap-link" data-ficha="' + esc(a.apSerial) + '" title="Ver el AP abajo">' + nombreAP(a.ap) + '</button>' : nombreAP(a.ap)) : '<span class="iv-muted">—</span>';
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
    if (!c || !c.cols || !c.cols.length) c = { cols: def.defecto.slice(), porPagina: 20 };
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
    if (campo === 'estado') return en(estadoTxt) || en(a.estado);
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
      if (!ignorarEstado && S.estado && a.estado !== S.estado) return false;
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
      var n = ch[0] ? base.filter(function (a) { return a.estado === ch[0]; }).length : base.length;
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
      return (x.al ? '<span class="ap-glob ap-glob-al" title="Con aviso">' + num(x.al) + '</span>' : '') +
        (x.off ? '<span class="ap-glob ap-glob-off" title="Sin conexión">' + num(x.off) + '</span>' : '');
    }
    function total(x) { return x.total ? '<small>' + num(x.total) + '</small>' : '<small class="ap-sinconec">sin conectar</small>'; }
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
    var ETIQ = { D: ['D', 'Dominio'], Z: ['Z', 'Zona'], AG: ['AG', 'Grupo de AP'] };
    function etiqueta(tipo) {
      return ETIQ[tipo] ? '<em class="ap-tag ap-tag-' + tipo + '">' + ETIQ[tipo][0] + '</em>' : '📁 ';
    }
    // Ordena los hijos: dominios primero, luego zonas, luego grupos; cada uno alfabético (como la SZ)
    var PESO = { D: 0, Z: 1, AG: 2 };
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
        '<i style="background:' + colorMarca(m) + '"></i><span>' + esc(m) + '</span>' + globos(mm) + total(mm) + '</button></div>';
      if (abiertoM) {
        html += '<div class="ap-hojas">';
        mm.ordenC.forEach(function (c) {
          var cc = mm.ctrls[c], kC = 'c:' + m + '|' + c, abiertoC = S.abiertos[kC];
          var tieneHijos = Object.keys(cc.hijos).length > 0;
          html += '<div class="ap-nodo-fila">' + toggle(kC, abiertoC, !tieneHijos) +
            '<button type="button" class="ap-nodo ap-ctrl-nodo' + (activo(m, c) ? ' activo' : '') + (cc.total ? '' : ' ap-apagado') + '"' + attrs(m, c) + ' title="Controladora">' +
            '<span>🖥️ ' + esc(c) + '</span>' + globos(cc) + total(cc) + '</button></div>';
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
      case 'estado': return badge(def, a.estado);
      case 'mac': return '<code>' + esc(a.mac || '—') + '</code>';
      case 'ultimo': case 'desde': return '<small class="iv-muted">' + esc(a[c.k] || '—') + '</small>';
      case 'version': case 'serial': case 'apSerial': return '<small>' + esc(a[c.k] || '—') + '</small>';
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
      if (c.k === 'estado') return (def.estados[a.estado] || {}).txt || a.estado;
      if (c.k === 'controladora') return a.marca + ' · ' + a.controladora;
      if (c.k === 'kb') return a.kb == null ? '' : tamano(a.kb);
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
        '<div class="ap-cuerpo">' +
          '<aside class="iv-card ap-arbol"><div class="ap-arbol-tit">Grupos</div><div id="ap-arbol"></div></aside>' +
          '<div class="iv-card ap-tabla-card">' +
            '<div class="ap-panel-top"><span class="ap-panel-tit" id="ap-tit"></span><span id="ap-mini"></span><span class="ap-esp"></span>' +
              '<button type="button" class="ap-ico" id="ap-refrescar" title="Actualizar">⟳</button>' +
              '<button type="button" class="ap-ico" id="ap-export" title="Exportar a Excel (CSV)">⬇</button>' +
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
        $('#ap-aj').innerHTML = S.ajustes ? panelAjustes(def) : '';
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
        $('#ap-pag').innerHTML = paginas > 1
          ? '<button type="button" class="iv-btn iv-btn-sec" data-pag="-1"' + (S.pagina === 0 ? ' disabled' : '') + '>◀ Anterior</button>' +
            '<span>Página ' + (S.pagina + 1) + ' de ' + paginas + '</span>' +
            '<button type="button" class="iv-btn iv-btn-sec" data-pag="1"' + (S.pagina >= paginas - 1 ? ' disabled' : '') + '>Siguiente ▶</button>'
          : '';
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
      $('#ap-engrane').addEventListener('click', function () { S.ajustes = !S.ajustes; pintar(); });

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
    if ((t = e.target.closest('[data-cerrar-det]'))) { S.detalle = null; pintar(); return; }
    if ((t = e.target.closest('[data-tab]'))) { S.detalle.tab = t.getAttribute('data-tab'); pintar(); return; }
    if ((t = e.target.closest('[data-recargar-det]'))) {
      t.disabled = true; t.textContent = '⟳ Recargando…';
      recargarArchivos(function () { if (cont._def === def) V[def.id](cont); });
      return;
    }
    if ((t = e.target.closest('[data-export-det]'))) { exportarUsuariosAp(cont._detUsuarios || [], cont._detNombre); return; }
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
      'sz-datos.local.js', 'sz-clientes.local.js'];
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
    if (!p && ap.marca !== 'Meraki') return '';   // Ruckus u otra marca sin switch Meraki: no se muestra el bloque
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
    var cls = datosClientes().filter(function (c) { return c.apSerial === ap.serial || (macAp && soloHex(c.apMac) === macAp); })
      .sort(function (a, b) { return (b.estado === 'online') - (a.estado === 'online') || (b.kb || 0) - (a.kb || 0); });
    var conectados = cls.filter(function (c) { return c.estado === 'online'; });
    var kb = cls.reduce(function (t, c) { return t + (c.kb || 0); }, 0);
    // SSID: VLAN y usuarios según los dispositivos conectados
    var porSsid = {};
    conectados.forEach(function (c) {
      if (!c.ssid) return;
      var x = porSsid[c.ssid] = porSsid[c.ssid] || { n: 0, vl: {} };
      x.n++; if (c.vlan) x.vl[c.vlan] = (x.vl[c.vlan] || 0) + 1;
    });
    function vlanDe(n) {
      var x = porSsid[n]; if (!x) return '';
      return Object.keys(x.vl).sort(function (a, b) { return x.vl[b] - x.vl[a]; })[0] || '';
    }
    // Una sola línea por SSID, con sus bandas al lado
    var ssids = ap.wlans && ap.wlans.length
      ? ap.wlans.map(function (w) { return { nombre: w.ssid, bandas: (w.bandas || []).join(' · '), vlan: vlanDe(w.ssid) || (w.vlan == null ? '' : String(w.vlan)), n: porSsid[w.ssid] ? porSsid[w.ssid].n : 0 }; })
      : rd && rd.ssids && rd.ssids.length
      ? rd.ssids.map(function (s) { return { nombre: s.nombre, bandas: (s.bandas || []).join(' · '), vlan: vlanDe(s.nombre), n: porSsid[s.nombre] ? porSsid[s.nombre].n : 0, oculto: s.visible === false }; })
      : Object.keys(porSsid).sort(comparar).map(function (k) { return { nombre: k, bandas: '', vlan: vlanDe(k), n: porSsid[k].n }; });
    return { R: R, rd: rd, cls: cls, conectados: conectados, kb: kb, ssids: ssids, completos: !!((ap.wlans && ap.wlans.length) || (rd && rd.ssids && rd.ssids.length)) };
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
    var I = infoAp(ap), rk = ap.marca === 'Ruckus' && !ap.porSwitch ? radiosRuckus(ap, I.conectados) : null, rf = ap.rf || {};
    var p = partesNombre(ap.nombre);
    var fa = fallasAp(ap, I.cls);
    cont._detUsuarios = I.cls; cont._detNombre = ap.nombre;
    var gen = ((ap.marca === 'Ruckus' ? window.SZ_DATOS : window.MERAKI_DATOS) || {}).generadoEn;

    var tabs = [['general', 'General'], ['usuarios', 'Usuarios (' + num(I.conectados.length) + ')'], ['radios', 'Radios y RF'],
      ['switch', 'Switch y errores'], ['eventos', 'Eventos']];
    var cab = '<div class="dt-cab"><span class="dt-ico">📶</span><b class="dt-nom">' + esc(p.aux ? p.login + '_' + p.aux : ap.nombre) + '</b>' +
      (p.ubic ? '<span class="apf-ubic">📍 ' + esc(p.ubic) + '</span>' : '') + badge(PANTALLAS['aps-buscar'], ap.estado) +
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
      var info = fila('Nombre', esc(ap.nombre)) + fila('MAC', '<code>' + esc(ap.mac || '') + '</code>') + fila('Serie', esc(ap.serial && ap.serial.indexOf(':') === -1 ? ap.serial : '')) +
        fila('Modelo', esc(ap.modelo)) + fila('Firmware', esc(ap.version)) + fila('IP', esc(ap.ip)) +
        fila('Ubicación', esc(p.ubic || ap.ubic || '')) +
        fila('Coordenadas GPS', ap.gps ? '<a class="dt-link" href="https://www.google.com/maps?q=' + ap.gps[0] + ',' + ap.gps[1] + '" target="_blank" rel="noopener">' +
          ap.gps[0] + ', ' + ap.gps[1] + ' ↗</a>' : '') + (ap.etiquetas ? fila('Etiquetas', esc(ap.etiquetas)) : '');
      var estado = fila('Conexión', badge(PANTALLAS['aps-buscar'], ap.estado)) + fila('Último reporte', esc(ap.ultimo || '')) +
        (ap.marca === 'Ruckus' ? fila('Encendido hace', rf.uptimeSeg != null ? duracion(rf.uptimeSeg) : '') + fila('Configuración', esc(rf.configuracion || '')) +
          fila('PoE', esc(rf.poe || '')) + fila('VLAN de gestión', rf.vlanGestion == null ? '' : esc(rf.vlanGestion)) : '') +
        fila('Usuarios conectados', num(I.conectados.length)) + fila('Vistos última hora', num(I.cls.length)) +
        fila('Consumo última hora', tamano(I.kb) || '0 KB') + (ap.marca === 'Meraki' ? fila('Fallas DHCP (1 h)', dhcpTxt) : '');
      var ubic = ap.marca === 'Ruckus'
        ? fila('Controladora', 'Ruckus ' + esc(ap.controladora)) + fila('Dominio', esc((ap.dominioRuta && ap.dominioRuta.length ? ap.dominioRuta.join(' › ') : ap.dominio) || 'System')) +
          fila('Zona', esc(ap.zona || '')) + fila('Grupo AP', esc(ap.grupoAp || '')) + (rf.gruposWlan ? fila('Grupos WLAN', esc(rf.gruposWlan)) : '')
        : fila('Marca', esc(ap.marca)) + fila(ap.marca === 'Meraki' ? 'Organización' : 'Controladora', esc(ap.controladora)) + fila('Red', esc(ap.grupo || '')) +
          (p.login ? fila('Login (sede)', esc(p.login)) : '') + (p.aux ? fila('Auxiliar', esc(p.aux)) : '');
      var wlans = I.ssids.length
        ? '<table class="iv-tabla dt-tabla"><thead><tr><th>SSID (' + I.ssids.length + ')</th><th>Bandas</th><th>VLAN</th><th>Usuarios</th></tr></thead><tbody>' +
          I.ssids.map(function (x) {
            return '<tr><td><b>' + esc(x.nombre) + '</b>' + (x.oculto ? ' <i class="iv-muted">oculto</i>' : '') + '</td><td>' + esc(x.bandas || '—') +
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
      cuerpo = seccion('Radios', radios) + (rk && rk.salud ? rk.salud.replace('ct-f-borde apf-bloque', 'dt-sec').replace('<h4>Salud del RF</h4>', '<div class="dt-sec-tit">Salud del RF</div>') : '');
    } else if (tab === 'switch') {
      var sw = bloqueSwitch(ap, I.cls);
      cuerpo = sw || seccion('Conexión y errores', '<div class="dt-cols">' +
        fila('Switch', '<span class="iv-muted">La SZ no informa el switch; si el AP cuelga de un switch Meraki saldrá aquí.</span>') +
        fila('PoE', esc(rf.poe || '')) + fila('Fallas de conexión', rf.fallasConexion == null ? '' : esc(rf.fallasConexion)) + '</div>');
    } else {
      cuerpo = seccion('Eventos del AP', '<div class="iv-muted">Próximamente: lo que pasa en el AP (usuarios que se unen, IP renovadas, cambios de canal, reinicios), ' +
        'leído de la controladora como en la pestaña Event de la SZ.</div>');
    }
    return '<div class="iv-card dt">' + cab + '<div class="dt-cuerpo">' + cuerpo + '</div></div>';
  }

  function detalleCliente(cont, def, c) {
    var ap = c.apSerial ? datosAps().filter(function (a) { return a.serial === c.apSerial; })[0] : null;
    var disp = fila('Hostname', esc(c.nombre || '')) + fila('MAC', '<code>' + esc(c.mac) + '</code>') + fila('IP', esc(c.ip || '')) +
      fila('Usuario', esc(c.usuario || '')) + fila('Sistema', esc(c.so || '')) + fila('Fabricante', esc(c.fabricante || ''));
    var con = fila('Estado', badge(PANTALLAS['clientes-buscar'], c.estado)) + fila('SSID', esc(c.ssid || '')) + fila('VLAN', esc(c.vlan || '')) +
      fila('Canal', esc(c.canal || '')) + fila('Señal', esc(c.senal || '')) + fila('Conectado desde', esc(c.desde || '')) +
      fila('Última vez visto', esc(c.ultimo || '')) + fila('Consumo', esc(tamano(c.kb) || '')) +
      (/^169\.254\./.test(String(c.ip || '')) ? fila('Aviso', '<span class="iv-rojo">Sin IP del DHCP (169.254)</span>') : '');
    var apTxt = c.ap ? (c.apSerial ? '<button type="button" class="ap-link dt-link" data-ficha="' + esc(c.apSerial) + '">' + esc(c.ap) + ' ›</button>' : esc(c.ap)) : '';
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
            (p.ubic ? '<span class="apf-ubic">📍 ' + esc(p.ubic) + '</span>' : '') + badge(PANTALLAS['aps-buscar'], ap.estado) +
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
  window.APS_IR = function (marca, controladora) {
    var S = PANTALLAS['aps-buscar'].S;
    S.ctrl = ''; S.q = ''; S.estado = ''; S.campo = 'todo'; S.pagina = 0;
    S.arbol = { m: marca, c: controladora || '', r: '' };
    S.abiertos['m:' + marca] = true;
    if (window.SB_ABRIR) window.SB_ABRIR('aps-buscar');
  };

  /* ---------- Actualización automática ---------- */
  // APs: infra.js avisa cuando llegan datos nuevos de Meraki
  window.addEventListener('meraki-actualizado', function () { refrescarSiAbierta('aps-buscar'); });
  // Clientes: se revisa el archivo cada minuto
  setInterval(function () {
    var s = document.createElement('script');
    s.src = 'meraki-radios.local.js?t=' + Date.now();
    s.onload = s.onerror = function () { s.remove(); };
    document.head.appendChild(s);
    var w = document.createElement('script');
    w.src = 'meraki-switches.local.js?t=' + Date.now();
    w.onload = w.onerror = function () { w.remove(); };
    document.head.appendChild(w);
  }, 300000);
  // SmartZone: se revisan sus archivos cada minuto
  var genSz = (window.SZ_DATOS || {}).generadoEn, genSzCl = (window.SZ_CLIENTES || {}).generadoEn;
  setInterval(function () {
    ['sz-datos.local.js', 'sz-clientes.local.js'].forEach(function (f) {
      var s = document.createElement('script');
      s.src = f + '?t=' + Date.now();
      s.onload = function () {
        s.remove();
        var g1 = (window.SZ_DATOS || {}).generadoEn, g2 = (window.SZ_CLIENTES || {}).generadoEn;
        if (g1 !== genSz) { genSz = g1; refrescarSiAbierta('aps-buscar'); try { window.dispatchEvent(new Event('meraki-actualizado')); } catch (e) {} }
        if (g2 !== genSzCl) { genSzCl = g2; refrescarSiAbierta('clientes-buscar'); }
      };
      s.onerror = function () { s.remove(); };
      document.head.appendChild(s);
    });
  }, 60000);
  var genClientes = window.MERAKI_CLIENTES && window.MERAKI_CLIENTES.generadoEn;
  setInterval(function () {
    var s = document.createElement('script');
    s.src = 'meraki-clientes.local.js?t=' + Date.now();
    s.onload = function () {
      s.remove();
      var g = window.MERAKI_CLIENTES && window.MERAKI_CLIENTES.generadoEn;
      if (g && g !== genClientes) { genClientes = g; refrescarSiAbierta('clientes-buscar'); }
    };
    s.onerror = function () { s.remove(); };
    document.head.appendChild(s);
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
