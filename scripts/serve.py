"""Dev server with cache-busting: serves the site and tells browsers to
never cache any response, so stale ES modules can't linger between edits
(the plain `python -m http.server` sends no Cache-Control and browsers
fall back to heuristic caching).

Binds the IPv6 wildcard so the site is reachable over IPv6 from outside
the machine (and over IPv4 too on dual-stack systems).

Usage: python scripts/serve.py [port] [--dev]  (default: port 8082, dist/)
"""

import socket
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoStoreHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        super().end_headers()


class DualStackHTTPServer(ThreadingHTTPServer):
    """IPv6 wildcard bind; dual-stack systems also accept IPv4."""

    address_family = socket.AF_INET6


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    port = int(args[0]) if args else 8082
    # Default: the packed obfuscated build from dist/ (run
    # `node scripts/build.mjs` first, and again after src/ edits).
    # `--dev` serves the readable src/ tree for development. Resolved
    # relative to this script's project root, so the CWD doesn't matter.
    import os
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    directory = root if '--dev' in sys.argv else os.path.join(root, 'dist')
    handler = partial(NoStoreHandler, directory=directory)
    server = DualStackHTTPServer(('::', port), handler)
    print(f'Serving [::]:{port} (no-store, IPv6 + IPv4)')
    server.serve_forever()
