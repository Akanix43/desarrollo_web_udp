const API_BASE =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:3000/api"
    : "/api";

function comentarioForm() {
  return {
    pelicula: document.body.dataset.pelicula || "Película",
    nombre: localStorage.getItem("usuario") || "",
    comentario: "",
    puntaje: 0,
    estado: "",
    mensajeError: "",
    todosLosVotos: JSON.parse(localStorage.getItem("calificaciones_peliculas") || "[]"),

    get estaAutenticado() {
      return Boolean(localStorage.getItem("token"));
    },

    get usuarioActual() {
      return localStorage.getItem("usuario") || "";
    },

    get comentariosPelicula() {
      return this.todosLosVotos.filter((item) => item.pelicula === this.pelicula);
    },

    get totalVotosPelicula() {
      return this.comentariosPelicula.length;
    },

    get promedioPelicula() {
      if (this.totalVotosPelicula === 0) return "0.0";
      const suma = this.comentariosPelicula.reduce((acc, item) => acc + Number(item.puntaje || 0), 0);
      return (suma / this.totalVotosPelicula).toFixed(1);
    },

    get totalVotosGeneral() {
      return this.todosLosVotos.length;
    },

    get promedioGeneral() {
      if (this.totalVotosGeneral === 0) return "0.0";
      const suma = this.todosLosVotos.reduce((acc, item) => acc + Number(item.puntaje || 0), 0);
      return (suma / this.totalVotosGeneral).toFixed(1);
    },

    esPropietario(item) {
      if (!this.estaAutenticado || !item._id) return false;
      const autor = item.usuario || item.nombre;
      return autor === this.usuarioActual;
    },

    async init() {
      const token = localStorage.getItem("token");
      if (!token) return;

      try {
        const res = await fetch(`${API_BASE}/resenas`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (res.ok) {
          const resenasServidor = await res.json();
          const deOtrasSesiones = this.todosLosVotos.filter((v) => !v._id);
          this.todosLosVotos = [...resenasServidor, ...deOtrasSesiones];
          localStorage.setItem("calificaciones_peliculas", JSON.stringify(this.todosLosVotos));
        }
      } catch (error) {
        console.warn("Modo local activo: no se pudo conectar con la API.");
      }
    },

    async enviarComentario() {
      const nombreLimpio = this.nombre.trim();
      const textoLimpio = this.comentario.trim();
      const puntajeNum = Number(this.puntaje);

      if (!nombreLimpio || !textoLimpio || puntajeNum < 1 || puntajeNum > 5) {
        this.estado = "error";
        this.mensajeError = "Completa tu nombre, escribe un comentario y selecciona entre 1 y 5 estrellas.";
        return;
      }

      const token = localStorage.getItem("token");

      if (token) {
        try {
          const res = await fetch(`${API_BASE}/resenas`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              pelicula: this.pelicula,
              puntaje: puntajeNum,
              comentario: textoLimpio
            })
          });

          const data = await res.json();
          if (!res.ok) {
            this.estado = "error";
            this.mensajeError = data.mensaje || "No se pudo guardar la reseña en el servidor.";
            return;
          }

          this.todosLosVotos.unshift(data.registro);
        } catch (error) {
          this.estado = "error";
          this.mensajeError = "Error de conexión con la API.";
          return;
        }
      } else {
        this.todosLosVotos.unshift({
          pelicula: this.pelicula,
          nombre: nombreLimpio,
          puntaje: puntajeNum,
          texto: textoLimpio,
          creadoEn: new Date().toISOString()
        });
      }

      localStorage.setItem("calificaciones_peliculas", JSON.stringify(this.todosLosVotos));

      if (!this.estaAutenticado) {
        this.nombre = "";
      }
      this.comentario = "";
      this.puntaje = 0;
      this.estado = "exito";
      this.mensajeError = "";
    },

    async eliminarComentario(id) {
      const token = localStorage.getItem("token");
      if (!token || !id) return;

      try {
        const res = await fetch(`${API_BASE}/resenas/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` }
        });

        const data = await res.json();
        if (!res.ok) {
          this.estado = "error";
          this.mensajeError = data.mensaje || "No se pudo eliminar la reseña.";
          return;
        }

        this.todosLosVotos = this.todosLosVotos.filter((item) => item._id !== id);
        localStorage.setItem("calificaciones_peliculas", JSON.stringify(this.todosLosVotos));
        this.estado = "";
        this.mensajeError = "";
      } catch (error) {
        this.estado = "error";
        this.mensajeError = "Error de conexión con la API al eliminar.";
      }
    }
  };
}