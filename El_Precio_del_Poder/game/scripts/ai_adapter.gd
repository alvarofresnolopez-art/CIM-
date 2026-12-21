extends Node
class_name AIAdapter
## Conecta a los personajes de las reuniones con una IA generativa.
##
## v2.5: en el ordenador, el motor principal es **Ollama** (modelos de IA que se ejecutan
## en tu propio equipo, sin Internet ni claves). El juego habla con la API local de Ollama
## (http://127.0.0.1:11434/api/chat, en streaming) y cada personaje es un agente con su
## carácter, su memoria y sus límites. Se puede elegir el modelo dentro del juego.
## - Si Ollama no está en marcha o no tiene modelos, el juego lo avisa y usa el modo sin
##   conexión de encounters.gd (respuestas escritas a mano según las reglas).
## - En el navegador (versión publicada en Claude) la página no puede conectarse a tu
##   ordenador, así que los personajes usan la IA de Claude («precioAsk» en index.html).
## - Opcional en escritorio: la API de Claude con clave (ANTHROPIC_API_KEY o user://ia.json).
## La IA solo redacta la respuesta, la emoción y la intención: las consecuencias las calcula
## game_state.gd, así que un modelo pequeño no puede romper las reglas del juego.
##
## Configuración guardada en user://ia.json:
##   {"motor": "ollama" | "claude" | "sin_conexion",
##    "ollama_url": "http://localhost:11434", "ollama_model": "gemma3:4b",
##    "api_key": "...", "model": "claude-opus-5-5"}
## Variables de entorno opcionales: OLLAMA_HOST (la misma que usa Ollama) y PRECIO_OLLAMA_MODEL.

signal reply_ready(req_id: int, ok: bool, text: String)
## Mientras la IA escribe: la frase del personaje tal como va (y su emoción si ya se sabe).
signal partial(req_id: int, text: String, emo: String)
## Cambia el estado del motor (comprobación terminada, Ollama se ha caído, nuevo modelo…).
signal status_changed
## v2.6: progreso de la descarga de un modelo desde el juego
signal pull_progress(text: String)

const CONFIG_PATH := "user://ia.json"
const API_HOST := "api.anthropic.com"
const API_PATH := "/v1/messages"
const API_VERSION := "2026-10-21"
## 127.0.0.1 y no «localhost»: en Windows «localhost» puede ir a IPv6 (::1) y Ollama solo escucha en IPv4
const DEFAULT_OLLAMA_URL := "http://127.0.0.1:11434"
## v2.6: por defecto el modelo más rápido (si no está, se usa cualquiera instalado)
const DEFAULT_OLLAMA_MODEL := "gemma3:1b"
## Modelos que recomendamos instalar (nombre en Ollama, descripción corta)
const SUGGESTED_MODELS := [
	["gemma3:1b", "815 MB · el más rápido; ideal si el ordenador no tiene tarjeta gráfica"],
	["llama3.2:3b", "2 GB · rápido y equilibrado"],
	["gemma3:4b", "3,3 GB · más natural, pero más lento sin tarjeta gráfica"],
	["gemma3:12b", "8 GB · el mejor, solo con tarjeta gráfica potente"],
]
## Modelos pequeños: no hace falta sugerir otro más rápido
const FAST_MODELS := ["gemma3:1b", "llama3.2:1b", "qwen2.5:0.5b", "qwen2.5:1.5b", "gemma3:270m"]
## v2.6: las mismas opciones en todas las llamadas. Si cambiaran (p. ej. num_ctx), Ollama
## tendría que volver a cargar el modelo. Contexto pequeño y respuesta corta = más rápido.
const OLLAMA_OPTIONS := {"temperature": 0.8, "top_p": 0.9, "num_predict": 200, "num_ctx": 4096}
const OLLAMA_KEEP := "60m"
const EMOTIONS := ["alegre", "satisfecho", "neutral", "desconfiado", "irritado", "enfadado", "sorprendido", "triste"]
const INTENTS := ["aceptar", "rechazar", "rebaja", "votos", "material", "deuda", "alternativa", "chantaje", "promesa", "amenaza", "amistad", "aclarar"]
const ARGS := ["dinero", "leyes", "gestos", "cargos", "transparencia", "mano_dura", "patria"]
const OLLAMA_SYSTEM := "Eres un actor que interpreta a un personaje de un juego de estrategia política ficticio. Te metes en el papel: tienes carácter, memoria, intereses propios y emociones, y nunca sales del personaje. Respondes siempre en español de España, con frases breves y naturales, y devuelves SOLO el objeto JSON que se te pide, sin texto alrededor."

