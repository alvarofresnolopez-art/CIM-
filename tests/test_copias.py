"""Copias de seguridad diarias."""
import os
import sqlite3

import copias


def test_copia_diaria_y_limpieza(tmp_path, monkeypatch):
    bd = tmp_path / "a.db"
    con = sqlite3.connect(bd)
    con.execute("CREATE TABLE t (x)")
    con.execute("INSERT INTO t VALUES (1)")
    con.commit()
    con.close()
    carpeta = tmp_path / "copias"
    monkeypatch.setattr(copias, "CARPETA", str(carpeta))
    monkeypatch.setattr(copias, "MANTENER", 2)
    carpeta.mkdir()
    for dia in ("2020-01-01", "2020-01-02", "2020-01-03"):
        (carpeta / f"almacen-{dia}.db").write_bytes(b"")
    destino = copias.hacer_copia(str(bd))
    assert destino and os.path.exists(destino)
    assert copias.hacer_copia(str(bd)) is None            # una sola copia al día
    assert sorted(os.listdir(carpeta))[0] == "almacen-2020-01-03.db"
    assert len(os.listdir(carpeta)) == 2
    assert sqlite3.connect(destino).execute("SELECT x FROM t").fetchone()[0] == 1
