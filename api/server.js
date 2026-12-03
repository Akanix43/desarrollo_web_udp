require("dotenv").config();
const fs = require("fs");
const path = require("path");
const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

if (!process.env.JWT_SECRET) {
  console.error("Falta la variable de entorno JWT_SECRET");
  process.exit(1);
}

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "..")));

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const DB_NAME = process.env.DB_NAME || "curso_web";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "2h";
const AVATAR_POR_DEFECTO =
  "https://cdn.creativefabrica.com/2021/12/16/Movie-Camera-PNG-File-Cute-Clip-Art-Graphics-21814792-1.png";
const ADMIN_USUARIOS = new Set(
  String(process.env.ADMIN_USUARIOS || "")
    .split(",")
    .map((u) => u.trim().toLowerCase())
    .filter(Boolean)
);

const cliente = new MongoClient(URI);
let usuarios;
let resenas;
let listas;

function obtenerCatalogoValido() {
  try {
    const rutaJson = path.join(__dirname, "..", "datos", "peliculas.json");
    const contenido = fs.readFileSync(rutaJson, "utf8");
    return JSON.parse(contenido);
  } catch (error) {
    console.error("Error al leer datos/peliculas.json:", error.message);
    return [];
  }
}

function verificarJWT(req, res, next) {
  const cabecera = req.headers.authorization || "";
  const [esquema, token] = cabecera.split(" ");

  if (esquema !== "Bearer" || !token) {
    return res.status(401).json({ mensaje: "Acceso denegado: falta token Bearer." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = {
      id: payload.sub,
      usuario: payload.usuario,
      rol: payload.rol === "admin" ? "admin" : "usuario"
    };
    next();
  } catch (error) {
    return res.status(401).json({ mensaje: "Token inválido o expirado." });
  }
}

function obtenerUsuarioOpcional(req) {
  const cabecera = req.headers.authorization || "";
  const [esquema, token] = cabecera.split(" ");
  if (esquema !== "Bearer" || !token) return null;

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return {
      id: payload.sub,
      usuario: payload.usuario,
      rol: payload.rol === "admin" ? "admin" : "usuario"
    };
  } catch (error) {
    return null;
  }
}

function verificarAdmin(req, res, next) {
  if (req.usuario?.rol !== "admin") {
    return res.status(403).json({
      mensaje: "Acceso denegado: se requiere rol de administrador."
    });
  }
  next();
}

app.post("/api/registro", async (req, res) => {
  try {
    const usuario = String(req.body?.usuario || "").trim();
    const clave = req.body?.clave;

    if (usuario.length < 3 || typeof clave !== "string" || clave.length < 8) {
      return res.status(400).json({
        mensaje: "Usa un usuario de al menos 3 caracteres y una clave de al menos 8."
      });
    }

    const usuarioNormalizado = usuario.toLowerCase();
    if (await usuarios.findOne({ usuarioNormalizado })) {
      return res.status(409).json({ mensaje: "Ese usuario ya está registrado." });
    }

    const rolInicial = ADMIN_USUARIOS.has(usuarioNormalizado) ? "admin" : "usuario";
    const claveHash = await bcrypt.hash(clave, 12);
    const resultado = await usuarios.insertOne({
      usuario,
      usuarioNormalizado,
      rol: rolInicial,
      nombreMostrar: usuario,
      biografia: "",
      avatar: AVATAR_POR_DEFECTO,
      peliculasFavoritas: [],
      claveHash,
      activo: true,
      creadoEn: new Date()
    });

    const token = jwt.sign(
      { sub: resultado.insertedId.toString(), usuario, rol: rolInicial },
      process.env.JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.status(201).json({
      mensaje: "Cuenta creada correctamente.",
      usuario,
      rol: rolInicial,
      token
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ mensaje: "Ese usuario ya está registrado." });
    }
    console.error("POST /api/registro:", error.message);
    res.status(500).json({ mensaje: "No se pudo crear la cuenta." });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const usuarioNormalizado = String(req.body?.usuario || "").trim().toLowerCase();
    const clave = req.body?.clave;

    if (!usuarioNormalizado || typeof clave !== "string" || !clave) {
      return res.status(400).json({ mensaje: "Completa usuario y clave." });
    }

    const persona = await usuarios.findOne({ usuarioNormalizado, activo: true });
    const coincide = persona && (await bcrypt.compare(clave, persona.claveHash));

    if (!coincide) {
      return res.status(401).json({ mensaje: "Usuario o clave incorrectos." });
    }

    const rol =
      persona.rol === "admin" || ADMIN_USUARIOS.has(usuarioNormalizado)
        ? "admin"
        : "usuario";

    const token = jwt.sign(
      { sub: persona._id.toString(), usuario: persona.usuario, rol },
      process.env.JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
      mensaje: "Inicio de sesión exitoso.",
      usuario: persona.usuario,
      rol,
      token
    });
  } catch (error) {
    console.error("POST /api/login:", error.message);
    res.status(500).json({ mensaje: "No se pudo iniciar sesión." });
  }
});

