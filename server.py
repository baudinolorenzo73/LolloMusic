"""Local LolloMusic PWA server; accepts only uploaded local audio bytes."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs, unquote
import json, shutil, subprocess, tempfile, os, threading, webbrowser, argparse

ROOT = Path(__file__).resolve().parent
FFMPEG = shutil.which("ffmpeg") or (str(ROOT / "ffmpeg.exe") if (ROOT / "ffmpeg.exe").is_file() else None)
FORMATS = {"mp3": ["-c:a", "libmp3lame", "-q:a", "2"], "flac": ["-c:a", "flac"], "m4a": ["-c:a", "aac", "-b:a", "192k"], "wav": ["-c:a", "pcm_s16le"], "ogg": ["-c:a", "libvorbis", "-q:a", "5"]}
MIME = {"mp3":"audio/mpeg","flac":"audio/flac","m4a":"audio/mp4","wav":"audio/wav","ogg":"audio/ogg"}
MAX_BYTES = 100 * 1024 * 1024
LOCK = threading.BoundedSemaphore(2)

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def reply(self, status, data, mime="text/plain; charset=utf-8"):
        if isinstance(data, str): data=data.encode()
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(data)))
        self.send_header("Cache-Control","no-store")
        self.end_headers()
        self.wfile.write(data)
    def log_request(self, code="-", size="-"):
        # Never log OAuth authorization codes or query strings.
        self.log_message("%s %s %s", self.command, urlsplit(self.path).path, code)
    def end_headers(self):
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("X-Content-Type-Options","nosniff")
        super().end_headers()
    def safe_static(self):
        path=unquote(urlsplit(self.path).path)
        permitted={"/","/index.html","/callback","/style.css","/app.js","/spotify.js","/youtube.js","/update.js","/version.json","/sw.js","/manifest.webmanifest","/README.txt","/assets/cyberpunk-theme.css","/assets/icon-192.png","/assets/icon-512.png","/assets/lollo-logo.png"}
        if self.headers.get("Host") not in (f"127.0.0.1:{self.server.server_port}",f"localhost:{self.server.server_port}"):
            self.reply(403,"Host non autorizzato");return False
        if path not in permitted:
            self.reply(404,"File non disponibile");return False
        if path=="/callback": self.path="/index.html"
        return True
    def do_HEAD(self):
        if self.safe_static(): super().do_HEAD()
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=="/api/status":
            self.reply(200,json.dumps({"lollomusic":True,"ffmpeg":bool(FFMPEG)}),"application/json")
        elif path.startswith("/api/"):
            self.reply(404,"Endpoint non trovato")
        else:
            if self.safe_static(): super().do_GET()
    def do_POST(self):
        u=urlsplit(self.path)
        if u.path!="/api/convert":
            self.reply(404,"Endpoint non trovato"); return
        origin=self.headers.get("Origin")
        if origin not in (f"http://127.0.0.1:{self.server.server_port}",f"http://localhost:{self.server.server_port}"):
            self.reply(403,"Origine non autorizzata");return
        if self.headers.get("Host") not in (f"127.0.0.1:{self.server.server_port}",f"localhost:{self.server.server_port}"):
            self.reply(403,"Host non autorizzato");return
        if self.headers.get_content_type()!="application/octet-stream":
            self.reply(415,"Carica esclusivamente un file audio");return
        fmt=parse_qs(u.query).get("format",[""])[0]
        if fmt not in FORMATS:
            self.reply(400,"Formato non valido");return
        if not FFMPEG:
            self.reply(503,"FFmpeg non installato");return
        try: count=int(self.headers.get("Content-Length","0"))
        except ValueError: count=0
        if not 0<count<=MAX_BYTES:
            self.reply(413,"Dimensione non valida (max 100 MB)"); return
        if not LOCK.acquire(blocking=False):
            self.reply(429,"Convertitore occupato"); return
        try:
            self.connection.settimeout(120)
            with tempfile.TemporaryDirectory(prefix="lollomusic-") as tmp:
                source=Path(tmp)/"source.audio"; output=Path(tmp)/("converted."+fmt)
                with source.open("wb") as file:
                    remain=count
                    while remain:
                        chunk=self.rfile.read(min(remain,1024*1024))
                        if not chunk: raise ValueError("File incompleto")
                        file.write(chunk);remain-=len(chunk)
                # Disable network protocols and playlist demuxers; process a local audio stream.
                command=[FFMPEG,"-nostdin","-hide_banner","-loglevel","error","-protocol_whitelist","file,pipe","-format_whitelist","mp3,flac,wav,mov,ogg,aac,asf,aiff,matroska,webm","-i",str(source),"-map","0:a:0","-vn","-sn","-dn","-map_metadata","-1",*FORMATS[fmt],"-fs",str(250*1024*1024),"-y",str(output)]
                result=subprocess.run(command,capture_output=True,timeout=240)
                if result.returncode or not output.is_file() or output.stat().st_size>=249*1024*1024:
                    self.reply(422,"Conversione fallita: file audio non valido o troppo grande.");return
                self.send_response(200);self.send_header("Content-Type",MIME[fmt]);self.send_header("Content-Length",str(output.stat().st_size));self.send_header("Cache-Control","no-store");self.end_headers()
                with output.open("rb") as f: shutil.copyfileobj(f,self.wfile)
        except (OSError,ValueError,subprocess.TimeoutExpired):
            try:self.reply(422,"Conversione interrotta o file non valido")
            except OSError:pass
        finally:LOCK.release()

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--port",type=int,default=8765);parser.add_argument("--no-browser",action="store_true");args=parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1",args.port),Handler) as server:
        url=f"http://127.0.0.1:{server.server_port}/"
        print(f"LolloMusic: {url}\nFFmpeg: {'OK' if FFMPEG else 'non trovato'}",flush=True)
        if not args.no_browser: threading.Timer(.5,lambda:webbrowser.open(url)).start()
        try:server.serve_forever()
        except KeyboardInterrupt:pass
if __name__=="__main__":main()
