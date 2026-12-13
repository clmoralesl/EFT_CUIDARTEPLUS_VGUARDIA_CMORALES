"""Carga de la API de CuidartePlus con Locust (issues #9 y #32). Usar solo contra un entorno desechable.

Cubre las 32 operaciones de la API con tres perfiles (6 médicos : 3 pacientes : 1 administrador).
Cada usuario recorre una vez todas las operaciones de su perfil y después repite según los pesos.
Solo edita y borra datos creados por la propia prueba.

Los nombres de cada petición son las claves de umbrales.json.
"""

import base64
import json
import random
import uuid

from locust import HttpUser, between, task

# Cuentas del dump de prueba
CUENTAS = {"medico": "Clinica*C3ntr0", "admin": "S1st3m@_S3gur0", "paciente": "Salud.Vital_26"}
PDF_2MB = b"%PDF-1.4\n" + b"0" * (2 * 1024 * 1024) + b"\n%%EOF\n"


def rut_nuevo() -> str:
    cuerpo = random.randint(40_000_000, 49_999_999)
    suma, mult = 0, 2
    for d in reversed(str(cuerpo)):
        suma += int(d) * mult
        mult = 2 if mult == 7 else mult + 1
    r = 11 - (suma % 11)
    return f"{cuerpo}-{'0' if r == 11 else 'K' if r == 10 else r}"


class Base(HttpUser):
    abstract = True
    wait_time = between(1, 3)
    cuenta = ""

    def on_start(self):
        self.token = self.login(self.cuenta)
        self.client.headers["Authorization"] = f"Bearer {self.token}"
        self.preparar()

    def preparar(self):
        pass

    def login(self, usuario):
        res = self.client.post(
            "/autenticacion/login",
            json={"nombre_usuario": usuario, "password": CUENTAS[usuario]},
            name="POST /autenticacion/login",
        )
        return res.json()["token"]

    def pedir(self, metodo, ruta, nombre, conocido=None, **kw):
        """Petición con nombre fijo. `conocido` es el código de un defecto ya registrado."""
        with self.client.request(metodo, ruta, name=nombre, catch_response=True, **kw) as res:
            if res.ok or res.status_code == conocido:
                res.success()
            else:
                res.failure(f"respondió {res.status_code}")
            return res


class Medico(Base):
    weight = 6
    cuenta = "medico"

    def preparar(self):
        self.paciente = self.crear_paciente()
        self.examen = self.crear_examen()
        self.documento = self.subir(1, "POST /documentos 1 PDF [CP-37]")
        self.buscar_por_rut()
        self.ficha()
        self.listados()
        self.editar()
        self.tipos_examen()
        self.ver_examen_y_documento()
        self.subir(3, "POST /documentos 3 PDF [CP-37]")

    def crear_paciente(self):
        rut = rut_nuevo()
        return self.pedir(
            "POST",
            "/pacientes",
            "POST /pacientes [CP-31]",
            json={
                "rut": rut,
                "primer_nombre": "Carga",
                "apellido_paterno": "Locust",
                "fecha_nacimiento": "1985-03-15",
                "sexo": "M",
                "email": f"locust.{uuid.uuid4().hex}@prueba.test",
            },
        ).json()

    def crear_examen(self):
        return self.pedir(
            "POST", "/examenes", "POST /examenes",
            json={"tipo_examen_medico_id": 1, "paciente_id": int(self.paciente["id"])},
        ).json()

    def subir(self, cantidad, nombre):
        res = self.pedir(
            "POST",
            "/documentos",
            nombre,
            data={"examen_medico_id": self.examen["id"], "paciente_id": self.paciente["id"]},
            files=[("documentos", (f"doc{i}.pdf", PDF_2MB, "application/pdf")) for i in range(cantidad)],
        )
        return res.json()["documentos"][0] if res.ok else None

    @task(8)
    def buscar_por_rut(self):
        self.pedir("GET", f"/pacientes/buscar/rut/{self.paciente['rut']}", "GET /pacientes/buscar/rut/:rut")

    @task(8)
    def ficha(self):
        self.pedir("GET", f"/pacientes/{self.paciente['id']}", "GET /pacientes/:id")
        self.pedir("GET", f"/examenes/paciente/{self.paciente['id']}", "GET /examenes/paciente/:id")

    @task(1)
    def listados(self):
        self.pedir("GET", "/pacientes", "GET /pacientes")
        self.pedir("GET", "/examenes", "GET /examenes")

    @task(4)
    def editar(self):
        self.pedir(
            "PUT", f"/pacientes/{self.paciente['id']}", "PUT /pacientes/:id [CP-33]",
            json={"telefono": f"+569{random.randint(10_000_000, 99_999_999)}"},
        )
        self.pedir("PUT", f"/examenes/{self.examen['id']}", "PUT /examenes/:id", json={"notas": "carga"})

    @task(4)
    def tipos_examen(self):
        self.pedir("GET", "/tipo-examen", "GET /tipo-examen")
        self.pedir("GET", "/tipo-examen/1", "GET /tipo-examen/:id")

    @task(3)
    def ver_examen_y_documento(self):
        self.pedir("GET", f"/examenes/{self.examen['id']}", "GET /examenes/:id")
        self.pedir("GET", f"/documentos/examen/{self.examen['id']}", "GET /documentos/examen/:id")
        if self.documento:
            self.pedir("GET", f"/documentos/{self.documento['id']}", "GET /documentos/:id")

    @task(1)
    def subir_un_pdf(self):
        self.subir(1, "POST /documentos 1 PDF [CP-37]")

    @task(1)
    def subir_tres_pdf(self):
        self.subir(3, "POST /documentos 3 PDF [CP-37]")


