CritiFilms

Integrantes:

* Pilar Fuenzalida
* Pablo Allendes
* Olexiy Karpichkov

Repositorio: https://github.com/Akanix43/desarrollo_web_udp.git

Dirección pública de despliegue (IP elástica): http://54.86.217.12/

Datos del catálogo: http://54.86.217.12/datos/peliculas.json

Descripción del proyecto

CritiFilms es una plataforma social de reseñas de películas, inspirada en Letterboxd, desarrollada para el curso de Desarrollo Web (sección 01), de la carrera de Ingeniería en Informática y Telecomunicaciones de la Universidad Diego Portales.

En las etapas iniciales del proyecto (Tareas 1 y 2) se construyó la interfaz responsiva, el catálogo interactivo cargado de forma asíncrona desde un archivo JSON mediante fetch() y Alpine.js, y las vistas individuales de cada película con formularios reactivos en memoria.

En la entrega actual (Backend, Persistencia y Despliegue en la Nube), la aplicación incorpora una API RESTful desarrollada con Node.js y Express, autenticación real mediante JSON Web Tokens (JWT) y contraseñas encriptadas con bcrypt, persistencia en MongoDB, y despliegue en producción sobre una instancia Amazon EC2 (Ubuntu) gestionada con PM2 y servida a través de Nginx como reverse proxy. Ahora los usuarios pueden registrarse, iniciar sesión, editar su perfil, publicar/editar/eliminar reseñas reales con calificaciones de 1 a 5 estrellas, dar like a reseñas de otros usuarios, crear listas personalizadas y seguir a otros miembros de la comunidad.

Tecnologías utilizadas

Frontend

* HTML5 y CSS3 (diseno.css y estilos adaptables).
* JavaScript (vanilla y Alpine.js):
  * Alpine.js (vía CDN https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js, cargado con defer) para estado reactivo (x-data), enlace bidireccional de formularios (x-model), renderizado condicional (x-show), iteración dinámica (x-for con :key) y envío asíncrono de formularios (@submit.prevent).
  * Fetch API para comunicación con la API REST (/api/...) enviando el token JWT en la cabecera Authorization: Bearer <token>.
* Bootstrap 5.3.8 — grid responsivo, carrusel, modales, dropdowns y cards.
* Bootstrap Icons 1.11.3
* Google Fonts — familia Urbanist.

Backend y Base de Datos

* Node.js y Express (api/server.js) — servidor de la API RESTful con validación de datos, control de autorización por usuario y manejo de errores.
* MongoDB (mongod) — base de datos documental ejecutándose de forma local en el servidor (127.0.0.1:27017, sin exposición directa a Internet) para persistir usuarios, reseñas, calificaciones, likes, seguidores y listas.
* JWT (jsonwebtoken) y bcrypt — autenticación basada en tokens y hash seguro de contraseñas.

Infraestructura y Despliegue

* Amazon EC2 (t3.micro, Ubuntu) — instancia Tia Turbina (i-0bbdcda5a24c6a446) con IP elástica 54.86.217.12 y Security Group con puertos 22 (SSH), 80 (HTTP) y 443 (HTTPS) habilitados.
* Nginx — servidor web en el puerto 80 que sirve los archivos estáticos desde /var/www/html y actúa como reverse proxy redirigiendo las peticiones /api/ hacia el backend interno en http://127.0.0.1:3000.
* PM2 — gestor de procesos en producción ejecutando api-usuarios en segundo plano con arranque automático configurado mediante systemd (pm2-ubuntu.service).

Estructura general de carpetas

desarrollo_web_udp/
├── index.html                  # Página de inicio: header, menú lateral, carrusel y catálogo destacado
├── diseno.css                  # Hoja de estilos principal del sitio
├── README.md                   # Documentación del proyecto y guía de pruebas
├── .gitignore                  # Exclusiones de Git (node_modules, .env, etc.)
├── api/                        # Servidor backend Node.js / Express
│   ├── server.js               # Endpoints REST, autenticación JWT, conexión a MongoDB y reglas de negocio
│   ├── package.json            # Dependencias y scripts del backend
│   ├── package-lock.json       # Versiones exactas de dependencias
│   └── .env.example            # Plantilla de variables de entorno (PORT, MONGO_URI, JWT_SECRET)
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

Funcionalidades principales