var api_key := ""
var model := "claude-opus-5-5"
## "ollama" (principal en escritorio), "claude" (con clave) o "sin_conexion"
var motor := "ollama"
var ollama_url := DEFAULT_OLLAMA_URL
var ollama_model := DEFAULT_OLLAMA_MODEL
## "idle", "checking", "ready", "no_server", "no_models", "error"
var ollama_state := "idle"
var ollama_models: Array = []
var ollama_msg := ""
var ollama_version := ""
var ollama_thinks := false     # el modelo sabe «pensar»: se le pide que no lo haga (va más rápido)
var last_ms := 0               # cuánto tardó la última respuesta
var first_ms := 0              # cuánto tardó en salir la primera palabra
var pull_busy := false
var pull_name := ""
var _pull_hc: HTTPClient = null
var _pull_stage := 0
var _pull_buf := ""
var _pull_last := 0
var _pull_err := ""
var _pull_done := false
var _preload_busy := false
var _preload_req: HTTPRequest = null
var _preload_t0 := 0
var backend := "offline"       # "web", "ollama", "http" u "offline" (lo que se usará ahora mismo)
var _next_id := 1
var _web_pending: Dictionary = {}
var _poll := 0.0
var _last_part: Dictionary = {}
var _probe_req: HTTPRequest = null
var _show_req: HTTPRequest = null
var _warm_req: HTTPRequest = null
var _probe_gen := 0
# Petición en streaming (escritorio): Claude envía SSE y Ollama líneas JSON
var _hc: HTTPClient = null
var _hc_kind := ""          # "claude" u "ollama"
var _hc_id := 0
var _hc_stage := 0          # 0 libre, 1 conectando, 2 enviada, 3 leyendo
var _hc_host := ""
var _hc_port := 0
var _hc_tls := false
var _hc_path := ""
var _hc_headers := PackedStringArray()
var _hc_body := ""
var _hc_buf := ""
var _hc_text := ""
var _hc_t0 := 0
var _hc_err := false
var _hc_err_msg := ""
var _hc_timeout := 60000
var _queue: Array = []      # peticiones que esperan a que termine la anterior
var _rx_resp := RegEx.create_from_string("\"respuesta\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)")
var _rx_emo := RegEx.create_from_string("\"emocion\"\\s*:\\s*\"([A-Za-záéíóú]+)\"")

func _ready() -> void:
	model = str(ProjectSettings.get_setting("ai/model", model)).strip_edges()
	if model == "":
		model = "claude-opus-5-5"
	var u := str(ProjectSettings.get_setting("ai/ollama_url", "")).strip_edges()
	if u != "":
		ollama_url = u
	var m := str(ProjectSettings.get_setting("ai/ollama_model", "")).strip_edges()
	if m != "":
		ollama_model = m
	if OS.get_environment("OLLAMA_HOST").strip_edges() != "":
		ollama_url = OS.get_environment("OLLAMA_HOST").strip_edges()
	api_key = OS.get_environment("ANTHROPIC_API_KEY").strip_edges()
	_load_config()
	if OS.get_environment("PRECIO_OLLAMA_MODEL").strip_edges() != "":
		ollama_model = OS.get_environment("PRECIO_OLLAMA_MODEL").strip_edges()
	ollama_url = normalize_url(ollama_url)
	if OS.has_feature("web"):
		backend = "web"
		return
	_pick_backend()
	if motor == "ollama":
		check_ollama()

func _load_config() -> void:
	if not FileAccess.file_exists(CONFIG_PATH):
		return
	var d = JSON.parse_string(FileAccess.get_file_as_string(CONFIG_PATH))
	if not d is Dictionary:
		return
	if api_key == "":
		api_key = String(d.get("api_key", "")).strip_edges()
	model = String(d.get("model", model))
	ollama_url = String(d.get("ollama_url", ollama_url))
	ollama_model = String(d.get("ollama_model", ollama_model))
	var mo := String(d.get("motor", ""))
	if mo in ["ollama", "claude", "sin_conexion"]:
		motor = mo
	elif api_key != "" and not d.has("ollama_model"):
		# configuración de antes de la v2.5 (solo clave de Claude): se respeta
		motor = "claude"