class Paciente(Base):
    weight = 3
    cuenta = "paciente"

    def preparar(self):
        carga = self.token.split(".")[1]
        self.paciente_id = json.loads(base64.urlsafe_b64decode(carga + "=" * (-len(carga) % 4)))["pacienteId"]
        self.mis_examenes()
        self.registrarse()

    @task(10)
    def mis_examenes(self):
        self.pedir("GET", f"/examenes/paciente/{self.paciente_id}", "GET /examenes/paciente/:id")

    @task(1)
    def registrarse(self):
        nombre = f"carga_{uuid.uuid4().hex[:16]}"
        self.pedir(
            "POST", "/autenticacion/registro", "POST /autenticacion/registro",
            json={"nombre_usuario": nombre, "password": "Carga.Prueba_2026", "correo": f"{nombre}@prueba.test"},
        )


class Administrador(Base):
    """También crea y elimina los registros desechables (CP-34, usuarios, roles y exámenes)."""

    weight = 1
    cuenta = "admin"

    def preparar(self):
        self.consultas()
        self.ciclo_clinico()
        self.ciclo_usuario()
        self.ciclo_rol()

    @task(4)
    def consultas(self):
        self.pedir("GET", "/usuarios", "GET /usuarios")
        self.pedir("GET", "/roles", "GET /roles")
        self.pedir("GET", "/auditoria", "GET /auditoria")
        self.pedir("POST", "/auditoria", "POST /auditoria", json={"accion": "PRUEBA_CARGA"})

    @task(2)
    def ciclo_clinico(self):
        paciente = Medico.crear_paciente(self)
        examen = self.pedir(
            "POST", "/examenes", "POST /examenes",
            json={"tipo_examen_medico_id": 1, "paciente_id": int(paciente["id"])},
        ).json()
        res = self.pedir(
            "POST", "/documentos", "POST /documentos 1 PDF [CP-37]",
            data={"examen_medico_id": examen["id"], "paciente_id": paciente["id"]},
            files=[("documentos", ("doc.pdf", PDF_2MB, "application/pdf"))],
        )
        if res.ok:
            self.pedir("DELETE", f"/documentos/{res.json()['documentos'][0]['id']}", "DELETE /documentos/:id")
        self.pedir("DELETE", f"/examenes/{examen['id']}", "DELETE /examenes/:id")
        self.pedir("DELETE", f"/pacientes/{paciente['id']}", "DELETE /pacientes/:id [CP-34]")

    @task(2)
    def ciclo_usuario(self):
        nombre = f"carga_{uuid.uuid4().hex[:16]}"
        res = self.pedir(
            "POST", "/usuarios", "POST /usuarios",
            json={"nombre_usuario": nombre, "contrasena_hash": "Carga.Prueba_2026", "correo": f"{nombre}@prueba.test"},
        )
        if not res.ok:
            return
        uid = res.json()["id"]
        self.pedir("GET", f"/usuarios/{uid}", "GET /usuarios/:id")
        self.pedir("PUT", f"/usuarios/{uid}", "PUT /usuarios/:id", json={"correo": f"{nombre}.2@prueba.test"})
        # H-13: borra el usuario pero responde 500 al escribir la auditoría
        self.pedir("DELETE", f"/usuarios/{uid}", "DELETE /usuarios/:id [H-13]", conocido=500)

    @task(1)
    def ciclo_rol(self):
        nombre = f"carga_{uuid.uuid4().hex[:16]}"
        # H-13: las escrituras de /roles se aplican pero responden 500
        self.pedir("POST", "/roles", "POST /roles [H-13]", conocido=500, json={"nombre": nombre})
        roles = self.pedir("GET", "/roles", "GET /roles").json()
        rid = next((r["id"] for r in roles if r["nombre"] == nombre), None)
        if rid is None:
            return
        self.pedir("GET", f"/roles/{rid}", "GET /roles/:id")
        self.pedir("PUT", f"/roles/{rid}", "PUT /roles/:id [H-13]", conocido=500, json={"nombre": f"{nombre}_2"})
        self.pedir("DELETE", f"/roles/{rid}", "DELETE /roles/:id [H-13]", conocido=500)
