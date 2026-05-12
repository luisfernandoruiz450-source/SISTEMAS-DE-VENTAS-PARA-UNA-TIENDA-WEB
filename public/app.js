// ============================================================
// TiendaWeb — app.js
// ============================================================

const API    = '';
let TOKEN    = localStorage.getItem('token')    || null;
let USUARIO  = JSON.parse(localStorage.getItem('usuario') || 'null');
let CATS     = [];
let CARRITO  = []; // [{ id_producto, nombre, precio, cantidad, stock }]

// ── TOAST ─────────────────────────────────────────────────────
function toast(msg, tipo = 'info') {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${tipo}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// ── FETCH ──────────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (TOKEN) headers['Authorization'] = `Bearer ${TOKEN}`;
  const res  = await fetch(API + path, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error en la petición');
  return data;
}

// ── INIT ───────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  if (TOKEN && USUARIO) {
    mostrarApp();
  } else {
    document.getElementById('auth-screen').style.display = 'flex';
    document.getElementById('app-screen').classList.add('hidden');
  }
});

// ── TABS ───────────────────────────────────────────────────────
function showTab(tab) {
  document.getElementById('tab-login').classList.toggle('hidden',    tab !== 'login');
  document.getElementById('tab-register').classList.toggle('hidden', tab !== 'register');
  document.querySelectorAll('.tab-btn').forEach((b, i) =>
    b.classList.toggle('active', (i === 0) === (tab === 'login'))
  );
}

// ── LOGIN ──────────────────────────────────────────────────────
async function doLogin() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  if (!email || !password) return toast('Completá todos los campos', 'error');
  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    TOKEN   = data.token;
    USUARIO = data.usuario;
    localStorage.setItem('token',   TOKEN);
    localStorage.setItem('usuario', JSON.stringify(USUARIO));
    mostrarApp();
    toast(`Bienvenido/a, ${USUARIO.nombre}!`, 'success');
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ── REGISTER ───────────────────────────────────────────────────
async function doRegister() {
  const nombre    = document.getElementById('reg-nombre').value.trim();
  const apellido  = document.getElementById('reg-apellido').value.trim();
  const email     = document.getElementById('reg-email').value.trim();
  const password  = document.getElementById('reg-password').value;
  const telefono  = document.getElementById('reg-telefono').value.trim();
  const direccion = document.getElementById('reg-direccion').value.trim();

  if (!nombre || !apellido || !email || !password) {
    return toast('Nombre, apellido, email y contraseña son obligatorios', 'error');
  }
  try {
    await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nombre, apellido, email, password, telefono, direccion }),
    });
    toast('Cuenta creada. Ahora podés iniciar sesión.', 'success');
    showTab('login');
    document.getElementById('login-email').value = email;
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ── LOGOUT ─────────────────────────────────────────────────────
function doLogout() {
  TOKEN = null; USUARIO = null; CARRITO = [];
  localStorage.removeItem('token');
  localStorage.removeItem('usuario');
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('auth-screen').style.display = 'flex';
  toast('Sesión cerrada', 'info');
}

// ── MOSTRAR APP ────────────────────────────────────────────────
function mostrarApp() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').classList.remove('hidden');

  document.getElementById('nav-username').textContent = `${USUARIO.nombre} ${USUARIO.apellido || ''}`;
  const badge = document.getElementById('nav-role-badge');
  const btnCarrito = document.getElementById('btn-carrito');

  if (USUARIO.rol === 'admin') {
    badge.innerHTML = '<span class="badge-admin">ADMIN</span>';
    document.getElementById('nav-admin-btn').style.display = '';
    btnCarrito.style.display = 'none';
  } else {
    badge.innerHTML = '';
    document.getElementById('nav-admin-btn').style.display = 'none';
    btnCarrito.style.display = 'flex';
  }

  cargarCategorias().then(() => cargarProductos());
}

// ── NAVEGACIÓN ─────────────────────────────────────────────────
function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  const idx = { productos: 0, ventas: 1, admin: 2 }[page];
  document.querySelectorAll('.nav-btn')[idx]?.classList.add('active');
  if (page === 'ventas') cargarVentas();
  if (page === 'admin')  cargarAdmin();
}