func save_config() -> void:
	var d := {"motor": motor, "ollama_url": ollama_url, "ollama_model": ollama_model, "model": model}
	if FileAccess.file_exists(CONFIG_PATH):
		var old = JSON.parse_string(FileAccess.get_file_as_string(CONFIG_PATH))
		if old is Dictionary and old.has("api_key"):
			d["api_key"] = old.api_key
	var f := FileAccess.open(CONFIG_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(d, "  "))
		f.close()

## Acepta «localhost:11434», «0.0.0.0:11434», «http://127.0.0.1:11434/»…
static func normalize_url(u: String) -> String:
	u = u.strip_edges()
	if u == "":
		return DEFAULT_OLLAMA_URL
	if not (u.begins_with("http://") or u.begins_with("https://")):
		u = "http://" + u
	while u.ends_with("/"):
		u = u.left(-1)
	u = u.replace("://0.0.0.0", "://127.0.0.1").replace("://localhost", "://127.0.0.1")
	var i := u.find("://") + 3
	var rest := u.substr(i)
	var hostport := rest.get_slice("/", 0)
	if not ":" in hostport:
		hostport += ":443" if u.begins_with("https://") else ":11434"
	return u.left(i) + hostport + rest.substr(rest.get_slice("/", 0).length())

## Parte la dirección en anfitrión, puerto, TLS y ruta base
static func _split_url(u: String) -> Dictionary:
	var tls := u.begins_with("https://")
	var rest := u.substr(u.find("://") + 3)
	var hostport := rest.get_slice("/", 0)
	var base := rest.substr(hostport.length())
	var host := hostport
	var port := 443 if tls else 11434
	var c := hostport.rfind(":")
	if c > 0 and not hostport.ends_with("]"):
		host = hostport.left(c)
		port = int(hostport.substr(c + 1))
	return {"host": host, "port": port, "tls": tls, "base": base}

func _pick_backend() -> void:
	if OS.has_feature("web"):
		backend = "web"
	elif motor == "ollama" and ollama_state == "ready":
		backend = "ollama"
	elif motor == "claude" and api_key != "":
		backend = "http"
	else:
		backend = "offline"

func set_motor(m: String) -> void:
	motor = m
	save_config()
	if motor == "ollama":
		check_ollama()
	_pick_backend()
	status_changed.emit()

func set_ollama_model(m: String) -> void:
	ollama_model = m.strip_edges()
	save_config()
	ollama_thinks = false
	if ollama_state == "ready":
		_show_model()
		_warm_up()
	status_changed.emit()

func set_ollama_url(u: String) -> void:
	ollama_url = normalize_url(u)
	save_config()
	check_ollama()

# ---------------- Comprobación de Ollama ----------------

## Pregunta a Ollama qué modelos tiene instalados (GET /api/tags).
func check_ollama() -> void:
	if OS.has_feature("web"):
		return
	_probe_gen += 1
	ollama_state = "checking"
	ollama_msg = "Buscando Ollama en " + ollama_url + "…"
	_pick_backend()
	status_changed.emit()
	if _probe_req == null:
		_probe_req = HTTPRequest.new()
		_probe_req.timeout = 4.0
		add_child(_probe_req)
		_probe_req.request_completed.connect(_on_tags)
	_probe_req.cancel_request()
	if _probe_req.request(ollama_url + "/api/tags") != OK:
		_set_down("No se pudo preparar la conexión con " + ollama_url + ".")

func _set_down(msg: String) -> void:
	ollama_state = "no_server"
	ollama_msg = msg
	_pick_backend()
	status_changed.emit()