app.get("/api/carrusel", async (req, res) => {
  try {
    const peliculasCarrusel = [
      "Interestellar",
      "El silencio de los inocentes",
      "El Resplandor de una mente sin recuerdos"
    ];

    const datos = await Promise.all(
      peliculasCarrusel.map(async (titulo) => {
        const lista = await resenas.find({ pelicula: titulo }).toArray();
        if (!lista.length) {
          return { pelicula: titulo, destacada: null };
        }

        lista.sort((a, b) => {
          const likesA = Array.isArray(a.likes) ? a.likes.length : 0;
          const likesB = Array.isArray(b.likes) ? b.likes.length : 0;
          if (likesB !== likesA) return likesB - likesA;
          return new Date(b.creadoEn || 0) - new Date(a.creadoEn || 0);
        });

        const mejor = lista[0];
        return {
          pelicula: titulo,
          destacada: {
            _id: mejor._id,
            usuario: mejor.usuario,
            comentario: mejor.comentario,
            puntaje: mejor.puntaje,
            likes: Array.isArray(mejor.likes) ? mejor.likes.length : 0,
            creadoEn: mejor.creadoEn
          }
        };
      })
    );

    res.json(datos);
  } catch (error) {
    console.error("GET /api/carrusel:", error.message);
    res.status(500).json({ mensaje: "No se pudieron cargar las reseñas del carrusel." });
  }
});

app.get("/api/resenas/:pelicula", async (req, res) => {
  try {
    const pelicula = String(req.params.pelicula || "").trim();
    if (!pelicula) {
      return res.status(400).json({ mensaje: "Indica la película." });
    }

    const usuarioActual = obtenerUsuarioOpcional(req);
    const usuarioIdActual = usuarioActual?.id || null;

    const lista = await resenas
      .find({ pelicula })
      .sort({ creadoEn: -1 })
      .toArray();

    const resultado = lista.map((r) => ({
      _id: r._id,
      usuario: r.usuario,
      puntaje: r.puntaje,
      comentario: r.comentario,
      creadoEn: r.creadoEn,
      editadoEn: r.editadoEn || null,
      propia: Boolean(usuarioIdActual && r.usuarioId === usuarioIdActual),
      likes: Array.isArray(r.likes) ? r.likes.length : 0,
      meGusta: Boolean(usuarioIdActual && Array.isArray(r.likes) && r.likes.includes(usuarioIdActual))
    }));

    resultado.sort(
      (a, b) => b.likes - a.likes || new Date(b.creadoEn) - new Date(a.creadoEn)
    );

    res.json(resultado);
  } catch (error) {
    console.error("GET /api/resenas/:pelicula:", error.message);
    res.status(500).json({ mensaje: "No se pudieron cargar las reseñas." });
  }
});

