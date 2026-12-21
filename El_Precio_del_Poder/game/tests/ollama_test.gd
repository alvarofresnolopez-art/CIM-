extends SceneTree
## Prueba de la conexión con Ollama (uso: godot --headless --path game -s res://tests/ollama_test.gd)
## Necesita Ollama (o un servidor que imite su API) en OLLAMA_HOST o 127.0.0.1:11434.
const AIAdapterScript = preload("res://scripts/ai_adapter.gd")
const GameStateScript = preload("res://scripts/game_state.gd")
const Enc = preload("res://scripts/encounters.gd")
var ai
var got := {}

func _init() -> void:
	ai = AIAdapterScript.new()
	ai.motor = "ollama"
	root.add_child(ai)
	ai.reply_ready.connect(func(id, ok, text): got[id] = [ok, text])
	ai.partial.connect(func(id, t, e): print("  … ", t.left(60), " [", e, "]"))
	_run()

func _wait_for(cond: Callable, secs: float) -> bool:
	var t0 := Time.get_ticks_msec()
	while not cond.call():
		if Time.get_ticks_msec() - t0 > secs * 1000.0:
			return false
		await process_frame
	return true

func _run() -> void:
	await process_frame
	ai.set_motor("ollama")
	await _wait_for(func(): return ai.ollama_state != "checking", 6.0)
	print("estado: ", ai.ollama_state, " · ", ai.ollama_msg, " · modelos: ", ai.ollama_models, " · backend: ", ai.backend)
	if ai.backend != "ollama":
		print("OLLAMA NO DISPONIBLE")
		quit(1)
		return
	var state = GameStateScript.new()
	state.new_game(7)
	var enc := {"kind": "meeting", "fid": "unions", "loc": "unions", "history": [], "turns": 0, "done": false, "req": -1, "emotion": "neutral"}
	Enc.setup_deal(state, enc)
	enc.history.append({"who": "npc", "text": Enc.opener(state, enc) + " " + Enc.demand_line(state, enc)})
	ai.preload_chat(Enc.chat_preload(state, enc))
	var prev: Array = []
	var ok_all := true
	for turn in ["Te doy 15 millones y ni uno más.", "Vale, 20 millones y cerramos."]:
		enc.history.append({"who": "player", "text": turn})
		enc.turns = int(enc.turns) + 1
		var msgs: Array = Enc.chat_messages(state, enc)
		# lo ya enviado (salvo la nota del último mensaje) debe repetirse igual: así Ollama reutiliza su caché
		for i in range(prev.size() - 1):
			if JSON.stringify(prev[i]) != JSON.stringify(msgs[i]):
				print("PREFIJO CAMBIADO en el mensaje ", i)
				ok_all = false
		prev = msgs
		var id: int = ai.ask_chat(msgs, Enc.build_prompt(state, enc, turn))
		var ok := await _wait_for(func(): return got.has(id), 180.0)
		print("turno ", enc.turns, ": ok=", ok and got[id][0], " en ", ai.last_ms, " ms (primeras palabras ", ai.first_ms, " ms)")
		var r: Dictionary = Enc.parse_ai(String(got.get(id, [false, ""])[1]), Enc.options(state, enc).size())
		print("  ", r.get("respuesta", "(vacía)"), " · ", r.get("intencion", ""))
		if r.is_empty():
			ok_all = false
		enc.history.append({"who": "npc", "text": String(r.get("respuesta", "..."))})
	var sys_len: int = String(prev[0].content).length()
	print("ficha+reglas: ", sys_len, " caracteres; mensajes: ", prev.size())
	# descarga de un modelo desde el juego
	if OS.get_environment("PRECIO_TEST_PULL") != "":
		ai.pull_progress.connect(func(t): print("  pull: ", t))
		ai.pull_model("gemma3:1b")
		await _wait_for(func(): return not ai.pull_busy, 60.0)
		await _wait_for(func(): return ai.ollama_state == "ready" and ai.ollama_models.has("gemma3:1b"), 8.0)
		print("modelos tras descargar: ", ai.ollama_models, " · en uso: ", ai.ollama_model)
	quit(0 if ok_all else 1)
