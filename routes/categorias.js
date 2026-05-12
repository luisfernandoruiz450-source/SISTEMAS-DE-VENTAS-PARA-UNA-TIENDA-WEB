const express = require('express');
const router = express.Router();
const { verificarToken } = require('../middleware/auth');
const { getCategorias } = require('../controllers/controllers');

// GET /api/categorias - Listar categorias (requiere JWT)
router.get('/', verificarToken, getCategorias);

module.exports = router;
