CritiFilms

Proyecto seleccionado: CritiFilms (Plataforma social de reseñas, calificaciones, listas y comunidad de películas)

Integrantes:

* Pilar Fuenzalida
* Pablo Allendes
* Olexiy Karpichkov

Repositorio: https://github.com/Akanix43/desarrollo_web_udp.git

URL pública de la aplicación: http://54.86.217.12/

Elastic IP: 54.86.217.12

Datos del catálogo: http://54.86.217.12/datos/peliculas.json

Descripción del proyecto

CritiFilms es una plataforma social de reseñas de películas, inspirada en Letterboxd, desarrollada para el curso de Desarrollo Web (sección 01), de la carrera de Ingeniería en Informática y Telecomunicaciones de la Universidad Diego Portales.

En las etapas iniciales del proyecto (Tareas 1 y 2) se construyó la interfaz responsiva, el catálogo interactivo cargado de forma asíncrona desde un archivo JSON mediante fetch() y Alpine.js, y las vistas individuales de cada película con formularios reactivos en memoria.

En la entrega actual (Backend, Persistencia y Despliegue en la Nube), la aplicación incorpora una API RESTful desarrollada con Node.js y Express, autenticación real mediante JSON Web Tokens (JWT) y contraseñas encriptadas con bcrypt, persistencia en MongoDB, y despliegue en producción sobre una instancia Amazon EC2 (Ubuntu) gestionada con PM2 y servida a través de Nginx como reverse proxy. Los usuarios pueden registrarse, iniciar sesión, editar su perfil, publicar/editar/eliminar reseñas reales con calificaciones de 1 a 5 estrellas, dar like a reseñas de otros usuarios, crear listas personalizadas y seguir a otros miembros de la comunidad.

Arquitectura del sistema

El sistema sigue una arquitectura cliente-servidor en tres capas desplegada en una instancia Amazon EC2 (t3.micro, Ubuntu 26.04 LTS, instancia Tia Turbina, ID i-0bbdcda5a24c6a446) con Elastic IP 54.86.217.12:

1. Capa de presentación (Frontend estático y reactivo):
   * Archivos HTML5, CSS3 (diseno.css), Bootstrap 5.3.8, Bootstrap Icons 1.11.3, Alpine.js 3 y JavaScript modular (jscript/).
   * Servida directamente por Nginx desde /var/www/html en el puerto 80 (HTTP).
   * El catálogo base se carga desde datos/peliculas.json y los datos dinámicos (usuarios, reseñas, likes, listas y comunidad) se consumen mediante Fetch API hacia rutas relativas (/api/...).

2. Capa de proxy inverso (Nginx):
   * Escucha en el puerto 80 (abierto al público en el Security Group de AWS junto con los puertos 22 y 443).
   * Entrega los archivos estáticos del frontend cuando la solicitud no comienza con /api/.
   * Redirige todas las solicitudes que comienzan con /api/ hacia el backend interno en http://127.0.0.1:3000, evitando problemas de CORS y ocultando el puerto interno de Node.js al exterior.

3. Capa de lógica de negocio y persistencia (Backend Node.js + Express + MongoDB):
   * Servidor Node.js / Express (api/server.js) ejecutándose en el puerto interno 3000 bajo el gestor de procesos PM2 (proceso api-usuarios, con inicio automático habilitado mediante pm2-ubuntu.service).
   * Base de datos MongoDB (mongod) ejecutándose de forma local en 127.0.0.1:27017 (sin exposición directa a Internet), con inicio automático habilitado mediante systemd.

Estructura general de carpetas

desarrollo_web_udp/
├── index.html                  # Página de inicio: header, menú lateral, carrusel y catálogo destacado
├── diseno.css                  # Hoja de estilos principal del sitio
├── README.md                   # Documentación técnica, instrucciones de prueba y resultados
├── .gitignore                  # Exclusiones de Git (node_modules, .env, logs, etc.)
├── api/                        # Servidor backend Node.js / Express
│   ├── server.js               # Endpoints REST, middleware JWT, conexión a MongoDB y reglas de negocio
│   ├── package.json            # Dependencias (express, mongodb/mongoose, bcrypt, jsonwebtoken, dotenv, cors)
│   ├── package-lock.json       # Versiones exactas de dependencias
│   └── .env.example            # Plantilla de variables de entorno sin secretos
├── datos/
│   └── peliculas.json          # Datos base de las 12 películas del catálogo
├── imagenes/                   # Pósters de las películas en formato .webp
├── jscript/                    # Lógica de interacción en JavaScript
│   ├── script.js               # Menú lateral y funcionalidades generales
│   └── botonComentario.js      # Componente Alpine para reseñas, calificaciones y likes conectados a la API
├── principalHTML/              # Páginas principales de navegación
│   ├── catalogo.html           # Catálogo completo con búsqueda en vivo (Alpine + fetch)
│   ├── estadisticas.html       # Vista de estadísticas y métricas de la plataforma
│   └── perfil.html             # Perfil de usuario, autenticación, comunidad, seguidores y listas
└── peliculasHTML/              # Una página de detalle por película
    ├── cars.html
    ├── coraline.html
    ├── donde-estan-las-rubias.html
    ├── el-silencio-de-los-inocentes.html
    ├── interestellar.html
    ├── lalaland.html
    ├── los-increibles-2.html
    ├── proyecto-fin-del-mundo.html
    ├── resplandor-de-una-mente-sin-recuerdos.html
    ├── rocky.html
    ├── supercool.html
    └── yo-robot.html

