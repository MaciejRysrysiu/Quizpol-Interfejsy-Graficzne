@echo off
cd /d "%~dp0"
echo Uruchamianie serwera QuizPol na http://localhost:8000/index.html ...
start "" http://localhost:8000/index.html
python server.py 8000
pause
