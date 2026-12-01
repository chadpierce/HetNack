"""Browser transport for the native HetNack tty on urthfall.net."""
import asyncio
from contextlib import suppress
import fcntl
import json
import os
from pathlib import Path
import pty
import re
import signal
import subprocess
import struct
import sys
import termios

import aiohttp
from aiohttp import web

ENGINE = Path("/opt/hetnack/engine")
PLAYERS = Path("/var/lib/hetnack")
GAMES = {}
ORIGINS = {"https://urthfall.net", "https://www.urthfall.net"}
ROWS, COLS = 24, 80


async def identity(request):
    token = request.cookies.get("uf_session", "")
    if not re.fullmatch(r"[a-zA-Z0-9_-]{32}", token):
        raise web.HTTPUnauthorized()
    # The replays page is scoped to the cookie owner. It has no user selector.
    async with request.app["http"].get(
        "http://127.0.0.1:8080/replays", cookies={"uf_session": token},
        allow_redirects=False,
    ) as response:
        if response.status != 200:
            raise web.HTTPUnauthorized()
        title = re.search(rb"<title>([a-zA-Z][a-zA-Z0-9_]{2,19}) -- Urthfall replays</title>",
                          await response.read())
        if not title:
            raise web.HTTPServiceUnavailable(text="Urthfall account lookup unavailable.")
        return title[1].decode().lower()


def game_dir(name):
    directory = PLAYERS / name
    directory.mkdir(mode=0o700, exist_ok=True)
    (directory / "save").mkdir(mode=0o700, exist_ok=True)
    for file in ENGINE.iterdir():
        if not file.is_file():
            continue
        target = directory / file.name
        if file.name in {"perm", "record", "logfile", "xlogfile", "livelog"}:
            target.touch(exist_ok=True)
        elif not target.is_symlink() and not target.exists():
            target.symlink_to("/game/" + file.name)
    return directory


class Game:
    def __init__(self, name):
        self.name = name
        self.queue = None
        self.timer = None
        self.history = bytearray()
        self.fd, slave = pty.openpty()
        self.loop = asyncio.get_running_loop()
        self.done = self.loop.create_future()
        try:
            fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))
            args = ["bwrap", "--unshare-all", "--die-with-parent", "--ro-bind", "/usr", "/usr",
                    "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64",
                    "--symlink", "usr/bin", "/bin", "--ro-bind", str(ENGINE / "web-passwd"), "/etc/passwd", "--dev", "/dev", "--proc", "/proc",
                    "--tmpfs", "/tmp", "--ro-bind", str(ENGINE), "/game",
                    "--bind", str(game_dir(name)), "/play", "--chdir", "/play",
                    "/game/nethack", "-d", "/play", "-u", name]
            # Address the engine itself on hangup. Closing its tty first
            # would also signal the sandbox monitor and interrupt the save.
            info_in, info_out = os.pipe()
            try:
                args[1:1] = ["--as-pid-1", "--info-fd", str(info_out)]
                self.proc = subprocess.Popen(
                    [sys.executable, __file__, "--terminal", *args],
                    stdin=slave, stdout=slave, stderr=slave,
                    pass_fds=(info_out,), start_new_session=True,
                    env={"TERM":"xterm", "PATH":"/usr/bin:/bin", "HOME":"/play",
                         "USER":"player", "LOGNAME":"player", "LANG":"C",
                         "NETHACKOPTIONS":"!legacy,!tutorial,!tips"})
            finally:
                os.close(info_out)
            with os.fdopen(info_in) as info:
                child_pid = json.load(info)["child-pid"]
            self.game_pidfd = os.pidfd_open(child_pid)
        except BaseException:
            os.close(self.fd)
            raise
        finally:
            os.close(slave)
        os.set_blocking(self.fd, False)
        self.loop.add_reader(self.fd, self.read)
        self.watcher = asyncio.create_task(self.watch())

    def read(self):
        try:
            chunk = os.read(self.fd, 65536)
        except BlockingIOError:
            return
        except OSError:
            chunk = b""
        if not chunk:
            self.loop.remove_reader(self.fd)
            return
        self.history.extend(chunk)
        # Retain the last full-screen repaint and everything after it.
        clear = self.history.rfind(b"\x1b[2J")
        if clear > 0:
            del self.history[:clear]
        if len(self.history) > 1024 * 1024:
            del self.history[:-512 * 1024]
        if self.queue is not None:
            if self.queue.full():
                while not self.queue.empty():
                    self.queue.get_nowait()
                self.queue.put_nowait(b"\x1bc" + bytes(self.history))
            else:
                self.queue.put_nowait(chunk)

    def hangup(self):
        if self.fd is not None:
            with suppress(ProcessLookupError, OSError):
                signal.pidfd_send_signal(self.game_pidfd, signal.SIGHUP)
                os.write(self.fd, b"\x1b")

    def close_terminal(self):
        if self.fd is not None:
            self.loop.remove_reader(self.fd)
            os.close(self.fd)
            os.close(self.game_pidfd)
            self.fd = None

    async def watch(self):
        await asyncio.to_thread(self.proc.wait)
        if self.fd is not None:
            self.read()
        self.close_terminal()
        if self.timer:
            self.timer.cancel()
        if self.queue is not None:
            if self.queue.full():
                self.queue.get_nowait()
            self.queue.put_nowait(None)
        if GAMES.get(self.name) is self:
            del GAMES[self.name]
        self.done.set_result(None)


