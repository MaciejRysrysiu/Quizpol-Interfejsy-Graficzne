#!/usr/bin/env python3
"""
QuizPol — Lokalny serwer deweloperski (bez zewnętrznych zależności).
- Serwuje stronę statyczną (index.html, tworzenie-quiz.html, rozwiaz-quiz.html) bez cache
- GET  /api/quizy       -> automatycznie skanuje wszystkie pliki *.json w folderze quizy/
- GET  /api/quizy/<id>  -> zwraca konkretny quiz JSON
- POST /api/quizy       -> zapisuje nowy quiz jako quizy/<id>.json i aktualizuje quizy/manifest.json
"""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse
import json
import os
import re
import sys

ROOT_DIR = Path(__file__).resolve().parent
QUIZ_DIR = ROOT_DIR / "quizy"
MANIFEST_NAME = "manifest.json"


def sanitize_id(raw_id: str) -> str:
    polish = str.maketrans("ąćęłńóśźżĄĆĘŁŃÓŚŹŻ", "acelnoszzACELNOSZZ")
    cleaned = raw_id.translate(polish)
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "-", cleaned).strip("-")
    return cleaned or "Nowy-Quiz"


def list_quiz_files():
    QUIZ_DIR.mkdir(parents=True, exist_ok=True)
    files = [
        p for p in QUIZ_DIR.glob("*.json")
        if p.name.lower() != MANIFEST_NAME
    ]
    files.sort(key=lambda p: p.name.lower())
    return files


def sync_manifest():
    files = [p.name for p in list_quiz_files()]
    manifest_path = QUIZ_DIR / MANIFEST_NAME
    manifest_path.write_text(
        json.dumps(files, ensure_ascii=False, indent=4) + "\n",
        encoding="utf-8",
    )


def load_all_quizzes():
    quizzes = []
    for path in list_quiz_files():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict) and data.get("tytul"):
                data.setdefault("id", path.stem)
                quizzes.append(data)
        except Exception as exc:
            print(f"[QuizPol] Pominięto niepoprawny plik {path.name}: {exc}", file=sys.stderr)
    return quizzes


class QuizPolHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def end_headers(self):
        # Wyłącz agresywne cachowanie w przeglądarce (zapobiega ładowaniu starych plików JS/CSS)
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def send_json(self, status_code: int, payload):
        body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path in ("/api/quizy", "/api/quizy/"):
            sync_manifest()
            self.send_json(200, load_all_quizzes())
            return

        if path.startswith("/api/quizy/"):
            req_id = unquote(path[len("/api/quizy/"):]).strip("/")
            direct_path = QUIZ_DIR / f"{sanitize_id(req_id)}.json"
            if direct_path.is_file() and direct_path.parent == QUIZ_DIR:
                try:
                    data = json.loads(direct_path.read_text(encoding="utf-8"))
                    data.setdefault("id", direct_path.stem)
                    self.send_json(200, data)
                    return
                except Exception:
                    pass

            for quiz in load_all_quizzes():
                if str(quiz.get("id", "")).lower() == req_id.lower():
                    self.send_json(200, quiz)
                    return

            self.send_json(404, {"error": "Nie znaleziono quizu."})
            return

        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path not in ("/api/quizy", "/api/quizy/"):
            self.send_json(404, {"error": "Nieznany endpoint."})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length).decode("utf-8")
            payload = json.loads(raw_body)
        except Exception:
            self.send_json(400, {"error": "Niepoprawny format danych JSON."})
            return

        if not isinstance(payload, dict):
            self.send_json(400, {"error": "Oczekiwano obiektu JSON z danymi quizu."})
            return

        tytul = str(payload.get("tytul", "")).strip()
        opis = str(payload.get("opis", "")).strip()
        pytania = payload.get("Pytania")
        if pytania is None:
            pytania = payload.get("pytania")

        if not tytul:
            self.send_json(400, {"error": "Podaj nazwę quizu."})
            return

        if not opis:
            self.send_json(400, {"error": "Wpisz opis quizu."})
            return

        if not isinstance(pytania, list) or len(pytania) == 0:
            self.send_json(400, {"error": "Quiz musi zawierać co najmniej jedno pytanie."})
            return

        validated_questions = []
        for idx, q in enumerate(pytania, start=1):
            if not isinstance(q, dict):
                self.send_json(400, {"error": f"Niepoprawny format pytania nr {idx}."})
                return
            tresc = str(q.get("tresc", "")).strip()
            if not tresc:
                self.send_json(400, {"error": f"Uzupełnij treść pytania nr {idx}."})
                return
            odp_raw = q.get("odpowiedzi")
            if not isinstance(odp_raw, list) or len(odp_raw) < 2:
                self.send_json(400, {"error": f"Pytanie nr {idx} musi zawierać odpowiedzi."})
                return
            odpowiedzi = [str(a).strip() for a in odp_raw]
            for a_idx, ans in enumerate(odpowiedzi, start=1):
                if not ans:
                    self.send_json(400, {"error": f"Uzupełnij odpowiedź {a_idx} w pytaniu nr {idx}."})
                    return
            try:
                poprawna = int(q.get("poprawna", 0))
            except (TypeError, ValueError):
                poprawna = 0
            if poprawna < 0 or poprawna >= len(odpowiedzi):
                poprawna = 0
            validated_questions.append({
                "tresc": tresc,
                "odpowiedzi": odpowiedzi,
                "poprawna": poprawna,
            })

        base_id = sanitize_id(str(payload.get("id") or tytul))
        QUIZ_DIR.mkdir(parents=True, exist_ok=True)
        final_id = base_id
        counter = 2
        while (QUIZ_DIR / f"{final_id}.json").exists():
            final_id = f"{base_id}-{counter}"
            counter += 1

        kategorie = payload.get("kategorie")
        if not isinstance(kategorie, list):
            kat_str = str(payload.get("kategoria", "")).strip()
            kategorie = [k.strip() for k in kat_str.split(",") if k.strip()] if kat_str else []
        else:
            kategorie = [str(k).strip() for k in kategorie if str(k).strip()]

        quiz_to_save = {
            "id": final_id,
            "tytul": tytul,
            "kategoria": kategorie[0] if kategorie else "",
            "opis": opis,
            "Pytania": validated_questions,
        }
        if kategorie:
            quiz_to_save["kategorie"] = kategorie

        file_path = QUIZ_DIR / f"{final_id}.json"
        try:
            file_path.write_text(
                json.dumps(quiz_to_save, ensure_ascii=False, indent=4) + "\n",
                encoding="utf-8",
            )
            sync_manifest()
        except OSError as exc:
            self.send_json(500, {"error": f"Nie udało się zapisać pliku na dysku: {exc}"})
            return

        print(f"[QuizPol] Zapisano nowy quiz: {file_path}")
        self.send_json(201, {
            "ok": True,
            "fileName": file_path.name,
            "quiz": quiz_to_save,
        })


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8000"))
    sync_manifest()
    server = ThreadingHTTPServer(("127.0.0.1", port), QuizPolHandler)
    print(f"QuizPol uruchomiony pod adresem: http://localhost:{port}")
    print(f"Katalog quizów JSON: {QUIZ_DIR}")
    print("Naciśnij Ctrl+C, aby zatrzymać serwer.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nZamykanie serwera QuizPol...")
        server.server_close()


if __name__ == "__main__":
    main()
