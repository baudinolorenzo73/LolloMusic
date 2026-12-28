LolloMusic v1.2.0 - Lorenzo Baudino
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

IMPORTA DA EXPORTIFY (anche senza Premium)
Esporta le playlist da https://exportify.net e usa "Importa CSV Exportify"
nel pannello "Archivio e conversione". Si possono scegliere più file.
Vengono salvati i riferimenti ai brani, non l'audio.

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
- Accesso Spotify tramite PKCE, senza Client Secret. No scraping, no download di audio da Spotify.

CONFIGURAZIONE SPOTIFY (v1.1.0)
1. Per mantenere il tuo URI http://127.0.0.1:8080/callback usa
   Avvia-Windows-8080.bat. In alternativa Avvia-Windows.bat usa 8765,
   che mantiene la libreria della v1.0.0; registra in Dashboard
   http://127.0.0.1:8765/callback.
2. Clicca Importa spo.env e scegli il tuo file esistente.
   Chiavi supportate: SPOTIFY_CLIENT_ID, SPOTIPY_CLIENT_ID, CLIENT_ID,
   SPOTIFY_ID; REDIRECT_URI e SCOPE con o senza prefissi Spotify.
   Il Client Secret viene ignorato. Viene salvato solo il Client ID.
3. Controlla l'URI mostrato e registralo esattamente nella tua app su
   https://developer.spotify.com/dashboard. Per GitHub Pages copialo
   dall'app pubblicata: è https://.../index.html nella directory PWA.
4. Clicca Connetti Spotify; effettua login e autorizza i due permessi
   playlist-read-private e playlist-read-collaborative.
5. Le mie playlist mostra i dati accessibili; Vedi brani apre la lista.
   Carica altri gestisce la paginazione. Salva link o Salva riferimenti
   visibili salva i riferimenti senza duplicati. Esporta CSV esporta
   quelli visibili; Esporta elenco JSON esporta la libreria riferimenti.
   Modifica un audio locale e scegli un riferimento per associarlo.
6. Disconnetti cancella i token della sessione della PWA. Per revocare
   l'autorizzazione, usa anche le impostazioni del tuo account Spotify.

NOTE
- Spotify Personal tier (ex Development Mode) prevede Premium e
  restrizioni API/utenti: verifica il tuo Dashboard. Il 403 può dipendere
  dalle autorizzazioni e non dal file env.
- Non inviare il tuo spo.env; non copiarlo nella cartella da pubblicare.
  Il file .gitignore protegge i deploy Git ma non le copie manuali.
  Il server locale vieta l'accesso a file non previsti, inclusi .env.
- PKCE: il codice OAuth è scambiato nel browser; token limitati alla
  sessione del browser. Le richieste API richiedono Internet.
- In PWA Android il login va concluso nella stessa sessione/scheda.
- Gli archivi su 8080, 8765 e GitHub Pages sono separati per origine.
  Per mantenere l'archivio della v1.0.0 usa 8765. Per passare a 8080
  esporta e reimporta i riferimenti; conserva i file audio originali.
- Non vengono estratti né scaricati stream o audio Spotify.
- Riferimenti: https://developer.spotify.com/personal/documentation/web-api/concepts/authorization-code-pkce-flow
  https://developer.spotify.com/personal/documentation/web-api/concepts/redirect_uri
  https://developer.spotify.com/personal/documentation/web-api/references/changes/december-2026
ROADMAP: backup audio completo, installatori Windows e Android.
