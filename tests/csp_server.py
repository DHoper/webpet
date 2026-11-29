import os
import http.server, functools
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        if self.path.startswith('/csp'):
            self.send_header('Content-Security-Policy', "default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'")
        super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1', 8794), functools.partial(H, directory=os.path.dirname(os.path.abspath(__file__)))).serve_forever()
