# Unda · prototyp aplikacji (PWA)

Klikalna aplikacja Unda na telefon (ZL-002). Statyczne pliki, bez budowania: to, co w tym folderze, idzie 1:1 na GitHub Pages.

## Pliki
- `index.html`, `app.css`, `app.js` – ekrany 1:1 z Figmy (🎨 Design, 4:6), logika stanów, odtwarzacz, panele.
- `wave.js` – silnik fali, przycisk mikrofonu i `parse()` skopiowane 1:1 z `../wave-lab/index.html` (ustawienia startowe z `DEF`).
- `manifest.webmanifest`, `sw.js` – PWA (tryb standalone, cache offline). Przy zmianie plików podbij `V` w `sw.js`.
- `assets/` – ikony z Figmy, ikona aplikacji (426:1059), rendery WebP, klatki otwierania etui (WebP, 30 kl./s), muzyka.
- `tools/prepare_assets.py` – odtwarza `assets/` ze źródeł w `01-materialy/` (uruchom z folderu `Projects/Unda`).
- `tools/serve.mjs` – lokalny serwer: `node tools/serve.mjs 8742` → http://127.0.0.1:8742
- `tools/qa.mjs` – zrzuty porównawcze, kl./s, test instalacji PWA w Chrome bez okna: `node app/tools/qa.mjs app-qa/zrzuty` (z folderu `03-prototyp`, serwer musi działać).

## Adresy pomocnicze
- `?reset=1` – czyści wszystko (onboarding, gatunki, EQ, Wave Lab).
- `?debug=1` – panel do wymuszania stanów (przycisk „–” zwija panel).
- `?fig=1` – geometria jak w Figmie (miejsce na pasek statusu i wskaźnik), do zrzutów.
- `?shot=<stan>` – od razu dany stan, bez panelu (np. `sound-result`, `buds-disconnected`, `pairing-notfound`).

## Uwagi techniczne
- Animacja etui to klatki WebP rysowane na canvasie: Safari na iOS nie odtwarza WebM z przezroczystością.
- Dźwięk: `<audio>` → Web Audio (5 pasm: 60 lowshelf, 250/1k/4k peaking, 12k highshelf, EQ −1…1 = ±9 dB, przedwzmacniacz obniża głośność przy podbiciach) → głośność. Startuje po pierwszym dotknięciu.
- Mikrofon: Web Speech API (`webkitSpeechRecognition`, en-US). Bez wsparcia przycisk mikrofonu ustawia kursor w polu tekstowym.
