
const { createApp, nextTick } = Vue;

createApp({

    data() {
        return {

            // Recuperar alumnos guardados
            alumnos: JSON.parse(localStorage.getItem("alumnos")) || [],

            // Nuevo alumno
            nuevo: {
                nombre: ""
            },

            // Buscador
            buscar: "",

            // Mensajes
            mensaje: "",
            tipoMensaje: "info",

            // Codigo QR
            alumnoqr: null,

            // Camara
            scanner: null,
            procesando: false

        };
    },

    // =====================================
    // DATOS CALCULADOS
    // =====================================

    computed: {

        // Buscar alumnos por nombre
        alumnosFiltrados() {

            return this.alumnos.filter(alumno =>
                alumno.nombre.toLowerCase().includes(
                    this.buscar.toLowerCase()
                )
            );

        },

        // Total de alumnos pendientes
        pendientes() {

            return this.alumnos.filter(
                alumno => !alumno.atendido
            ).length;

        },

        // Total de alumnos atendidos
        totalAtendidos() {

            return this.alumnos.filter(
                alumno => alumno.atendido
            ).length;

        }

    },

    // =====================================
    // GUARDAR AUTOMATICAMENTE
    // =====================================

    watch: {

        alumnos: {

            handler(nuevaLista) {

                localStorage.setItem(
                    "alumnos",
                    JSON.stringify(nuevaLista)
                );

            },

            deep: true

        }

    },

    // =====================================
    // FUNCIONES
    // =====================================

    methods: {

        // MOSTRAR MENSAJES

        mostrarMensaje(texto, tipo = "info") {

            this.mensaje = texto;
            this.tipoMensaje = tipo;

        },


        // AGREGAR ALUMNO

        agregarAlumno() {

            const nombre = this.nuevo.nombre.trim();

            if (!nombre) {

                this.mostrarMensaje(
                    "Ingresa el nombre del alumno",
                    "error"
                );

                return;

            }

            // Evitar nombres duplicados
            const existe = this.alumnos.some(
                alumno =>
                    alumno.nombre.toLowerCase() === nombre.toLowerCase()
            );

            if (existe) {

                this.mostrarMensaje(
                    "Este alumno ya está registrado",
                    "error"
                );

                return;

            }

            const alumno = {

                id: Date.now(),

                nombre: nombre,

                atendido: false,

                fechaAtencion: null

            };

            this.alumnos.push(alumno);

            this.nuevo.nombre = "";

            this.mostrarMensaje(
                nombre + " fue registrado correctamente",
                "exito"
            );

        },


        // MARCAR ALUMNO COMO ATENDIDO

        marcarAtendido(alumno) {

            if (alumno.atendido) {

                this.mostrarMensaje(
                    alumno.nombre + " ya fue atendido",
                    "info"
                );

                return;

            }

            alumno.atendido = true;

            alumno.fechaAtencion = new Date().toISOString();

            this.mostrarMensaje(
                alumno.nombre + " ha sido atendido correctamente",
                "exito"
            );

        },


        // BUSCAR ALUMNO MEDIANTE QR

        buscarPorQR(codigo) {

            const alumno = this.alumnos.find(
                alumno => String(alumno.id) === codigo.trim()
            );

            if (!alumno) {

                this.mostrarMensaje(
                    "No se encontró ningún alumno con ese código",
                    "error"
                );

                return false;

            }

            if (alumno.atendido) {

                this.mostrarMensaje(
                    alumno.nombre + " ya fue atendido",
                    "info"
                );

                return false;

            }

            this.marcarAtendido(alumno);

            return true;

        },


        // ACTIVAR CAMARA

        async iniciarScanner() {

            if (this.scanner) return;

            if (typeof Html5Qrcode === "undefined") {

                this.mostrarMensaje(
                    "No se pudo cargar la librería del escáner",
                    "error"
                );

                return;

            }

            try {

                this.scanner = new Html5Qrcode("reader");

                await this.scanner.start(

                    { facingMode: "environment" },

                    {
                        fps: 10,
                        qrbox: {
                            width: 250,
                            height: 250
                        }
                    },

                    async (codigo) => {

                        if (this.procesando) return;

                        this.procesando = true;

                        const encontrado = this.buscarPorQR(codigo);

                        if (encontrado) {
                            await this.detenerScanner();
                        }

                        setTimeout(() => {
                            this.procesando = false;
                        }, 1500);

                    },

                    () => {
                        // Ignorar lecturas sin codigo
                    }

                );

                this.mostrarMensaje(
                    "Cámara activada. Escanea un código QR",
                    "exito"
                );

            } catch (error) {

                this.scanner = null;

                this.mostrarMensaje(
                    "No se pudo activar la cámara. Revisa los permisos y HTTPS",
                    "error"
                );

            }

        },


        // DETENER CAMARA

        async detenerScanner() {

            if (!this.scanner) return;

            const camara = this.scanner;

            this.scanner = null;

            try {

                if (camara.isScanning) {
                    await camara.stop();
                }

                await camara.clear();

            } catch (error) {

                console.error("Error al detener cámara:", error);

            }

        },


        // GENERAR CODIGO QR

        async generarQR(alumno) {

            this.alumnoqr = alumno;

            await nextTick();

            const contenedor = document.getElementById("codigoQR");

            if (!contenedor) return;

            contenedor.innerHTML = "";

            new QRCode(contenedor, {

                text: String(alumno.id),

                width: 200,

                height: 200,

                correctLevel: QRCode.CorrectLevel.H

            });

        },


        // CERRAR CODIGO QR

        cerrarQR() {

            this.alumnoqr = null;

        },


        // FORMATEAR FECHA

        formatearFecha(fecha) {

            if (!fecha) {
                return "Sin atención";
            }

            return new Date(fecha).toLocaleString("es-MX", {

                dateStyle: "short",

                timeStyle: "short"

            });

        },


        // EXPORTAR JSON

        exportarDatos() {

            const datos = JSON.stringify(
                this.alumnos,
                null,
                4
            );

            const archivo = new Blob(
                [datos],
                { type: "application/json" }
            );

            const url = URL.createObjectURL(archivo);

            const enlace = document.createElement("a");

            enlace.href = url;

            enlace.download =
                "alumnos_" +
                new Date().toISOString().slice(0, 10) +
                ".json";

            enlace.click();

            URL.revokeObjectURL(url);

            this.mostrarMensaje(
                "Archivo JSON exportado correctamente",
                "exito"
            );

        },


        // IMPORTAR JSON

        importarDatos(evento) {

            const archivo = evento.target.files[0];

            if (!archivo) return;

            const lector = new FileReader();

            lector.onload = (e) => {

                try {

                    const datos = JSON.parse(e.target.result);

                    if (!Array.isArray(datos)) {

                        throw new Error("Formato incorrecto");

                    }

                    // Comprobar estructura de los alumnos
                    const validos = datos.every(alumno =>

                        alumno !== null &&

                        typeof alumno === "object" &&

                        (typeof alumno.id === "string" ||
                         typeof alumno.id === "number") &&

                        String(alumno.id).trim() !== "" &&

                        typeof alumno.nombre === "string" &&

                        alumno.nombre.trim() !== "" &&

                        (alumno.atendido === undefined ||
                         typeof alumno.atendido === "boolean")

                    );

                    if (!validos) {

                        throw new Error("Datos de alumnos incorrectos");

                    }

                    // Evitar identificadores duplicados
                    const ids = datos.map(
                        alumno => String(alumno.id)
                    );

                    if (new Set(ids).size !== ids.length) {

                        throw new Error("Hay identificadores repetidos");

                    }

                    this.alumnos = datos.map(alumno => ({

                        id: alumno.id,

                        nombre: alumno.nombre.trim(),

                        atendido: alumno.atendido ?? false,

                        fechaAtencion: alumno.fechaAtencion || null

                    }));

                    this.mostrarMensaje(
                        "Se importaron " + datos.length + " alumnos correctamente",
                        "exito"
                    );

                } catch (error) {

                    this.mostrarMensaje(
                        "No se pudo importar el archivo: " + error.message,
                        "error"
                    );

                }

                evento.target.value = "";

            };

            lector.onerror = () => {

                this.mostrarMensaje(
                    "No se pudo leer el archivo",
                    "error"
                );

                evento.target.value = "";

            };

            lector.readAsText(archivo);

        }

    },


    // DETENER CAMARA AL CERRAR APLICACION

    beforeUnmount() {

        this.detenerScanner();

    }

}).mount("#app");