// ── CATEGORÍAS ─────────────────────────────────────────────────
async function cargarCategorias() {
  try {
    CATS = await apiFetch('/api/categorias');
    const selCat = document.getElementById('prod-categoria');
    selCat.innerHTML = '<option value="">Sin categoría</option>' +
      CATS.map(c => `<option value="${c.id_categoria}">${c.nombre}</option>`).join('');
  } catch (_) {}
}

// ── PRODUCTOS ──────────────────────────────────────────────────
async function cargarProductos() {
  const grid = document.getElementById('productos-grid');
  grid.innerHTML = '<div class="empty-state"><div class="icon">⏳</div><p>Cargando...</p></div>';
  try {
    const productos = await apiFetch('/api/productos');
    if (productos.length === 0) {
      grid.innerHTML = '<div class="empty-state"><div class="icon">📦</div><p>No hay productos disponibles.</p></div>';
      return;
    }
    const esAdmin = USUARIO?.rol === 'admin';
    grid.innerHTML = productos.map(p => `
      <div class="product-card">
        <img src="${p.imagen_url || 'https://placehold.co/300x200/111118/6b6b85?text=Sin+imagen'}" alt="${p.nombre}" loading="lazy" />
        <div class="product-body">
          <div class="product-cat">${p.categoria || 'Sin categoría'}</div>
          <div class="product-name">${p.nombre}</div>
          <div class="product-desc">${p.descripcion || ''}</div>
          <div class="product-footer">
            <div class="product-price">$${Number(p.precio).toLocaleString('es-AR')}</div>
            <div class="product-stock ${p.stock < 5 ? 'low' : ''}">
              ${p.stock > 0 ? `Stock: ${p.stock}` : '⚠ Sin stock'}
            </div>
          </div>
          ${!esAdmin && p.stock > 0 ? `
            <div class="product-actions">
              <div class="qty-control">
                <button onclick="cambiarQty(this, -1)">−</button>
                <input type="number" value="1" min="1" max="${p.stock}" class="qty-input" />
                <button onclick="cambiarQty(this, 1)">+</button>
              </div>
              <button class="btn btn-primary btn-sm" onclick="agregarAlCarrito(${p.id_producto}, '${p.nombre.replace(/'/g,"\\'")}', ${p.precio}, ${p.stock}, this)">
                Agregar 🛒
              </button>
            </div>
          ` : ''}
          ${!esAdmin && p.stock === 0 ? `<div class="sin-stock-msg">Sin stock disponible</div>` : ''}
        </div>
      </div>
    `).join('');
  } catch (err) {
    toast(err.message, 'error');
    grid.innerHTML = '<div class="empty-state"><div class="icon">❌</div><p>Error al cargar productos.</p></div>';
  }
}

// ── CONTROL DE CANTIDAD ────────────────────────────────────────
function cambiarQty(btn, delta) {
  const wrapper = btn.closest('.qty-control');
  const input   = wrapper.querySelector('.qty-input');
  const max     = parseInt(input.max) || 999;
  let val = parseInt(input.value) + delta;
  if (val < 1)   val = 1;
  if (val > max) val = max;
  input.value = val;
}

// ── CARRITO ────────────────────────────────────────────────────
function agregarAlCarrito(id_producto, nombre, precio, stock, btn) {
  const card    = btn.closest('.product-card');
  const qtyInput = card.querySelector('.qty-input');
  const cantidad = parseInt(qtyInput?.value) || 1;

  const existente = CARRITO.find(i => i.id_producto === id_producto);
  if (existente) {
    const nuevaCant = existente.cantidad + cantidad;
    if (nuevaCant > stock) return toast('No hay suficiente stock', 'error');
    existente.cantidad = nuevaCant;
  } else {
    if (cantidad > stock) return toast('No hay suficiente stock', 'error');
    CARRITO.push({ id_producto, nombre, precio, cantidad, stock });
  }
  actualizarContadorCarrito();
  toast(`${nombre} agregado al carrito`, 'success');
}

