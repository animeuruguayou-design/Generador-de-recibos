// ==========================================
// ESTADO GLOBAL Y PERSISTENCIA EN LOCALSTORAGE
// ==========================================
const STORAGE_KEYS = {
  SOCIOS: 'cobranza_socios_v1',
  PAGOS: 'cobranza_pagos_v1',
  CONFIG: 'cobranza_config_v1'
};

const DEFAULT_CONFIG = {
  nombre: 'Veterinaria del Norte',
  rubro: 'Clínica Veterinaria y Servicio de Socios',
  direccion: 'Av. Brasil 1420 - Paysandú',
  telefono: '4722 0000 / 099 000 000',
  rut: '120000000019',
  pie: 'Conserve este comprobante como constancia de pago mensual.'
};

const SAMPLE_SOCIOS = [
  { id: '1', numero: '44752', nombre: 'Carlos Mendoza', direccion: '18 de Julio 1145', telefono: '099 112 233', zona: 'Centro', cuota: 850, estado: 'Activo' },
  { id: '2', numero: '44847', nombre: 'María Elena Rodríguez', direccion: 'Zorrilla de San Martín 890', telefono: '098 445 566', zona: 'Sur', cuota: 850, estado: 'Activo' },
  { id: '3', numero: '44965', nombre: 'Jorge Luis Techera', direccion: 'Av. Salto 2130', telefono: '091 778 899', zona: 'Norte', cuota: 1100, estado: 'Activo' },
  { id: '4', numero: '45012', nombre: 'Ana Clara Silva', direccion: 'Leandro Gómez 940', telefono: '099 334 455', zona: 'Centro', cuota: 850, estado: 'Moroso' }
];

let socios = JSON.parse(localStorage.getItem(STORAGE_KEYS.SOCIOS)) || SAMPLE_SOCIOS;
let pagos = JSON.parse(localStorage.getItem(STORAGE_KEYS.PAGOS)) || {};
let config = JSON.parse(localStorage.getItem(STORAGE_KEYS.CONFIG)) || DEFAULT_CONFIG;
let selectedIds = new Set(socios.filter(s => s.estado !== 'Inactivo').map(s => s.id));

function saveAll() {
  localStorage.setItem(STORAGE_KEYS.SOCIOS, JSON.stringify(socios));
  localStorage.setItem(STORAGE_KEYS.PAGOS, JSON.stringify(pagos));
  localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
}

// ==========================================
// INICIALIZACIÓN Y NAVEGACIÓN
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  initPeriodos();
  loadConfigForm();
  renderAll();
  bindEvents();
});

function initPeriodos() {
  const select = document.getElementById('selectMes');
  const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const now = new Date();
  const currentYear = now.getFullYear();

  for (let y = currentYear - 1; y <= currentYear + 1; y++) {
    meses.forEach((m, idx) => {
      const value = `${y}-${String(idx + 1).padStart(2, '0')}`;
      const label = `${m}/${y}`;
      const opt = new Option(label, value);
      if (y === currentYear && idx === now.getMonth()) opt.selected = true;
      select.add(opt);
    });
  }
}

function getPeriodoActual() {
  const select = document.getElementById('selectMes');
  return {
    key: select.value,
    label: select.options[select.selectedIndex].text
  };
}

function isPagado(socioId, periodoKey) {
  return Boolean(pagos[periodoKey] && pagos[periodoKey][socioId]);
}

// ==========================================
// RENDERIZADO DE TABLAS Y RESUMEN
// ==========================================
function renderAll() {
  document.getElementById('sidebarBizName').textContent = config.nombre;
  renderEmision();
  renderPadron();
  lucide.createIcons();
}

