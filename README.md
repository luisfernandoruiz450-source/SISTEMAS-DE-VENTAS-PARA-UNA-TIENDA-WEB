# TiendaWeb — Sistema de Ventas

TP3 · Programación III 
Stack: Node.js + Express + MySQL (phpMyAdmin) + JWT
Alumno: Luis Fernando Ruiz

---

## Descripción

Aplicación web full-stack de ventas de una tienda. Permite a los clientes ver el catálogo de productos y realizar compras, y a los administradores gestionar productos, ver todas las ventas y cambiar sus estados.

---

## Instalación y puesta en marcha

### 1. Clonar el repositorio

```bash
git clone <Link del repositorio si pudiera crear uno>
cd tp3-app
```

### 2. Instalar dependencias

```bash
npm install
```

Esto instala: `express`, `mysql2`, `jsonwebtoken`, `bcryptjs`, `dotenv`, `cors`.

### 3. Configurar la base de datos

1. Abrí **phpMyAdmin** en `http://localhost/phpmyadmin`
2. Creá una base de datos nueva o importá el archivo `database.sql` directamente desde la pestaña **Importar**
3. El script crea todas las tablas, el stored procedure, el trigger y datos de ejemplo

### 4. Configurar variables de entorno

```bash
cp .env.example .env
```

Editá el archivo `.env`:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=          # tu password de MySQL/phpMyAdmin
DB_NAME=tienda_web
DB_PORT=3306

JWT_SECRET=una_clave_larga_y_secreta_aqui
JWT_EXPIRES_IN=24h

PORT=3000
```

> ⚠️ **El archivo `.env` NO debe subirse al repositorio** (ya está en `.gitignore`)

### 5. Iniciar el servidor

```bash
npm start
# o  
npm run dev
```

Abrí el navegador en: **http://localhost:3000**

### 6. info para el usuario

Registrate desde el frontend. Para crear un admin, seleccioná "Administrador" en el panel de
control de phpmyadmin y al usuario cambias a admin
Desde admin para agregar una imagen al protucto podes poner una url o desde la carpeta del proyecto /assets/fotodelproducto.jpg para q salga. Hay una iimagenes de ejemplo

---

## Estructura del proyecto

```
tp3-app/
├── server.js              # Punto de entrada del servidor
├── .env                   # Variables de entorno (NO subir a git)
├── .env.example           # Plantilla de variables
├── .gitignore
├── package.json
├── database.sql           # Script SQL completo
├── db/
│   └── index.js           # Pool de conexión a MySQL
├── controllers/
│   └── controllers.js     # Lógica de negocio (auth, productos, ventas)
├── routes/
│   ├── auth.js            # POST /api/auth/register y /login
│   ├── productos.js       # CRUD de productos
│   ├── ventas.js          # Ventas con SP + transacción
│   └── categorias.js      # GET de categorías
├── middleware/
│   └── auth.js            # Verificación JWT + middleware soloAdmin
└── public/
    ├── assets/  
    │    ├── auriculares.jpg
    │    ├── lampara.jpg
    │    ├── mochila.jpg
    │    ├── remera.jpg
    │    ├── smartwatch.jpg 
    │    └── zapatillas.jpg
    ├── index.html          # SPA: login, registro, catálogo, ventas, admin
    ├── style.css           # Estilos
    └── app.js             # Lógica frontend (fetch + JWT en localStorage)
```

---

## Endpoints de la API

| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| POST | /api/auth/register | Registro de usuario | No |
| POST | /api/auth/login | Login, devuelve JWT | No |
| GET | /api/productos | Listar productos | JWT |
| GET | /api/productos/:id | Obtener un producto | JWT |
| POST | /api/productos | Crear producto | JWT + Admin |
| PUT | /api/productos/:id | Actualizar producto | JWT + Admin |
| DELETE | /api/productos/:id | Eliminar producto | JWT + Admin |
| POST | /api/ventas | Crear venta (usa SP + transacción) | JWT |
| GET | /api/ventas | Listar ventas | JWT |
| GET | /api/ventas/:id | Detalle de venta | JWT |
| PUT | /api/ventas/:id | Cambiar estado (activa trigger si es 'cancelado') | JWT + Admin |
| DELETE | /api/ventas/:id | Eliminar venta | JWT + Admin |
| GET | /api/categorias | Listar categorías | JWT |

---

## Procedimiento Almacenado

**`registrar_venta(p_id_usuario, p_id_producto, p_cantidad, OUT p_id_venta, OUT p_mensaje)`**

Verifica que haya stock suficiente para el producto solicitado. Si hay stock, crea el registro en `Ventas`, inserta el `Detalle_Ventas` con el precio del momento, y descuenta el stock de `Productos`. Si no hay stock o el producto no existe, lanza un error con `SIGNAL SQLSTATE '45000'`, que es capturado por el ROLLBACK en Node.js.

Se llama desde `POST /api/ventas` dentro de una transacción.

---

## Trigger

**`trg_restaurar_stock_al_cancelar`** — AFTER UPDATE ON `Ventas`

Cuando el estado de una venta cambia a `'cancelado'`, el trigger se dispara automáticamente y suma de vuelta la cantidad de cada producto de esa venta al stock en la tabla `Productos`. Esto garantiza que el stock siempre sea consistente sin necesidad de que Node.js lo haga manualmente.

---

## Transacción con ROLLBACK

En `POST /api/ventas`, el servidor obtiene una conexión dedicada del pool y ejecuta:

```
BEGIN  →  CALL registrar_venta(...)  →  COMMIT
                  ↓ (si falla)
               ROLLBACK