app.get("/api/perfil", verificarJWT, async (req, res) => {
  try {
    const persona = await usuarios.findOne(
      { _id: new ObjectId(req.usuario.id) },
      {
        projection: {
          usuario: 1,
          rol: 1,
          nombreMostrar: 1,
          biografia: 1,
          avatar: 1,
          peliculasFavoritas: 1,
          activo: 1,
          creadoEn: 1,
          _id: 0
        }
      }
    );
    if (!persona) {
      return res.status(404).json({ mensaje: "Usuario no encontrado." });
    }
    res.json({
      usuario: persona.usuario,
      rol: persona.rol === "admin" ? "admin" : "usuario",
      nombreMostrar: persona.nombreMostrar || persona.usuario,
      biografia: persona.biografia || "",
      avatar: persona.avatar || AVATAR_POR_DEFECTO,
      peliculasFavoritas: Array.isArray(persona.peliculasFavoritas)
        ? persona.peliculasFavoritas
        : [],
      activo: persona.activo,
      creadoEn: persona.creadoEn
    });
  } catch (error) {
    console.error("GET /api/perfil:", error.message);
    res.status(500).json({ mensaje: "No se pudo obtener el perfil." });
  }
});

app.put("/api/perfil", verificarJWT, async (req, res) => {
  try {
    const nombreMostrarRaw = String(req.body?.nombreMostrar ?? "").trim();
    const biografiaRaw = String(req.body?.biografia ?? "").trim();
    const avatarRaw = String(req.body?.avatar ?? "").trim();
    const favoritasRaw = Array.isArray(req.body?.peliculasFavoritas)
      ? req.body.peliculasFavoritas
      : [];

    if (nombreMostrarRaw.length > 60) {
      return res.status(400).json({
        mensaje: "El nombre para mostrar no puede superar los 60 caracteres."
      });
    }

    if (biografiaRaw.length > 300) {
      return res.status(400).json({
        mensaje: "La biografía no puede superar los 300 caracteres."
      });
    }

    let avatarValido = AVATAR_POR_DEFECTO;
    if (avatarRaw) {
      const esDataUrlImagen = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatarRaw);
      const esUrlSegura = /^https?:\/\/[^\s"'<>]+$/i.test(avatarRaw);

      if (!esDataUrlImagen && !esUrlSegura) {
        return res.status(400).json({
          mensaje: "El formato de la foto de perfil no es válido."
        });
      }
      if (avatarRaw.length > 750000) {
        return res.status(400).json({
          mensaje: "La imagen de perfil excede el tamaño permitido."
        });
      }
      avatarValido = avatarRaw;
    }

    const catalogo = obtenerCatalogoValido();
    const titulosValidos = new Set(catalogo.map((p) => p.titulo));
    const peliculasFavoritas = [...new Set(
      favoritasRaw
        .map((item) => String(item || "").trim())
        .filter((titulo) => titulosValidos.has(titulo))
    )];

    const nombreMostrar = nombreMostrarRaw || req.usuario.usuario;

    await usuarios.updateOne(
      { _id: new ObjectId(req.usuario.id) },
      {
        $set: {
          nombreMostrar,
          biografia: biografiaRaw,
          avatar: avatarValido,
          peliculasFavoritas,
          actualizadoEn: new Date()
        }
      }
    );

    const actualizado = await usuarios.findOne(
      { _id: new ObjectId(req.usuario.id) },
      {
        projection: {
          usuario: 1,
          rol: 1,
          nombreMostrar: 1,
          biografia: 1,
          avatar: 1,
          peliculasFavoritas: 1,
          _id: 0
        }
      }
    );

    res.json({
      mensaje: "Perfil actualizado correctamente.",
      perfil: {
        usuario: actualizado.usuario,
        rol: actualizado.rol === "admin" ? "admin" : "usuario",
        nombreMostrar: actualizado.nombreMostrar || actualizado.usuario,
        biografia: actualizado.biografia || "",
        avatar: actualizado.avatar || AVATAR_POR_DEFECTO,
        peliculasFavoritas: Array.isArray(actualizado.peliculasFavoritas)
          ? actualizado.peliculasFavoritas
          : []
      }
    });
  } catch (error) {
    console.error("PUT /api/perfil:", error.message);
    res.status(500).json({ mensaje: "No se pudo actualizar el perfil." });
  }
});

