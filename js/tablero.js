// ── Guardia de sesión ──────────────────────────────────────────────────────
const agenteRaw = sessionStorage.getItem('agente');
if (!agenteRaw) { window.location.href = 'index.html'; }
const agente = JSON.parse(agenteRaw);

// ── Salir borra la sesión del agente ──────────────────────────────────────
document.getElementById('salirBtn').addEventListener('click', (e) => {
  e.preventDefault();
  sessionStorage.removeItem('agente');
  window.location.href = 'index.html';
});

// ── Mostrar nombre del agente ─────────────────────────────────────────────
document.getElementById('nombreAgenteBadge').textContent = agente.nombre;

// ── Utilidades ─────────────────────────────────────────────────────────────
const mensajes = [
  'Cada ticket resuelto es una oportunidad para demostrar excelencia.',
  'El trabajo en equipo convierte problemas en soluciones.',
  'La calidad del soporte define la experiencia del cliente.',
  'Hoy es un gran día para superar objetivos.',
  'La constancia y la actitud hacen la diferencia.',
  'Cada tarea completada impulsa el crecimiento del equipo.'
];

const DIAS = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];

function escapar(valor = '') {
  return String(valor)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function obtenerClaseCarga(total) {
  if (total === 0) return 'carga-vacia';
  if (total <= 2) return 'carga-normal';
  if (total === 3) return 'carga-alerta';
  return 'carga-critica';
}

// ── Encabezado ─────────────────────────────────────────────────────────────
function cargarEncabezado() {
  const hoy = new Date();
  document.getElementById('mensajeDia').textContent = mensajes[hoy.getDate() % mensajes.length];
  const actualizar = () => {
    const ahora = new Date();
    document.getElementById('fecha').textContent = ahora.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    document.getElementById('hora').textContent = ahora.toLocaleTimeString('es-CO');
  };
  actualizar();
  setInterval(actualizar, 1000);
}

// ── Tareas ─────────────────────────────────────────────────────────────────
async function cargarTareas() {
  const { data, error } = await db.from('tasks').select('*').eq('agent_id', agente.id).order('created_at');
  if (error) { document.getElementById('board').innerHTML = '<p style="color:#f87171">Error al cargar tareas.</p>'; return; }
  renderTareas(data || []);
}

function renderTareas(tasks) {
  const board = document.getElementById('board');
  if (tasks.length === 0) {
    board.innerHTML = '<div class="empty" style="padding:40px;width:100%;text-align:center">No tienes tareas asignadas por el momento.</div>';
    return;
  }
  // Agrupar por estado
  const grupos = { 'pendiente': [], 'en-proceso': [], 'bloqueada': [], 'finalizada': [] };
  tasks.forEach(t => { if (grupos[t.estado]) grupos[t.estado].push(t); else grupos['pendiente'].push(t); });

  board.innerHTML = Object.entries(grupos).map(([estado, lista]) => `
    <section class="agent-column">
      <div class="agent-header">
        <div class="agent-name">${estado.replace('-', ' ')}</div>
        <div class="agent-count ${obtenerClaseCarga(lista.length)}">${lista.length} ${lista.length === 1 ? 'tarea' : 'tareas'}</div>
      </div>
      <div class="dropzone">
        ${lista.length ? lista.map(t => `
          <article class="task prioridad-${escapar(t.prioridad)}">
            <div class="task-topline">
              <span class="priority-chip">${escapar(t.prioridad)}</span>
              <span class="status-chip status-${escapar(t.estado)}">${escapar(t.estado).replace('-', ' ')}</span>
            </div>
            <h4>${escapar(t.nombre)}</h4>
            <div class="tags">${(t.clientes||[]).map(c => `<span class="tag">${escapar(c)}</span>`).join('')}</div>
            ${t.fecha_limite ? `<p class="task-date">Fecha límite: ${escapar(t.fecha_limite)}</p>` : ''}
          </article>`).join('') : '<div class="empty">Sin tareas aquí</div>'}
      </div>
    </section>`).join('');

  filtrarTablero();
}

function filtrarTablero() {
  const busqueda = (document.getElementById('buscarInput')?.value || '').toLowerCase();
  document.querySelectorAll('.task').forEach(card => {
    card.style.display = card.innerText.toLowerCase().includes(busqueda) ? 'block' : 'none';
  });
}

// ── Horario ────────────────────────────────────────────────────────────────
function semanaActual() {
  const hoy = new Date();
  const year = hoy.getFullYear();
  const start = new Date(year, 0, 1);
  const week = Math.ceil(((hoy - start) / 86400000 + start.getDay() + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

function semanaAFechas(semanaValue) {
  const [year, week] = semanaValue.split('-W').map(Number);
  const jan4 = new Date(year, 0, 4);
  const lunes = new Date(jan4);
  lunes.setDate(jan4.getDate() - (jan4.getDay() || 7) + 1 + (week - 1) * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lunes);
    d.setDate(lunes.getDate() + i);
    return d.toISOString().split('T')[0];
  });
}

async function cargarHorario() {
  const semana = document.getElementById('semanaViewer').value;
  if (!semana) return;
  const fechas = semanaAFechas(semana);
  const { data } = await db.from('schedules').select('*').eq('agent_id', agente.id).in('fecha', fechas);
  const porFecha = Object.fromEntries((data || []).map(s => [s.fecha, s]));
  renderHorario(fechas, porFecha);
}

function renderHorario(fechas, porFecha) {
  const hoy = new Date().toISOString().split('T')[0];
  document.getElementById('horarioViewer').innerHTML = `
    <div class="horario-cards">
      ${fechas.map((fecha, i) => {
        const s = porFecha[fecha];
        const esHoy = fecha === hoy;
        return `
          <div class="horario-card ${esHoy ? 'horario-hoy' : ''} ${!s ? 'horario-libre' : ''}">
            <div class="horario-dia">${DIAS[i]}</div>
            <div class="horario-fecha">${fecha}</div>
            ${s ? `
              <div class="horario-horas">
                <span class="horario-entrada-badge">${s.hora_entrada || '—'}</span>
                <span style="color:#475569">→</span>
                <span class="horario-salida-badge">${s.hora_salida || '—'}</span>
              </div>
              ${s.nota ? `<div class="horario-nota-text">${escapar(s.nota)}</div>` : ''}
            ` : '<div style="color:#475569;font-size:13px;margin-top:8px">Sin turno asignado</div>'}
            ${esHoy ? '<div class="horario-hoy-badge">HOY</div>' : ''}
          </div>`;
      }).join('')}
    </div>`;
}

// ── Tabs ───────────────────────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('tab-active'));
    btn.classList.add('tab-active');
    const tab = btn.dataset.tab;
    document.getElementById('tabTareas').style.display = tab === 'tareas' ? 'block' : 'none';
    document.getElementById('tabHorario').style.display = tab === 'horario' ? 'block' : 'none';
    if (tab === 'horario') cargarHorario();
  });
});

document.getElementById('buscarInput').addEventListener('input', filtrarTablero);
document.getElementById('semanaViewer').addEventListener('change', cargarHorario);

// ── Init ───────────────────────────────────────────────────────────────────
document.getElementById('semanaViewer').value = semanaActual();
cargarEncabezado();
cargarTareas();
