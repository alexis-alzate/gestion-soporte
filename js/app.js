const modoAdmin = document.body.dataset.mode === 'admin';

const mensajes = [
  'Cada ticket resuelto es una oportunidad para demostrar excelencia.',
  'El trabajo en equipo convierte problemas en soluciones.',
  'La calidad del soporte define la experiencia del cliente.',
  'Hoy es un gran dia para superar objetivos.',
  'La constancia y la actitud hacen la diferencia.',
  'Cada tarea completada impulsa el crecimiento del equipo.'
];

let agentes = cargarLista('agentes').map(agente =>
  typeof agente === 'string' ? { nombre: agente, correo: '' } : agente
);
let tareas = cargarLista('tareas').map(tarea => ({
  prioridad: 'normal',
  estado: 'pendiente',
  fechaLimite: '',
  ...tarea
}));

function cargarLista(clave) {
  try {
    return JSON.parse(localStorage.getItem(clave)) || [];
  } catch {
    return [];
  }
}

function escapar(valor = '') {
  return String(valor)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function guardar() {
  if (!modoAdmin) return;
  localStorage.setItem('agentes', JSON.stringify(agentes));
  localStorage.setItem('tareas', JSON.stringify(tareas));
}

function cargarEncabezado() {
  const hoy = new Date();
  document.getElementById('mensajeDia').textContent = mensajes[hoy.getDate() % mensajes.length];
  actualizarHora();
  setInterval(actualizarHora, 1000);
}

function actualizarHora() {
  const ahora = new Date();
  document.getElementById('fecha').textContent = ahora.toLocaleDateString('es-CO', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  document.getElementById('hora').textContent = ahora.toLocaleTimeString('es-CO');
}

function agregarAgente() {
  const nombre = document.getElementById('agenteInput').value.trim();
  const correo = document.getElementById('correoInput').value.trim();
  if (!nombre) return;
  agentes.push({ nombre, correo });
  document.getElementById('agenteInput').value = '';
  document.getElementById('correoInput').value = '';
  guardar();
  render();
}

function eliminarAgente(nombre) {
  if (!confirm(`Eliminar a ${nombre}? Sus tareas volveran a Sin asignar.`)) return;
  agentes = agentes.filter(agente => agente.nombre !== nombre);
  tareas.forEach(tarea => {
    if (tarea.agente === nombre) tarea.agente = null;
  });
  guardar();
  render();
}

function agregarTarea() {
  const nombre = document.getElementById('tareaInput').value.trim();
  const clientes = document.getElementById('clienteInput').value.trim();
  if (!nombre) return;
  tareas.push({
    id: Date.now(),
    nombre,
    clientes: clientes.split(',').map(tag => tag.trim()).filter(Boolean),
    agente: null,
    prioridad: document.getElementById('prioridadInput').value,
    estado: 'pendiente',
    fechaLimite: document.getElementById('fechaLimiteInput').value
  });
  document.getElementById('tareaInput').value = '';
  document.getElementById('clienteInput').value = '';
  document.getElementById('fechaLimiteInput').value = '';
  guardar();
  render();
}

function duplicarTarea(id) {
  const original = tareas.find(tarea => tarea.id == id);
  if (!original) return;
  tareas.push({ ...original, id: Date.now(), clientes: [...original.clientes] });
  guardar();
  render();
}

function eliminarTarea(id) {
  tareas = tareas.filter(tarea => tarea.id != id);
  guardar();
  render();
}

function cambiarEstado(id, estado) {
  const tarea = tareas.find(item => item.id == id);
  if (!tarea) return;
  tarea.estado = estado;
  guardar();
  render();
}

function obtenerClaseCarga(total) {
  if (total === 0) return 'carga-vacia';
  if (total <= 2) return 'carga-normal';
  if (total === 3) return 'carga-alerta';
  return 'carga-critica';
}

function generarHtmlTarea(tarea) {
  const acciones = modoAdmin ? `
    <div class="task-actions">
      <select class="task-status" onchange="cambiarEstado(${tarea.id}, this.value)">
        ${['pendiente', 'en-proceso', 'bloqueada', 'finalizada'].map(estado =>
          `<option value="${estado}" ${tarea.estado === estado ? 'selected' : ''}>${estado.replace('-', ' ')}</option>`
        ).join('')}
      </select>
      <button class="task-btn" onclick="duplicarTarea(${tarea.id})">Duplicar</button>
      <button class="task-btn task-delete" onclick="eliminarTarea(${tarea.id})">Borrar</button>
    </div>` : '';

  return `
    <article class="task prioridad-${escapar(tarea.prioridad)}" ${modoAdmin ? `draggable="true" ondragstart="drag(event,${tarea.id})" ondragend="finalizarDragGlobal()"` : ''}>
      <div class="task-topline">
        <span class="priority-chip">${escapar(tarea.prioridad)}</span>
        <span class="status-chip status-${escapar(tarea.estado)}">${escapar(tarea.estado).replace('-', ' ')}</span>
      </div>
      <h4>${escapar(tarea.nombre)}</h4>
      <div class="tags">${tarea.clientes.map(tag => `<span class="tag">${escapar(tag)}</span>`).join('')}</div>
      ${tarea.fechaLimite ? `<p class="task-date">Fecha limite: ${escapar(tarea.fechaLimite)}</p>` : ''}
      ${acciones}
    </article>`;
}

function generarColumna(nombre, lista, titulo, conteo) {
  const eventos = modoAdmin
    ? `ondragover="permitirDrop(event)" ondragleave="quitarEfectoDrop(event)" ondrop="drop(event)" data-agent="${escapar(nombre || '')}"`
    : '';
  return `
    <section class="agent-column" ${eventos}>
      <div class="agent-header">
        <div class="agent-name">${escapar(titulo)}</div>
        <div class="agent-count ${obtenerClaseCarga(lista.length)}">${conteo}</div>
      </div>
      <div class="dropzone">${lista.length ? lista.map(generarHtmlTarea).join('') : '<div class="empty">No hay tareas</div>'}</div>
    </section>`;
}

function render() {
  const board = document.getElementById('board');
  board.innerHTML = agentes.map(agente => {
    const lista = tareas.filter(tarea => tarea.agente === agente.nombre);
    return generarColumna(agente.nombre, lista, agente.nombre, `${lista.length} ${lista.length === 1 ? 'tarea' : 'tareas'}`);
  }).join('');
  const pendientes = tareas.filter(tarea => tarea.agente === null);
  board.innerHTML += generarColumna('', pendientes, 'Sin asignar', `${pendientes.length} por asignar`);
  renderGestorAgentes();
  filtrarTablero();
}

function renderGestorAgentes() {
  const manager = document.getElementById('agentManager');
  if (!manager) return;
  manager.innerHTML = agentes.map(agente => `
    <div class="agent-manager-item">
      <span>${escapar(agente.nombre)}</span>
      <button type="button" onclick="eliminarAgente(decodeURIComponent('${encodeURIComponent(agente.nombre)}'))">&times;</button>
    </div>`).join('');
}

function filtrarTablero() {
  const input = document.getElementById('buscarInput');
  const busqueda = input ? input.value.toLowerCase() : '';
  document.querySelectorAll('.agent-column').forEach(columna => {
    let visibles = 0;
    columna.querySelectorAll('.task').forEach(tarjeta => {
      const visible = tarjeta.innerText.toLowerCase().includes(busqueda);
      tarjeta.style.display = visible ? 'block' : 'none';
      if (visible) visibles++;
    });
    columna.style.display = busqueda && visibles === 0 ? 'none' : 'block';
  });
}

function drag(event, id) {
  if (!modoAdmin) return;
  event.dataTransfer.setData('id', id);
  document.querySelectorAll('.agent-column').forEach(columna => {
    columna.style.border = '1px dashed rgba(0, 217, 255, 0.4)';
  });
}

function permitirDrop(event) {
  if (!modoAdmin) return;
  event.preventDefault();
  event.currentTarget.classList.add('drag-over-active');
}

function quitarEfectoDrop(event) {
  event.currentTarget.classList.remove('drag-over-active');
}

function drop(event) {
  if (!modoAdmin) return;
  event.preventDefault();
  const tarea = tareas.find(item => item.id == event.dataTransfer.getData('id'));
  if (tarea) {
    tarea.agente = event.currentTarget.dataset.agent || null;
    guardar();
    render();
  }
  finalizarDragGlobal();
}

function finalizarDragGlobal() {
  document.querySelectorAll('.agent-column').forEach(columna => {
    columna.style.border = '';
    columna.classList.remove('drag-over-active');
  });
}

function limpiarSoloTareas() {
  if (confirm('Deseas vaciar todas las tareas? Los agentes permaneceran guardados.')) {
    tareas = [];
    guardar();
    render();
  }
}

function limpiarTodo() {
  if (confirm('Deseas borrar todos los agentes y tareas?')) {
    agentes = [];
    tareas = [];
    guardar();
    render();
  }
}

function generarImagen() {
  if (typeof html2canvas !== 'function') return;
  const panel = document.getElementById('adminPanel');
  const main = document.getElementById('mainContainer');
  panel.style.display = 'none';
  main.style.gridTemplateColumns = '1fr';
  html2canvas(document.getElementById('appContainer'), { backgroundColor: '#020817', scale: 2 })
    .then(canvas => {
      const link = document.createElement('a');
      link.download = 'playtech-control-panel.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    })
    .finally(() => {
      panel.style.display = '';
      main.style.gridTemplateColumns = '';
    });
}

function iniciarAdmin() {
  if (!modoAdmin) return;
  document.getElementById('agregarAgenteBtn').addEventListener('click', agregarAgente);
  document.getElementById('agregarTareaBtn').addEventListener('click', agregarTarea);
  document.getElementById('exportarBtn').addEventListener('click', generarImagen);
  document.getElementById('limpiarTareasBtn').addEventListener('click', limpiarSoloTareas);
  document.getElementById('limpiarTodoBtn').addEventListener('click', limpiarTodo);
}

document.getElementById('buscarInput').addEventListener('input', filtrarTablero);
cargarEncabezado();
iniciarAdmin();
render();