app.get("/api/usuarios", verificarJWT, async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const filtro = { activo: true };

    if (q) {
      const escapado = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filtro.usuarioNormalizado = { $regex: escapado, $options: "i" };
    }

    const [encontrados, yo, todosActivos] = await Promise.all([
      usuarios
        .find(filtro, {
          projection: {
            usuario: 1,
            nombreMostrar: 1,
            avatar: 1,
            creadoEn: 1,
            seguidores: 1,
            seguidos: 1
          }
        })
        .sort({ creadoEn: -1 })
        .limit(20)
        .toArray(),
      usuarios.findOne(
        { _id: new ObjectId(req.usuario.id) },
        { projection: { seguidores: 1, seguidos: 1 } }
      ),
      usuarios
        .find(
          { activo: true },
          { projection: { usuario: 1, nombreMostrar: 1, avatar: 1, seguidores: 1, creadoEn: 1 } }
        )
        .toArray()
    ]);

    const misSeguidoresIds = new Set(Array.isArray(yo?.seguidores) ? yo.seguidores : []);
    const misSeguidosIds = new Set(Array.isArray(yo?.seguidos) ? yo.seguidos : []);

    const formatearUsuario = (u) => {
      const idStr = u._id.toString();
      return {
        usuario: u.usuario,
        nombreMostrar: u.nombreMostrar || u.usuario,
        avatar: u.avatar || AVATAR_POR_DEFECTO,
        creadoEn: u.creadoEn,
        totalSeguidores: Array.isArray(u.seguidores) ? u.seguidores.length : 0,
        loSigo: misSeguidosIds.has(idStr),
        esMio: idStr === req.usuario.id
      };
    };

    const siguiendo = todosActivos
      .filter((u) => misSeguidosIds.has(u._id.toString()))
      .map(formatearUsuario);

    const seguidores = todosActivos
      .filter((u) => misSeguidoresIds.has(u._id.toString()))
      .map(formatearUsuario);

    res.json({
      resultados: encontrados.map(formatearUsuario),
      siguiendo,
      seguidores
    });
  } catch (error) {
    console.error("GET /api/usuarios:", error.message);
    res.status(500).json({ mensaje: "No se pudieron buscar los usuarios." });
  }
});

app.get("/api/usuarios/:usuario", verificarJWT, async (req, res) => {
  try {
    const usuarioNormalizado = String(req.params.usuario || "").trim().toLowerCase();
    if (!usuarioNormalizado) {
      return res.status(400).json({ mensaje: "Indica un nombre de usuario." });
    }

    const persona = await usuarios.findOne(
      { usuarioNormalizado, activo: true },
      { projection: { claveHash: 0, usuarioNormalizado: 0 } }
    );

    if (!persona) {
      return res.status(404).json({ mensaje: "Usuario no encontrado." });
    }

    const usuarioIdObjetivo = persona._id.toString();

    const [resenasUsuario, listasUsuario] = await Promise.all([
      resenas
        .find({ usuarioId: usuarioIdObjetivo })
        .sort({ creadoEn: -1 })
        .toArray(),
      listas
        .find({ usuarioId: usuarioIdObjetivo })
        .sort({ creadoEn: -1 })
        .toArray()
    ]);

    const resenasPublicas = resenasUsuario.map((r) => ({
      _id: r._id,
      pelicula: r.pelicula,
      puntaje: r.puntaje,
      comentario: r.comentario,
      creadoEn: r.creadoEn,
      likes: Array.isArray(r.likes) ? r.likes.length : 0
    }));

    const listasPublicas = listasUsuario.map((l) => ({
      _id: l._id,
      nombre: l.nombre,
      peliculas: Array.isArray(l.peliculas) ? l.peliculas : [],
      creadoEn: l.creadoEn
    }));

    res.json({
      usuario: persona.usuario,
      nombreMostrar: persona.nombreMostrar || persona.usuario,
      biografia: persona.biografia || "",
      avatar: persona.avatar || AVATAR_POR_DEFECTO,
      peliculasFavoritas: Array.isArray(persona.peliculasFavoritas)
        ? persona.peliculasFavoritas
        : [],
      creadoEn: persona.creadoEn,
      esMio: usuarioIdObjetivo === req.usuario.id,
      totalSeguidores: Array.isArray(persona.seguidores) ? persona.seguidores.length : 0,
      totalSeguidos: Array.isArray(persona.seguidos) ? persona.seguidos.length : 0,
      loSigo: Array.isArray(persona.seguidores) && persona.seguidores.includes(req.usuario.id),
      resenas: resenasPublicas,
      listas: listasPublicas
    });
  } catch (error) {
    console.error("GET /api/usuarios/:usuario:", error.message);
    res.status(500).json({ mensaje: "No se pudo cargar el perfil del usuario." });
  }
});

