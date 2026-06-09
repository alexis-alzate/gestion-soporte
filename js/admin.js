// ── Guardia de sesión ──────────────────────────────────────────────────────
(async () => {
  const { data: { session } } = await db.auth.getSession();
  if (!session) window.location.href = 'index.html';
})();

// ── Estado ─────────────────────────────────────────────────────────────────
let agents = [];
let tasks = [];

// ── Utilidades ─────────────────────────────────────────────────────────────
const mensajes = [
  'Cada ticket resuelto es una oportunidad para demostrar excelencia.',
  'El trabajo en equipo convierte problemas en soluciones.',
  'La calidad del soporte define la experiencia del cliente.',
  'Hoy es un gran día para superar objetivos.',
  'La constancia y la actitud hacen la diferencia.',
  'Cada tarea completada impulsa el crecimiento del equipo.'
];

function escapar(valor = '') {
  return String(valor)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function generarCodigo() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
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

// ── Cargar datos ───────────────────────────────────────────────────────────
async function cargarDatos() {
  const [{ data: ag }, { data: tk }] = await Promise.all([
    db.from('agents').select('*').order('created_at'),
    db.from('tasks').select('*').order('created_at')
  ]);
  agents = ag || [];
  tasks = tk || [];
  render();
  renderSelectAgentes();
  renderHorarioSelectAgentes();
}

// ── Agentes ────────────────────────────────────────────────────────────────
async function agregarAgente() {
  const nombre = document.getElementById('agenteInput').value.trim();
  const correo = document.getElementById('correoInput').value.trim();
  if (!nombre) return;

  let codigo = generarCodigo();
  // Asegurar que el código sea único
  while (agents.some(a => a.codigo_acceso === codigo)) codigo = generarCodigo();

  const { data, error } = await db.from('agents').insert({ nombre, correo, codigo_acceso: codigo }).select().single();
  if (error) { alert('Error al agregar agente: ' + error.message); return; }

  agents.push(data);
  document.getElementById('agenteInput').value = '';
  document.getElementById('correoInput').value = '';

  alert(`Agente registrado.\nCódigo de acceso: ${codigo}\nGuárdalo y compártelo con ${nombre}.`);
  render();
  renderSelectAgentes();
  renderHorarioSelectAgentes();
}

async function eliminarAgente(id, nombre) {
  if (!confirm(`¿Eliminar a ${nombre}? Sus tareas quedarán sin asignar.`)) return;
  await db.from('agents').delete().eq('id', id);
  agents = agents.filter(a => a.id !== id);
  tasks.forEach(t => { if (t.agent_id === id) t.agent_id = null; });
  render();
  renderSelectAgentes();
  renderHorarioSelectAgentes();
}

function renderGestorAgentes() {
  document.getElementById('agentManager').innerHTML = agents.map(a => `
    <div class="agent-manager-item">
      <div>
        <span>${escapar(a.nombre)}</span>
        <span style="color:#475569;font-size:10px;margin-left:6px">${escapar(a.codigo_acceso)}</span>
      </div>
      <button type="button" onclick="eliminarAgente('${a.id}','${escapar(a.nombre)}')">&times;</button>
    </div>`).join('');
}

function renderSelectAgentes() {
  const sel = document.getElementById('agenteSelectInput');
  sel.innerHTML = '<option value="">Sin asignar</option>' +
    agents.map(a => `<option value="${a.id}">${escapar(a.nombre)}</option>`).join('');
}

// ── Tareas ─────────────────────────────────────────────────────────────────
async function agregarTarea() {
  const nombre = document.getElementById('tareaInput').value.trim();
  if (!nombre) return;
  const clientes = document.getElementById('clienteInput').value.trim().split(',').map(t => t.trim()).filter(Boolean);
  const agent_id = document.getElementById('agenteSelectInput').value || null;
  const prioridad = document.getElementById('prioridadInput').value;
  const fecha_limite = document.getElementById('fechaLimiteInput').value || null;

  const { data, error } = await db.from('tasks').insert({ nombre, clientes, agent_id, prioridad, fecha_limite }).select().single();
  if (error) { alert('Error: ' + error.message); return; }

  tasks.push(data);
  document.getElementById('tareaInput').value = '';
  document.getElementById('clienteInput').value = '';
  document.getElementById('fechaLimiteInput').value = '';
  document.getElementById('agenteSelectInput').value = '';

  if (agent_id) {
    const agente = agents.find(a => a.id === agent_id);
    if (agente?.correo) enviarEmailTarea(data, agente);
  }
  render();
}

async function eliminarTarea(id) {
  await db.from('tasks').delete().eq('id', id);
  tasks = tasks.filter(t => t.id !== id);
  render();
}

async function cambiarEstado(id, estado) {
  await db.from('tasks').update({ estado }).eq('id', id);
  const t = tasks.find(t => t.id === id);
  if (t) t.estado = estado;
  render();
}

async function asignarTarea(taskId, agentId) {
  const agent_id = agentId || null;
  await db.from('tasks').update({ agent_id }).eq('id', taskId);
  const tarea = tasks.find(t => t.id === taskId);
  if (tarea) {
    tarea.agent_id = agent_id;
    if (agent_id) {
      const agente = agents.find(a => a.id === agent_id);
      if (agente?.correo) enviarEmailTarea(tarea, agente);
    }
  }
  render();
}

async function duplicarTarea(id) {
  const original = tasks.find(t => t.id === id);
  if (!original) return;
  const { nombre, clientes, agent_id, prioridad, fecha_limite } = original;
  const { data, error } = await db.from('tasks').insert({ nombre, clientes: [...clientes], agent_id, prioridad, fecha_limite }).select().single();
  if (!error) { tasks.push(data); render(); }
}

// ── Render tablero ─────────────────────────────────────────────────────────
function generarHtmlTarea(tarea) {
  return `
    <article class="task prioridad-${escapar(tarea.prioridad)}" draggable="true"
      ondragstart="drag(event,'${tarea.id}')" ondragend="finalizarDragGlobal()">
      <div class="task-topline">
        <span class="priority-chip">${escapar(tarea.prioridad)}</span>
        <span class="status-chip status-${escapar(tarea.estado)}">${escapar(tarea.estado).replace('-', ' ')}</span>
      </div>
      <h4>${escapar(tarea.nombre)}</h4>
      <div class="tags">${(tarea.clientes||[]).map(tag => `<span class="tag">${escapar(tag)}</span>`).join('')}</div>
      ${tarea.fecha_limite ? `<p class="task-date">Fecha límite: ${escapar(tarea.fecha_limite)}</p>` : ''}
      <div class="task-actions">
        <select class="task-status" onchange="cambiarEstado('${tarea.id}', this.value)">
          ${['pendiente','en-proceso','bloqueada','finalizada'].map(e =>
            `<option value="${e}" ${tarea.estado === e ? 'selected' : ''}>${e.replace('-', ' ')}</option>`
          ).join('')}
        </select>
        <button class="task-btn" onclick="duplicarTarea('${tarea.id}')">Duplicar</button>
        <button class="task-btn task-delete" onclick="eliminarTarea('${tarea.id}')">Borrar</button>
      </div>
    </article>`;
}

function generarColumna(agente, lista) {
  const nombre = agente ? agente.nombre : '';
  const id = agente ? agente.id : '';
  const titulo = agente ? agente.nombre : 'Sin asignar';
  const conteo = `${lista.length} ${lista.length === 1 ? 'tarea' : 'tareas'}`;
  return `
    <section class="agent-column"
      ondragover="permitirDrop(event)" ondragleave="quitarEfectoDrop(event)"
      ondrop="drop(event)" data-agent-id="${escapar(id)}">
      <div class="agent-header">
        <div class="agent-name">${escapar(titulo)}</div>
        <div class="agent-count ${obtenerClaseCarga(lista.length)}">${conteo}</div>
      </div>
      <div class="dropzone">${lista.length ? lista.map(generarHtmlTarea).join('') : '<div class="empty">No hay tareas</div>'}</div>
    </section>`;
}

function render() {
  const board = document.getElementById('board');
  board.innerHTML = agents.map(ag => generarColumna(ag, tasks.filter(t => t.agent_id === ag.id))).join('') +
    generarColumna(null, tasks.filter(t => !t.agent_id));
  renderGestorAgentes();
  filtrarTablero();
}

function filtrarTablero() {
  const busqueda = (document.getElementById('buscarInput')?.value || '').toLowerCase();
  document.querySelectorAll('.agent-column').forEach(col => {
    let visibles = 0;
    col.querySelectorAll('.task').forEach(card => {
      const visible = card.innerText.toLowerCase().includes(busqueda);
      card.style.display = visible ? 'block' : 'none';
      if (visible) visibles++;
    });
    col.style.display = busqueda && visibles === 0 ? 'none' : 'block';
  });
}

// ── Drag & Drop ────────────────────────────────────────────────────────────
function drag(event, id) {
  event.dataTransfer.setData('id', id);
  document.querySelectorAll('.agent-column').forEach(c => c.style.border = '1px dashed rgba(0,217,255,0.4)');
}
function permitirDrop(event) { event.preventDefault(); event.currentTarget.classList.add('drag-over-active'); }
function quitarEfectoDrop(event) { event.currentTarget.classList.remove('drag-over-active'); }
function drop(event) {
  event.preventDefault();
  const id = event.dataTransfer.getData('id');
  const agentId = event.currentTarget.dataset.agentId || null;
  asignarTarea(id, agentId);
  finalizarDragGlobal();
}
function finalizarDragGlobal() {
  document.querySelectorAll('.agent-column').forEach(c => { c.style.border = ''; c.classList.remove('drag-over-active'); });
}

// ── Horarios ───────────────────────────────────────────────────────────────
const DIAS = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];

