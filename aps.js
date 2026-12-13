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
  function datosAps() {
    var lista = [];
    var M = window.MERAKI_DATOS;
    if (M && M.organizaciones) {
      M.organizaciones.forEach(function (o) {
        o.aps.forEach(function (a) {
          var p = partesNombre(a.nombre);
          lista.push({
            marca: 'Meraki', controladora: o.nombre, grupo: a.red, vivo: true,
            nombre: a.nombre, ubic: p.ubic, mac: a.mac || '', ip: a.ip || '', modelo: a.modelo || '',
            version: a.version || '', serial: a.serial || '', estado: a.estado,
            clientes: a.clientes == null ? null : a.clientes, etiquetas: (a.etiquetas || []).join(', '),
            ultimo: fechaLocal(a.ultimoReporte), ultimoOrden: a.ultimoReporte || ''
          });
        });
      });
    }
    return lista;
  }

  function datosClientes() {
    var lista = [];
    var C = window.MERAKI_CLIENTES;
    if (C && C.organizaciones) {
      C.organizaciones.forEach(function (o) {
        o.clientes.forEach(function (c) {
          lista.push({
            marca: 'Meraki', controladora: o.nombre, grupo: c.red, vivo: true,
            nombre: c.nombre || '', mac: c.mac || '', ip: c.ip || '', usuario: c.usuario || '',
            so: c.so || '', fabricante: c.fabricante || '', ap: c.ap || '', apSerial: c.apSerial || '',
            apMac: c.apMac || '', ssid: c.ssid || '', vlan: c.vlan == null ? '' : String(c.vlan),
            kb: c.kb == null ? null : c.kb, estado: c.estado === 'online' ? 'online' : 'offline',
            desde: fechaLocal(c.desde), desdeOrden: c.desde || '', ultimo: fechaLocal(c.ultimo), ultimoOrden: c.ultimo || ''
          });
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
        ['ip', 'IP'], ['modelo', 'Modelo'], ['version', 'Versión'], ['serial', 'Serial'], ['estado', 'Estado']],
      cols: [
        { k: 'mac', t: 'MAC' }, { k: 'nombre', t: 'Nombre' }, { k: 'estado', t: 'Estado' },
        { k: 'clientes', t: 'Clientes', nota: 'pendiente en el script' }, { k: 'modelo', t: 'Modelo' },
        { k: 'ultimo', t: 'Último reporte' }, { k: 'ip', t: 'IP' }, { k: 'serial', t: 'Serial' },
        { k: 'version', t: 'Versión' }, { k: 'grupo', t: 'Red / grupo' }, { k: 'ubic', t: 'Ubicación' },
        { k: 'etiquetas', t: 'Etiquetas' }, { k: 'controladora', t: 'Controladora' }
      ],
      defecto: ['mac', 'nombre', 'estado', 'modelo', 'ultimo', 'ip'],
      macs: ['mac'],
      orden: 'estado',
      celda: function (k, a) {
        if (k === 'nombre') return nombreAP(a.nombre);
        if (k === 'clientes') return a.clientes == null ? '<span class="iv-muted">—</span>' : '<span class="ap-clientes">' + num(a.clientes) + '</span>';
        if (k === 'ubic') return a.ubic ? esc(a.ubic) : '<small class="ap-sinubic">Sin ubicación</small>';
        return null;
      }
    },
    'clientes-buscar': {
      titulo: '🏢 Clientes', unidad: 'dispositivos', clave: 'clientes-config',
      datos: datosClientes, globos: false,
      generado: function () { return window.MERAKI_CLIENTES && window.MERAKI_CLIENTES.generadoEn; },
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
        ['ssid', 'SSID'], ['vlan', 'VLAN'], ['grupo', 'Red / grupo'], ['usuario', 'Usuario'], ['so', 'Sistema']],
      cols: [
        { k: 'nombre', t: 'Hostname' }, { k: 'ip', t: 'IP' }, { k: 'mac', t: 'MAC' }, { k: 'ap', t: 'AP' },
        { k: 'ssid', t: 'SSID' }, { k: 'vlan', t: 'VLAN' }, { k: 'kb', t: 'Consumo' }, { k: 'estado', t: 'Estado' },
        { k: 'apMac', t: 'AP MAC' }, { k: 'apSerial', t: 'AP serial' }, { k: 'desde', t: 'Conectado desde' },
        { k: 'ultimo', t: 'Última vez' }, { k: 'usuario', t: 'Usuario' }, { k: 'so', t: 'Sistema' },
        { k: 'fabricante', t: 'Fabricante' }, { k: 'grupo', t: 'Red / grupo' }, { k: 'controladora', t: 'Controladora' },
        { k: 'senal', t: 'Señal', nota: 'pendiente en el script' }, { k: 'canal', t: 'Canal', nota: 'pendiente en el script' }
      ],
      defecto: ['nombre', 'ip', 'mac', 'ap', 'ssid', 'vlan', 'kb', 'estado'],
      macs: ['mac', 'apMac'],
      orden: 'estado',
      celda: function (k, a) {
        if (k === 'nombre') return a.nombre ? '<strong>' + esc(a.nombre) + '</strong>' : '<span class="iv-muted">—</span>';
        if (k === 'ap') return a.ap ? nombreAP(a.ap) : '<span class="iv-muted">—</span>';
        if (k === 'kb') return a.kb == null ? '<span class="iv-muted">—</span>' : esc(tamano(a.kb));
        if (k === 'apMac') return '<code>' + esc(a.apMac || '—') + '</code>';
        if (k === 'senal' || k === 'canal') return '<span class="iv-muted">—</span>';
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
    if (campo === 'grupo') return en(a.grupo) || en(a.controladora);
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
        if (S.arbol.g && a.grupo !== S.arbol.g) return false;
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

  // Árbol: Marca → Controladora → Grupo (incluye controladoras sin conectar)
  function arbol(def, lista) {
    var S = def.S, marcas = {}, orden = [];
    function marca(m) {
      if (!marcas[m]) { marcas[m] = { total: 0, off: 0, al: 0, ctrls: {}, ordenC: [] }; orden.push(m); }
      return marcas[m];
    }
    function ctrl(mm, c) {
      if (!mm.ctrls[c]) { mm.ctrls[c] = { total: 0, off: 0, al: 0, grupos: {} }; mm.ordenC.push(c); }
      return mm.ctrls[c];
    }
    ESTRUCTURA.forEach(function (e) {
      if (S.ctrl && e[0] !== S.ctrl) return;
      var mm = marca(e[0]);
      e[1].forEach(function (c) { ctrl(mm, c); });
    });
    lista.forEach(function (a) {
      var mm = marca(a.marca), cc = ctrl(mm, a.controladora);
      var g = cc.grupos[a.grupo] = cc.grupos[a.grupo] || { total: 0, off: 0, al: 0 };
      [mm, cc, g].forEach(function (x) {
        x.total++;
        if (a.estado === 'offline') x.off++;
        if (a.estado === 'alerting') x.al++;
      });
    });

    function globos(x) {
      if (!def.globos) return '';
      return (x.al ? '<span class="ap-glob ap-glob-al" title="Con aviso">' + x.al + '</span>' : '') +
        (x.off ? '<span class="ap-glob ap-glob-off" title="Sin conexión">' + x.off + '</span>' : '');
    }
    function total(x) { return x.total ? '<small>' + num(x.total) + '</small>' : '<small class="ap-sinconec">sin conectar</small>'; }
    function activo(m, c, g) {
      return S.arbol && S.arbol.m === m && (S.arbol.c || '') === (c || '') && (S.arbol.g || '') === (g || '');
    }
    function attrs(m, c, g) {
      return ' data-arbol="' + esc(m) + '"' + (c ? ' data-ctrl="' + esc(c) + '"' : '') + (g ? ' data-grupo="' + esc(g) + '"' : '');
    }
    function toggle(clave, abierto, vacio) {
      return vacio ? '<span class="ap-toggle ap-toggle-vacio"></span>'
        : '<button type="button" class="ap-toggle" data-toggle="' + esc(clave) + '">' + (abierto ? '−' : '+') + '</button>';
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
          var grupos = Object.keys(cc.grupos).sort();
          html += '<div class="ap-nodo-fila">' + toggle(kC, abiertoC, !grupos.length) +
            '<button type="button" class="ap-nodo ap-ctrl-nodo' + (activo(m, c) ? ' activo' : '') + (cc.total ? '' : ' ap-apagado') + '"' + attrs(m, c) + ' title="Controladora">' +
            '<span>🖥️ ' + esc(c) + '</span>' + globos(cc) + total(cc) + '</button></div>';
          if (abiertoC && grupos.length) {
            html += '<div class="ap-hojas">' + grupos.map(function (g) {
              var x = cc.grupos[g];
              return '<button type="button" class="ap-nodo ap-hoja' + (activo(m, c, g) ? ' activo' : '') + '"' + attrs(m, c, g) + ' title="Grupo">' +
                '<span>📁 ' + esc(g) + '</span>' + globos(x) + '<small>' + num(x.total) + '</small></button>';
            }).join('') + '</div>';
          }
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

  function filas(def, lista, cols) {
    var S = def.S;
    if (!lista.length) {
      var msg = S.arbol && S.arbol.c && !S.q && !S.estado
        ? '🔌 La controladora <b>' + esc(S.arbol.m) + ' · ' + esc(S.arbol.c) + '</b> todavía no está conectada: sin datos.'
        : (!def.generado() && def.sinDatos ? esc(def.sinDatos) : 'No se encontró nada con esa búsqueda.');
      return '<tr><td colspan="' + cols.length + '" class="ap-vacio">' + msg + '</td></tr>';
    }
    var desde = S.pagina * def.CFG.porPagina;
    return lista.slice(desde, desde + def.CFG.porPagina).map(function (a) {
      return '<tr>' + cols.map(function (c) { return '<td>' + celda(def, c, a) + '</td>'; }).join('') + '</tr>';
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
      '<p class="ap-aj-tip">💡 Para cambiar el orden, arrastra los encabezados de la tabla.</p>' +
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
    def.CFG = cargarCFG(def);
    def.S = { ctrl: '', campo: 'todo', q: '', estado: '', arbol: null, orden: def.orden, asc: true, pagina: 0, abiertos: {}, ajustes: false };

    V[id] = function (cont) {
      def.cont = cont;
      var S = def.S, todos = def.datos();
      var marcasSel = ESTRUCTURA.map(function (e) { return e[0]; });
      var gen = def.generado();

      cont.innerHTML =
        '<div class="iv-head"><h2>' + def.titulo + '</h2><p>Todas las controladoras en una sola pantalla' +
          (gen ? ' · Meraki actualizado ' + esc(gen) : '') + '</p></div>' +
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
        '</div>';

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
        $('#ap-tit').textContent = S.arbol ? S.arbol.m + (S.arbol.c ? ' › ' + S.arbol.c : '') + (S.arbol.g ? ' › ' + S.arbol.g : '')
          : (S.ctrl || 'Todas las controladoras');
        $('#ap-mini').innerHTML = '<span class="ap-mini ap-mini-t">' + num(lista.length) + '</span>' +
          def.chips.slice(1).map(function (ch) {
            var tono = { ok: 'ok', alerta: 'al', error: 'off', gris: 'gr' }[ch[2]];
            return '<span class="ap-mini ap-mini-' + tono + '" title="' + ch[1] + '">' +
              num(lista.filter(function (a) { return a.estado === ch[0]; }).length) + '</span>';
          }).join('');
        $('#ap-aj').innerHTML = S.ajustes ? panelAjustes(def) : '';
        $('#ap-engrane').classList.toggle('activo', S.ajustes);
        $('#ap-cab').innerHTML = cols.map(function (c) {
          return '<th draggable="true" data-orden="' + c.k + '" data-col="' + c.k + '"' + (c.k === S.orden ? ' class="ordenado"' : '') +
            ' title="Clic para ordenar · arrastra para mover"><span class="ap-grip">⠿</span>' + esc(c.t) +
            '<span class="ap-flecha">' + (c.k === S.orden ? (S.asc ? ' ▲' : ' ▼') : '') + '</span></th>';
        }).join('');
        $('#ap-filas').innerHTML = filas(def, lista, cols);
        $('#ap-info').innerHTML = '<b>' + num(lista.length) + '</b> de ' + num(todos.length) + ' ' + def.unidad;
        $('#ap-pag').innerHTML = paginas > 1
          ? '<button type="button" class="iv-btn iv-btn-sec" data-pag="-1"' + (S.pagina === 0 ? ' disabled' : '') + '>◀ Anterior</button>' +
            '<span>Página ' + (S.pagina + 1) + ' de ' + paginas + '</span>' +
            '<button type="button" class="iv-btn iv-btn-sec" data-pag="1"' + (S.pagina >= paginas - 1 ? ' disabled' : '') + '>Siguiente ▶</button>'
          : '';
        cont._lista = lista;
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
    if ((t = e.target.closest('.ap-cnt[data-estado]'))) { S.estado = t.getAttribute('data-estado'); S.pagina = 0; pintar(); return; }
    if ((t = e.target.closest('[data-toggle]'))) { var k = t.getAttribute('data-toggle'); S.abiertos[k] = !S.abiertos[k]; pintar(); return; }
    if ((t = e.target.closest('[data-arbol]'))) {
      var m = t.getAttribute('data-arbol'), c = t.getAttribute('data-ctrl') || '';
      S.arbol = m ? { m: m, c: c, g: t.getAttribute('data-grupo') || '' } : null;
      if (m) S.abiertos['m:' + m] = true;
      if (c) S.abiertos['c:' + m + '|' + c] = true;
      S.pagina = 0; pintar(); return;
    }
    if ((t = e.target.closest('th[data-orden]'))) {
      var o = t.getAttribute('data-orden');
      if (S.orden === o) S.asc = !S.asc; else { S.orden = o; S.asc = true; }
      pintar(); return;
    }
    if ((t = e.target.closest('[data-pag]'))) { S.pagina += Number(t.getAttribute('data-pag')); pintar(); return; }
    if (e.target.id === 'ap-aj-reset') {
      CFG.cols = def.defecto.slice(); CFG.porPagina = 20; guardarCFG(def); S.ajustes = false; S.pagina = 0; pintar(); return;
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
    S.arbol = { m: marca, c: controladora || '', g: '' };
    S.abiertos['m:' + marca] = true;
    if (window.SB_ABRIR) window.SB_ABRIR('aps-buscar');
  };

  /* ---------- Actualización automática ---------- */
  // APs: infra.js avisa cuando llegan datos nuevos de Meraki
  window.addEventListener('meraki-actualizado', function () { refrescarSiAbierta('aps-buscar'); });
  // Clientes: se revisa el archivo cada minuto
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
