/* ===== DATOS DE INFRAESTRUCTURA (JL) =====
   ⚠️ DATOS DE EJEMPLO: reemplázalos por los reales.
   - Para agregar una controladora, copia un bloque { ... } de la lista
     "controladoras" y cambia sus valores.
   - "tipo" puede ser: 'Física' o 'Nube'
   - "estado" puede ser: 'Operativa', 'Con alertas' o 'Sin conexión'
   - No pongas contraseñas en este archivo (se sube a GitHub).
*/
window.INFRA_DATOS = {
  // Datos de cada marca: color para gráficos y enlace a su consola web.
  marcas: {
    'Huawei':            { color: '#c7000b', consola: '' },
    'Ruckus SmartZone':  { color: '#f28c00', consola: '' },
    'Ruckus One':        { color: '#ffa733', consola: 'https://ruckus.cloud' },
    'Cisco':             { color: '#049fd9', consola: '' },
    'Meraki':            { color: '#67b346', consola: 'https://dashboard.meraki.com' },
    'Aruba Instant On':  { color: '#ff8300', consola: 'https://portal.arubainstanton.com' },
    'Grandstream':       { color: '#0072bc', consola: 'https://www.gwn.cloud' },
    'TP-Link Omada':     { color: '#4acbd6', consola: 'https://omada.tplinkcloud.com' }
  },

  controladoras: [
    { nombre: 'HW-AC-01', marca: 'Huawei', plataforma: 'AC6805', tipo: 'Física', cliente: 'Cliente A', ubicacion: 'Guayaquil', acceso: '10.0.0.10', apsTotal: 120, apsCaidos: 2, clientesConectados: 850, estado: 'Con alertas', revision: '2026-12-10' },
    { nombre: 'HW-AC-02', marca: 'Huawei', plataforma: 'AC6805', tipo: 'Física', cliente: 'Cliente A', ubicacion: 'Quito', acceso: '10.0.1.10', apsTotal: 80, apsCaidos: 0, clientesConectados: 410, estado: 'Operativa', revision: '2026-12-10' },
    { nombre: 'HW-AC-03', marca: 'Huawei', plataforma: 'AC6508', tipo: 'Física', cliente: 'Cliente B', ubicacion: 'Guayaquil', acceso: '10.0.2.10', apsTotal: 45, apsCaidos: 0, clientesConectados: 220, estado: 'Operativa', revision: '2026-12-09' },
    { nombre: 'HW-AC-04', marca: 'Huawei', plataforma: 'AC6508', tipo: 'Física', cliente: 'Cliente C', ubicacion: 'Cuenca', acceso: '10.0.3.10', apsTotal: 30, apsCaidos: 1, clientesConectados: 140, estado: 'Con alertas', revision: '2026-12-08' },
    { nombre: 'HW-NCE', marca: 'Huawei', plataforma: 'iMaster NCE (nube)', tipo: 'Nube', cliente: 'Varios', ubicacion: 'Nube', acceso: '', apsTotal: 60, apsCaidos: 0, clientesConectados: 300, estado: 'Operativa', revision: '2026-12-10' },

    { nombre: 'RK-SZ-01', marca: 'Ruckus SmartZone', plataforma: 'SmartZone', tipo: 'Física', cliente: 'Cliente D', ubicacion: 'Guayaquil', acceso: '10.1.0.10', apsTotal: 95, apsCaidos: 3, clientesConectados: 600, estado: 'Con alertas', revision: '2026-12-10' },
    { nombre: 'RK-SZ-02', marca: 'Ruckus SmartZone', plataforma: 'SmartZone', tipo: 'Física', cliente: 'Cliente E', ubicacion: 'Quito', acceso: '10.1.1.10', apsTotal: 40, apsCaidos: 0, clientesConectados: 190, estado: 'Operativa', revision: '2026-12-07' },
    { nombre: 'RK-ONE', marca: 'Ruckus One', plataforma: 'Ruckus One', tipo: 'Nube', cliente: 'Cliente F', ubicacion: 'Nube', acceso: '', apsTotal: 25, apsCaidos: 0, clientesConectados: 120, estado: 'Operativa', revision: '2026-12-10' },

    { nombre: 'CS-WLC-01', marca: 'Cisco', plataforma: 'Catalyst 9800', tipo: 'Física', cliente: 'Cliente G', ubicacion: 'Guayaquil', acceso: '10.2.0.10', apsTotal: 70, apsCaidos: 0, clientesConectados: 380, estado: 'Operativa', revision: '2026-12-09' },
    { nombre: 'CS-WLC-02', marca: 'Cisco', plataforma: 'Catalyst 9800', tipo: 'Física', cliente: 'Cliente H', ubicacion: 'Manta', acceso: '10.2.1.10', apsTotal: 20, apsCaidos: 20, clientesConectados: 0, estado: 'Sin conexión', revision: '2026-12-11' },

    { nombre: 'MK-ORG', marca: 'Meraki', plataforma: 'Dashboard', tipo: 'Nube', cliente: 'Cliente I', ubicacion: 'Nube', acceso: '', apsTotal: 35, apsCaidos: 1, clientesConectados: 210, estado: 'Con alertas', revision: '2026-12-10' },
    { nombre: 'AR-ION', marca: 'Aruba Instant On', plataforma: 'Instant On', tipo: 'Nube', cliente: 'Cliente J', ubicacion: 'Nube', acceso: '', apsTotal: 8, apsCaidos: 0, clientesConectados: 45, estado: 'Operativa', revision: '2026-12-06' },
    { nombre: 'GS-GWN', marca: 'Grandstream', plataforma: 'GWN Cloud', tipo: 'Nube', cliente: 'Cliente K', ubicacion: 'Nube', acceso: '', apsTotal: 15, apsCaidos: 0, clientesConectados: 70, estado: 'Operativa', revision: '2026-12-08' },
    { nombre: 'TP-OMADA', marca: 'TP-Link Omada', plataforma: 'Omada Cloud', tipo: 'Nube', cliente: 'Cliente L', ubicacion: 'Nube', acceso: '', apsTotal: 12, apsCaidos: 0, clientesConectados: 55, estado: 'Operativa', revision: '2026-12-05' }
  ],

  // APs caídos que se están atendiendo.
  apsCaidosDetalle: [
    { ap: 'AP-PISO2-01', controladora: 'HW-AC-01', cliente: 'Cliente A', desde: '2026-12-11 08:15', ticket: 'TCK-1001' },
    { ap: 'AP-BODEGA', controladora: 'HW-AC-01', cliente: 'Cliente A', desde: '2026-12-10 17:40', ticket: 'TCK-0995' },
    { ap: 'AP-RECEPCION', controladora: 'HW-AC-04', cliente: 'Cliente C', desde: '2026-12-11 10:05', ticket: 'TCK-1003' },
    { ap: 'AP-LOBBY-01', controladora: 'RK-SZ-01', cliente: 'Cliente D', desde: '2026-12-11 07:30', ticket: 'TCK-1000' },
    { ap: 'AP-LOBBY-02', controladora: 'RK-SZ-01', cliente: 'Cliente D', desde: '2026-12-11 07:30', ticket: 'TCK-1000' },
    { ap: 'AP-PATIO', controladora: 'RK-SZ-01', cliente: 'Cliente D', desde: '2026-12-09 14:20', ticket: 'TCK-0990' },
    { ap: '(sitio completo, 20 AP)', controladora: 'CS-WLC-02', cliente: 'Cliente H', desde: '2026-12-11 06:50', ticket: 'TCK-0999' },
    { ap: 'MR-SALA-03', controladora: 'MK-ORG', cliente: 'Cliente I', desde: '2026-12-11 09:10', ticket: 'TCK-1002' }
  ]
};
