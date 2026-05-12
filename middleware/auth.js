const jwt = require('jsonwebtoken');
require('dotenv').config();

/**
 * Middleware de autenticacion JWT.
 * Verifica el token enviado en el header Authorization: Bearer <token>.
 * Si el token es valido, agrega el payload decodificado en req.usuario.
 */
function verificarToken(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret-cambiar-en-produccion');
    req.usuario = decoded; // { id, email, rol }
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Token invalido o expirado' });
  }
}

/**
 * Middleware adicional: solo permite acceso a admins.
 * Debe usarse DESPUES de verificarToken.
 */
function soloAdmin(req, res, next) {
  if (req.usuario.rol !== 'admin') {
    return res.status(403).json({ error: 'Acceso restringido a administradores' });
  }
  next();
}

module.exports = { verificarToken, soloAdmin };
