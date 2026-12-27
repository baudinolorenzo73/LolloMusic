LolloMusic v1.0.0 - Lorenzo Baudino
==================================
PWA per riferimenti Spotify e file audio propri o autorizzati.

WINDOWS 10/11
1. Estrarre tutto lo ZIP in una cartella.
2. Installare Python 3 se non presente (python.org).
3. Per la conversione: installare FFmpeg e renderlo disponibile nel PATH,
   oppure mettere ffmpeg.exe nella stessa cartella di server.py.
4. Avviare Avvia-Windows.bat. Aprire http://127.0.0.1:8765/ se necessario.
5. In Chrome/Edge scegliere Installa PWA dal menu o dal pulsante disponibile.
   Mantenere aperto il server per convertire (max 100 MB per file).
   Nessuna dipendenza Python aggiuntiva.

GITHUB PAGES / ANDROID
Pubblicare il contenuto della cartella LolloMusic come sito statico HTTPS.
Aprire l'indirizzo con Chrome e scegliere Installa app/Aggiungi alla schermata
Home. Il file index.html non va aperto direttamente dal filesystem.
Su GitHub Pages funziona l'archivio, l'importazione e riproduzione locale;
non funziona FFmpeg (backend sul PC locale). Non esporre server.py a Internet.
Non sono inclusi un APK o un EXE precompilato.

FUNZIONI
- Importazione file audio, rilevamento identici tramite SHA-256, riproduzione
  secondo i codec supportati dal browser, ricerca e modifica dei metadati
  nell'archivio (non riscrive i tag ID3 del file).
- Link Spotify a brano, album o playlist, aggiunti anche in blocco.
  Titoli e artisti si possono modificare manualmente. Il link non viene
  espanso nei brani della playlist e non estrae l'audio o le copertine.
- Esportazione/importazione JSON dei riferimenti e dei relativi metadati.
  Il JSON non include audio; conservare sempre i file originali.
- Salvataggio dei file audio già importati. Il convertitore locale li
  converte tramite FFmpeg in MP3, FLAC, M4A, WAV, OGG e li salva.
- PWA offline dopo il primo caricamento online riuscito.
  I dati IndexedDB sono separati per browser, profilo e indirizzo del sito.
  Cancellare dati del sito può eliminare la libreria; tenere una copia.
- Nessun login Spotify, no scraping, no download di audio da Spotify.

ROADMAP: integrazione metadati ufficiali Spotify (previa configurazione),
backup audio completo, copertine locali, installatori Windows e Android.
