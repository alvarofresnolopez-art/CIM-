"""
Prueba del agente revisor SIN arrancar el servidor.
Ejecutar desde la carpeta CIM:   python probar_revisor.py
"""
from agentes.ia import MODELO
from agentes.revisor import revisar

# Caso de la captura del panel: se prevé saturación en inducción...
predicciones = [{
    "id": "sat", "nivel": "aviso",
    "texto": "A las 16:25 se prevé saturación en la inducción",
    "detalle": "Cola estimada de 2.065 paquetes hacia las 17:40 (normal: menos de 650).",
}]

casos = {
    # ...y se recomienda reforzar Descarga, que está ANTES de inducción: debería devolverla.
    "Mover gente a Descarga": {
        "tipo": "personal", "prioridad": "Media",
        "texto": "Mover 1 operario de Carga a Descarga durante los próximos 30 minutos",
        "motivo": "Descarga necesita 12 personas para 5.172 paquetes en la próxima hora y hay 11; Carga tiene 2 de margen.",
    },
    # ...y se recomienda reforzar inducción: debería aprobarla.
    "Reforzar inducción": {
        "tipo": "flujo", "prioridad": "Alta",
        "texto": "Abrir la línea de inducción de reserva con 2 operarios desde las 16:10",
        "motivo": "Carga tiene 2 personas de margen hasta las 17:30.",
    },
}

print(f"Modelo: {MODELO}\n")
for nombre, rec in casos.items():
    r = revisar(predicciones, rec)
    print(f"[{nombre}]  ->  {r['veredicto']}")
    print(f"   {r['motivo']}\n")