async def session(request):
    return web.json_response({"player": await identity(request)}, headers={"Cache-Control":"no-store"})


async def play(request):
    if request.headers.get("Origin") not in ORIGINS:
        raise web.HTTPForbidden()
    name = await identity(request)
    ws = web.WebSocketResponse(heartbeat=30, max_msg_size=2048, compress=False)
    if not ws.can_prepare(request).ok:
        raise web.HTTPBadRequest()
    game = GAMES.get(name)
    if game is None:
        if len(GAMES) >= 24:
            raise web.HTTPServiceUnavailable(text="All game slots are in use.")
        GAMES[name] = game = Game(name)
    if game.queue is not None:
        raise web.HTTPConflict(text="This character is open in another tab.")
    queue = game.queue = asyncio.Queue(maxsize=64)
    if game.timer:
        game.timer.cancel()
    queue.put_nowait(bytes(game.history))
    async def output():
        while True:
            data = await queue.get()
            if data is None:
                await ws.close(code=1000, message=b"Game ended")
                return
            await ws.send_bytes(data)
    sender = None
    try:
        await ws.prepare(request)
        sender = asyncio.create_task(output())
        async for msg in ws:
            if msg.type == aiohttp.WSMsgType.TEXT and game.fd is not None:
                data = msg.data.encode()
                if len(data) <= 512:
                    with suppress(BlockingIOError, OSError):
                        os.write(game.fd, data)
    finally:
        game.queue = None
        if sender:
            sender.cancel()
            with suppress(asyncio.CancelledError, ConnectionError):
                await sender
        if not game.done.done():
            game.timer = game.loop.call_later(300, game.hangup)
    return ws


async def lifecycle(app):
    async with aiohttp.ClientSession(cookie_jar=aiohttp.DummyCookieJar(),
                                     timeout=aiohttp.ClientTimeout(total=5)) as http:
        app["http"] = http
        yield


async def shutdown(app):
    games = list(GAMES.values())
    for game in games:
        game.hangup()
    if games:
        await asyncio.wait([g.done for g in games], timeout=10)


app = web.Application(client_max_size=8192)
app.cleanup_ctx.append(lifecycle)
app.on_shutdown.append(shutdown)
app.router.add_get("/session", session)
app.router.add_get("/play", play)
if __name__ == "__main__":
    if sys.argv[1:2] == ["--terminal"]:
        fcntl.ioctl(0, termios.TIOCSCTTY, 0)
        os.execvp(sys.argv[2], sys.argv[2:])
    web.run_app(app, host="127.0.0.1", port=8187, access_log=None)