function renderEmision() {
  const periodo = getPeriodoActual();
  const search = document.getElementById('searchEmision').value.toLowerCase();
  const filterPago = document.getElementById('filterEstadoPago').value;

  const activos = socios.filter(s => s.estado !== 'Inactivo');

  // Cálculo de KPIs
  let totalMonto = 0;
  let cobradoMonto = 0;

  activos.forEach(s => {
    const monto = Number(s.cuota) || 0;
    totalMonto += monto;
    if (isPagado(s.id, periodo.key)) {
      cobradoMonto += monto;
    }
  });

  document.getElementById('kpiTotalSocios').textContent = activos.length;
  document.getElementById('kpiTotalMonto').textContent = `$ ${totalMonto.toLocaleString('es-UY')}`;
  document.getElementById('kpiCobrado').textContent = `$ ${cobradoMonto.toLocaleString('es-UY')}`;
  document.getElementById('kpiPendiente').textContent = `$ ${(totalMonto - cobradoMonto).toLocaleString('es-UY')}`;

  // Filtrado de filas
  const filtrados = activos.filter(s => {
    const pagado = isPagado(s.id, periodo.key);
    if (filterPago === 'pagado' && !pagado) return false;
    if (filterPago === 'pendiente' && pagado) return false;
    const texto = `${s.numero} ${s.nombre} ${s.direccion} ${s.zona}`.toLowerCase();
    return texto.includes(search);
  });

  const tbody = document.getElementById('tbodyEmision');
  tbody.innerHTML = filtrados.map(s => {
    const pagado = isPagado(s.id, periodo.key);
    const checked = selectedIds.has(s.id) ? 'checked' : '';
    return `
      <tr>
        <td><input type="checkbox" class="row-check" data-id="${s.id}" ${checked} /></td>
        <td><strong>${s.numero}</strong></td>
        <td>${s.nombre}</td>
        <td>${s.direccion}</td>
        <td>${s.zona || '-'}</td>
        <td><strong>$ ${Number(s.cuota).toLocaleString('es-UY')}</strong></td>
        <td>
          ${pagado
            ? '<span class="badge badge-green">Pagado</span>'
            : '<span class="badge badge-amber">Pendiente</span>'}
        </td>
        <td class="text-right">
          <button class="btn btn-sm ${pagado ? 'btn-outline' : 'btn-primary'}" onclick="togglePago('${s.id}')">
            ${pagado ? 'Anular Pago' : 'Cobrar'}
          </button>
          <button class="btn btn-sm btn-outline" onclick="printSingle('${s.id}')" title="Imprimir solo este recibo">
            Recibo
          </button>
        </td>
      </tr>
    `;
  }).join('');

  updatePrintCounter();
}

function renderPadron() {
  const search = document.getElementById('searchPadron').value.toLowerCase();
  const estado = document.getElementById('filterEstadoSocio').value;

  const filtrados = socios.filter(s => {
    if (estado !== 'all' && s.estado !== estado) return false;
    const texto = `${s.numero} ${s.nombre} ${s.direccion} ${s.zona}`.toLowerCase();
    return texto.includes(search);
  });

  const tbody = document.getElementById('tbodyPadron');
  tbody.innerHTML = filtrados.map(s => {
    let badgeClass = 'badge-green';
    if (s.estado === 'Moroso') badgeClass = 'badge-amber';
    if (s.estado === 'Inactivo') badgeClass = 'badge-gray';

    return `
      <tr>
        <td><strong>${s.numero}</strong></td>
        <td>${s.nombre}</td>
        <td>${s.direccion}</td>
        <td>${s.telefono || '-'}</td>
        <td>${s.zona || '-'}</td>
        <td>$ ${Number(s.cuota).toLocaleString('es-UY')}</td>
        <td><span class="badge ${badgeClass}">${s.estado}</span></td>
        <td class="text-right">
          <button class="btn btn-sm btn-outline" onclick="openEditSocio('${s.id}')">Editar</button>
          <button class="btn btn-sm btn-danger" onclick="deleteSocio('${s.id}')">Eliminar</button>
        </td>
      </tr>
    `;
  }).join('');
                 }
      // ==========================================
