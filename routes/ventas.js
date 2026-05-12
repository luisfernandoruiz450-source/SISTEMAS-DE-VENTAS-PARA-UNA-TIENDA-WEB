const express = require('express');
const router = express.Router();
const { verificarToken, soloAdmin } = require('../middleware/auth');
const {
  createVenta,
  getVentas,
  getVentaById,
  updateVentaEstado,
  deleteVenta,
} = require('../controllers/controllers');

// POST /api/ventas - Crear venta con SP + transaccion (requiere JWT)
router.post('/', verificarToken, createVenta);

// GET /api/ventas - Listar ventas (admin ve todas, cliente solo las suyas)
router.get('/', verificarToken, getVentas);

// GET /api/ventas/:id - Detalle de venta
router.get('/:id', verificarToken, getVentaById);

// PUT /api/ventas/:id - Cambiar estado (solo admin; si cancela, trigger restaura stock)
router.put('/:id', verificarToken, soloAdmin, updateVentaEstado);

// DELETE /api/ventas/:id - Eliminar (solo admin)
router.delete('/:id', verificarToken, soloAdmin, deleteVenta);

module.exports = router;