function renderHorarioSelectAgentes() {
  const sel = document.getElementById('horarioAgenteSelect');
  sel.innerHTML = '<option value="">Selecciona un agente...</option>' +
    agents.map(a => `<option value="${a.id}">${escapar(a.nombre)}</option>`).join('');
}

function semanaAFechas(semanaValue) {
  // semanaValue = "2024-W23"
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

async function cargarHorarioSemana() {
  const agentId = document.getElementById('horarioAgenteSelect').value;
  const semana = document.getElementById('semanaInput').value;
  if (!agentId || !semana) return;

  const fechas = semanaAFechas(semana);
  const { data } = await db.from('schedules').select('*').eq('agent_id', agentId).in('fecha', fechas);
  const porFecha = Object.fromEntries((data || []).map(s => [s.fecha, s]));

  document.getElementById('diasHorario').innerHTML = fechas.map((fecha, i) => {
    const s = porFecha[fecha] || {};
    return `
      <div class="dia-horario">
        <span class="dia-label">${DIAS[i]} <small>${fecha}</small></span>
        <div class="dia-inputs">
          <input type="time" class="horario-entrada" data-fecha="${fecha}" value="${s.hora_entrada || ''}" placeholder="Entrada">
          <span style="color:#475569">→</span>
          <input type="time" class="horario-salida" data-fecha="${fecha}" value="${s.hora_salida || ''}" placeholder="Salida">
        </div>
        <input type="text" class="horario-nota" data-fecha="${fecha}" value="${escapar(s.nota || '')}" placeholder="Nota (opcional)" style="margin-top:4px">
      </div>`;
  }).join('');

  renderResumenHorario(agentId, fechas, porFecha);
}

function renderResumenHorario(agentId, fechas, porFecha) {
  const agente = agents.find(a => a.id === agentId);
  document.getElementById('horarioResumen').innerHTML = `
    <div class="resumen-header">
      <h3>${escapar(agente?.nombre || '')}</h3>
      <p style="color:#64748b;font-size:13px">Vista previa del horario</p>
    </div>
    <table class="resumen-tabla">
      <thead><tr>
        <th>Día</th><th>Fecha</th><th>Entrada</th><th>Salida</th><th>Nota</th>
      </tr></thead>
      <tbody>
        ${fechas.map((f, i) => {
          const s = porFecha[f] || {};
          return `<tr>
            <td>${DIAS[i]}</td><td>${f}</td>
            <td>${s.hora_entrada || '—'}</td>
            <td>${s.hora_salida || '—'}</td>
            <td style="color:#64748b;font-size:12px">${s.nota || ''}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

async function guardarHorario(enviarEmail = false) {
  const agentId = document.getElementById('horarioAgenteSelect').value;
  const semana = document.getElementById('semanaInput').value;
  if (!agentId || !semana) { alert('Selecciona un agente y una semana.'); return; }

  const entradas = document.querySelectorAll('.horario-entrada');
  const salidas = document.querySelectorAll('.horario-salida');
  const notas = document.querySelectorAll('.horario-nota');

  const rows = Array.from(entradas).map((el, i) => ({
    agent_id: agentId,
    fecha: el.dataset.fecha,
    hora_entrada: salidas[i]?.value ? el.value || null : null,
    hora_salida: salidas[i]?.value || null,
    nota: notas[i]?.value.trim() || null
  })).filter(r => r.hora_entrada || r.hora_salida);

  if (rows.length === 0) { alert('Ingresa al menos un día con horario.'); return; }

  const { error } = await db.from('schedules').upsert(rows, { onConflict: 'agent_id,fecha' });
  if (error) { alert('Error al guardar: ' + error.message); return; }

  if (enviarEmail) {
    const agente = agents.find(a => a.id === agentId);
    if (agente?.correo) {
      const fechas = semanaAFechas(semana);
      const diasEmail = rows.map((r, i) => ({
        dia: DIAS[fechas.indexOf(r.fecha)],
        fecha: r.fecha,
        hora_entrada: r.hora_entrada,
        hora_salida: r.hora_salida,
        nota: r.nota
      }));
      await enviarEmailHorario(agente, semana, diasEmail);
    } else {
      alert('Horario guardado, pero el agente no tiene correo registrado.');
      return;
    }
  }

  alert('Horario guardado correctamente.');
  cargarHorarioSemana();
}

// ── Emails ─────────────────────────────────────────────────────────────────
async function enviarEmailTarea(tarea, agente) {
  try {
    await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'tarea',
        agente: { nombre: agente.nombre, correo: agente.correo, codigo: agente.codigo_acceso },
        datos: { nombre: tarea.nombre, prioridad: tarea.prioridad, fechaLimite: tarea.fecha_limite, clientes: tarea.clientes }
      })
    });
  } catch (err) {
    console.warn('Email no enviado:', err);
  }
}