* Encabezado responsivo y navegación: logo con animación, acceso rápido a Inicio, Catálogo, Estadísticas y Perfil/Comunidad, más menú lateral desplegable.
* Autenticación y gestión de perfil (principalHTML/perfil.html): registro de nuevos usuarios e inicio de sesión con validación de credenciales y generación de token JWT; edición de datos del perfil del usuario autenticado.
* Catálogo interactivo (principalHTML/catalogo.html): carga asíncrona de datos/peliculas.json mediante fetch() y filtrado instantáneo en memoria con Alpine.js (x-model y x-for), sin distinguir mayúsculas ni minúsculas.
* Reseñas, calificaciones y likes (peliculasHTML/*.html):
  * Lectura pública de reseñas y promedio de calificación sin necesidad de iniciar sesión.
  * Creación, edición y eliminación de reseñas (calificación de 1 a 5 estrellas y comentario) exclusivas para usuarios autenticados, impidiendo que un mismo usuario duplique su reseña en una misma película.
  * Sistema de likes en reseñas de la comunidad.
* Listas personalizadas de películas: creación y gestión de listas por usuario autenticado, evitando agregar películas duplicadas dentro de una misma lista y protegiendo la edición/eliminación solo al propietario.
* Comunidad y seguimiento entre usuarios: búsqueda de perfiles registrados, visualización de actividad pública y funcionalidad para seguir o dejar de seguir a otros usuarios (consultando Siguiendo y Seguidores).
* Estadísticas (principalHTML/estadisticas.html): visualización de métricas generales del catálogo y actividad de reseñas.
* Diseño adaptable: ajustado para teléfono, tablet y escritorio mediante media queries y el sistema de grid de Bootstrap.

Ubicación y estructura del archivo JSON

El archivo base del catálogo se encuentra en datos/peliculas.json. Es un arreglo con 12 registros, cada uno con los campos: id (identificador único), titulo, genero, anio, director, calificacion, poster (ruta relativa a imagenes/*.webp) y pagina (ruta relativa a la vista de detalle en peliculasHTML/). Ejemplo de un registro:

{
  "id": 7,
  "titulo": "Rocky",
  "genero": "Drama",
  "anio": 1976,
  "director": "John G. Avildsen",
  "calificacion": 0,
  "poster": "../imagenes/rocky_poster.webp",
  "pagina": "../peliculasHTML/rocky.html"
}

Flujo de carga, filtrado y persistencia de datos

1. Catálogo estático: Al entrar a principalHTML/catalogo.html, el componente catalogoApp() ejecuta fetch('../datos/peliculas.json') dentro de su método init(). Mientras responde, cargando permanece en true; al completarse, guarda los registros en memoria y el getter filtradas filtra en tiempo real según busqueda (x-model).
2. Reseñas y comunidad (API + MongoDB): Al abrir una película (peliculasHTML/*.html) o entrar a principalHTML/perfil.html, el frontend realiza peticiones fetch() hacia los endpoints de /api/.... Nginx redirige esas rutas a api/server.js (puerto 3000), que valida el token JWT en las operaciones protegidas y consulta o actualiza las colecciones en MongoDB (127.0.0.1:27017).

Instrucciones para probar (Guía de revisión)

No se requiere una cuenta preconfigurada: puede registrar un usuario nuevo directamente desde la aplicación web en http://54.86.217.12/.

1. Lectura pública sin sesión:
   * Ingresar a http://54.86.217.12/ y navegar hacia principalHTML/catalogo.html y cualquier ficha en peliculasHTML/.
   * Verificar que las películas, reseñas existentes y promedios se carguen correctamente sin iniciar sesión.
2. Búsqueda y ayuda en el catálogo:
   * En principalHTML/catalogo.html, escribir en el buscador (por ejemplo "car") para comprobar el filtrado en vivo y probar el botón "Mostrar ayuda" / "Ocultar ayuda".
3. Registro e inicio de sesión:
   * Ir a principalHTML/perfil.html, crear una cuenta nueva con correo y contraseña e iniciar sesión.
4. Reseñas, calificaciones y likes:
   * Entrar a cualquier película en peliculasHTML/, seleccionar una puntuación (1 a 5 estrellas), escribir una reseña y enviarla.
   * Comprobar que la reseña quede guardada al recargar la página, que se pueda editar o eliminar la propia reseña y que no se permita publicar una segunda reseña del mismo usuario en la misma película.
   * Probar el botón de like en reseñas publicadas.
5. Listas y comunidad:
   * Desde principalHTML/perfil.html, editar datos del perfil, crear una lista personalizada, agregar películas (verificando que no se repitan dentro de la misma lista) y explorar la sección de comunidad para buscar y seguir otros usuarios.
6. Persistencia:
   * Recargar el navegador o reiniciar el proceso del servidor (pm2 restart api-usuarios); los usuarios, reseñas, likes y listas permanecen almacenados en MongoDB.

Ejecución en entorno local (Desarrollo)

1. Clonar el repositorio:
   git clone https://github.com/Akanix43/desarrollo_web_udp.git
   cd desarrollo_web_udp

2. Crear el archivo api/.env a partir de api/.env.example configurando el puerto (3000), la URI de MongoDB local (mongodb://127.0.0.1:27017/critifilms) y una clave secreta para JWT (JWT_SECRET).

3. Instalar dependencias e iniciar la API:
   cd api
   npm install
   node server.js

4. Servir la raíz del proyecto mediante un servidor HTTP local (o Nginx) configurado para redirigir /api/ a http://127.0.0.1:3000.


