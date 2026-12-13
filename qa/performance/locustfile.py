"""Carga de la API de CuidartePlus con Locust (issue #9). Usar solo contra un entorno desechable.

Los nombres de cada petición son las claves de umbrales.json.
"""

import random

from locust import HttpUser, between, task

# Cuentas del dump de prueba
CUENTAS = {"medico": "Clinica*C3ntr0", "admin": "S1st3m@_S3gur0"}
PDF_2MB = b"%PDF-1.4\n" + b"0" * (2 * 1024 * 1024) + b"\n%%EOF\n"


def rut_nuevo() -> str:
    cuerpo = random.randint(40_000_000, 49_999_999)
    suma, mult = 0, 2
    for d in reversed(str(cuerpo)):
        suma += int(d) * mult
        mult = 2 if mult == 7 else mult + 1
    r = 11 - (suma % 11)
    return f"{cuerpo}-{'0' if r == 11 else 'K' if r == 10 else r}"


class Medico(HttpUser):
    wait_time = between(1, 3)

    def on_start(self):
        self.token = self.login("medico")
        self.token_admin = self.login("admin")  # solo para DELETE (CP-34)
        self.client.headers["Authorization"] = f"Bearer {self.token}"
        self.paciente = self.crear_paciente()
        self.examen = self.client.post(
            "/examenes",
            json={"tipo_examen_medico_id": 1, "paciente_id": int(self.paciente["id"])},
            name="POST /examenes",
        ).json()

    def login(self, usuario):
        res = self.client.post(
            "/autenticacion/login",
            json={"nombre_usuario": usuario, "password": CUENTAS[usuario]},
            name="POST /autenticacion/login",
        )
        return res.json()["token"]

    def crear_paciente(self):
        rut = rut_nuevo()
        return self.client.post(
            "/pacientes",
            json={
                "rut": rut,
                "primer_nombre": "Carga",
                "apellido_paterno": "Locust",
                "fecha_nacimiento": "1985-03-15",
                "sexo": "M",
                "email": f"locust.{rut}.{random.randint(0, 10**9)}@prueba.test",
            },
            name="POST /pacientes [CP-31]",
        ).json()

    @task(4)
    def buscar_por_rut(self):
        self.client.get(f"/pacientes/buscar/rut/{self.paciente['rut']}", name="GET /pacientes/buscar/rut/:rut")

    @task(4)
    def ficha(self):
        self.client.get(f"/pacientes/{self.paciente['id']}", name="GET /pacientes/:id")
        self.client.get(f"/examenes/paciente/{self.paciente['id']}", name="GET /examenes/paciente/:id")

    @task(2)
    def tipos_examen(self):
        self.client.get("/tipo-examen", name="GET /tipo-examen")

    @task(2)
    def editar(self):
        self.client.put(
            f"/pacientes/{self.paciente['id']}",
            json={"telefono": f"+569{random.randint(10_000_000, 99_999_999)}"},
            name="PUT /pacientes/:id [CP-33]",
        )

    @task(1)
    def crear_y_eliminar(self):
        nuevo = self.crear_paciente()
        self.client.delete(
            f"/pacientes/{nuevo['id']}",
            headers={"Authorization": f"Bearer {self.token_admin}"},
            name="DELETE /pacientes/:id [CP-34]",
        )

    def subir(self, cantidad, nombre):
        with self.client.post(
            "/documentos",
            data={"examen_medico_id": self.examen["id"], "paciente_id": self.paciente["id"]},
            files=[("documentos", (f"doc{i}.pdf", PDF_2MB, "application/pdf")) for i in range(cantidad)],
            name=nombre,
            catch_response=True,
        ) as res:
            if res.status_code != 201:
                res.failure(f"subida respondió {res.status_code}")

    @task(1)
    def subir_un_pdf(self):
        self.subir(1, "POST /documentos 1 PDF [CP-37]")

    @task(1)
    def subir_tres_pdf(self):
        self.subir(3, "POST /documentos 3 PDF [CP-37]")