function actualizarContadorCarrito() {
  const total = CARRITO.reduce((s, i) => s + i.cantidad, 0);
  document.getElementById('carrito-count').textContent = total;
}

function renderCarrito() {
  const container = document.getElementById('carrito-items');
  const totalRow  = document.getElementById('carrito-total-row');
  const btnFin    = document.getElementById('btn-finalizar');

  if (CARRITO.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="icon">🛒</div><p>Tu carrito está vacío</p></div>';
    totalRow.classList.add('hidden');
    btnFin.style.display = 'none';
    return;
  }

  totalRow.classList.remove('hidden');
  btnFin.style.display = '';

  const total = CARRITO.reduce((s, i) => s + i.precio * i.cantidad, 0);
  document.getElementById('carrito-total').textContent = '$' + total.toLocaleString('es-AR');

  container.innerHTML = CARRITO.map((item, idx) => `
    <div class="carrito-item">
      <div class="carrito-item-info">
        <div class="carrito-item-nombre">${item.nombre}</div>
        <div class="carrito-item-precio">$${Number(item.precio).toLocaleString('es-AR')} c/u</div>
      </div>
      <div class="carrito-item-controls">
        <div class="qty-control">
          <button onclick="cambiarCantCarrito(${idx}, -1)">−</button>
          <span class="qty-display">${item.cantidad}</span>
          <button onclick="cambiarCantCarrito(${idx}, 1)">+</button>
        </div>
        <div class="carrito-item-subtotal">$${(item.precio * item.cantidad).toLocaleString('es-AR')}</div>
        <button class="btn-quitar" onclick="quitarDelCarrito(${idx})">✕</button>
      </div>
    </div>
  `).join('');
}

function cambiarCantCarrito(idx, delta) {
  CARRITO[idx].cantidad += delta;
  if (CARRITO[idx].cantidad < 1) CARRITO[idx].cantidad = 1;
  if (CARRITO[idx].cantidad > CARRITO[idx].stock) {
    CARRITO[idx].cantidad = CARRITO[idx].stock;
    toast('Límite de stock alcanzado', 'error');
  }
  renderCarrito();
}

function quitarDelCarrito(idx) {
  CARRITO.splice(idx, 1);
  actualizarContadorCarrito();
  renderCarrito();
}

// ── FINALIZAR COMPRA ───────────────────────────────────────────
async function finalizarCompra() {
  if (CARRITO.length === 0) return toast('El carrito está vacío', 'error');

  const btn = document.getElementById('btn-finalizar');
  btn.disabled = true;
  btn.textContent = 'Procesando...';

  const errores = [];
  const exitos  = [];

  for (const item of CARRITO) {
    try {
      const data = await apiFetch('/api/ventas', {
        method: 'POST',
        body: JSON.stringify({ id_producto: item.id_producto, cantidad: item.cantidad }),
      });
      exitos.push(`${item.nombre} x${item.cantidad}`);
    } catch (err) {
      errores.push(`${item.nombre}: ${err.message}`);
    }
  }

  // Limpiar carrito
  CARRITO = [];
  actualizarContadorCarrito();
  cerrarModal('modal-carrito');
  cargarProductos();

  if (exitos.length > 0) {
    toast(`✅ Compra realizada: ${exitos.join(', ')}`, 'success');
  }
  if (errores.length > 0) {
    errores.forEach(e => toast(`❌ ${e}`, 'error'));
  }

  btn.disabled = false;
  btn.textContent = 'Finalizar compra';
}

// ── VENTAS (cliente) ───────────────────────────────────────────
async function cargarVentas() {
  const tbody = document.getElementById('ventas-tbody');
  tbody.innerHTML = '<tr><td colspan="5" class="td-loading">Cargando...</td></tr>';
  try {
    const ventas = await apiFetch('/api/ventas');
    if (ventas.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="td-loading">No tenés compras todavía.</td></tr>';
      return;
    }
    tbody.innerHTML = ventas.map(v => `
      <tr>
        <td>#${v.id_venta}</td>
        <td>${new Date(v.fecha_venta).toLocaleDateString('es-AR', { day:'2-digit', month:'short', year:'numeric' })}</td>
        <td class="td-precio">$${Number(v.total).toLocaleString('es-AR')}</td>
        <td><span class="estado-badge estado-${v.estado}">${v.estado}</span></td>
        <td><button class="btn btn-ghost btn-sm" onclick="verDetalleVenta(${v.id_venta})">Ver detalle</button></td>
      </tr>
    `).join('');
  } catch (err) {
    toast(err.message, 'error');
    tbody.innerHTML = '<tr><td colspan="5" class="td-loading td-error">Error al cargar ventas.</td></tr>';
  }
}