Colecciones de MongoDB

La base de datos en MongoDB persiste la información de la plataforma en las siguientes colecciones principales:

1. usuarios (users):
   * Almacena los perfiles registrados en la plataforma.
   * Campos principales: _id, nombre / username, email (índice único), passwordHash (contraseña encriptada con bcrypt, nunca en texto plano), bio / descripción, avatar / preferencias, seguidores (arreglo de IDs de usuarios), siguiendo (arreglo de IDs de usuarios) y fechaCreacion.

2. resenas (reviews):
   * Almacena las críticas y calificaciones enviadas por los usuarios para cada película.
   * Campos principales: _id, peliculaId (identificador o slug de la película), usuarioId (referencia al autor), autorNombre, calificacion (entero de 1 a 5), comentario, likes (arreglo de IDs de usuarios que dieron like), fechaCreacion y fechaActualizacion.
   * Regla de integridad: índice único compuesto por (peliculaId, usuarioId) para impedir que un mismo usuario publique más de una reseña en la misma película.

3. listas (lists):
   * Almacena las listas personalizadas de películas creadas por cada usuario.
   * Campos principales: _id, usuarioId (propietario de la lista), nombre, descripcion, peliculas (arreglo de IDs de películas sin duplicados dentro de la misma lista), publica (booleano) y fechaCreacion.

Flujo de autenticación con JWT

1. Registro (POST /api/auth/registro o /api/register):
   * El cliente envía nombre, correo y contraseña.
   * El backend valida formato y campos obligatorios, verifica que el correo no exista en MongoDB, genera un hash seguro con bcrypt (salt rounds) y guarda el usuario.

2. Inicio de sesión (POST /api/auth/login o /api/login):
   * El cliente envía correo y contraseña.
   * El backend busca el usuario por correo y compara la contraseña recibida contra passwordHash usando bcrypt.compare().
   * Si las credenciales son válidas, firma un token JWT con jwt.sign({ id, email, nombre }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN }) y lo devuelve al frontend junto con los datos públicos del perfil.

3. Almacenamiento y envío en el cliente:
   * El navegador guarda el token recibido en localStorage.
   * En cada petición hacia rutas protegidas, el frontend adjunta la cabecera HTTP Authorization: Bearer <token>.

4. Verificación en el servidor (Middleware de autenticación):
   * Antes de ejecutar cualquier ruta protegida, el middleware extrae el token de la cabecera Authorization.
   * Si no existe cabecera o no tiene el formato Bearer <token>, responde inmediatamente con HTTP 401 Unauthorized.
   * Ejecuta jwt.verify(token, JWT_SECRET). Si el token está vencido (TokenExpiredError), alterado o firmado con otra clave (JsonWebTokenError), rechaza la solicitud con HTTP 401 o HTTP 403.
   * Si es válido, decodifica el payload (req.user) y verifica en los controladores que el usuario autenticado coincida con el propietario del recurso antes de permitir modificaciones o lecturas privadas.

Rutas públicas y rutas protegidas de la API

Rutas públicas (accesibles sin token JWT):

* GET /api/health — verificación del estado operativo de la API y conexión a base de datos.
* POST /api/auth/registro (y alias /api/register) — registro de una nueva cuenta de usuario.
* POST /api/auth/login (y alias /api/login) — autenticación de usuario y emisión de token JWT.
* GET /api/peliculas/:peliculaId/resenas — obtención de reseñas públicas y promedio de calificación de una película.
* GET /api/estadisticas — métricas generales de actividad y calificaciones de la plataforma.
* GET /api/comunidad/usuarios — listado y búsqueda pública de perfiles registrados en la comunidad.
* GET /api/comunidad/usuarios/:id — visualización del perfil público y reseñas de un usuario.

Rutas protegidas (requieren cabecera Authorization: Bearer <token> válida):