app.post("/api/usuarios/:usuario/seguir", verificarJWT, async (req, res) => {
  try {
    const usuarioNormalizado = String(req.params.usuario || "").trim().toLowerCase();
    const objetivo = await usuarios.findOne({ usuarioNormalizado, activo: true });

    if (!objetivo) {
      return res.status(404).json({ mensaje: "Usuario no encontrado." });
    }

    const objetivoId = objetivo._id.toString();
    if (objetivoId === req.usuario.id) {
      return res.status(400).json({ mensaje: "No puedes seguirte a ti mismo." });
    }

    const yaLoSigo =
      Array.isArray(objetivo.seguidores) && objetivo.seguidores.includes(req.usuario.id);

    if (yaLoSigo) {
      await Promise.all([
        usuarios.updateOne({ _id: objetivo._id }, { $pull: { seguidores: req.usuario.id } }),
        usuarios.updateOne({ _id: new ObjectId(req.usuario.id) }, { $pull: { seguidos: objetivoId } })
      ]);
    } else {
      await Promise.all([
        usuarios.updateOne({ _id: objetivo._id }, { $addToSet: { seguidores: req.usuario.id } }),
        usuarios.updateOne({ _id: new ObjectId(req.usuario.id) }, { $addToSet: { seguidos: objetivoId } })
      ]);
    }

    const actualizado = await usuarios.findOne({ _id: objetivo._id });
    res.json({
      siguiendo: !yaLoSigo,
      totalSeguidores: Array.isArray(actualizado.seguidores) ? actualizado.seguidores.length : 0
    });
  } catch (error) {
    console.error("POST /api/usuarios/:usuario/seguir:", error.message);
    res.status(500).json({ mensaje: "No se pudo actualizar el seguimiento." });
  }
});

app.get("/api/resenas", verificarJWT, async (req, res) => {
  try {
    const lista = await resenas
      .find({ usuarioId: req.usuario.id })
      .sort({ creadoEn: -1 })
      .toArray();
    res.json(lista);
  } catch (error) {
    console.error("GET /api/resenas:", error.message);
    res.status(500).json({ mensaje: "No se pudieron cargar tus reseñas." });
  }
});

app.post("/api/resenas", verificarJWT, async (req, res) => {
  try {
    const pelicula = String(req.body?.pelicula || "").trim();
    const comentario = String(req.body?.comentario || "").trim();
    const puntaje = Number(req.body?.puntaje);

    if (!pelicula || !comentario || !Number.isInteger(puntaje) || puntaje < 1 || puntaje > 5) {
      return res.status(400).json({
        mensaje: "Indica película, comentario y un puntaje válido entre 1 y 5."
      });
    }

    const yaExiste = await resenas.findOne({ usuarioId: req.usuario.id, pelicula });
    if (yaExiste) {
      return res.status(409).json({
        mensaje: "¿La viste denuevo? Edita tu reseña para actualizarnos."
      });
    }

    const nuevoRegistro = {
      usuarioId: req.usuario.id,
      usuario: req.usuario.usuario,
      pelicula,
      puntaje,
      comentario,
      creadoEn: new Date()
    };

    const resultado = await resenas.insertOne(nuevoRegistro);
    res.status(201).json({
      mensaje: "Reseña guardada correctamente.",
      registro: { _id: resultado.insertedId, ...nuevoRegistro }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        mensaje: "¿La viste denuevo? Edita tu reseña para actualizarnos."
      });
    }
    console.error("POST /api/resenas:", error.message);
    res.status(500).json({ mensaje: "No se pudo guardar la reseña." });
  }
});

