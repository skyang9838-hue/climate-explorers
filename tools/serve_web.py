# -*- coding: utf-8 -*-
"""web/ 을 로컬에서 띄운다 (GitHub Pages 대신 확인용).  python tools/serve_web.py [포트=8080]

python -m http.server 는 한 번에 한 요청만 받고 옛 파일을 캐시해 화면이 꼬일 수 있어
대기열이 큰 ThreadingHTTPServer + no-store 로 띄운다.
"""
import functools
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web")


class NoStore(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class Server(ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    httpd = Server(("127.0.0.1", port), functools.partial(NoStore, directory=WEB))
    print("http://127.0.0.1:%d/  (둘러보기)   ?stub  (미리 보기)" % port)
    httpd.serve_forever()


if __name__ == "__main__":
    main()