* GET /api/perfil/mio (y alias /api/me) — obtención de los datos completos y privados del usuario autenticado.
* PUT /api/perfil/mio — actualización de los datos del perfil del usuario autenticado (solo puede editar su propio perfil).
* POST /api/peliculas/:peliculaId/resenas — creación de una reseña (1 a 5 estrellas) vinculada al usuario autenticado (rechaza duplicados del mismo usuario en la misma película).
* PUT /api/resenas/:resenaId — edición de una reseña existente (verifica que req.user.id sea el autor de la reseña; de lo contrario responde HTTP 403 Forbidden).
* DELETE /api/resenas/:resenaId — eliminación de una reseña existente (solo permitida al autor; de lo contrario responde HTTP 403 Forbidden).
* POST /api/resenas/:resenaId/like — alternar (dar o quitar) like en una reseña como usuario autenticado.
* GET /api/listas/mias — obtención de las listas personales (incluidas las privadas) del usuario autenticado.
* POST /api/listas — creación de una nueva lista personalizada vinculada al usuario autenticado.
* POST /api/listas/:listaId/peliculas — agregar una película a una lista propia (impide duplicados en la misma lista y rechaza acceso si la lista pertenece a otro usuario).
* DELETE /api/listas/:listaId/peliculas/:peliculaId — quitar una película de una lista propia (solo propietario).
* DELETE /api/listas/:listaId — eliminar una lista propia (solo propietario).
* POST /api/comunidad/seguir/:usuarioId — seguir o dejar de seguir a otro usuario registrado.

Variables de entorno necesarias

El backend lee su configuración desde el archivo api/.env (excluido del control de versiones mediante .gitignore; se incluye api/.env.example como plantilla). No se incluyen valores secretos en el repositorio:

* PORT: Puerto interno donde escucha el servidor Express (valor configurado: 3000).
* MONGO_URI: Cadena de conexión hacia la instancia local de MongoDB (ejemplo estructural: mongodb://127.0.0.1:27017/critifilms).
* JWT_SECRET: Clave secreta utilizada por jsonwebtoken para firmar y verificar los tokens de sesión (cadena aleatoria de alta entropía almacenada únicamente en el servidor).
* JWT_EXPIRES_IN: Tiempo de vigencia de cada token JWT emitido (por ejemplo: 24h o 7d).
* NODE_ENV: Entorno de ejecución de la aplicación (production en el servidor EC2).

Gestión de la API con PM2

En la instancia EC2, la API se ejecuta bajo PM2 con el nombre de proceso api-usuarios desde la ruta /var/www/html/api:

* Iniciar la API (si no está registrada en PM2):
  cd /var/www/html/api
  pm2 start server.js --name api-usuarios
  pm2 save

* Detener la API:
  pm2 stop api-usuarios

* Reiniciar la API (por ejemplo, tras cambios en código o variables de entorno):
  pm2 restart api-usuarios

* Verificar estado, uso de memoria y registros en tiempo real:
  pm2 status
  pm2 logs api-usuarios --lines 50

Ejecución en entorno local (Desarrollo)

1. Clonar el repositorio:
   git clone https://github.com/Akanix43/desarrollo_web_udp.git
   cd desarrollo_web_udp

2. Configurar variables de entorno:
   Copiar api/.env.example hacia api/.env y completar PORT, MONGO_URI, JWT_SECRET y JWT_EXPIRES_IN.

3. Instalar dependencias e iniciar el servidor backend:
   cd api
   npm install
   node server.js

4. Servir la carpeta raíz del proyecto con Nginx o un servidor HTTP local configurado para redirigir las rutas /api/ hacia http://127.0.0.1:3000.

Instrucciones para comprobar los 6 escenarios requeridos

Puede realizar estas verificaciones directamente sobre la URL pública http://54.86.217.12/ desde el navegador o mediante peticiones HTTP con curl / Postman / DevTools.

1. Comprobar que el registro y el inicio de sesión funcionan con datos válidos e inválidos:
   * Caso válido: Abrir http://54.86.217.12/principalHTML/perfil.html, completar el formulario de registro con nombre, correo único y contraseña válida, y confirmar la creación de cuenta. Luego iniciar sesión con esas credenciales y verificar que se recibe el token JWT y se carga el perfil.
   * Caso inválido: Intentar registrar el mismo correo nuevamente (debe rechazar con error de correo duplicado), enviar campos vacíos o contraseña corta (debe responder HTTP 400 Bad Request), e intentar iniciar sesión con contraseña incorrecta o correo inexistente (debe responder HTTP 401 Unauthorized sin emitir token).

2. Comprobar que todas las rutas internas rechazan solicitudes sin un JWT válido:
   * Ejecutar en terminal una petición sin cabecera Authorization hacia rutas protegidas:
     curl -i http://54.86.217.12/api/perfil/mio
     curl -i -X POST http://54.86.217.12/api/listas -H "Content-Type: application/json" -d '{"nombre":"Test"}'
   * Resultado esperado: El servidor rechaza ambas solicitudes con estado HTTP 401 Unauthorized y mensaje indicando que falta el token de autenticación.

3. Comprobar que un token vencido o inválido no permite acceder:
   * Enviar una solicitud con un token alterado o malformado:
     curl -i http://54.86.217.12/api/perfil/mio -H "Authorization: Bearer token_falso_o_alterado_123"
   * Del mismo modo, al utilizar un token cuya fecha de expiración (exp) ya venció, jwt.verify() falla y el backend responde con HTTP 401 Unauthorized / HTTP 403 Forbidden impidiendo el acceso al recurso.

4. Comprobar que un usuario no puede acceder a datos privados de otro usuario:
   * Iniciar sesión con un Usuario A (obteniendo Token A) y crear una lista privada o una reseña propia.
   * Iniciar sesión con un Usuario B (obteniendo Token B) e intentar consultar las listas privadas del Usuario A o enviar una petición PUT/DELETE hacia una reseña o lista perteneciente al Usuario A usando Token B.
   * Resultado esperado: La API filtra las consultas privadas por req.user.id y rechaza con HTTP 403 Forbidden cualquier intento de leer, editar o eliminar recursos privados de otro propietario.

5. Comprobar que los datos persisten después de reiniciar la API:
   * Con una sesión iniciada en http://54.86.217.12/, crear un usuario, publicar una reseña con calificación y crear una lista con películas.
   * En el servidor EC2, reiniciar el proceso de la API ejecutando:
     pm2 restart api-usuarios
   * Recargar el navegador en http://54.86.217.12/ y verificar que el usuario puede volver a iniciar sesión y que todas las reseñas, calificaciones, likes y listas siguen intactos porque se almacenan en MongoDB.

6. Comprobar que el frontend publicado se comunica con la API mediante Nginx:
   * Abrir http://54.86.217.12/ en el navegador (puerto 80 estándar, sin especificar :3000) y abrir las herramientas de desarrollador (pestaña Network / Red).
   * Navegar por una ficha de película o iniciar sesión en principalHTML/perfil.html.
   * Verificar que todas las peticiones se realizan hacia http://54.86.217.12/api/... y reciben respuestas HTTP 200/201 desde Nginx actuando como reverse proxy hacia el backend interno.

Resultados de las pruebas realizadas

1. Registro e inicio de sesión con datos válidos e inválidos:
   * Resultado: Aprobado. Con datos válidos se crea el usuario con contraseña encriptada en MongoDB y se emite el token JWT; con correos duplicados, campos incompletos o contraseñas incorrectas, la API responde con códigos HTTP 400/401 y mensajes descriptivos en la interfaz.

2. Rechazo de solicitudes sin JWT en rutas protegidas:
   * Resultado: Aprobado. Todas las rutas protegidas (/api/perfil/mio, /api/listas, creación/edición/borrado de reseñas, likes y seguimientos) bloquean cualquier petición sin cabecera Authorization: Bearer <token> devolviendo HTTP 401 Unauthorized.

3. Rechazo de tokens vencidos o inválidos:
   * Resultado: Aprobado. Al modificar caracteres del token almacenado o utilizar un token expirado, el middleware de verificación JWT rechaza la petición (HTTP 401/403) y fuerza al cliente a autenticarse nuevamente.

4. Aislamiento de datos privados entre usuarios:
   * Resultado: Aprobado. Cada usuario autenticado solo visualiza sus propias listas privadas en /api/listas/mias y el backend bloquea con HTTP 403 Forbidden cualquier intento de modificar o eliminar listas o reseñas creadas por otro usuario.

5. Persistencia tras reinicio de la API e instancia EC2:
   * Resultado: Aprobado. Tras ejecutar pm2 restart api-usuarios y también tras reiniciar completamente la instancia EC2 Tia Turbina (i-0bbdcda5a24c6a446), Nginx, MongoDB y PM2 levantaron automáticamente y todos los usuarios, reseñas, likes y listas permanecieron almacenados sin pérdida de datos.

6. Comunicación frontend ↔ API a través de Nginx:
   * Resultado: Aprobado. El sitio publicado en http://54.86.217.12/ opera íntegramente sobre el puerto 80; Nginx sirve los recursos estáticos y enruta /api/ hacia http://127.0.0.1:3000 sin exponer el puerto 3000 ni el puerto 27017 de MongoDB al exterior.