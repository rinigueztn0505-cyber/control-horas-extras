/* ===== VISTAS DE INFRAESTRUCTURA (JL) =====
   Pantallas que se abren desde el menú lateral (sección Infraestructura).
   Los datos salen de infra-datos.js.
*/
(function () {
  var V = (window.SB_VISTAS = window.SB_VISTAS || {});

  // Datos base (infra-datos.js) + datos reales de Meraki si existen.
  // Las organizaciones de Meraki reemplazan a las filas de ejemplo de esa marca.
  function D() {
    var base = window.INFRA_DATOS || { marcas: {}, controladoras: [], apsCaidosDetalle: [] };
    var M = window.MERAKI_DATOS;
    if (!M || !M.organizaciones) return base;

    var ctrls = base.controladoras.filter(function (c) { return c.marca !== 'Meraki'; });
    var nombresDemo = base.controladoras.filter(function (c) { return c.marca === 'Meraki'; })
      .map(function (c) { return c.nombre; });
    var caidos = base.apsCaidosDetalle.filter(function (a) { return nombresDemo.indexOf(a.controladora) === -1; });

    M.organizaciones.forEach(function (o) {
      var activos = o.aps.filter(function (a) { return a.estado !== 'dormant'; });
      if (!activos.length) return;
      var off = activos.filter(function (a) { return a.estado === 'offline'; });
      var alert = activos.filter(function (a) { return a.estado === 'alerting'; }).length;
      ctrls.push({
        nombre: o.nombre, marca: 'Meraki', plataforma: 'Dashboard · en vivo', tipo: 'Nube',
        cliente: o.nombre, ubicacion: 'Nube', acceso: '',
        apsTotal: activos.length, apsCaidos: off.length, clientesConectados: null,
        estado: off.length && off.length === activos.length ? 'Sin conexión' : (off.length || alert) ? 'Con alertas' : 'Operativa',
        revision: M.generadoEn, enVivo: true
      });
      off.forEach(function (a) {
        caidos.push({
          ap: a.nombre, controladora: o.nombre + ' (Meraki)', cliente: o.nombre,
          desde: (a.ultimoReporte || '').replace('T', ' ').replace(/\.\d+/, '').replace('Z', ' UTC'),
          ticket: '—', enVivo: true
        });
      });
    });

    return { marcas: base.marcas, controladoras: ctrls, apsCaidosDetalle: caidos };
  }

  function vivo(x) { return x.enVivo ? ' <span class="iv-vivo" title="Dato real">● en vivo</span>' : ''; }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  var FMT_NUM = new Intl.NumberFormat('es-EC');
  function num(n) { return FMT_NUM.format(Number(n || 0)); }
  function colorMarca(m) { return (D().marcas[m] || {}).color || '#5b7a99'; }
  function consola(m) { return (D().marcas[m] || {}).consola || ''; }
  function abrir(id) { if (window.SB_ABRIR) window.SB_ABRIR(id); }

  function sumar(lista, campo) {
    return lista.reduce(function (t, c) { return t + Number(c[campo] || 0); }, 0);
  }

  function encabezado(titulo, subtitulo, color) {
    return '<div class="iv-head"' + (color ? ' style="border-left:6px solid ' + color + ';padding-left:14px"' : '') + '>' +
      '<h2>' + esc(titulo) + '</h2><p>' + esc(subtitulo) + '</p></div>';
  }

  function kpi(etiqueta, valor, detalle, tono) {
    return '<div class="iv-kpi' + (tono ? ' iv-' + tono : '') + '">' +
      '<span class="iv-kpi-lbl">' + esc(etiqueta) + '</span>' +
      '<strong>' + esc(valor) + '</strong>' +
      '<small>' + esc(detalle) + '</small></div>';
  }

  function kpisDe(lista) {
    var aps = sumar(lista, 'apsTotal');
    var caidos = sumar(lista, 'apsCaidos');
    var disp = aps ? ((aps - caidos) / aps * 100).toFixed(1) : '0.0';
    var alertas = lista.filter(function (c) { return c.estado !== 'Operativa'; }).length;
    return '<div class="iv-kpis">' +
      kpi('Controladoras', lista.length, lista.filter(function (c) { return c.tipo === 'Física'; }).length + ' físicas · ' +
        lista.filter(function (c) { return c.tipo === 'Nube'; }).length + ' en nube') +
      kpi('APs gestionados', num(aps), 'En todas las controladoras') +
      kpi('Disponibilidad', disp + ' %', num(caidos) + ' APs caídos', caidos ? 'alerta' : 'ok') +
      kpi('Usuarios conectados', num(sumar(lista, 'clientesConectados')), 'Dispositivos en este momento') +
      kpi('Con novedades', alertas, 'Controladoras con alertas o sin conexión', alertas ? 'alerta' : 'ok') +
      '</div>';
  }

  function badge(estado) {
    var t = estado === 'Operativa' ? 'ok' : estado === 'Sin conexión' ? 'error' : 'alerta';
    return '<span class="iv-badge iv-' + t + '">' + esc(estado) + '</span>';
  }

  // Mensaje grande tipo semáforo: lo urgente primero
  function hero(caidos, conAlertas, totalAps) {
    if (!totalAps) return '';
    if (caidos) return '<div class="iv-hero iv-hero-error"><div class="iv-hero-ico">🔴</div><div><strong>' + num(caidos) +
      (caidos === 1 ? ' equipo sin conexión' : ' equipos sin conexión') + '</strong><span>Revisa la lista de abajo: lo urgente está primero.</span></div></div>';
    if (conAlertas) return '<div class="iv-hero iv-hero-alerta"><div class="iv-hero-ico">🟡</div><div><strong>Todo conectado, con ' + num(conAlertas) +
      ' aviso(s)</strong><span>No hay equipos caídos, pero conviene revisar las alertas.</span></div></div>';
    return '<div class="iv-hero iv-hero-ok"><div class="iv-hero-ico">🟢</div><div><strong>Todo funcionando</strong><span>' +
      num(totalAps) + ' equipos en línea, sin novedades.</span></div></div>';
  }

  function enlaceAcceso(c) {
    var url = c.acceso || consola(c.marca);
    if (!url) return '<span class="iv-muted">—</span>';
    var href = /^https?:\/\//.test(url) ? url : 'https://' + url;
    return '<a class="iv-link" href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(url) + '</a>';
  }

  function tablaControladoras(lista, mostrarMarca) {
    if (!lista.length) return '<p class="iv-vacio">No hay controladoras con esos filtros.</p>';
    var filas = lista.map(function (c) {
      return '<tr>' +
        '<td><strong>' + esc(c.nombre) + '</strong>' + vivo(c) + '<br><small class="iv-muted">' + esc(c.plataforma) + '</small></td>' +
        (mostrarMarca ? '<td><button class="iv-chip" data-marca="' + esc(c.marca) + '" style="--c:' + colorMarca(c.marca) + '">' + esc(c.marca) + '</button></td>' : '') +
        '<td>' + esc(c.tipo) + '</td>' +
        '<td><button class="iv-chip iv-chip-cliente" data-cliente="' + esc(c.cliente) + '">' + esc(c.cliente) + '</button></td>' +
        '<td>' + esc(c.ubicacion) + '</td>' +
        '<td class="iv-num">' + num(c.apsTotal - c.apsCaidos) + ' / ' + num(c.apsTotal) +
          (c.apsCaidos ? '<br><small class="iv-rojo">' + num(c.apsCaidos) + ' caídos</small>' : '') + '</td>' +
        '<td class="iv-num">' + (c.clientesConectados == null ? '<span class="iv-muted">—</span>' : num(c.clientesConectados)) + '</td>' +
        '<td>' + badge(c.estado) + '</td>' +
        '<td>' + enlaceAcceso(c) + '</td>' +
        '<td><small class="iv-muted">' + esc(c.revision) + '</small></td>' +
        '</tr>';
    }).join('');
    return '<div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr>' +
      '<th>Controladora</th>' + (mostrarMarca ? '<th>Marca</th>' : '') +
      '<th>Tipo</th><th>Cliente</th><th>Ubicación</th><th>APs en línea</th><th>Usuarios</th><th>Estado</th><th>Acceso</th><th>Revisión</th>' +
      '</tr></thead><tbody>' + filas + '</tbody></table></div>';
  }

  // Al hacer clic en una marca o cliente dentro de una tabla, abre su vista
  function activarChips(cont) {
    cont.addEventListener('click', function (e) {
      var ir = e.target.closest('[data-ir]');
      if (ir) { abrir(ir.getAttribute('data-ir')); return; }
      var m = e.target.closest('[data-marca]');
      if (m) { abrir('ctrl-marca:' + m.getAttribute('data-marca')); return; }
      var c = e.target.closest('[data-cliente]');
      if (c) { abrir('ctrl-clientes:' + c.getAttribute('data-cliente')); }
    });
  }

  function barrasPorMarca(lista) {
    var marcas = Object.keys(D().marcas);
    var max = 1;
    var datos = marcas.map(function (m) {
      var del = lista.filter(function (c) { return c.marca === m; });
      var aps = sumar(del, 'apsTotal');
      if (aps > max) max = aps;
      return { m: m, n: del.length, aps: aps, caidos: sumar(del, 'apsCaidos') };
    }).filter(function (d) { return d.n > 0; });

    return '<div class="iv-card"><h3>APs por marca</h3>' + datos.map(function (d) {
      return '<button class="iv-barra" data-marca="' + esc(d.m) + '">' +
        '<span class="iv-barra-lbl">' + esc(d.m) + ' <small class="iv-muted">(' + d.n + ')</small></span>' +
        '<span class="iv-barra-pista"><span style="width:' + (d.aps / max * 100) + '%;background:' + colorMarca(d.m) + '"></span></span>' +
        '<span class="iv-barra-val">' + num(d.aps) + (d.caidos ? ' <small class="iv-rojo">▼' + d.caidos + '</small>' : '') + '</span>' +
        '</button>';
    }).join('') + '</div>';
  }

  function opciones(valores, todos) {
    return '<option value="">' + todos + '</option>' + valores.map(function (v) {
      return '<option>' + esc(v) + '</option>';
    }).join('');
  }
  function unicos(lista, campo) {
    return lista.map(function (c) { return c[campo]; })
      .filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort();
  }

  /* ---------- Vista general ---------- */
  V['ctrl-general'] = function (cont) {
    var todas = D().controladoras;
    cont.innerHTML =
      encabezado('Controladoras · Vista general', 'Todas las controladoras físicas y en la nube en un solo lugar') +
      '<button type="button" class="ap-atajo" data-ir="aps-buscar">🔎 <span>Buscar un AP por login, MAC, IP, serial…</span></button>' +
      hero(sumar(todas, 'apsCaidos'), todas.filter(function (c) { return c.estado === 'Con alertas'; }).length, sumar(todas, 'apsTotal')) +
      kpisDe(todas) +
      '<div class="iv-grid2">' + barrasPorMarca(todas) +
      '<div class="iv-card"><h3>Novedades</h3>' + listaNovedades(todas) + '</div></div>' +
      '<div class="iv-card"><h3>Inventario de controladoras</h3>' +
      '<div class="iv-filtros">' +
        '<input type="search" id="iv-buscar" placeholder="Buscar nombre, cliente, IP…">' +
        '<select id="iv-f-marca">' + opciones(Object.keys(D().marcas), 'Todas las marcas') + '</select>' +
        '<select id="iv-f-tipo">' + opciones(['Física', 'Nube'], 'Física y nube') + '</select>' +
        '<select id="iv-f-estado">' + opciones(['Operativa', 'Con alertas', 'Sin conexión'], 'Todos los estados') + '</select>' +
        '<select id="iv-f-cliente">' + opciones(unicos(todas, 'cliente'), 'Todos los clientes') + '</select>' +
      '</div><div id="iv-resultado"></div></div>';

    function filtrar() {
      var q = cont.querySelector('#iv-buscar').value.toLowerCase();
      var fm = cont.querySelector('#iv-f-marca').value;
      var ft = cont.querySelector('#iv-f-tipo').value;
      var fe = cont.querySelector('#iv-f-estado').value;
      var fc = cont.querySelector('#iv-f-cliente').value;
      var lista = todas.filter(function (c) {
        if (fm && c.marca !== fm) return false;
        if (ft && c.tipo !== ft) return false;
        if (fe && c.estado !== fe) return false;
        if (fc && c.cliente !== fc) return false;
        if (q) {
          var texto = [c.nombre, c.marca, c.plataforma, c.cliente, c.ubicacion, c.acceso].join(' ').toLowerCase();
          if (texto.indexOf(q) === -1) return false;
        }
        return true;
      });
      cont.querySelector('#iv-resultado').innerHTML =
        '<p class="iv-muted iv-conteo">' + lista.length + ' de ' + todas.length + ' controladoras</p>' +
        tablaControladoras(lista, true);
    }
    cont.querySelectorAll('.iv-filtros input, .iv-filtros select').forEach(function (el) {
      el.addEventListener('input', filtrar);
    });
    filtrar();
    activarChips(cont);
  };

  function listaNovedades(lista) {
    var con = lista.filter(function (c) { return c.estado !== 'Operativa'; });
    if (!con.length) return '<p class="iv-vacio">✅ Todas las controladoras están operativas.</p>';
    return '<ul class="iv-novedades">' + con.map(function (c) {
      return '<li>' + badge(c.estado) + ' <strong>' + esc(c.nombre) + '</strong> · ' + esc(c.cliente) +
        (c.apsCaidos ? ' · <span class="iv-rojo">' + num(c.apsCaidos) + ' APs caídos</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  /* ---------- Meraki en vivo (datos de meraki_estado.py) ---------- */
  var ESTADO_MK = {
    online: { txt: 'En línea', tono: 'ok' },
    alerting: { txt: 'En línea', tono: 'alerta' },
    offline: { txt: 'Caído', tono: 'error' },
    dormant: { txt: 'Caído', tono: 'error' }
  };
  function badgeMk(e) {
    var x = ESTADO_MK[e] || { txt: e || '—', tono: 'gris' };
    return '<span class="iv-badge iv-' + x.tono + '">' + esc(x.txt) + '</span>';
  }

  // Recarga los datos de Meraki cada minuto y refresca la pantalla si cambiaron
  var contMeraki = null;
  var genMeraki = window.MERAKI_DATOS && window.MERAKI_DATOS.generadoEn;
  setInterval(function () {
    var cargar = window.AP_CARGAR_SI_CAMBIO || function (f, listo) {
      var s = document.createElement('script');
      s.src = f + '?t=' + Date.now();
      s.onload = function () { s.remove(); listo(true); };
      s.onerror = function () { s.remove(); listo(false); };
      document.head.appendChild(s);
    };
    cargar('meraki-datos.local.js', function (cambio) {
      if (!cambio) return;
      var g = window.MERAKI_DATOS && window.MERAKI_DATOS.generadoEn;
      if (g && g !== genMeraki) {
        genMeraki = g;
        // Aviso para otras pantallas (ej. Buscar APs) de que hay datos nuevos
        try { window.dispatchEvent(new Event('meraki-actualizado')); } catch (e) {}
        if (contMeraki && contMeraki.isConnected && !contMeraki.hidden) {
          var q = contMeraki.querySelector('#mk-buscar'), e = contMeraki.querySelector('#mk-estado');
          var filtros = { q: q ? q.value : '', e: e ? e.value : '' };
          var scroll = contMeraki.scrollTop;
          vistaMerakiVivo(contMeraki, filtros);
          contMeraki.scrollTop = scroll;
        }
      }
    });
  }, 60000);

  function haceCuanto(fecha) {
    var t = new Date(String(fecha).replace(' ', 'T'));
    var min = Math.round((Date.now() - t) / 60000);
    if (isNaN(min)) return { txt: fecha, viejo: false };
    var txt = min < 1 ? 'hace menos de 1 min' : min < 60 ? 'hace ' + min + ' min' : 'hace ' + Math.round(min / 60) + ' h';
    return { txt: txt + ' (' + fecha + ')', viejo: min > 15 };
  }

  function vistaMerakiVivo(cont, filtrosPrevios) {
    contMeraki = cont;
    var M = window.MERAKI_DATOS;
    var edad = haceCuanto(M.generadoEn);
    var orgsConAps = M.organizaciones.filter(function (o) { return o.aps.length; }).length;
    var aps = [];
    M.organizaciones.forEach(function (o) {
      o.aps.forEach(function (a) { a.org = o.nombre; aps.push(a); });
    });
    function cuenta(e) { return aps.filter(function (a) { return a.estado === e; }).length; }
    var online = cuenta('online'), alert = cuenta('alerting'), off = cuenta('offline'), dorm = cuenta('dormant');
    var activos = aps.length - dorm;
    var disp = activos ? ((online + alert) / activos * 100).toFixed(1) : '0.0';

    // Resumen por red
    var redes = {};
    aps.forEach(function (a) {
      var k = a.org + ' · ' + a.red;
      redes[k] = redes[k] || { org: a.org, red: a.red, total: 0, off: 0, alert: 0 };
      redes[k].total++;
      if (a.estado === 'offline') redes[k].off++;
      if (a.estado === 'alerting') redes[k].alert++;
    });
    var listaRedes = Object.keys(redes).map(function (k) { return redes[k]; })
      .sort(function (a, b) { return (b.off - a.off) || (b.alert - a.alert) || a.red.localeCompare(b.red); });

    cont.innerHTML =
      encabezado('Meraki · En vivo', 'Actualizado ' + edad.txt + ' · ' +
        orgsConAps + ' organización(es) con APs', colorMarca('Meraki')) +
      hero(off, alert, activos) +
      (edad.viejo ? '<p class="iv-viejo">⚠️ Los datos tienen más de 15 minutos. Revisa que el script esté corriendo con <code>--cada</code>.</p>' : '') +
      '<p><a class="iv-btn" href="https://dashboard.meraki.com" target="_blank" rel="noopener">Abrir Dashboard de Meraki ↗</a></p>' +
      '<div class="iv-kpis">' +
        kpi('Equipos (APs)', num(aps.length), 'En todas las redes') +
        kpi('En línea', num(online), 'Sin alarmas', 'ok') +
        kpi('En línea con alarma', num(alert), 'Funcionan, pero revisar', alert ? 'alerta' : 'ok') +
        kpi('Caídos', num(off + dorm), 'Atender primero', off + dorm ? 'alerta' : 'ok') +
        kpi('Disponibilidad', disp + ' %', 'Sin contar inactivos', off ? 'alerta' : 'ok') +
      '</div>' +
      '<div class="iv-card"><h3>Redes (sitios)</h3><div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr>' +
        '<th>Organización</th><th>Red (sitio)</th><th>Equipos</th><th>Caídos</th><th>Con alarma</th></tr></thead><tbody>' +
        listaRedes.map(function (r) {
          return '<tr><td>' + esc(r.org) + '</td><td><strong>' + esc(r.red) + '</strong></td><td>' + num(r.total) + '</td>' +
            '<td>' + (r.off ? '<span class="iv-rojo">' + num(r.off) + '</span>' : '0') + '</td>' +
            '<td>' + num(r.alert) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
      '<div class="iv-card"><h3>Access Points</h3><div class="iv-filtros">' +
        '<input type="search" id="mk-buscar" placeholder="Buscar AP, red, serial, IP…">' +
        '<select id="mk-estado">' + '<option value="">Todos los estados</option>' +
          Object.keys(ESTADO_MK).map(function (k) { return '<option value="' + k + '">' + ESTADO_MK[k].txt + '</option>'; }).join('') +
        '</select></div><div id="mk-resultado"></div></div>';

    function filtrar() {
      var q = cont.querySelector('#mk-buscar').value.toLowerCase();
      var fe = cont.querySelector('#mk-estado').value;
      var orden = { offline: 0, alerting: 1, online: 2, dormant: 3 };
      var lista = aps.filter(function (a) {
        if (fe && a.estado !== fe) return false;
        if (q && [a.nombre, a.red, a.org, a.serial, a.ip, a.modelo].join(' ').toLowerCase().indexOf(q) === -1) return false;
        return true;
      }).sort(function (a, b) { return (orden[a.estado] - orden[b.estado]) || String(a.nombre).localeCompare(String(b.nombre)); });
      var mostrar = lista.slice(0, 500);
      cont.querySelector('#mk-resultado').innerHTML =
        '<p class="iv-muted iv-conteo">' + lista.length + ' de ' + aps.length + ' APs' +
        (lista.length > 500 ? ' (mostrando los primeros 500)' : '') + '</p>' +
        '<div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr>' +
        '<th>AP</th><th>Estado</th><th>Red</th><th>Organización</th><th>Modelo</th><th>IP</th><th>Último reporte</th></tr></thead><tbody>' +
        mostrar.map(function (a) {
          return '<tr><td><strong>' + esc(a.nombre) + '</strong><br><small class="iv-muted">' + esc(a.serial) + '</small></td>' +
            '<td>' + badgeMk(a.estado) + '</td><td>' + esc(a.red) + '</td><td>' + esc(a.org) + '</td>' +
            '<td>' + esc(a.modelo) + '</td><td>' + esc(a.ip || '—') + '</td>' +
            '<td><small class="iv-muted">' + esc((a.ultimoReporte || '').replace('T', ' ').replace('Z', ' UTC')) + '</small></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    cont.querySelectorAll('#mk-buscar, #mk-estado').forEach(function (el) { el.addEventListener('input', filtrar); });
    if (filtrosPrevios) {
      cont.querySelector('#mk-buscar').value = filtrosPrevios.q;
      cont.querySelector('#mk-estado').value = filtrosPrevios.e;
    }
    filtrar();
  }

  /* ---------- Vista por marca ---------- */
  V['ctrl-marca'] = function (cont, marca) {
    if (marca === 'Meraki' && window.MERAKI_DATOS) { vistaMerakiVivo(cont); return; }
    var lista = D().controladoras.filter(function (c) { return c.marca === marca; });
    var url = consola(marca);
    cont.innerHTML =
      encabezado(marca, lista.length + ' controladora(s) registradas', colorMarca(marca)) +
      (url ? '<p><a class="iv-btn" href="' + esc(url) + '" target="_blank" rel="noopener">Abrir consola de ' + esc(marca) + ' ↗</a></p>' : '') +
      kpisDe(lista) +
      '<div class="iv-card"><h3>Controladoras de ' + esc(marca) + '</h3>' + tablaControladoras(lista, false) + '</div>' +
      '<div class="iv-card"><h3>APs caídos en ' + esc(marca) + '</h3>' +
        tablaCaidos(D().apsCaidosDetalle.filter(function (a) {
          return lista.some(function (c) { return c.nombre === a.controladora; });
        })) + '</div>';
    activarChips(cont);
  };

  /* ---------- Vista por cliente ---------- */
  V['ctrl-clientes'] = function (cont, resaltar) {
    var todas = D().controladoras;
    var clientes = unicos(todas, 'cliente');
    cont.innerHTML =
      encabezado('Controladoras por cliente', clientes.length + ' clientes con infraestructura WiFi') +
      '<div class="iv-clientes">' + clientes.map(function (cl) {
        var del = todas.filter(function (c) { return c.cliente === cl; });
        var aps = sumar(del, 'apsTotal'), caidos = sumar(del, 'apsCaidos');
        var peor = del.some(function (c) { return c.estado === 'Sin conexión'; }) ? 'Sin conexión'
          : del.some(function (c) { return c.estado === 'Con alertas'; }) ? 'Con alertas' : 'Operativa';
        return '<div class="iv-card iv-cliente' + (cl === resaltar ? ' iv-resaltado' : '') + '">' +
          '<div class="iv-cliente-top"><h3>' + esc(cl) + '</h3>' + badge(peor) + '</div>' +
          '<p class="iv-muted">' + num(aps - caidos) + ' / ' + num(aps) + ' APs en línea · ' + num(sumar(del, 'clientesConectados')) + ' usuarios</p>' +
          '<ul>' + del.map(function (c) {
            return '<li><button class="iv-chip" data-marca="' + esc(c.marca) + '" style="--c:' + colorMarca(c.marca) + '">' + esc(c.marca) + '</button> ' +
              esc(c.nombre) + ' <small class="iv-muted">(' + esc(c.tipo) + ')</small></li>';
          }).join('') + '</ul></div>';
      }).join('') + '</div>';
    activarChips(cont);
    var r = cont.querySelector('.iv-resaltado');
    if (r) r.scrollIntoView({ block: 'center' });
  };

  /* ---------- Equipos WiFi ---------- */
  function tablaCaidos(lista) {
    if (!lista.length) return '<p class="iv-vacio">✅ No hay APs caídos.</p>';
    return '<div class="iv-tabla-wrap"><table class="iv-tabla"><thead><tr>' +
      '<th>AP</th><th>Controladora</th><th>Cliente</th><th>Caído desde</th><th>Ticket</th></tr></thead><tbody>' +
      lista.map(function (a) {
        return '<tr><td><strong>' + esc(a.ap) + '</strong>' + vivo(a) + '</td><td>' + esc(a.controladora) + '</td>' +
          '<td><button class="iv-chip iv-chip-cliente" data-cliente="' + esc(a.cliente) + '">' + esc(a.cliente) + '</button></td>' +
          '<td>' + esc(a.desde) + '</td><td>' + esc(a.ticket) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  V['wifi-resumen'] = function (cont) {
    var todas = D().controladoras;
    cont.innerHTML =
      encabezado('Equipos WiFi · Resumen de APs', 'Estado de los puntos de acceso por marca') +
      kpisDe(todas) +
      '<div class="iv-grid2">' + barrasPorMarca(todas) +
      '<div class="iv-card"><h3>Disponibilidad por marca</h3>' +
      Object.keys(D().marcas).map(function (m) {
        var del = todas.filter(function (c) { return c.marca === m; });
        if (!del.length) return '';
        var aps = sumar(del, 'apsTotal'), caidos = sumar(del, 'apsCaidos');
        var p = aps ? (aps - caidos) / aps * 100 : 0;
        var tono = p >= 99 ? 'ok' : p >= 95 ? 'alerta' : 'error';
        return '<div class="iv-disp"><span>' + esc(m) + '</span><span class="iv-badge iv-' + tono + '">' + p.toFixed(1) + ' %</span></div>';
      }).join('') + '</div></div>';
    activarChips(cont);
  };

  V['wifi-caidos'] = function (cont) {
    var lista = D().apsCaidosDetalle;
    cont.innerHTML =
      encabezado('Equipos WiFi · APs caídos', lista.length + ' registros en atención') +
      '<div class="iv-card">' + tablaCaidos(lista) + '</div>';
    activarChips(cont);
  };

  /* ---------- Herramientas técnicas ---------- */
  V['herr-accesos'] = function (cont) {
    var marcas = D().marcas;
    cont.innerHTML =
      encabezado('Accesos a consolas', 'Enlaces directos a las plataformas de gestión') +
      '<div class="iv-accesos">' + Object.keys(marcas).map(function (m) {
        var url = marcas[m].consola;
        var n = D().controladoras.filter(function (c) { return c.marca === m; }).length;
        return '<div class="iv-card iv-acceso" style="border-top:4px solid ' + colorMarca(m) + '">' +
          '<h3>' + esc(m) + '</h3><p class="iv-muted">' + n + ' controladora(s)</p>' +
          (url ? '<a class="iv-btn" href="' + esc(url) + '" target="_blank" rel="noopener">Abrir consola ↗</a>'
               : '<button class="iv-btn iv-btn-sec" data-marca="' + esc(m) + '">Ver IPs de acceso</button>') +
          '</div>';
      }).join('') + '</div>';
    activarChips(cont);
  };

  var CHECKLISTS = {
    'Crear SSID / grupo': [
      'Confirmar con el cliente nombre del SSID, tipo de seguridad y VLAN',
      'Verificar que la VLAN exista en el switch y llegue hasta los AP',
      'Crear el SSID en la controladora y asociarlo al grupo de AP correcto',
      'Conectar un equipo de prueba: validar IP, DNS y navegación',
      'Registrar el cambio en el ticket'
    ],
    'Cambiar contraseña de SSID': [
      'Confirmar que la solicitud está autorizada por el cliente',
      'Avisar que los dispositivos conectados se desconectarán',
      'Cambiar la clave y aplicar/sincronizar la configuración',
      'Probar la conexión con la nueva clave',
      'Registrar el cambio en el ticket (sin escribir la clave)'
    ],
    'Reiniciar AP': [
      'Revisar estado del AP y usuarios conectados',
      'Confirmar si falla un solo AP o varios (posible switch / PoE)',
      'Reiniciar desde la controladora (o el puerto PoE si no responde)',
      'Confirmar que vuelve en línea y toma su configuración',
      'Registrar el resultado en el ticket'
    ],
    'Validar potencia y canales': [
      'Revisar canal y potencia actuales de los AP del sitio',
      'Identificar AP vecinos en el mismo canal (interferencia co-canal)',
      'En 2.4 GHz usar solo los canales 1, 6 y 11',
      'Ajustar la potencia para evitar solapamiento excesivo entre AP',
      'Volver a medir y registrar los valores finales'
    ]
  };

  V['herr-checklist'] = function (cont) {
    cont.innerHTML =
      encabezado('Checklist de cambios', 'Pasos para las tareas frecuentes del equipo WiFi') +
      '<div class="iv-grid2">' + Object.keys(CHECKLISTS).map(function (t, i) {
        return '<div class="iv-card iv-check"><div class="iv-cliente-top"><h3>' + esc(t) + '</h3>' +
          '<button class="iv-btn iv-btn-sec iv-reset" data-i="' + i + '">Reiniciar</button></div>' +
          CHECKLISTS[t].map(function (paso) {
            return '<label><input type="checkbox"> <span>' + esc(paso) + '</span></label>';
          }).join('') + '<p class="iv-progreso iv-muted">0 / ' + CHECKLISTS[t].length + ' completados</p></div>';
      }).join('') + '</div>';

    cont.querySelectorAll('.iv-check').forEach(function (card) {
      function actualizar() {
        var cajas = card.querySelectorAll('input[type=checkbox]');
        var hechas = Array.prototype.filter.call(cajas, function (c) { return c.checked; }).length;
        card.querySelector('.iv-progreso').textContent = hechas + ' / ' + cajas.length + ' completados' + (hechas === cajas.length ? ' ✅' : '');
      }
      card.addEventListener('change', actualizar);
      card.querySelector('.iv-reset').addEventListener('click', function () {
        card.querySelectorAll('input[type=checkbox]').forEach(function (c) { c.checked = false; });
        actualizar();
      });
    });
  };
})();