// ACCIONES DE COBRO Y SOCIOS
// ==========================================
window.togglePago = function(socioId) {
  const periodo = getPeriodoActual().key;
  if (!pagos[periodo]) pagos[periodo] = {};
  if (pagos[periodo][socioId]) {
    delete pagos[periodo][socioId];
  } else {
    pagos[periodo][socioId] = new Date().toISOString();
  }
  saveAll();
  renderEmision();
};

window.openEditSocio = function(id) {
  const s = socios.find(item => item.id === id);
  if (!s) return;
  document.getElementById('modalTitle').textContent = 'Editar Socio';
  document.getElementById('socioId').value = s.id;
  document.getElementById('socioNumero').value = s.numero;
  document.getElementById('socioEstado').value = s.estado;
  document.getElementById('socioNombre').value = s.nombre;
  document.getElementById('socioDireccion').value = s.direccion;
  document.getElementById('socioTelefono').value = s.telefono || '';
  document.getElementById('socioZona').value = s.zona || '';
  document.getElementById('socioCuota').value = s.cuota;
  document.getElementById('modalSocio').classList.add('open');
};

window.deleteSocio = function(id) {
  if (!confirm('¿Eliminar este socio de la base de datos?')) return;
  socios = socios.filter(s => s.id !== id);
  selectedIds.delete(id);
  saveAll();
  renderAll();
};

// ==========================================
// MOTOR DE IMPRESIÓN DE RECIBOS SEGUIDOS
// ==========================================
function getSociosToPrint() {
  const periodo = getPeriodoActual();
  const filter = document.getElementById('selectPrintFilter').value;
  const activos = socios.filter(s => s.estado !== 'Inactivo');

  if (filter === 'pending') {
    return activos.filter(s => !isPagado(s.id, periodo.key));
  }
  if (filter === 'selected') {
    return activos.filter(s => selectedIds.has(s.id));
  }
  return activos;
}

function updatePrintCounter() {
  document.getElementById('countToPrint').textContent = getSociosToPrint().length;
}

function buildReceiptHTML(socio, periodoLabel, singlePerPage) {
  const hoy = new Date().toLocaleDateString('es-UY');
  const monto = Number(socio.cuota).toLocaleString('es-UY');

  return `
    <div class="receipt-slip ${singlePerPage ? 'page-break' : ''}">
      <!-- TALÓN DE CONTROL PARA COBRADOR -->
      <div class="slip-stub">
        <div>
          <strong>TALÓN CONTROL</strong><br/>
          <span>${config.nombre}</span>
        </div>
        <div>
          <div>Socio N°: <strong>${socio.numero}</strong></div>
          <div>Período: <strong>${periodoLabel}</strong></div>
          <div>Zona: ${socio.zona || 'Gral'}</div>
          <div>Importe: <strong>$ ${monto}</strong></div>
        </div>
        <div>Firma Cobrador: _________</div>
      </div>

      <!-- RECIBO PRINCIPAL DEL SOCIO -->
      <div class="slip-main">
        <div class="slip-header">
          <div>
            <div class="slip-title">${config.nombre}</div>
            <div>${config.rubro || ''} | ${config.direccion || ''}</div>
          </div>
          <div style="text-align:right;">
            <strong>RECIBO DE CUOTA</strong><br/>
            <span>Período: <strong>${periodoLabel}</strong></span><br/>
            <span>Emisión: ${hoy}</span>
          </div>
        </div>

        <div class="slip-row"><strong>Socio N°:</strong> ${socio.numero} &nbsp;|&nbsp; <strong>Nombre:</strong> ${socio.nombre}</div>
        <div class="slip-row"><strong>Dirección:</strong> ${socio.direccion} ${socio.zona ? `(${socio.zona})` : ''}</div>
        <div class="slip-row"><strong>Concepto:</strong> Cuota social correspondiente a ${periodoLabel}</div>

        <div class="slip-footer">
          <div style="font-size:10px; max-width:65%;">${config.pie || ''}</div>
          <div class="slip-amount">TOTAL: $ ${monto}</div>
        </div>
      </div>
    </div>
  `;
}

