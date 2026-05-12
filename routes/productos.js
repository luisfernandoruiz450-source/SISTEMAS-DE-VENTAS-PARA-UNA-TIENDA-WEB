const express = require('express');
const router = express.Router();
const { verificarToken, soloAdmin } = require('../middleware/auth');
const {
  getProductos,
  getProductoById,
  createProducto,
  updateProducto,
  deleteProducto,
} = require('../controllers/controllers');

// GET /api/productos - Listar todos (publico, no requiere JWT)
router.get('/', getProductos);

// GET /api/productos/:id - Obtener uno por ID (publico)
router.get('/:id', getProductoById);

// POST /api/productos - Crear (solo admin)
router.post('/', verificarToken, soloAdmin, createProducto);

// PUT /api/productos/:id - Actualizar (solo admin)
router.put('/:id', verificarToken, soloAdmin, updateProducto);

// DELETE /api/productos/:id - Eliminar (solo admin)
router.delete('/:id', verificarToken, soloAdmin, deleteProducto);

module.exports = router;