app.put("/api/resenas/:id", verificarJWT, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ mensaje: "Identificador inválido." });
    }

    const comentario = String(req.body?.comentario || "").trim();
    const puntaje = Number(req.body?.puntaje);

    if (!comentario || !Number.isInteger(puntaje) || puntaje < 1 || puntaje > 5) {
      return res.status(400).json({
        mensaje: "Indica un comentario y un puntaje entero entre 1 y 5."
      });
    }

    const resultado = await resenas.updateOne(
      { _id: new ObjectId(id), usuarioId: req.usuario.id },
      { $set: { comentario, puntaje, editadoEn: new Date() } }
    );

    if (resultado.matchedCount === 0) {
      return res.status(404).json({ mensaje: "Reseña no encontrada o no autorizada." });
    }

    res.json({ mensaje: "Reseña actualizada." });
  } catch (error) {
    console.error("PUT /api/resenas:", error.message);
    res.status(500).json({ mensaje: "No se pudo actualizar la reseña." });
  }
});

app.post("/api/resenas/:id/like", verificarJWT, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ mensaje: "Identificador inválido." });
    }

    const resena = await resenas.findOne({ _id: new ObjectId(id) });
    if (!resena) {
      return res.status(404).json({ mensaje: "Reseña no encontrada." });
    }

    if (resena.usuarioId === req.usuario.id) {
      return res.status(403).json({ mensaje: "No puedes dar like a tu propia reseña." });
    }

    const yaDioLike = Array.isArray(resena.likes) && resena.likes.includes(req.usuario.id);

    await resenas.updateOne(
      { _id: resena._id },
      yaDioLike
        ? { $pull: { likes: req.usuario.id } }
        : { $addToSet: { likes: req.usuario.id } }
    );

    const actualizada = await resenas.findOne({ _id: resena._id });
    res.json({
      meGusta: !yaDioLike,
      likes: Array.isArray(actualizada.likes) ? actualizada.likes.length : 0
    });
  } catch (error) {
    console.error("POST /api/resenas/:id/like:", error.message);
    res.status(500).json({ mensaje: "No se pudo registrar el like." });
  }
});

app.delete("/api/resenas/:id", verificarJWT, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ mensaje: "Identificador inválido." });
    }

    const resultado = await resenas.deleteOne({
      _id: new ObjectId(id),
      usuarioId: req.usuario.id
    });

    if (resultado.deletedCount === 0) {
      return res.status(404).json({ mensaje: "Reseña no encontrada o no autorizada." });
    }

    res.json({ mensaje: "Reseña eliminada." });
  } catch (error) {
    console.error("DELETE /api/resenas:", error.message);
    res.status(500).json({ mensaje: "No se pudo eliminar la reseña." });
  }
});

app.delete("/api/admin/resenas/:id", verificarJWT, verificarAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ mensaje: "Identificador inválido." });
    }

    const resultado = await resenas.deleteOne({ _id: new ObjectId(id) });
    if (resultado.deletedCount === 0) {
      return res.status(404).json({ mensaje: "Reseña no encontrada." });
    }

    res.json({ mensaje: "Reseña eliminada por moderación administrativa." });
  } catch (error) {
    console.error("DELETE /api/admin/resenas/:id:", error.message);
    res.status(500).json({ mensaje: "No se pudo eliminar la reseña." });
  }
});

app.get("/api/listas", verificarJWT, async (req, res) => {
  try {
    const misListas = await listas
      .find({ usuarioId: req.usuario.id })
      .sort({ creadoEn: -1 })
      .toArray();
    res.json(misListas);
  } catch (error) {
    console.error("GET /api/listas:", error.message);
    res.status(500).json({ mensaje: "No se pudieron cargar tus listas privadas." });
  }
});