function triggerBatchPrint(lista) {
  if (!lista.length) {
    alert('No hay recibos seleccionados para imprimir.');
    return;
  }
  const periodo = getPeriodoActual();
  const singlePerPage = document.getElementById('selectPrintLayout').value === 'single';
  const container = document.getElementById('printContainer');

  container.innerHTML = lista.map(s => buildReceiptHTML(s, periodo.label, singlePerPage)).join('');
  window.print();
}

window.printSingle = function(socioId) {
  const s = socios.find(item => item.id === socioId);
  if (s) triggerBatchPrint([s]);
};
// ==========================================
// IMPORTACIÓN EXCEL / CSV Y EXPORTACIÓN
// ==========================================
function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(evt) {
    const data = new Uint8Array(evt.target.result);
    const workbook = XLSX.read(data, { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet);

    let importados = 0;
    rows.forEach((r, idx) => {
      const numero = String(r.numero || r.Numero || r.socio || r.Socio || (Date.now() + idx)).trim();
      const nombre = String(r.nombre || r.Nombre || r.cliente || r.Cliente || '').trim();
      const direccion = String(r.direccion || r.Direccion || r.domicilio || '').trim();
      const cuota = parseFloat(r.cuota || r.Cuota || r.monto || r.Monto || r.pago || 0);

      if (nombre) {
        const newId = String(Date.now() + Math.random());
        socios.push({
          id: newId,
          numero,
          nombre,
          direccion: direccion || 'Sin dirección',
          telefono: String(r.telefono || r.Telefono || ''),
          zona: String(r.zona || r.Zona || ''),
          cuota: isNaN(cuota) ? 0 : cuota,
          estado: r.estado || 'Activo'
        });
        selectedIds.add(newId);
        importados++;
      }
    });

    saveAll();
    renderAll();
    alert(`Se importaron ${importados} socios correctamente.`);
  };
  reader.readAsArrayBuffer(file);
}