// ── DETALLE VENTA ──────────────────────────────────────────────
async function verDetalleVenta(id) {
  const content = document.getElementById('detalle-venta-content');
  content.innerHTML = '<p style="color:var(--muted)">Cargando...</p>';
  abrirModal('modal-venta');
  try {
    const v = await apiFetch(`/api/ventas/${id}`);
    content.innerHTML = `
      <div class="detalle-meta">
        <div><span class="detalle-label">VENTA</span><br><strong>#${v.id_venta}</strong></div>
        <div><span class="detalle-label">FECHA</span><br><strong>${new Date(v.fecha_venta).toLocaleDateString('es-AR')}</strong></div>
        <div><span class="detalle-label">ESTADO</span><br><span class="estado-badge estado-${v.estado}">${v.estado}</span></div>
        <div><span class="detalle-label">TOTAL</span><br><strong class="detalle-total">$${Number(v.total).toLocaleString('es-AR')}</strong></div>
      </div>
      <div class="detalle-productos">
        <div class="detalle-label" style="margin-bottom:.6rem">PRODUCTOS</div>
        ${v.detalle.map(d => `
          <div class="detalle-row">
            <div>
              <div style="font-weight:500">${d.producto}</div>
              <div class="detalle-sub">x${d.cantidad} — $${Number(d.precio_unitario).toLocaleString('es-AR')} c/u</div>
            </div>
            <div class="detalle-subtotal">$${(d.cantidad * d.precio_unitario).toLocaleString('es-AR')}</div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<p style="color:var(--danger)">${err.message}</p>`;
  }
}

// ── ADMIN ──────────────────────────────────────────────────────
async function cargarAdmin() {
  await Promise.all([cargarAdminProductos(), cargarAdminVentas()]);
}

async function cargarAdminProductos() {
  const tbody = document.getElementById('admin-productos-tbody');
  tbody.innerHTML = '';
  try {
    const productos = await apiFetch('/api/productos');
    const sinStock  = productos.filter(p => p.stock === 0).length;
    document.getElementById('admin-stats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Total productos</div><div class="stat-value">${productos.length}</div></div>
      <div class="stat-card"><div class="stat-label">Sin stock</div><div class="stat-value" style="color:var(--danger)">${sinStock}</div></div>
    `;
    tbody.innerHTML = productos.map(p => `
      <tr>
        <td>${p.id_producto}</td>
        <td><strong>${p.nombre}</strong></td>
        <td class="td-precio">$${Number(p.precio).toLocaleString('es-AR')}</td>
        <td style="${p.stock < 5 ? 'color:var(--danger)' : ''}">${p.stock}</td>
        <td>${p.categoria || '—'}</td>
        <td class="td-actions">
          <button class="btn btn-ghost btn-sm" onclick="abrirModalProducto(${JSON.stringify(p).replace(/"/g, '&quot;')})">Editar</button>
          <button class="btn btn-danger btn-sm" onclick="eliminarProducto(${p.id_producto})">Eliminar</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function cargarAdminVentas() {
  const tbody = document.getElementById('admin-ventas-tbody');
  tbody.innerHTML = '';
  try {
    const ventas       = await apiFetch('/api/ventas');
    const totalIngresos = ventas.reduce((s, v) => s + Number(v.total), 0);
    const statsEl      = document.getElementById('admin-stats');
    statsEl.innerHTML += `
      <div class="stat-card"><div class="stat-label">Total ventas</div><div class="stat-value">${ventas.length}</div></div>
      <div class="stat-card"><div class="stat-label">Ingresos</div><div class="stat-value" style="color:var(--success)">$${totalIngresos.toLocaleString('es-AR')}</div></div>
    `;

    const ESTADOS = ['pendiente','pagado','enviado','entregado','cancelado'];

    tbody.innerHTML = ventas.map(v => `
      <tr>
        <td>#${v.id_venta}</td>
        <td>
          <strong>${v.nombre} ${v.apellido}</strong>
          <div class="td-sub">${v.email}</div>
        </td>
        <td>${new Date(v.fecha_venta).toLocaleDateString('es-AR')}</td>
        <td class="td-precio">$${Number(v.total).toLocaleString('es-AR')}</td>
        <td><span class="estado-badge estado-${v.estado}">${v.estado}</span></td>
        <td class="td-actions">
          <select class="select-estado" onchange="cambiarEstado(${v.id_venta}, this.value)">
            ${ESTADOS.map(e => `<option value="${e}" ${e === v.estado ? 'selected' : ''}>${e}</option>`).join('')}
          </select>
          <button class="btn btn-ghost btn-sm" onclick="verDetalleVenta(${v.id_venta})">Ver</button>
          <button class="btn btn-danger btn-sm" onclick="eliminarVenta(${v.id_venta})">✕</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ── CAMBIAR ESTADO VENTA ───────────────────────────────────────
async function cambiarEstado(id, estado) {
  try {
    const data = await apiFetch(`/api/ventas/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ estado }),
    });
    toast(data.mensaje, 'success');
    cargarAdminVentas();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function eliminarVenta(id) {
  if (!confirm(`¿Eliminar la venta #${id}?`)) return;
  try {
    const data = await apiFetch(`/api/ventas/${id}`, { method: 'DELETE' });
    toast(data.mensaje, 'success');
    cargarAdminVentas();
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ── MODAL PRODUCTO ─────────────────────────────────────────────
function abrirModalProducto(producto = null) {
  document.getElementById('modal-producto-title').textContent = producto ? 'Editar producto' : 'Nuevo producto';
  document.getElementById('producto-id').value      = producto?.id_producto || '';
  document.getElementById('prod-nombre').value      = producto?.nombre || '';
  document.getElementById('prod-precio').value      = producto?.precio || '';
  document.getElementById('prod-stock').value       = producto?.stock ?? '';
  document.getElementById('prod-descripcion').value = producto?.descripcion || '';
  document.getElementById('prod-imagen').value      = producto?.imagen_url || '';
  const selCat = document.getElementById('prod-categoria');
  selCat.value = producto?.id_categoria || '';
  abrirModal('modal-producto');
}

async function guardarProducto() {
  const id          = document.getElementById('producto-id').value;
  const nombre      = document.getElementById('prod-nombre').value.trim();
  const precio      = document.getElementById('prod-precio').value;
  const stock       = document.getElementById('prod-stock').value;
  const descripcion = document.getElementById('prod-descripcion').value.trim();
  const imagen_url  = document.getElementById('prod-imagen').value.trim();
  const id_categoria = document.getElementById('prod-categoria').value || null;

  if (!nombre || !precio) return toast('Nombre y precio son obligatorios', 'error');

  const body = { nombre, precio: Number(precio), stock: Number(stock || 0), descripcion, imagen_url, id_categoria };

  try {
    if (id) {
      await apiFetch(`/api/productos/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      toast('Producto actualizado', 'success');
    } else {
      await apiFetch('/api/productos', { method: 'POST', body: JSON.stringify(body) });
      toast('Producto creado', 'success');
    }
    cerrarModal('modal-producto');
    cargarProductos();
    cargarAdminProductos();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function eliminarProducto(id) {
  if (!confirm('¿Eliminar este producto?')) return;
  try {
    const data = await apiFetch(`/api/productos/${id}`, { method: 'DELETE' });
    toast(data.mensaje, 'success');
    cargarProductos();
    cargarAdminProductos();
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ── MODALES ────────────────────────────────────────────────────
function abrirModal(id) {
  if (id === 'modal-carrito') renderCarrito();
  document.getElementById(id).classList.add('open');
}
function cerrarModal(id) {
  document.getElementById(id).classList.remove('open');
}
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.classList.remove('open');
  });
});
