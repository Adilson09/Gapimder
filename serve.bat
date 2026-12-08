@echo off
rem Serve the site on http://127.0.0.1:8000 (or the port given) and open a browser.
cd /d "%~dp0"
where py >nul 2>nul && (py -3 serve.py %*) || (python serve.py %*)
