# CIM en un contenedor: se instala igual en cualquier servidor.
#
#   docker build -t cim .
#   docker run -p 8000:8000 -v cim-datos:/datos cim
#
# La base de datos y las copias de seguridad viven en /datos (un volumen), así
# que sobreviven a las actualizaciones del contenedor.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    CIM_BD=/datos/almacen.db \
    CIM_COPIAS=/datos/copias \
    CIM_PERMITIR_REINICIO=0 \
    CIM_LOG_JSON=1

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# El programa no corre como administrador del sistema
RUN useradd --system --uid 10001 --home /app cim \
    && mkdir -p /datos \
    && chown -R cim /datos
USER cim
VOLUME ["/datos"]
EXPOSE 8000

# Docker comprueba cada 30 s que CIM responde; si falla 3 veces seguidas lo marca como «unhealthy»
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/v1/salud', timeout=4).status == 200 else 1)"

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