async function enviarEmailHorario(agente, semana, dias) {
  try {
    const resp = await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'horario',
        agente: { nombre: agente.nombre, correo: agente.correo, codigo: agente.codigo_acceso },
        datos: { semana, dias }
      })
    });
    if (resp.ok) alert('Horario guardado y email enviado a ' + agente.correo);
    else alert('Horario guardado, pero el email falló. Verifica la configuración de Resend.');
  } catch {
    alert('Horario guardado, pero el email no se pudo enviar.');
  }
}

// ── Exportar imagen ────────────────────────────────────────────────────────
function generarImagen() {
  if (typeof html2canvas !== 'function') return;
  const panel = document.getElementById('adminPanel');
  const main = document.getElementById('tabTareas');
  panel.style.display = 'none';
  main.style.gridTemplateColumns = '1fr';
  html2canvas(document.getElementById('appContainer'), { backgroundColor: '#020817', scale: 2 })
    .then(canvas => {
      const link = document.createElement('a');
      link.download = 'playtech-tablero.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    })
    .finally(() => { panel.style.display = ''; main.style.gridTemplateColumns = ''; });
}

function limpiarSoloTareas() {
  if (!confirm('¿Vaciar todas las tareas?')) return;
  db.from('tasks').delete().neq('id', '00000000-0000-0000-0000-000000000000').then(() => {
    tasks = [];
    render();
  });
}

// ── Tabs ───────────────────────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('tab-active'));
    btn.classList.add('tab-active');
    const tab = btn.dataset.tab;
    document.getElementById('tabTareas').style.display = tab === 'tareas' ? 'grid' : 'none';
    document.getElementById('tabHorarios').style.display = tab === 'horarios' ? 'grid' : 'none';
  });
});

// ── Eventos ────────────────────────────────────────────────────────────────
document.getElementById('agregarAgenteBtn').addEventListener('click', agregarAgente);
document.getElementById('agregarTareaBtn').addEventListener('click', agregarTarea);
document.getElementById('exportarBtn').addEventListener('click', generarImagen);
document.getElementById('limpiarTareasBtn').addEventListener('click', limpiarSoloTareas);
document.getElementById('buscarInput').addEventListener('input', filtrarTablero);
document.getElementById('cerrarSesionBtn').addEventListener('click', async () => {
  await db.auth.signOut();
  window.location.href = 'index.html';
});
document.getElementById('horarioAgenteSelect').addEventListener('change', cargarHorarioSemana);
document.getElementById('semanaInput').addEventListener('change', cargarHorarioSemana);
document.getElementById('guardarHorarioBtn').addEventListener('click', () => guardarHorario(false));
document.getElementById('enviarHorarioEmailBtn').addEventListener('click', () => guardarHorario(true));

// ── Init ───────────────────────────────────────────────────────────────────
cargarEncabezado();
cargarDatos();
