# Qué ha cambiado y por qué

Resumen de las mejoras de calidad del 21 de diciembre de 2026. **CIM funciona igual
que antes para quien lo usa:** no cambia ninguna pantalla ni ningún cálculo. Lo nuevo
sirve para que CIM se pueda mantener, instalar y vigilar en una empresa grande.

## Ficheros nuevos

| Fichero | Qué es | Por qué lo meto |
|---|---|---|
| `tests/` (8 ficheros, 77 pruebas) | Programas que comprueban solos que CIM hace bien su trabajo | Antes había que lanzar a mano los `probar_*.py` y mirar el resultado a ojo. Ahora, si un cambio rompe algo (por ejemplo, que un dato personal salga del lector o que dos camiones coincidan en un muelle), un test avisa en 2 segundos. Una empresa grande no acepta código sin tests |
| `.github/workflows/ci.yml` | Instrucciones para que GitHub pase los tests solo en cada cambio | Así nadie se olvida de pasar los tests, y nada roto llega a la versión buena. Es lo primero que mira un equipo de informática |
| `Dockerfile` | Receta para meter CIM en una «caja» que funciona igual en cualquier servidor | Hoy hay que instalar Python y las librerías a mano siguiendo el README. Con Docker, sistemas lo instala con un solo comando y sin sorpresas |
| `docker-compose.yml` | Arranca CIM y Ollama juntos | Para no tener que instalar Ollama por separado |
| `.dockerignore` | Lo que no entra en la «caja» | Evita meter la base de datos, las claves o los tests en la imagen |
| `monitor.py` | Vigilancia del servidor: salud, métricas y registro de errores | Sin ella, te enteras de que algo falla cuando llama el jefe de turno. Ahora un vigilante puede avisar antes |
| `requirements-dev.txt` | Librerías para desarrollar (pytest, ruff…) | Se separan de las que necesita CIM para funcionar, así la instalación en producción es más ligera |
| `pyproject.toml` | Configuración de los tests y del revisor de código (ruff) | Para que todo el mundo los pase con las mismas reglas |
| `.gitignore` | Lo que Git no debe guardar nunca | Evita subir por error la base de datos, las copias o las claves de la IA |
| `.gitattributes` | Unifica los finales de línea | Algunos ficheros venían en formato Windows y otros en Linux. Mezclados, Git marca como «cambiados» ficheros que no lo están |
| `DESARROLLO.md` | Guía de tests, CI, Docker y monitorización | Para que otra persona pueda trabajar en CIM sin depender de ti |
| `movil/` | La versión para el móvil (`build.py` y `agentes-navegador.js`) | Estaba suelta fuera del código; ahora va con él y tiene su test |

## Ficheros que cambian

| Fichero | Qué cambia | Por qué |
|---|---|---|
| `main.py` | Activa la monitorización (3 líneas) | Para que funcionen `/api/v1/salud` y `/api/v1/metricas` |
| `agentes/ia.py` | Cuenta cada pregunta a la IA (bien, con error o desde la caché) y su tiempo | Para saber si la IA falla o va lenta. La lógica de preguntar no cambia |
| `database.py` | La ruta de la base de datos se puede cambiar con la variable `CIM_BD` | Docker la guarda en un volumen que no se pierde al actualizar, y los tests usan una base de datos temporal para no tocar la real. Antes `CIM_BD` solo valía para una parte del programa |
| `generar_ejemplo_seur.py` | Su contenido pasa a una función `generar(n)` | Los tests la usan para crear ficheros pequeños. El fichero que crea es **idéntico** al de antes (comprobado) |
| `README.md` | Una línea que apunta a Docker y a `DESARROLLO.md` | Para encontrar la guía |
| `database.py`, `schemas.py`, `routes/incidencias.py`, `routes/operario.py`, `Software.txt`, `static/index_v07_antiguo.html` | Solo finales de línea | Por `.gitattributes`; el contenido es el mismo |

## Decisiones que conviene conocer

- **En Docker, el «reinicio de la demo» viene apagado** (`CIM_PERMITIR_REINICIO=0`). Es la ruta que vacía las acciones del día, y no tiene protección de usuario. Fuera de Docker sigue igual.
- **En Docker, el programa no corre como administrador del sistema.** Si alguien encontrara un fallo, tendría menos poder sobre el servidor.
- **La IA no es crítica para la salud.** Si Ollama está apagado, `/api/v1/salud` dice «degradado», no «caído», porque CIM sigue funcionando sin ella. Solo da «caído» si falla la base de datos.

## Lo que esto NO arregla todavía

Siguen pendientes, de mayor a menor importancia: inicio de sesión real (SSO) y permisos comprobados en el servidor, conexión con datos reales (escáneres, sorter, sistema del almacén), pasar a PostgreSQL y la revisión laboral y legal (comité de empresa y Reglamento europeo de IA).
