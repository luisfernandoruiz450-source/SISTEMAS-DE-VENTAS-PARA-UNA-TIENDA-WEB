const express = require('express');
const router = express.Router();
const { register, login } = require('../controllers/controllers');

// POST /api/auth/register - Registro de nuevo usuario
router.post('/register', register);

// POST /api/auth/login - Login, devuelve JWT
router.post('/login', login);

module.exports = router;
