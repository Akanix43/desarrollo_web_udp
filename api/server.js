require("dotenv").config();
const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

if (!process.env.JWT_SECRET) {
  console.error("Falta la variable de entorno JWT_SECRET");
  process.exit(1);
}

const app = express();
app.use(express.json({ limit: "20kb" }));

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  res.header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

const PORT = Number(process.env.PORT) || 3000;
const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const DB_NAME = process.env.DB_NAME || "curso_web";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "2h";

const cliente = new MongoClient(URI);
let usuarios;
let resenas;

function verificarJWT(req, res, next) {
  const cabecera = req.headers.authorization || "";
  const [esquema, token] = cabecera.split(" ");

  if (esquema !== "Bearer" || !token) {
    return res.status(401).json({ mensaje: "Acceso denegado: falta token Bearer." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = { id: payload.sub, usuario: payload.usuario };
    next();
  } catch (error) {
    return res.status(401).json({ mensaje: "Token inválido o expirado." });
  }
}

// --- RUTAS PÚBLICAS ---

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

    const claveHash = await bcrypt.hash(clave, 12);
    await usuarios.insertOne({
      usuario,
      usuarioNormalizado,
      claveHash,
      activo: true,
      creadoEn: new Date()
    });

    res.status(201).json({ mensaje: "Cuenta creada correctamente. Ya puedes iniciar sesión." });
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

    const token = jwt.sign(
      { sub: persona._id.toString(), usuario: persona.usuario },
      process.env.JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
      mensaje: "Inicio de sesión exitoso.",
      usuario: persona.usuario,
      token
    });
  } catch (error) {
    console.error("POST /api/login:", error.message);
    res.status(500).json({ mensaje: "No se pudo iniciar sesión." });
  }
});

// --- RUTAS INTERNAS PROTEGIDAS CON JWT ---

app.get("/api/perfil", verificarJWT, async (req, res) => {
  try {
    const persona = await usuarios.findOne(
      { _id: new ObjectId(req.usuario.id) },
      { projection: { usuario: 1, activo: 1, creadoEn: 1, _id: 0 } }
    );
    if (!persona) {
      return res.status(404).json({ mensaje: "Usuario no encontrado." });
    }
    res.json(persona);
  } catch (error) {
    console.error("GET /api/perfil:", error.message);
    res.status(500).json({ mensaje: "No se pudo obtener el perfil." });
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

    if (!pelicula || !comentario || Number.isNaN(puntaje) || puntaje < 1 || puntaje > 5) {
      return res.status(400).json({
        mensaje: "Indica película, comentario y un puntaje válido entre 1 y 5."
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
    console.error("POST /api/resenas:", error.message);
    res.status(500).json({ mensaje: "No se pudo guardar la reseña." });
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

async function iniciar() {
  await cliente.connect();
  const db = cliente.db(DB_NAME);
  usuarios = db.collection("usuarios");
  resenas = db.collection("resenas");

  await usuarios.createIndex({ usuarioNormalizado: 1 }, { unique: true });
  await resenas.createIndex({ usuarioId: 1, creadoEn: -1 });

  app.listen(PORT, "127.0.0.1", () => {
    console.log(`API JWT escuchando en 127.0.0.1:${PORT}`);
  });
}

iniciar().catch((error) => {
  console.error("No se pudo iniciar la API:", error.message);
  process.exit(1);
});
