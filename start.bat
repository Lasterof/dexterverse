@echo off
title DEXTER FAN PORTAL
echo ========================================================
echo   🩸 DEXTER FAN - ВСЕЛЕННАЯ ДЕКСТЕРА МОРГАНА
echo   Сериалы: Декстер (1-8), Новая кровь, Первородный грех, Воскрешение
echo   Плеер: Full HD 1080p Без рекламы (LostFilm, HDRezka, NovaFilm)
echo ========================================================
echo.
echo Запуск продакшн-сервера на http://localhost:3005...
start /b cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3005"
npm start
pause
