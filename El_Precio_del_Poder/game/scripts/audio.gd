extends Node
## Sonido y música del juego. Todo el audio es sintetizado y original (assets/sfx).
## La música cambia entre calma y tensión según el estado del gobierno.

const SFX := ["key", "click", "boot", "printer", "stamp", "paper", "phone", "notify", "alert", "murmur", "applause"]
const SETTINGS := "user://audio.cfg"

var streams: Dictionary = {}
var pool: Array = []
var music_a: AudioStreamPlayer
var music_b: AudioStreamPlayer
var current_mood := ""
var muted := false
var loops: Dictionary = {}
var _key_t := 0.0

func _ready() -> void:
	for n in SFX + ["music_calm", "music_tense"]:
		# la música va en OGG (pesa mucho menos); los efectos cortos en WAV
		for ext in ["ogg", "wav"]:
			var p := "res://assets/sfx/%s.%s" % [n, ext]
			if ResourceLoader.exists(p):
				streams[n] = load(p)
				break
	for i in 8:
		var pl := AudioStreamPlayer.new()
		add_child(pl)
		pool.append(pl)
	music_a = _music_player()
	music_b = _music_player()
	var cfg := ConfigFile.new()
	if cfg.load(SETTINGS) == OK:
		muted = bool(cfg.get_value("audio", "muted", false))
	_apply_mute()

func _music_player() -> AudioStreamPlayer:
	var m := AudioStreamPlayer.new()
	m.volume_db = -80.0
	add_child(m)
	m.finished.connect(_on_music_end.bind(m))
	return m

func _on_music_end(m: AudioStreamPlayer) -> void:
	# Bucle manual: vuelve a empezar la pista mientras siga sonando
	if m.volume_db > -60.0 and m.stream != null:
		m.play()

func play(name: String, vol_db: float = 0.0, pitch: float = 1.0) -> void:
	if muted or not streams.has(name):
		return
	for pl in pool:
		if not pl.playing:
			pl.stream = streams[name]
			pl.volume_db = vol_db
			pl.pitch_scale = pitch
			pl.play()
			return

func key() -> void:
	# Tecleo: limita la frecuencia y varía un poco el tono
	var now := Time.get_ticks_msec() / 1000.0
	if now - _key_t < 0.035:
		return
	_key_t = now
	play("key", -6.0, randf_range(0.85, 1.2))

func loop(name: String, on: bool, vol_db: float = -8.0) -> void:
	if on:
		if loops.has(name) or not streams.has(name):
			return
		var pl := AudioStreamPlayer.new()
		pl.stream = streams[name]
		pl.volume_db = vol_db
		add_child(pl)
		pl.finished.connect(pl.play)
		pl.play()
		loops[name] = [pl, vol_db]
	elif loops.has(name):
		var pl: AudioStreamPlayer = loops[name][0]
		loops.erase(name)
		var tw := create_tween()
		tw.tween_property(pl, "volume_db", -60.0, 0.6)
		tw.tween_callback(pl.queue_free)

func set_mood(mood: String) -> void:
	# mood: "calm" o "tense"; cruza las dos pistas en 2 segundos
	if mood == current_mood:
		return
	current_mood = mood
	var incoming := music_a if music_a.stream == null or music_a.volume_db <= -60.0 else music_b
	var outgoing := music_b if incoming == music_a else music_a
	incoming.stream = streams.get("music_" + mood)
	if incoming.stream == null:
		return
	incoming.volume_db = -60.0
	incoming.play()
	var target := -13.0
	var tw := create_tween().set_parallel(true)
	tw.tween_property(incoming, "volume_db", target, 2.0)
	if outgoing.playing:
		tw.tween_property(outgoing, "volume_db", -80.0, 2.0)
		tw.chain().tween_callback(outgoing.stop)

func toggle_mute() -> bool:
	muted = not muted
	_apply_mute()
	var cfg := ConfigFile.new()
	cfg.set_value("audio", "muted", muted)
	cfg.save(SETTINGS)
	return muted

func _apply_mute() -> void:
	var bus := AudioServer.get_bus_index("Master")
	AudioServer.set_bus_mute(bus, muted)