func _on_tags(result: int, code: int, _h: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or code == 0:
		_set_down("Ollama no está en marcha en " + ollama_url + ". Ábrelo (o escribe «ollama serve» en una terminal) y pulsa «Comprobar».")
		return
	var d = JSON.parse_string(body.get_string_from_utf8())
	if code != 200 or not d is Dictionary or not d.has("models"):
		ollama_state = "error"
		ollama_msg = "En %s responde algo que no es Ollama (código %d)." % [ollama_url, code]
		_pick_backend()
		status_changed.emit()
		return
	ollama_models.clear()
	for it in d.models:
		if it is Dictionary:
			var n := String(it.get("name", it.get("model", "")))
			# los modelos de solo «embeddings» no sirven para conversar
			if n != "" and not "embed" in n.to_lower():
				ollama_models.append(n)
	ollama_models.sort()
	if ollama_models.is_empty():
		ollama_state = "no_models"
		ollama_msg = "Ollama está en marcha pero no tiene ningún modelo. En una terminal escribe: ollama pull " + DEFAULT_OLLAMA_MODEL
		_pick_backend()
		status_changed.emit()
		return
	var found := _match_model(ollama_model)
	if found == "":
		var pref := _match_model(DEFAULT_OLLAMA_MODEL)
		var prev := ollama_model
		ollama_model = pref if pref != "" else String(ollama_models[0])
		ollama_msg = "«%s» no está instalado; uso «%s»." % [prev, ollama_model]
		save_config()
	else:
		ollama_model = found
		ollama_msg = "Ollama listo con «%s»." % ollama_model
	ollama_state = "ready"
	_pick_backend()
	status_changed.emit()
	_show_model()
	_warm_up()

## «gemma3» encaja con «gemma3:latest»; «gemma3:4b» con «gemma3:4b»
func _match_model(m: String) -> String:
	m = m.strip_edges()
	if m == "":
		return ""
	for n in ollama_models:
		if String(n) == m or String(n) == m + ":latest" or String(n).trim_suffix(":latest") == m:
			return String(n)
	return ""

## Mira si el modelo «piensa» antes de hablar (qwen3, deepseek-r1…): se le pide que no lo haga.
func _show_model() -> void:
	if _show_req == null:
		_show_req = HTTPRequest.new()
		_show_req.timeout = 6.0
		add_child(_show_req)
		_show_req.request_completed.connect(_on_show)
	_show_req.cancel_request()
	_show_req.request(ollama_url + "/api/show", ["content-type: application/json"], HTTPClient.METHOD_POST, JSON.stringify({"model": ollama_model}))

func _on_show(result: int, code: int, _h: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or code != 200:
		return
	var d = JSON.parse_string(body.get_string_from_utf8())
	if d is Dictionary and d.get("capabilities", []) is Array:
		ollama_thinks = (d.capabilities as Array).has("thinking")

## Carga el modelo en memoria de antemano para que la primera respuesta no tarde tanto.
func _warm_up() -> void:
	if _warm_req == null:
		_warm_req = HTTPRequest.new()
		_warm_req.timeout = 120.0
		add_child(_warm_req)
	_warm_req.cancel_request()
	# v2.6: carga el modelo con las MISMAS opciones que la conversación (si no, lo recargaría)
	# y deja leídas las reglas comunes a todos los personajes
	var Enc = load("res://scripts/encounters.gd")
	var opts := OLLAMA_OPTIONS.duplicate()
	opts["num_predict"] = 1
	var body := {"model": ollama_model, "stream": false, "keep_alive": OLLAMA_KEEP, "options": opts,
		"messages": [{"role": "system", "content": Enc.CHAT_RULES}, {"role": "user", "content": "(Prueba de micrófono.)"}]}
	if ollama_thinks:
		body["think"] = false
	_warm_req.request(ollama_url + "/api/chat", ["content-type: application/json"], HTTPClient.METHOD_POST, JSON.stringify(body, "", false))

## v2.6: al entrar en una reunión, Ollama lee ya las reglas y la ficha del personaje
## mientras el jugador lee y escribe. Su respuesta solo tendrá que leer lo nuevo.
func preload_chat(messages: Array) -> void:
	if backend != "ollama":
		return
	if _preload_req == null:
		_preload_req = HTTPRequest.new()
		_preload_req.timeout = 150.0
		add_child(_preload_req)
		_preload_req.request_completed.connect(func(_r, _c, _h, _b):
			_preload_busy = false
			if not _queue.is_empty() and _hc_stage == 0:
				_start_next())
	_preload_req.cancel_request()
	var opts := OLLAMA_OPTIONS.duplicate()
	opts["num_predict"] = 1
	var body := {"model": ollama_model, "stream": false, "keep_alive": OLLAMA_KEEP, "options": opts, "messages": messages}
	if ollama_thinks:
		body["think"] = false
	if _preload_req.request(ollama_url + "/api/chat", ["content-type: application/json"], HTTPClient.METHOD_POST, JSON.stringify(body, "", false)) == OK:
		_preload_busy = true
		_preload_t0 = Time.get_ticks_msec()

## true si el modelo elegido es de los pequeños y rápidos
func is_fast_model() -> bool:
	return FAST_MODELS.has(ollama_model) or ollama_model.contains(":1b") or ollama_model.contains(":0.5b") or ollama_model.contains("270m")

# ---------------- Estado para la interfaz ----------------

## true si hay una IA disponible ahora mismo.
func is_configured() -> bool:
	if backend == "web":
		var ok = JavaScriptBridge.eval("!!(window.precioAI && window.precioAI.ready)", true)
		# JavaScriptBridge devuelve los booleanos de JS como 0/1
		return (ok is bool and ok) or ((ok is int or ok is float) and ok != 0)
	return backend == "ollama" or backend == "http"

## Rótulo corto para la cabecera de las reuniones
func short_label() -> String:
	match backend:
		"web":
			return "IA: CLAUDE" if is_configured() else "MODO SIN CONEXIÓN"
		"ollama":
			return "IA: OLLAMA · " + ollama_model.to_upper()
		"http":
			return "IA: CLAUDE"
	if motor == "ollama" and ollama_state == "checking":
		return "BUSCANDO OLLAMA…"
	return "MODO SIN CONEXIÓN"

## true si el jugador quiere Ollama pero no se puede usar (hay que avisarle)
func ollama_problem() -> bool:
	return not OS.has_feature("web") and motor == "ollama" and ollama_state in ["no_server", "no_models", "error"]

func status_text() -> String:
	if backend == "web":
		var s = JavaScriptBridge.eval("(window.precioAI && window.precioAI.state) || 'sin IA'", true)
		return str(s) if s != null else "sin IA"
	match backend:
		"ollama": return "Ollama · " + ollama_model
		"http": return "Claude (clave API)"
	if motor == "ollama":
		return ollama_msg if ollama_msg != "" else "modo sin conexión"
	return "modo sin conexión"

# ---------------- Preguntar ----------------

## Envía el texto y devuelve un identificador. La respuesta llega por reply_ready.
func ask(prompt: String) -> int:
	set_process(true)
	var id := _next_id
	_next_id += 1
	match backend:
		"web":
			JavaScriptBridge.eval("window.precioAsk && window.precioAsk(%d, %s)" % [id, JSON.stringify(prompt)], true)
			_web_pending[id] = Time.get_ticks_msec()
		"ollama", "http":
			_queue.append([id, backend, prompt])
			if _hc_stage == 0:
				_start_next()
		_:
			call_deferred("_emit_fail", id)
	return id

## v2.6: con Ollama manda la conversación por mensajes (más rápido); con los demás, el texto.
func ask_chat(messages: Array, prompt: String) -> int:
	if backend != "ollama":
		return ask(prompt)
	set_process(true)
	var id := _next_id
	_next_id += 1
	_queue.append([id, "ollama", prompt, messages])
	if _hc_stage == 0:
		_start_next()
	return id

func _start_next() -> void:
	if _queue.is_empty():
		return
	# si la precarga de la reunión aún está leyendo la ficha, se espera a que acabe
	# (así la respuesta aprovecha lo ya leído en vez de empezar de cero)
	if _preload_busy and Time.get_ticks_msec() - _preload_t0 < 150000:
		return
	var job: Array = _queue.pop_front()
	_hc_id = int(job[0])
	_hc_kind = "ollama" if String(job[1]) == "ollama" else "claude"
	var prompt := String(job[2])
	_hc_buf = ""
	_hc_text = ""
	_hc_err = false
	_hc_err_msg = ""
	_hc_t0 = Time.get_ticks_msec()
	first_ms = 0
	if _hc_kind == "ollama":
		var u := _split_url(ollama_url)
		_hc_host = String(u.host)
		_hc_port = int(u.port)
		_hc_tls = bool(u.tls)
		_hc_path = String(u.base) + "/api/chat"
		_hc_headers = PackedStringArray(["content-type: application/json", "accept: application/x-ndjson"])
		_hc_timeout = 180000  # la primera vez el modelo tiene que cargarse en memoria
		var msgs: Array = job[3] if job.size() > 3 else [{"role": "system", "content": OLLAMA_SYSTEM}, {"role": "user", "content": prompt}]
		var body := {
			"model": ollama_model,
			"messages": msgs,
			"stream": true,
			"format": reply_schema(),
			"keep_alive": OLLAMA_KEEP,
			"options": OLLAMA_OPTIONS,
		}
		if ollama_thinks:
			body["think"] = false
		# sin ordenar las claves: el orden del esquema decide el orden en que escribe el modelo
		_hc_body = JSON.stringify(body, "", false)
	else:
		_hc_host = API_HOST
		_hc_port = 443
		_hc_tls = true
		_hc_path = API_PATH
		_hc_headers = PackedStringArray(["content-type: application/json", "x-api-key: " + api_key, "anthropic-version: " + API_VERSION, "accept: text/event-stream"])
		_hc_timeout = 60000
		_hc_body = JSON.stringify({
			"model": model,
			"max_tokens": 400,
			"stream": true,
			"output_config": {"effort": "low"},
			"messages": [{"role": "user", "content": prompt}],
		})
	_hc = HTTPClient.new()
	var err := _hc.connect_to_host(_hc_host, _hc_port, TLSOptions.client() if _hc_tls else null)
	if err != OK:
		_hc_err_msg = "no se pudo conectar"
		_hc_stage = 1
		_finish_stream(false)
	else:
		_hc_stage = 1
		set_process(true)

## Esquema JSON que Ollama obliga a cumplir (salida estructurada): el modelo no puede
## inventarse campos ni emociones. El orden deja la frase del personaje al principio
## para poder enseñarla mientras se escribe.
static func reply_schema() -> Dictionary:
	return {
		"type": "object",
		"properties": {
			"emocion": {"type": "string", "enum": EMOTIONS},
			"intensidad": {"type": "integer", "enum": [1, 2, 3]},
			"respuesta": {"type": "string"},
			"intencion": {"type": "string", "enum": INTENTS},
			"oferta": {"type": "integer"},
			"contraoferta": {"type": "integer"},
			"opcion": {"type": "integer"},
			"argumentos": {"type": "array", "items": {"type": "string", "enum": ARGS}},
			"confianza": {"type": "integer", "enum": [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]},
		},
		"required": ["emocion", "intensidad", "respuesta", "intencion", "oferta", "contraoferta", "opcion", "argumentos", "confianza"],
	}

func _emit_fail(id: int) -> void:
	reply_ready.emit(id, false, "")

func _process(delta: float) -> void:
	if _hc_stage != 0:
		_poll_stream()
	elif not _queue.is_empty():
		_start_next()
	if _pull_stage != 0:
		_poll_pull()
	if _web_pending.is_empty():
		# v1.7: sin peticiones en marcha no hace falta vigilar nada cada fotograma
		if _hc_stage == 0 and _queue.is_empty() and _pull_stage == 0:
			set_process(false)
		return
	_poll += delta
	if _poll < 0.1:
		return
	_poll = 0.0
	for id in _web_pending.keys():
		var raw = JavaScriptBridge.eval("window.precioTake ? window.precioTake(%d) : null" % id, true)
		if raw is String and raw != "":
			_web_pending.erase(id)
			_last_part.erase(id)
			var d = JSON.parse_string(raw)
			if d is Dictionary and d.has("text"):
				reply_ready.emit(id, true, String(d.text))
			else:
				reply_ready.emit(id, false, "")
		elif Time.get_ticks_msec() - int(_web_pending[id]) > 60000:
			_web_pending.erase(id)
			_last_part.erase(id)
			reply_ready.emit(id, false, "")
		else:
			var pk = JavaScriptBridge.eval("window.precioPeek ? window.precioPeek(%d) : null" % id, true)
			if pk is String and pk != "":
				var p = JSON.parse_string(pk)
				if p is Dictionary:
					_emit_partial(id, String(p.get("txt", "")), String(p.get("emo", "")))

func _emit_partial(id: int, txt: String, emo: String) -> void:
	if txt == "" or String(_last_part.get(id, "")) == txt:
		return
	_last_part[id] = txt
	partial.emit(id, txt, emo)

## Saca la frase del personaje de un JSON que aún se está escribiendo.
func peek_json(full: String) -> Dictionary:
	var m := _rx_resp.search(full)
	if m == null:
		return {}
	var raw := m.get_string(1)
	var cut := RegEx.create_from_string("\\\\(u[0-9a-fA-F]{0,3})?$")
	raw = cut.sub(raw, "")
	var v = JSON.parse_string("\"" + raw + "\"")
	var txt: String = String(v) if v is String else raw.replace("\\n", " ").replace("\\\"", "\"")
	var e := _rx_emo.search(full)
	return {"txt": txt, "emo": e.get_string(1) if e != null else ""}

func _finish_stream(ok: bool) -> void:
	var id := _hc_id
	var kind := _hc_kind
	if _hc != null:
		_hc.close()
	_hc = null
	_hc_stage = 0
	_last_part.erase(id)
	last_ms = Time.get_ticks_msec() - _hc_t0
	var good := ok and _hc_text != ""
	if kind == "ollama" and not good:
		_on_ollama_failed()
	reply_ready.emit(id, good, _hc_text)
	if not _queue.is_empty():
		call_deferred("_start_next")

## Ollama ha fallado a mitad de partida: se explica y se vuelve a comprobar.
func _on_ollama_failed() -> void:
	if _hc_err_msg.contains("not found"):
		ollama_msg = "El modelo «%s» no está instalado. Escribe en una terminal: ollama pull %s" % [ollama_model, ollama_model]
		check_ollama()
	elif _hc_err_msg != "" and not _hc_err_msg.begins_with("no se pudo"):
		ollama_msg = "Ollama respondió con un error: " + _hc_err_msg.left(160)
		status_changed.emit()
	else:
		check_ollama()

func _poll_stream() -> void:
	if _hc == null:
		_hc_stage = 0
		return
	if Time.get_ticks_msec() - _hc_t0 > _hc_timeout:
		_hc_err_msg = "tiempo agotado"
		_finish_stream(false)
		return
	_hc.poll()
	var st := _hc.get_status()
	match _hc_stage:
		1:
			if st == HTTPClient.STATUS_CONNECTED:
				if _hc.request(HTTPClient.METHOD_POST, _hc_path, _hc_headers, _hc_body) != OK:
					_finish_stream(false)
				else:
					_hc_stage = 2
			elif st in [HTTPClient.STATUS_CANT_CONNECT, HTTPClient.STATUS_CANT_RESOLVE, HTTPClient.STATUS_CONNECTION_ERROR, HTTPClient.STATUS_TLS_HANDSHAKE_ERROR, HTTPClient.STATUS_DISCONNECTED]:
				_hc_err_msg = "no se pudo conectar"
				_finish_stream(false)
		2:
			if st == HTTPClient.STATUS_BODY:
				var code := _hc.get_response_code()
				if code < 200 or code >= 300:
					_hc_err = true
				_hc_stage = 3
			elif st == HTTPClient.STATUS_CONNECTED:
				# respuesta sin cuerpo
				_hc_err = _hc.get_response_code() >= 300
				_finish_stream(false)
			elif st != HTTPClient.STATUS_REQUESTING:
				_hc_err_msg = "no se pudo conectar"
				_finish_stream(false)
		3:
			if st == HTTPClient.STATUS_BODY:
				var chunk := _hc.read_response_body_chunk()
				if chunk.size() > 0:
					_hc_buf += chunk.get_string_from_utf8()
					if _hc_kind == "ollama":
						_parse_ndjson()
					else:
						_parse_sse()
			else:
				if _hc_kind == "ollama":
					_hc_buf += "\n"
					_parse_ndjson()
				else:
					_parse_sse()
				_finish_stream(not _hc_err)

## Ollama manda una línea JSON por trozo: {"message": {"content": "..."}, "done": false}
func _parse_ndjson() -> void:
	var changed := false
	while true:
		var nl := _hc_buf.find("\n")
		if nl < 0:
			break
		var line := _hc_buf.substr(0, nl).strip_edges()
		_hc_buf = _hc_buf.substr(nl + 1)
		if line == "":
			continue
		var ev = JSON.parse_string(line)
		if not ev is Dictionary:
			continue
		if ev.has("error"):
			_hc_err = true
			_hc_err_msg = String(ev.error)
			continue
		var msg = ev.get("message", {})
		if msg is Dictionary:
			var c := String(msg.get("content", ""))
			if c != "":
				_hc_text += c
				changed = true
	if changed and not _hc_err:
		var p := peek_json(_hc_text)
		if not p.is_empty():
			if first_ms == 0 and String(p.txt) != "":
				first_ms = Time.get_ticks_msec() - _hc_t0
			_emit_partial(_hc_id, String(p.txt), String(p.emo))

func _parse_sse() -> void:
	var changed := false
	while true:
		var nl := _hc_buf.find("\n")
		if nl < 0:
			break
		var line := _hc_buf.substr(0, nl).strip_edges()
		_hc_buf = _hc_buf.substr(nl + 1)
		if not line.begins_with("data:"):
			continue
		var ev = JSON.parse_string(line.substr(5).strip_edges())
		if not ev is Dictionary:
			continue
		var typ := String(ev.get("type", ""))
		if typ == "content_block_delta":
			var dl = ev.get("delta", {})
			if dl is Dictionary and String(dl.get("type", "")) == "text_delta":
				_hc_text += String(dl.get("text", ""))
				changed = true
		elif typ == "message_delta":
			var md = ev.get("delta", {})
			if md is Dictionary and String(md.get("stop_reason", "")) == "refusal":
				_hc_err = true
		elif typ == "error":
			_hc_err = true
	if changed and not _hc_err:
		var p := peek_json(_hc_text)
		if not p.is_empty():
			_emit_partial(_hc_id, String(p.txt), String(p.emo))

# ---------------- v2.6: descargar modelos desde el juego ----------------

## Descarga un modelo con la API de Ollama (POST /api/pull), sin abrir la terminal.
func pull_model(m: String) -> void:
	if pull_busy or OS.has_feature("web"):
		return
	pull_name = m
	pull_busy = true
	_pull_buf = ""
	_pull_err = ""
	_pull_done = false
	_pull_last = 0
	var u := _split_url(ollama_url)
	_pull_hc = HTTPClient.new()
	if _pull_hc.connect_to_host(String(u.host), int(u.port), TLSOptions.client() if bool(u.tls) else null) != OK:
		_pull_end(false, "no se pudo conectar con Ollama")
		return
	_pull_stage = 1
	set_process(true)
	pull_progress.emit("Conectando con Ollama para descargar %s…" % m)

func _pull_end(ok: bool, msg: String) -> void:
	if _pull_hc != null:
		_pull_hc.close()
	_pull_hc = null
	_pull_stage = 0
	pull_busy = false
	if ok:
		pull_progress.emit("%s descargado. Ya lo puedes usar." % pull_name)
		ollama_model = pull_name
		save_config()
		check_ollama()
	else:
		pull_progress.emit("No se pudo descargar %s: %s" % [pull_name, msg])

func _poll_pull() -> void:
	if _pull_hc == null:
		_pull_stage = 0
		return
	_pull_hc.poll()
	var st := _pull_hc.get_status()
	match _pull_stage:
		1:
			if st == HTTPClient.STATUS_CONNECTED:
				var base := String(_split_url(ollama_url).base)
				if _pull_hc.request(HTTPClient.METHOD_POST, base + "/api/pull", PackedStringArray(["content-type: application/json"]), JSON.stringify({"model": pull_name, "stream": true})) != OK:
					_pull_end(false, "no se pudo pedir la descarga")
				else:
					_pull_stage = 2
			elif st in [HTTPClient.STATUS_CANT_CONNECT, HTTPClient.STATUS_CANT_RESOLVE, HTTPClient.STATUS_CONNECTION_ERROR, HTTPClient.STATUS_DISCONNECTED]:
				_pull_end(false, "Ollama no está en marcha")
		2:
			if st == HTTPClient.STATUS_BODY:
				_pull_stage = 3
			elif st != HTTPClient.STATUS_REQUESTING:
				_pull_end(false, "Ollama no respondió")
		3:
			if st == HTTPClient.STATUS_BODY:
				var chunk := _pull_hc.read_response_body_chunk()
				if chunk.size() > 0:
					_pull_buf += chunk.get_string_from_utf8()
					_parse_pull()
			else:
				_pull_buf += "\n"
				_parse_pull()
				if _pull_err != "":
					_pull_end(false, _pull_err)
				else:
					_pull_end(_pull_done, "la descarga se cortó")

## Lee el progreso de la descarga; devuelve true si Ollama dijo «success».
func _parse_pull() -> bool:
	var done := false
	while true:
		var nl := _pull_buf.find("\n")
		if nl < 0:
			break
		var line := _pull_buf.substr(0, nl).strip_edges()
		_pull_buf = _pull_buf.substr(nl + 1)
		var ev = JSON.parse_string(line) if line != "" else null
		if not ev is Dictionary:
			continue
		if ev.has("error"):
			_pull_err = String(ev.error)
			continue
		var stt := String(ev.get("status", ""))
		if stt == "success":
			done = true
			_pull_done = true
		var total := float(ev.get("total", 0))
		var comp := float(ev.get("completed", 0))
		var now := Time.get_ticks_msec()
		if total > 0 and now - _pull_last > 400:
			_pull_last = now
			pull_progress.emit("Descargando %s… %d %% (%.0f de %.0f MB)" % [pull_name, int(comp * 100.0 / total), comp / 1048576.0, total / 1048576.0])
		elif total <= 0 and stt != "" and now - _pull_last > 400:
			_pull_last = now
			pull_progress.emit("Descargando %s… %s" % [pull_name, stt])
	return done
