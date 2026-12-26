#!/usr/bin/env python3
"""Genera datos de ejemplo (100% inventados) para la maqueta.

Salida:
  data/deptos.sample.csv      120 deptos, 1 o 2 contactos por depto
  data/conserjes.sample.json  conserjes de ejemplo con PIN de prueba

Uso:  python3 scripts/generate-sample-data.py
Los teléfonos usan el rango +56 9 0000 xxxx, que no corresponde a personas reales.
"""
import csv
import json
import random
from pathlib import Path

random.seed(7)
ROOT = Path(__file__).resolve().parent.parent

NOMBRES = ["Joaquín", "María", "Carlos", "Camila", "Pedro", "Francisca", "Luis", "Valentina",
           "Jorge", "Daniela", "Andrés", "Paula", "Felipe", "Constanza", "Ricardo", "Marcela",
           "Sergio", "Patricia", "Héctor", "Carolina", "Mario", "Ximena", "Óscar", "Gabriela"]
APELLIDOS = ["Rojas", "Muñoz", "González", "Soto", "Contreras", "Silva", "Martínez", "Sepúlveda",
             "Morales", "Rodríguez", "López", "Araya", "Fuentes", "Espinoza", "Valenzuela",
             "Tapia", "Reyes", "Castillo", "Vargas", "Pizarro"]

PISOS, POR_PISO = 8, 15  # 8 x 15 = 120 deptos: 101..115, 201..215, ... 801..815

filas = []
for piso in range(1, PISOS + 1):
    for n in range(1, POR_PISO + 1):
        depto = f"{piso}{n:02d}"
        cantidad = 2 if random.random() < 0.5 else 1
        for _ in range(cantidad):
            nombre = f"{random.choice(NOMBRES)} {random.choice(APELLIDOS)}"
            tel = f"+56 9 0000 {random.randint(0, 9999):04d}"
            filas.append([depto, nombre, tel])

# Mismo caso que la maqueta original (captura de pantalla)
for f in filas:
    if f[0] == "305":
        f[1] = "Joaquín Rojas"
        f[2] = "+56 9 0000 5678"
        break

with open(ROOT / "data" / "deptos.sample.csv", "w", newline="", encoding="utf-8") as fh:
    w = csv.writer(fh)
    w.writerow(["depto", "nombre", "telefono"])
    w.writerows(filas)

conserjes = [
    {"nombre": "Juan", "pin": "1234"},
    {"nombre": "Pedro", "pin": "1234"},
    {"nombre": "Luis", "pin": "1234"},
]
(ROOT / "data" / "conserjes.sample.json").write_text(
    json.dumps(conserjes, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

print(f"{len({f[0] for f in filas})} deptos, {len(filas)} contactos")
