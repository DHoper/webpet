import os
import http.server, functools
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/favicon.ico':   # 瀏覽器自己會要，回空的，免得測試把 404 當成錯誤
            self.send_response(204); self.end_headers(); return
        super().do_GET()
    def end_headers(self):
        if self.path.startswith('/csp'):
            self.send_header('Content-Security-Policy', "default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'")
        super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1', 8794), functools.partial(H, directory=os.path.dirname(os.path.abspath(__file__)))).serve_forever()