app.post("/api/listas", verificarJWT, async (req, res) => {
  try {
    const nombre = String(req.body?.nombre || "").trim();
    if (!nombre || nombre.length > 50) {
      return res.status(400).json({
        mensaje: "Ingresa un nombre válido para la lista (máximo 50 caracteres)."
      });
    }

    const nuevaLista = {
      usuarioId: req.usuario.id,
      usuario: req.usuario.usuario,
      nombre,
      peliculas: [],
      creadoEn: new Date()
    };

    const resultado = await listas.insertOne(nuevaLista);
    res.status(201).json({
      mensaje: "Lista privada creada.",
      lista: { _id: resultado.insertedId, ...nuevaLista }
    });
  } catch (error) {
    console.error("POST /api/listas:", error.message);
    res.status(500).json({ mensaje: "No se pudo crear la lista." });
  }
});

app.post("/api/listas/:id/peliculas", verificarJWT, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ mensaje: "Identificador de lista inválido." });
    }

    const titulo = String(req.body?.titulo || "").trim();
    const catalogo = obtenerCatalogoValido();
    const peliculaEncontrada = catalogo.find((p) => p.titulo === titulo);

    if (!peliculaEncontrada) {
      return res.status(400).json({ mensaje: "La película seleccionada no existe en el catálogo." });
    }

    const listaActual = await listas.findOne({
      _id: new ObjectId(id),
      usuarioId: req.usuario.id
    });

    if (!listaActual) {
      return res.status(404).json({ mensaje: "Lista no encontrada o no autorizada." });
    }

    const yaExiste = listaActual.peliculas.some((p) => p.id === peliculaEncontrada.id);
    if (yaExiste) {
      return res.status(409).json({ mensaje: "Esa película ya está en esta lista." });
    }

    const itemPelicula = {
      id: peliculaEncontrada.id,
      titulo: peliculaEncontrada.titulo,
      poster: peliculaEncontrada.poster,
      pagina: peliculaEncontrada.pagina
    };

    await listas.updateOne(
      { _id: new ObjectId(id), usuarioId: req.usuario.id },
      { $push: { peliculas: itemPelicula } }
    );

    const listaActualizada = await listas.findOne({ _id: new ObjectId(id) });
    res.json({
      mensaje: "Película añadida a la lista.",
      lista: listaActualizada
    });
  } catch (error) {
    console.error("POST /api/listas/:id/peliculas:", error.message);
    res.status(500).json({ mensaje: "No se pudo añadir la película." });
  }
});

app.delete("/api/listas/:id/peliculas/:peliculaId", verificarJWT, async (req, res) => {
  try {
    const { id } = req.params;
    const peliculaId = Number(req.params.peliculaId);

    if (!ObjectId.isValid(id) || Number.isNaN(peliculaId)) {
      return res.status(400).json({ mensaje: "Parámetros inválidos." });
    }

    const resultado = await listas.updateOne(
      { _id: new ObjectId(id), usuarioId: req.usuario.id },
      { $pull: { peliculas: { id: peliculaId } } }
    );

    if (resultado.matchedCount === 0) {
      return res.status(404).json({ mensaje: "Lista no encontrada o no autorizada." });
    }

    const listaActualizada = await listas.findOne({ _id: new ObjectId(id) });
    res.json({
      mensaje: "Película quitada de la lista.",
      lista: listaActualizada
    });
  } catch (error) {
    console.error("DELETE /api/listas/:id/peliculas/:peliculaId:", error.message);
    res.status(500).json({ mensaje: "No se pudo quitar la película." });
  }
});

app.delete("/api/listas/:id", verificarJWT, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ mensaje: "Identificador inválido." });
    }

    const resultado = await listas.deleteOne({
      _id: new ObjectId(id),
      usuarioId: req.usuario.id
    });

    if (resultado.deletedCount === 0) {
      return res.status(404).json({ mensaje: "Lista no encontrada o no autorizada." });
    }

    res.json({ mensaje: "Lista eliminada." });
  } catch (error) {
    console.error("DELETE /api/listas:", error.message);
    res.status(500).json({ mensaje: "No se pudo eliminar la lista." });
  }
});

