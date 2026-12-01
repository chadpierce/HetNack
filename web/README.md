# HetNack on urthfall.net

The browser runs the native 80×24 tty game through a WebSocket. The keyboard and touch pad send ordinary NetHack commands. A refresh reattaches to the running process. After five minutes without a browser, the service sends the engine SIGHUP so NetHack can save the character. The Save button sends the ordinary save command and the game asks for confirmation.

Urthfall handles login and invite registration. The bridge validates the existing uf_session cookie against Urthfall's loopback, account-scoped replays page and takes the canonical player name from its title. If that title format changes, update the lookup in server.py. One browser at a time can control a character.

## Production layout

The Debian host uses python3-aiohttp, bubblewrap and node-xterm. Build the engine using the standard Linux build dependencies and the sys/unix/hints/hetnack-web hint. Run make install in a fresh staging prefix and copy its games/lib/nethackdir contents to /opt/hetnack/engine, owned by root. The web build disables the shell and suspend commands. Install the following alongside it.

* Install server.py in /opt/hetnack/web and hetnack.service in /etc/systemd/system. Create the unprivileged system user and group hetnack. In the engine directory, generate web-passwd with one entry for user player using the numeric UID and GID of hetnack, home /play and shell /usr/sbin/nologin.
* Serve web/static, xterm/lib/xterm.js and xterm/css/xterm.css from /var/www/html/hetnack. The xterm files come from /usr/share/nodejs. Include web/nginx.conf in the existing TLS virtual host, test with nginx -t and reload. Urthfall's existing authentication routes serve the form at their original URLs.
* Enable and start hetnack.service. The bridge listens on loopback port 8187. Each game runs inside its own filesystem and network namespaces. Keep /var/lib/hetnack across releases and back it up for account saves.
* To verify a release, use an invited test account. Start a character, open Inventory, refresh, verify the same character, save and confirm, then reconnect and check the restored character. Test the directional pad and zoom at a phone viewport.
