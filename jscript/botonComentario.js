const API_BASE = "/api";

function comentarioForm() {
  return {
    pelicula: document.body.dataset.pelicula || "Película",
    comentario: "",
    puntaje: 0,
    estado: "",
    mensajeError: "",
    cargando: false, // true mientras se piden las reseñas al servidor
    resenas: [], // reseñas de ESTA película, vienen del servidor (no se guardan en localStorage)
    editandoId: null, // si tiene valor, el formulario está editando esa reseña

    get estaAutenticado() {
      return Boolean(localStorage.getItem("token"));
    },

    get comentariosPelicula() {
      return this.resenas;
    },

    get totalVotosPelicula() {
      return this.resenas.length;
    },

    get promedioPelicula() {
      if (this.totalVotosPelicula === 0) return "0.0";
      const suma = this.resenas.reduce((acc, item) => acc + Number(item.puntaje || 0), 0);
      return (suma / this.totalVotosPelicula).toFixed(1);
    },

    // El servidor marca con propia:true las reseñas del usuario del token
    esPropietario(item) {
      return this.estaAutenticado && item.propia === true;
    },
    // true si el usuario ya publicó su única reseña de esta película
    get yaPublicoResena() {
      return this.resenas.some((item) => item.propia === true);
    },

    formatearFecha(valor) {
      if (!valor) return "";
      return new Date(valor).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });
    },

        async alternarLike(item) {
      if (!this.estaAutenticado || !item._id || item.propia) return;

      try {
        const res = await fetch(`${API_BASE}/resenas/${item._id}/like`, {
          method: "POST",
          headers: this.cabeceras()
        });

        if (res.status === 401) return this.sesionExpirada();

        const data = await res.json();
        if (!res.ok) {
          this.estado = "error";
          this.mensajeError = data.mensaje || "No se pudo registrar el like.";
          return;
        }

        // Se vuelve a pedir la lista: el servidor la devuelve ya ordenada por likes
        await this.cargarResenas();
        this.estado = "";
        this.mensajeError = "";
      } catch (error) {
        this.estado = "error";
        this.mensajeError = "Error de conexión con la API.";
      }
    },

    cabeceras() {
      return {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}`
      };
    },

    // Si el token venció o es inválido, se limpia la sesión
    sesionExpirada() {
      localStorage.removeItem("token");
      localStorage.removeItem("usuario");
      this.resenas = [];
      this.estado = "error";
      this.mensajeError = "Tu sesión expiró. Vuelve a iniciar sesión.";
    },

    async init() {
      await this.cargarResenas();
    },

    async cargarResenas() {
      if (!this.estaAutenticado) {
        this.resenas = [];
        return;
      }

      this.cargando = true;
      try {
        const res = await fetch(`${API_BASE}/resenas/${encodeURIComponent(this.pelicula)}`, {
          headers: this.cabeceras()
        });

        if (res.status === 401) return this.sesionExpirada();
        if (!res.ok) throw new Error("respuesta no válida");

        this.resenas = await res.json();
      } catch (error) {
        this.estado = "error";
        this.mensajeError = "No se pudieron cargar las reseñas desde el servidor.";
      } finally {
        this.cargando = false;
      }
    },

    editarComentario(item) {
      this.editandoId = item._id;
      this.comentario = item.comentario;
      this.puntaje = Number(item.puntaje);
      this.estado = "";
      this.mensajeError = "";
    },

    cancelarEdicion() {
      this.editandoId = null;
      this.comentario = "";
      this.puntaje = 0;
    },

    async enviarComentario() {
      const textoLimpio = this.comentario.trim();
      const puntajeNum = Number(this.puntaje);

      if (!this.estaAutenticado) {
        this.estado = "error";
        this.mensajeError = "Inicia sesión para comentar y puntuar.";
        return;
      }

      if (!textoLimpio || !Number.isInteger(puntajeNum) || puntajeNum < 1 || puntajeNum > 5) {
        this.estado = "error";
        this.mensajeError = "Escribe un comentario y selecciona entre 1 y 5 estrellas.";
        return;
      }

      const editando = this.editandoId !== null;
      const url = editando ? `${API_BASE}/resenas/${this.editandoId}` : `${API_BASE}/resenas`;
      const cuerpo = editando
        ? { puntaje: puntajeNum, comentario: textoLimpio }
        : { pelicula: this.pelicula, puntaje: puntajeNum, comentario: textoLimpio };

      try {
        const res = await fetch(url, {
          method: editando ? "PUT" : "POST",
          headers: this.cabeceras(),
          body: JSON.stringify(cuerpo)
        });

        if (res.status === 401) return this.sesionExpirada();

        const data = await res.json();
        if (!res.ok) {
          this.estado = "error";
          this.mensajeError = data.mensaje || "No se pudo guardar la reseña en el servidor.";
          return;
        }
      } catch (error) {
        this.estado = "error";
        this.mensajeError = "Error de conexión con la API.";
        return;
      }

      // Se vuelve a pedir la lista para mostrar exactamente lo que quedó guardado
      await this.cargarResenas();

      this.editandoId = null;
      this.comentario = "";
      this.puntaje = 0;
      this.estado = "exito";
      this.mensajeError = "";
    },

    async eliminarComentario(id) {
      if (!this.estaAutenticado || !id) return;

      try {
        const res = await fetch(`${API_BASE}/resenas/${id}`, {
          method: "DELETE",
          headers: this.cabeceras()
        });

        if (res.status === 401) return this.sesionExpirada();

        const data = await res.json();
        if (!res.ok) {
          this.estado = "error";
          this.mensajeError = data.mensaje || "No se pudo eliminar la reseña.";
          return;
        }

        this.resenas = this.resenas.filter((item) => item._id !== id);
        if (this.editandoId === id) this.cancelarEdicion();
        this.estado = "";
        this.mensajeError = "";
      } catch (error) {
        this.estado = "error";
        this.mensajeError = "Error de conexión con la API al eliminar.";
      }
    }
  };
}