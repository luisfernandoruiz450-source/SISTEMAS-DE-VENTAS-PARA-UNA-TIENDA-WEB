const db = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// ============================================================
// AUTH
// ============================================================

/**
 * POST /api/auth/register
 * Registra un nuevo usuario hasheando la password con bcrypt.
 */
async function register(req, res) {
  const { nombre, apellido, email, password, direccion, telefono, rol } = req.body;

  if (!nombre || !apellido || !email || !password) {
    return res.status(400).json({ error: 'Nombre, apellido, email y password son obligatorios' });
  }

  try {
    const [existe] = await db.query('SELECT id_usuario FROM Usuarios WHERE email = ?', [email]);
    if (existe.length > 0) {
      return res.status(409).json({ error: 'El email ya esta registrado' });
    }

    const hash = await bcrypt.hash(password, 10);
    const rolFinal = 'cliente'; // El rol admin solo puede asignarse desde la DB directamente

    const [result] = await db.query(
      'INSERT INTO Usuarios (nombre, apellido, email, password, direccion, telefono, rol) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nombre, apellido, email, hash, direccion || null, telefono || null, rolFinal]
    );

    res.status(201).json({ mensaje: 'Usuario registrado correctamente', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

/**
 * POST /api/auth/login
 * Verifica credenciales y devuelve un JWT si son correctas.
 */
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email y password son obligatorios' });
  }

  try {
    const [rows] = await db.query('SELECT * FROM Usuarios WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const usuario = rows[0];
    const passwordValida = await bcrypt.compare(password, usuario.password);

    if (!passwordValida) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const token = jwt.sign(
      { id: usuario.id_usuario, email: usuario.email, rol: usuario.rol },
      process.env.JWT_SECRET || 'dev-secret-cambiar-en-produccion',
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({
      token,
      usuario: {
        id: usuario.id_usuario,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        email: usuario.email,
        rol: usuario.rol,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

// ============================================================
// PRODUCTOS
// ============================================================

/** GET /api/productos - Listar todos los productos con su categoria */
async function getProductos(req, res) {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.nombre AS categoria
      FROM Productos p
      LEFT JOIN Categorias c ON p.id_categoria = c.id_categoria
      ORDER BY p.fecha_agregado DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener productos' });
  }
}

/** GET /api/productos/:id - Obtener un producto por ID */
async function getProductoById(req, res) {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.nombre AS categoria
      FROM Productos p
      LEFT JOIN Categorias c ON p.id_categoria = c.id_categoria
      WHERE p.id_producto = ?
    `, [req.params.id]);

    if (rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener el producto' });
  }
}

/** POST /api/productos - Crear un producto (solo admin) */
async function createProducto(req, res) {
  const { nombre, descripcion, precio, stock, imagen_url, id_categoria } = req.body;

  if (!nombre || precio == null) {
    return res.status(400).json({ error: 'Nombre y precio son obligatorios' });
  }

  try {
    const [result] = await db.query(
      'INSERT INTO Productos (nombre, descripcion, precio, stock, imagen_url, id_categoria) VALUES (?, ?, ?, ?, ?, ?)',
      [nombre, descripcion || null, precio, stock || 0, imagen_url || null, id_categoria || null]
    );
    res.status(201).json({ mensaje: 'Producto creado', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al crear el producto' });
  }
}

/** PUT /api/productos/:id - Actualizar un producto (solo admin) */
async function updateProducto(req, res) {
  const { nombre, descripcion, precio, stock, imagen_url, id_categoria } = req.body;

  if (!nombre || precio == null || isNaN(Number(precio)) || Number(precio) < 0) {
    return res.status(400).json({ error: 'Nombre y un precio valido son obligatorios' });
  }
  if (stock != null && (isNaN(Number(stock)) || Number(stock) < 0)) {
    return res.status(400).json({ error: 'El stock no puede ser negativo' });
  }

  try {
    const [result] = await db.query(
      'UPDATE Productos SET nombre=?, descripcion=?, precio=?, stock=?, imagen_url=?, id_categoria=? WHERE id_producto=?',
      [nombre, descripcion || null, precio, stock ?? 0, imagen_url || null, id_categoria || null, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json({ mensaje: 'Producto actualizado' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al actualizar el producto' });
  }
}

/** DELETE /api/productos/:id - Eliminar un producto (solo admin) */
async function deleteProducto(req, res) {
  try {
    const [result] = await db.query('DELETE FROM Productos WHERE id_producto = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json({ mensaje: 'Producto eliminado' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al eliminar el producto' });
  }
}

// ============================================================
// VENTAS - Con TRANSACCION y STORED PROCEDURE
// ============================================================

/**
 * POST /api/ventas
 * Registra una venta usando el stored procedure registrar_venta.
 * Usa una transaccion con BEGIN/COMMIT/ROLLBACK para garantizar
 * la consistencia: si algo falla, no queda nada a medias.
 */
async function createVenta(req, res) {
  const { id_producto, cantidad } = req.body;
  const id_usuario = req.usuario.id;

  if (!id_producto || !cantidad || cantidad < 1) {
    return res.status(400).json({ error: 'id_producto y cantidad son obligatorios' });
  }

  // Obtenemos una conexion dedicada para la transaccion
  const conn = await db.getConnection();

  try {
    // INICIO DE TRANSACCION
    await conn.beginTransaction();

    // Llamada al Stored Procedure
    // El SP verifica stock, inserta en Ventas y Detalle_Ventas, y descuenta stock
    await conn.query('CALL registrar_venta(?, ?, ?, @id_venta, @mensaje)', [
      id_usuario,
      id_producto,
      cantidad,
    ]);

    const [[result]] = await conn.query('SELECT @id_venta AS id_venta, @mensaje AS mensaje');

    // COMMIT: todo salio bien
    await conn.commit();

    res.status(201).json({
      mensaje: result.mensaje,
      id_venta: result.id_venta,
    });
  } catch (err) {
    // ROLLBACK: algo fallo, se deshacen todos los cambios
    await conn.rollback();
    console.error(err);
    const mensaje = err.sqlMessage || err.message || 'Error al registrar la venta';
    res.status(400).json({ error: mensaje });
  } finally {
    conn.release();
  }
}

/** GET /api/ventas - Listar ventas (admin ve todo, cliente solo las suyas) */
async function getVentas(req, res) {
  try {
    let query = `
      SELECT v.*, u.nombre, u.apellido, u.email
      FROM Ventas v
      JOIN Usuarios u ON v.id_usuario = u.id_usuario
    `;
    const params = [];

    if (req.usuario.rol !== 'admin') {
      query += ' WHERE v.id_usuario = ?';
      params.push(req.usuario.id);
    }

    query += ' ORDER BY v.fecha_venta DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener ventas' });
  }
}

/** GET /api/ventas/:id - Detalle de una venta */
async function getVentaById(req, res) {
  try {
    const [venta] = await db.query(
      'SELECT * FROM Ventas WHERE id_venta = ?',
      [req.params.id]
    );
    if (venta.length === 0) return res.status(404).json({ error: 'Venta no encontrada' });

    // Un cliente solo puede ver sus propias ventas
    if (req.usuario.rol !== 'admin' && venta[0].id_usuario !== req.usuario.id) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    const [detalle] = await db.query(`
      SELECT dv.*, p.nombre AS producto, p.imagen_url
      FROM Detalle_Ventas dv
      JOIN Productos p ON dv.id_producto = p.id_producto
      WHERE dv.id_venta = ?
    `, [req.params.id]);

    res.json({ ...venta[0], detalle });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener la venta' });
  }
}

/**
 * PUT /api/ventas/:id - Actualizar estado de la venta (solo admin).
 * Si el estado pasa a 'cancelado', el TRIGGER devuelve el stock automaticamente.
 */
async function updateVentaEstado(req, res) {
  const { estado } = req.body;
  const estadosValidos = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado'];

  if (!estadosValidos.includes(estado)) {
    return res.status(400).json({ error: 'Estado invalido' });
  }

  try {
    const [result] = await db.query(
      'UPDATE Ventas SET estado = ? WHERE id_venta = ?',
      [estado, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Venta no encontrada' });

    const msg = estado === 'cancelado'
      ? 'Venta cancelada. El stock fue restaurado automaticamente por el trigger.'
      : 'Estado actualizado correctamente';

    res.json({ mensaje: msg });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al actualizar la venta' });
  }
}

/** DELETE /api/ventas/:id - Eliminar venta (solo admin) */
async function deleteVenta(req, res) {
  const conn = await db.getConnection();
  try {
    const [venta] = await conn.query('SELECT estado FROM Ventas WHERE id_venta = ?', [req.params.id]);
    if (venta.length === 0) return res.status(404).json({ error: 'Venta no encontrada' });

    await conn.beginTransaction();

    // Si la venta no estaba cancelada, restaurar el stock antes de borrar.
    // El trigger solo actua en UPDATE a 'cancelado', no en DELETE.
    if (venta[0].estado !== 'cancelado') {
      await conn.query(`
        UPDATE Productos p
        JOIN Detalle_Ventas dv ON p.id_producto = dv.id_producto
        SET p.stock = p.stock + dv.cantidad
        WHERE dv.id_venta = ?
      `, [req.params.id]);
    }

    await conn.query('DELETE FROM Ventas WHERE id_venta = ?', [req.params.id]);
    await conn.commit();

    res.json({ mensaje: 'Venta eliminada y stock restaurado correctamente' });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Error al eliminar la venta' });
  } finally {
    conn.release();
  }
}

// ============================================================
// CATEGORIAS
// ============================================================

async function getCategorias(req, res) {
  try {
    const [rows] = await db.query('SELECT * FROM Categorias ORDER BY nombre');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener categorias' });
  }
}

module.exports = {
  register, login,
  getProductos, getProductoById, createProducto, updateProducto, deleteProducto,
  createVenta, getVentas, getVentaById, updateVentaEstado, deleteVenta,
  getCategorias,
};