```

Si el stored procedure lanza un error (por ejemplo, stock insuficiente), el catch captura la excepción, ejecuta `ROLLBACK` y devuelve un HTTP 400 con el mensaje de error. De esta forma, si algo falla a mitad de la operación, no quedan datos inconsistentes en la base de datos.

---

## Preguntas Conceptuales

**1. ¿Qué es un servidor web y cómo funciona el ciclo request-response?**  
Un servidor web es un programa que escucha peticiones HTTP en un puerto (ej. 3000). Cuando un cliente (navegador) hace una request, el servidor la procesa (busca en la BD, ejecuta lógica) y devuelve una response con un código de estado (200, 404, etc.) y datos (HTML, JSON). El ciclo es: cliente envía request → servidor recibe, procesa y consulta lo que necesita → servidor devuelve response → cliente recibe y muestra los datos.

**2. ¿Qué es Express y por qué lo usamos en lugar de solo Node.js?**  
Express es un framework minimalista que corre sobre Node.js y simplifica la creación de servidores HTTP. Con Node puro hay que parsear URLs, métodos y bodies manualmente; Express lo abstrae con `app.get()`, `app.post()`, middlewares y el sistema de rutas. Nos ahorra mucho código repetitivo y hace el proyecto más organizado y mantenible.

**3. ¿Qué es un JWT y cómo se diferencia de guardar la sesión en el servidor?**  
Un JWT (JSON Web Token) es un token firmado que contiene información del usuario (id, email, rol). El servidor lo genera al hacer login y lo envía al cliente, que lo guarda en localStorage. En cada request protegida, el cliente lo manda en el header y el servidor solo verifica la firma, sin consultar ninguna base de datos. A diferencia de las sesiones tradicionales (que se guardan en el servidor y requieren una BD o memoria compartida), el JWT es stateless: el servidor no guarda nada, lo que facilita escalar la aplicación.

**4. ¿Qué ventaja tiene usar un procedimiento almacenado en lugar de escribir ese SQL desde Node.js?**  
El stored procedure encapsula lógica compleja directamente en la base de datos. Ventajas: se ejecuta más cerca de los datos (menos viajes de red), se puede reusar desde distintas partes de la app o incluso desde otros lenguajes, y centraliza las reglas de negocio (como verificar stock) en un solo lugar. Si la lógica cambia, se modifica el SP sin tocar el código de Node.

**5. ¿Por qué es importante usar transacciones? Ejemplo de ROLLBACK.**  
Una transacción garantiza que un conjunto de operaciones se ejecute como una unidad atómica: o todo tiene éxito o nada se aplica. Ejemplo: al registrar una venta, se inserta en `Ventas`, luego en `Detalle_Ventas`, luego se descuenta el stock. Si el servidor se cae después del INSERT en `Ventas` pero antes de descontar el stock, quedaría una venta sin detalle y el stock incorrecto. Con `ROLLBACK`, si cualquier paso falla, todas las operaciones anteriores de esa transacción se deshacen, manteniendo la integridad de los datos.

**6. ¿Qué es un trigger? Describe el que implementaste.**  
Un trigger es código SQL que la base de datos ejecuta automáticamente cuando ocurre un evento (INSERT, UPDATE, DELETE) en una tabla. No lo llamamos nosotros; la BD lo dispara sola. El trigger implementado (`trg_restaurar_stock_al_cancelar`) se activa con un AFTER UPDATE en la tabla `Ventas`: cuando el estado de una venta cambia a `'cancelado'`, hace un JOIN con `Detalle_Ventas` y suma las cantidades correspondientes de vuelta al stock de cada producto en `Productos`. Así el stock se restaura automáticamente sin código extra en Node.js.
