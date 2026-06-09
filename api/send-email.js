export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { tipo, agente, datos } = req.body;
  const RESEND_KEY = process.env.RESEND_API_KEY;
  const FROM = process.env.EMAIL_FROM || 'PlayTech Soporte <soporte@playtech.com>';
  const APP_URL = process.env.APP_URL || 'https://tu-app.vercel.app';

  if (!RESEND_KEY) return res.status(500).json({ error: 'RESEND_API_KEY no configurada' });
  if (!agente?.correo) return res.status(400).json({ error: 'El agente no tiene correo' });

  let subject, html;

  if (tipo === 'tarea') {
    const { nombre, prioridad, fechaLimite, clientes } = datos;
    subject = `Nueva tarea asignada: ${nombre}`;
    html = `
      <div style="font-family:sans-serif;max-width:520px;margin:auto;background:#020817;color:#f1f5f9;padding:32px;border-radius:16px">
        <h2 style="color:#22d3ee;margin:0 0 6px">PlayTech | SOPORTE</h2>
        <p style="color:#64748b;font-size:13px;margin:0 0 24px">Mesa de servicio</p>
        <p style="margin:0 0 20px">Hola <strong>${agente.nombre}</strong>, se te asignó una nueva tarea:</p>
        <div style="background:#0b1329;border-radius:12px;padding:20px;border-left:4px solid ${prioridad === 'critica' ? '#ef4444' : prioridad === 'alta' ? '#f59e0b' : '#22d3ee'}">
          <h3 style="margin:0 0 12px;color:#f8fafc">${nombre}</h3>
          <p style="margin:0 0 6px;font-size:13px;color:#94a3b8">Prioridad: <span style="color:#fbbf24;text-transform:uppercase">${prioridad}</span></p>
          ${fechaLimite ? `<p style="margin:0 0 6px;font-size:13px;color:#94a3b8">Fecha límite: <strong style="color:#f1f5f9">${fechaLimite}</strong></p>` : ''}
          ${clientes?.length ? `<p style="margin:0;font-size:13px;color:#94a3b8">Tags: ${clientes.map(c => `<span style="background:#164e63;color:#22d3ee;padding:2px 8px;border-radius:6px;margin:2px;display:inline-block;font-size:11px">${c}</span>`).join('')}</p>` : ''}
        </div>
        <a href="${APP_URL}/tablero.html" style="display:inline-block;margin-top:24px;padding:12px 24px;background:linear-gradient(90deg,#00c6ff,#0072ff);color:white;border-radius:10px;text-decoration:none;font-weight:600">Ver mi tablero</a>
        <p style="margin-top:24px;font-size:11px;color:#334155">Tu código de acceso: <strong style="color:#22d3ee;font-size:16px;letter-spacing:3px">${agente.codigo}</strong></p>
      </div>`;
  } else if (tipo === 'horario') {
    const { semana, dias } = datos;
    const filas = dias.map(d =>
      `<tr><td style="padding:8px 12px;color:#94a3b8;font-size:13px">${d.dia}</td><td style="padding:8px 12px;color:#f1f5f9;font-size:13px">${d.fecha}</td><td style="padding:8px 12px;color:#22d3ee;font-size:13px">${d.hora_entrada || '—'}</td><td style="padding:8px 12px;color:#22d3ee;font-size:13px">${d.hora_salida || '—'}</td>${d.nota ? `<td style="padding:8px 12px;color:#64748b;font-size:12px">${d.nota}</td>` : '<td></td>'}</tr>`
    ).join('');
    subject = `Tu horario: semana del ${semana}`;
    html = `
      <div style="font-family:sans-serif;max-width:580px;margin:auto;background:#020817;color:#f1f5f9;padding:32px;border-radius:16px">
        <h2 style="color:#22d3ee;margin:0 0 6px">PlayTech | SOPORTE</h2>
        <p style="color:#64748b;font-size:13px;margin:0 0 24px">Mesa de servicio</p>
        <p style="margin:0 0 20px">Hola <strong>${agente.nombre}</strong>, aquí está tu horario para la semana del <strong>${semana}</strong>:</p>
        <table style="width:100%;border-collapse:collapse;background:#0b1329;border-radius:12px;overflow:hidden">
          <thead><tr style="background:#0f2040">
            <th style="padding:10px 12px;text-align:left;color:#38bdf8;font-size:12px">Día</th>
            <th style="padding:10px 12px;text-align:left;color:#38bdf8;font-size:12px">Fecha</th>
            <th style="padding:10px 12px;text-align:left;color:#38bdf8;font-size:12px">Entrada</th>
            <th style="padding:10px 12px;text-align:left;color:#38bdf8;font-size:12px">Salida</th>
            <th style="padding:10px 12px;text-align:left;color:#38bdf8;font-size:12px">Nota</th>
          </tr></thead>
          <tbody>${filas}</tbody>
        </table>
        <a href="${APP_URL}/tablero.html" style="display:inline-block;margin-top:24px;padding:12px 24px;background:linear-gradient(90deg,#00c6ff,#0072ff);color:white;border-radius:10px;text-decoration:none;font-weight:600">Ver mi tablero</a>
        <p style="margin-top:24px;font-size:11px;color:#334155">Tu código de acceso: <strong style="color:#22d3ee;font-size:16px;letter-spacing:3px">${agente.codigo}</strong></p>
      </div>`;
  } else {
    return res.status(400).json({ error: 'tipo inválido' });
  }

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: agente.correo, subject, html })
  });

  const result = await resp.json();
  if (!resp.ok) return res.status(500).json({ error: result });
  return res.status(200).json({ ok: true, id: result.id });
}
