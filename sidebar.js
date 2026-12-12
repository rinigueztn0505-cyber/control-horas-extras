/* ===== Menú lateral con submenús (JL) =====
   - Solo aparece después de iniciar sesión.
   - Las opciones de "Horas extras" usan los botones que ya existen
     en la app (Panel, Registrar Horas, Resumen Mensual).
   - Las demás opciones muestran "Módulo en construcción".
*/
(function () {
  // Estructura del menú. Para agregar opciones, edita solo esta lista.
  // "accion": texto EXACTO del botón existente en la app que se debe pulsar.
  var MENU = [
    { seccion: 'General' },
    { texto: 'Inicio', icono: '🏠', accion: 'Panel' },
    { texto: 'Directorio', icono: '📇' },

    { seccion: 'Administrativo' },
    { texto: 'Personal', icono: '👥' },
    { texto: 'Asistencia', icono: '🕒' },
    {
      texto: 'Horas extras', icono: '⏱️', abierto: true,
      sub: [
        { texto: 'Panel', accion: 'Panel' },
        { texto: 'Registrar horas', accion: 'Registrar Horas' },
        { texto: 'Resumen mensual', accion: 'Resumen Mensual' }
      ]
    },
    { texto: 'Permisos y vacaciones', icono: '📅' },
    {
      texto: 'Activos y materiales', icono: '📦',
      sub: [
        { texto: 'Inventario' },
        { texto: 'Actas de entrega' },
        { texto: 'Justificación mensual' }
      ]
    },
    { texto: 'EPP y herramientas', icono: '🦺' },
    { texto: 'Cuadrillas y vehículos', icono: '🚐' },
    { texto: 'Standby', icono: '📟' },

    { seccion: 'Operativo' },
    { texto: 'Mantenimiento', icono: '🔧' },
    { texto: 'Soporte', icono: '🎧' },
    { texto: 'Instalaciones', icono: '🛠️' },
    { texto: 'Inspecciones', icono: '📋' },

    { seccion: 'Infraestructura' },
    {
      texto: 'Clientes', icono: '🏢',
      sub: [
        { texto: 'Controladoras por cliente', vista: 'ctrl-clientes' }
      ]
    },
    {
      texto: 'Controladoras', icono: '🖥️',
      sub: [
        { texto: 'Vista general', vista: 'ctrl-general' },
        { texto: 'Huawei', vista: 'ctrl-marca:Huawei' },
        { texto: 'Ruckus SmartZone', vista: 'ctrl-marca:Ruckus SmartZone' },
        { texto: 'Ruckus One', vista: 'ctrl-marca:Ruckus One' },
        { texto: 'Cisco', vista: 'ctrl-marca:Cisco' },
        { texto: 'Meraki', vista: 'ctrl-marca:Meraki' },
        { texto: 'Aruba Instant On', vista: 'ctrl-marca:Aruba Instant On' },
        { texto: 'Grandstream', vista: 'ctrl-marca:Grandstream' },
        { texto: 'TP-Link Omada', vista: 'ctrl-marca:TP-Link Omada' }
      ]
    },
    {
      texto: 'Equipos WiFi', icono: '📶',
      sub: [
        { texto: 'Resumen de APs', vista: 'wifi-resumen' },
        { texto: 'APs caídos', vista: 'wifi-caidos' }
      ]
    },
    {
      texto: 'Herramientas técnicas', icono: '🧰',
      sub: [
        { texto: 'Accesos a consolas', vista: 'herr-accesos' },
        { texto: 'Checklist de cambios', vista: 'herr-checklist' }
      ]
    },

    { seccion: 'Reportes y análisis' },
    { texto: 'Usuarios por día', icono: '👥', vista: 'rep-usuarios-dia' },
    { texto: 'Análisis de usuario', icono: '🔍', vista: 'rep-analisis-usuario' },
    { texto: 'Reporte mensual', icono: '📊', vista: 'rep-mensual' },
    { texto: 'Uso por zonas', icono: '🗺️', vista: 'rep-zonas' },
    { texto: 'Diagnóstico L1', icono: '🩺', vista: 'rep-diagnostico' },

    { seccion: 'Proyecto' },
    { texto: 'Hoja de ruta', icono: '🧭', vista: 'proyecto-ruta' }
  ];

  // Pantallas propias (las registra infra.js)
  var VISTAS = (window.SB_VISTAS = window.SB_VISTAS || {});
  var panelVista;

  var sidebar, toggle, avisoTimer;

  function crearBoton(clase, texto, icono) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = clase;
    if (icono) {
      var i = document.createElement('span');
      i.className = 'sb-icono';
      i.textContent = icono;
      b.appendChild(i);
    }
    var t = document.createElement('span');
    t.textContent = texto;
    b.appendChild(t);
    return b;
  }

  // Busca en la app un botón o enlace con ese texto (fuera del menú lateral)
  function pulsarBotonExistente(texto) {
    var candidatos = document.querySelectorAll('button, a');
    for (var i = 0; i < candidatos.length; i++) {
      var el = candidatos[i];
      if (sidebar.contains(el)) continue;
      if (el.textContent.trim().toLowerCase() === texto.toLowerCase()) {
        el.click();
        return true;
      }
    }
    return false;
  }

  function mostrarAviso(msg) {
    var viejo = document.querySelector('.sb-aviso');
    if (viejo) viejo.remove();
    var a = document.createElement('div');
    a.className = 'sb-aviso';
    a.textContent = msg;
    document.body.appendChild(a);
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(function () { a.remove(); }, 2500);
  }

  function marcarActivo(boton) {
    sidebar.querySelectorAll('.activo').forEach(function (el) {
      el.classList.remove('activo');
    });
    boton.classList.add('activo');
  }

  // Calcula dónde termina el encabezado de la app para no taparlo
  function alturaEncabezado() {
    var botones = document.querySelectorAll('button');
    for (var i = 0; i < botones.length; i++) {
      if (/cerrar sesi/i.test(botones[i].textContent)) {
        var cab = botones[i].closest('header') || botones[i].parentElement.parentElement;
        var abajo = cab.getBoundingClientRect().bottom;
        if (abajo > 0) return abajo;
      }
    }
    return 96;
  }

  function abrirVista(id) {
    var partes = id.split(':');
    var fn = VISTAS[partes[0]];
    if (!fn) return false;
    if (!panelVista) {
      panelVista = document.createElement('section');
      panelVista.className = 'sb-vista';
      document.body.appendChild(panelVista);
    }
    window.scrollTo(0, 0);
    panelVista.style.top = alturaEncabezado() + 'px';
    panelVista.hidden = false;
    // Se reemplaza el panel para limpiar eventos de la vista anterior
    var nuevo = panelVista.cloneNode(false);
    panelVista.replaceWith(nuevo);
    panelVista = nuevo;
    fn(panelVista, partes.slice(1).join(':'));
    panelVista.scrollTop = 0;
    try { sessionStorage.setItem('sb-vista', id); } catch (e) {}
    // Marca en el menú la opción correspondiente, si existe
    var item = sidebar.querySelector('[data-vista="' + id + '"]');
    if (item) {
      marcarActivo(item);
      var grupo = item.closest('.sb-grupo');
      if (grupo) grupo.classList.add('abierto');
    }
    return true;
  }
  window.SB_ABRIR = abrirVista;

  function cerrarVista() {
    if (panelVista) panelVista.hidden = true;
    try { sessionStorage.removeItem('sb-vista'); } catch (e) {}
  }

  function alHacerClic(opcion, boton) {
    marcarActivo(boton);
    if (opcion.vista && abrirVista(opcion.vista)) return;
    cerrarVista();
    if (opcion.accion && pulsarBotonExistente(opcion.accion)) return;
    mostrarAviso('“' + opcion.texto + '”: módulo en construcción');
  }

  function construirMenu() {
    sidebar = document.createElement('nav');
    sidebar.className = 'sb';
    sidebar.setAttribute('aria-label', 'Menú principal');

    var marca = document.createElement('div');
    marca.className = 'sb-marca';
    marca.innerHTML =
      '<div class="sb-logo">HE</div>' +
      '<div class="sb-titulo">Control de<br>Horas Extras</div>';
    sidebar.appendChild(marca);

    MENU.forEach(function (op) {
      if (op.seccion) {
        var s = document.createElement('div');
        s.className = 'sb-seccion';
        s.textContent = op.seccion;
        sidebar.appendChild(s);
        return;
      }

      if (op.sub) {
        var grupo = document.createElement('div');
        grupo.className = 'sb-grupo' + (op.abierto ? ' abierto' : '');

        var cabecera = crearBoton('sb-item', op.texto, op.icono);
        var flecha = document.createElement('span');
        flecha.className = 'sb-flecha';
        flecha.textContent = '▶';
        cabecera.appendChild(flecha);
        cabecera.addEventListener('click', function () {
          grupo.classList.toggle('abierto');
        });
        grupo.appendChild(cabecera);

        var lista = document.createElement('div');
        lista.className = 'sb-submenu';
        op.sub.forEach(function (subop) {
          var sb = crearBoton('sb-subitem', subop.texto);
          if (subop.vista) sb.setAttribute('data-vista', subop.vista);
          sb.addEventListener('click', function () { alHacerClic(subop, sb); });
          lista.appendChild(sb);
        });
        grupo.appendChild(lista);
        sidebar.appendChild(grupo);
        return;
      }

      var b = crearBoton('sb-item', op.texto, op.icono);
      if (op.vista) b.setAttribute('data-vista', op.vista);
      b.addEventListener('click', function () { alHacerClic(op, b); });
      sidebar.appendChild(b);
    });

    toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sb-toggle';
    toggle.title = 'Mostrar / ocultar menú';
    toggle.textContent = '☰';
    toggle.addEventListener('click', function () {
      document.body.classList.toggle('con-sidebar');
    });

    document.body.appendChild(sidebar);
    document.body.appendChild(toggle);
  }

  // ¿Está visible la pantalla de login o de cambio de contraseña?
  function estaVisible(id) {
    var el = document.getElementById(id);
    if (!el) return false;
    return !el.hidden && getComputedStyle(el).display !== 'none';
  }

  var sesionAnterior = null;
  function revisarSesion() {
    var enLogin = estaVisible('login-container') || estaVisible('change-password-container');
    var conSesion = !enLogin;
    if (conSesion === sesionAnterior) return;
    var antes = sesionAnterior;
    sesionAnterior = conSesion;

    document.body.classList.toggle('sb-disponible', conSesion);
    if (conSesion) {
      if (window.innerWidth > 900) document.body.classList.add('con-sidebar');
      // Si la página se recargó, vuelve a abrir la pantalla que estaba abierta
      var guardada = null;
      try { guardada = sessionStorage.getItem('sb-vista'); } catch (e) {}
      if (guardada) setTimeout(function () { abrirVista(guardada); }, 400);
    } else {
      document.body.classList.remove('con-sidebar');
      // Al cerrar sesión se olvida la pantalla; en la carga inicial solo se oculta
      if (antes === true) cerrarVista();
      else if (panelVista) panelVista.hidden = true;
    }
  }

  function iniciar() {
    construirMenu();
    revisarSesion();
    setInterval(revisarSesion, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