function exportCSV() {
  const ws = XLSX.utils.json_to_sheet(socios.map(({ id, ...rest }) => rest));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Socios');
  XLSX.writeFile(wb, `Base_Socios_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function loadConfigForm() {
  document.getElementById('cfgNombre').value = config.nombre || '';
  document.getElementById('cfgRubro').value = config.rubro || '';
  document.getElementById('cfgDireccion').value = config.direccion || '';
  document.getElementById('cfgTelefono').value = config.telefono || '';
  document.getElementById('cfgRut').value = config.rut || '';
  document.getElementById('cfgPie').value = config.pie || '';
}

// ==========================================
// EVENTOS DE INTERFAZ
// ==========================================
function bindEvents() {
  // Navegación por pestañas
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  // Filtros y cambios
  document.getElementById('selectMes').addEventListener('change', renderEmision);
  document.getElementById('searchEmision').addEventListener('input', renderEmision);
  document.getElementById('filterEstadoPago').addEventListener('change', renderEmision);
  document.getElementById('selectPrintFilter').addEventListener('change', updatePrintCounter);
  document.getElementById('searchPadron').addEventListener('input', renderPadron);
  document.getElementById('filterEstadoSocio').addEventListener('change', renderPadron);

  // Checkboxes de selección
  document.getElementById('tbodyEmision').addEventListener('change', e => {
    if (e.target.classList.contains('row-check')) {
      const id = e.target.dataset.id;
      if (e.target.checked) selectedIds.add(id);
      else selectedIds.delete(id);
      updatePrintCounter();
    }
  });

  const toggleAll = () => {
    const activos = socios.filter(s => s.estado !== 'Inactivo');
    if (selectedIds.size === activos.length) {
      selectedIds.clear();
    } else {
      activos.forEach(s => selectedIds.add(s.id));
    }
    renderEmision();
  };

  document.getElementById('checkAllRows').addEventListener('change', toggleAll);
  document.getElementById('btnToggleSelectAll').addEventListener('click', toggleAll);

  // Botones de impresión masiva
  document.getElementById('btnPrintBatch').addEventListener('click', () => triggerBatchPrint(getSociosToPrint()));
  document.getElementById('btnPrintAllSidebar').addEventListener('click', () => triggerBatchPrint(getSociosToPrint()));

  // Modal Socio
  document.getElementById('btnNewSocio').addEventListener('click', () => {
    document.getElementById('modalTitle').textContent = 'Nuevo Socio';
    document.getElementById('formSocio').reset();
    document.getElementById('socioId').value = '';
    document.getElementById('modalSocio').classList.add('open');
  });

  document.getElementById('btnCloseModal').addEventListener('click', () => {
    document.getElementById('modalSocio').classList.remove('open');
  });

  document.getElementById('formSocio').addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('socioId').value;
    const data = {
      numero: document.getElementById('socioNumero').value.trim(),
      estado: document.getElementById('socioEstado').value,
      nombre: document.getElementById('socioNombre').value.trim(),
      direccion: document.getElementById('socioDireccion').value.trim(),
      telefono: document.getElementById('socioTelefono').value.trim(),
      zona: document.getElementById('socioZona').value.trim(),
      cuota: parseFloat(document.getElementById('socioCuota').value) || 0
    };

    if (id) {
      const idx = socios.findIndex(s => s.id === id);
      if (idx !== -1) socios[idx] = { ...socios[idx], ...data };
    } else {
      const newId = String(Date.now());
      socios.push({ id: newId, ...data });
      if (data.estado !== 'Inactivo') selectedIds.add(newId);
    }

    saveAll();
    document.getElementById('modalSocio').classList.remove('open');
    renderAll();
  });

  // Importar y Exportar
  document.getElementById('fileInput').addEventListener('change', handleFileUpload);
  document.getElementById('btnExportCSV').addEventListener('click', exportCSV);

  document.getElementById('btnExportJSON').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ socios, pagos, config }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Respaldo_Cobranza_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  });

  document.getElementById('btnLoadDemo').addEventListener('click', () => {
    socios = [...SAMPLE_SOCIOS];
    selectedIds = new Set(socios.map(s => s.id));
    saveAll();
    renderAll();
  });

  document.getElementById('btnImportPaste').addEventListener('click', () => {
    const raw = document.getElementById('pasteArea').value.trim();
    if (!raw) return;
    const lines = raw.split('\n');
    let count = 0;
    lines.forEach((line, idx) => {
      const cols = line.split('\t');
      if (cols.length >= 2) {
        const newId = String(Date.now() + idx + Math.random());
        socios.push({
          id: newId,
          numero: (cols[0] || '').trim(),
          nombre: (cols[1] || '').trim(),
          direccion: (cols[2] || 'Sin dirección').trim(),
          telefono: '',
          zona: '',
          cuota: parseFloat((cols[3] || '0').replace(/[^0-9.-]/g, '')) || 0,
          estado: 'Activo'
        });
        selectedIds.add(newId);
        count++;
      }
    });
    document.getElementById('pasteArea').value = '';
    saveAll();
    renderAll();
    alert(`Se agregaron ${count} socios desde el texto pegado.`);
  });

  // Guardar configuración
  document.getElementById('formConfig').addEventListener('submit', e => {
    e.preventDefault();
    config = {
      nombre: document.getElementById('cfgNombre').value,
      rubro: document.getElementById('cfgRubro').value,
      direccion: document.getElementById('cfgDireccion').value,
      telefono: document.getElementById('cfgTelefono').value,
      rut: document.getElementById('cfgRut').value,
      pie: document.getElementById('cfgPie').value
    };
    saveAll();
    renderAll();
    alert('Datos del comercio guardados.');
  });
    }
                                                          
