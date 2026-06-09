// LOGIN ADMIN
document.getElementById('formAdmin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('adminBtn');
  const errEl = document.getElementById('adminError');
  const email = document.getElementById('adminEmail').value.trim();
  const password = document.getElementById('adminPassword').value;

  btn.disabled = true;
  btn.textContent = 'Verificando...';
  errEl.textContent = '';

  const { error } = await db.auth.signInWithPassword({ email, password });

  if (error) {
    errEl.textContent = 'Correo o contraseña incorrectos.';
    btn.disabled = false;
    btn.textContent = 'Entrar al panel';
  } else {
    window.location.href = 'admin.html';
  }
});

// LOGIN AGENTE POR CÓDIGO
document.getElementById('formAgente').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('agenteBtn');
  const errEl = document.getElementById('agenteError');
  const codigo = document.getElementById('codigoAgente').value.trim().toUpperCase();

  btn.disabled = true;
  btn.textContent = 'Buscando...';
  errEl.textContent = '';

  const { data, error } = await db
    .from('agents')
    .select('id, nombre, correo, codigo_acceso')
    .eq('codigo_acceso', codigo)
    .single();

  if (error || !data) {
    errEl.textContent = 'Código no válido. Verifica con tu administrador.';
    btn.disabled = false;
    btn.textContent = 'Ver mi tablero';
  } else {
    sessionStorage.setItem('agente', JSON.stringify(data));
    window.location.href = 'tablero.html';
  }
});

// Mayúsculas automáticas en el campo de código
document.getElementById('codigoAgente').addEventListener('input', function () {
  this.value = this.value.toUpperCase();
});