app.get("/api/estadisticas", verificarJWT, async (req, res) => {
  try {
    const usuarioId = req.usuario.id;

    const resenasUsuario = await resenas.find({ usuarioId }).toArray();
    const todasLasResenas = await resenas.find({}).toArray();

    const listasUsuario = await listas.find({ usuarioId }).toArray();
    const idsPeliculasEnListas = new Set();
    listasUsuario.forEach((lista) => {
      if (Array.isArray(lista.peliculas)) {
        lista.peliculas.forEach((p) => idsPeliculasEnListas.add(p.id));
      }
    });

    const sumaUsuario = resenasUsuario.reduce((acc, r) => acc + Number(r.puntaje || 0), 0);
    const promedioUsuario = resenasUsuario.length > 0
      ? Number((sumaUsuario / resenasUsuario.length).toFixed(1))
      : 0;

    const sumaSitio = todasLasResenas.reduce((acc, r) => acc + Number(r.puntaje || 0), 0);
    const promedioSitio = todasLasResenas.length > 0
      ? Number((sumaSitio / todasLasResenas.length).toFixed(1))
      : 0;

    const mejoresPeliculas = await resenas.aggregate([
      {
        $group: {
          _id: "$pelicula",
          promedio: { $avg: "$puntaje" },
          cantidadResenas: { $sum: 1 }
        }
      },
      { $sort: { promedio: -1, cantidadResenas: -1 } },
      { $limit: 5 }
    ]).toArray();

    const masResenadas = await resenas.aggregate([
      {
        $group: {
          _id: "$pelicula",
          cantidadResenas: { $sum: 1 },
          promedio: { $avg: "$puntaje" }
        }
      },
      { $sort: { cantidadResenas: -1, promedio: -1 } },
      { $limit: 5 }
    ]).toArray();

    const distribucionSitio = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    todasLasResenas.forEach((r) => {
      const p = Number(r.puntaje);
      if (p >= 1 && p <= 5) distribucionSitio[p] += 1;
    });

    const distribucionUsuario = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    resenasUsuario.forEach((r) => {
      const p = Number(r.puntaje);
      if (p >= 1 && p <= 5) distribucionUsuario[p] += 1;
    });

    res.json({
      totalPeliculasEnListas: idsPeliculasEnListas.size,
      totalListasUsuario: listasUsuario.length,
      totalResenasUsuario: resenasUsuario.length,
      totalResenasSitio: todasLasResenas.length,
      promedioUsuario,
      promedioSitio,
      mejoresPeliculas,
      masResenadas,
      distribucionSitio,
      distribucionUsuario
    });
  } catch (error) {
    console.error("GET /api/estadisticas:", error.message);
    res.status(500).json({ mensaje: "No se pudieron calcular las estadísticas." });
  }
});

async function iniciar() {
  await cliente.connect();
  const db = cliente.db(DB_NAME);
  usuarios = db.collection("usuarios");
  resenas = db.collection("resenas");
  listas = db.collection("listas");

  await usuarios.createIndex({ usuarioNormalizado: 1 }, { unique: true });
  await resenas.createIndex({ usuarioId: 1, creadoEn: -1 });
  try {
    await resenas.createIndex({ usuarioId: 1, pelicula: 1 }, { unique: true });
  } catch (error) {
    console.warn("No se pudo crear el índice único de reseñas (¿hay reseñas duplicadas?):", error.message);
  }
  await listas.createIndex({ usuarioId: 1, creadoEn: -1 });

  app.listen(PORT, HOST, () => {
    console.log(`Servidor y API JWT escuchando en http://${HOST}:${PORT}`);
  });
}

iniciar().catch((error) => {
  console.error("No se pudo iniciar la API:", error.message);
  process.exit(1);
});