const el = id => document.getElementById(id);
let register = false, socket, term, zoom = false, signedIn = false;
const coarse = matchMedia("(pointer: coarse)");
const status = message => { el("status").textContent = message; };
function mode(creating) {
  register = creating;
  el("inviteRow").hidden = !creating;
  el("invite").required = creating;
  el("password").autocomplete = creating ? "new-password" : "current-password";
  el("submit").textContent = creating ? "Register and play" : "Log in";
  el("switch").textContent = creating ? "Use existing account" : "Create account";
}
el("switch").onclick = () => mode(!register);
el("auth").onsubmit = async event => {
  event.preventDefault();
  el("submit").disabled = true;
  try {
    const body = {username: el("name").value, password: el("password").value};
    if (register) body.token = el("invite").value;
    const r = await fetch(register ? "/api/register" : "/api/login", {
      method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)
    });
    if (!r.ok) throw Error((await r.json()).error || "Login failed.");
    el("password").value = el("invite").value = "";
    await session();
  } catch (err) { status(err.message); }
  finally { el("submit").disabled = false; }
};
function send(keys) {
  if (socket && socket.readyState === WebSocket.OPEN) socket.send(keys);
}
function sizeTerminal() {
  if (!term) return;
  const available = el("viewport").clientWidth - 12;
  term.options.fontSize = zoom ? 20 : Math.max(6, Math.min(21, Math.floor(available / (80 * 0.61))));

}
function connect() {
  if (socket && socket.readyState < WebSocket.CLOSING) return;
  el("start").hidden = true;
  status("Connecting…");
  if (!term) {
    term = new Terminal({cols:80, rows:24, fontFamily:"monospace", scrollback:400,
      cursorBlink:true, theme:{background:"#0a0d0b",foreground:"#e8e7db"}});
    term.open(el("terminal"));
    term.onData(send);
  }
  term.reset();
  sizeTerminal();
  socket = new WebSocket("wss://" + location.host + "/hetnack/api/play");
  socket.binaryType = "arraybuffer";
  socket.onopen = () => {
    status("Arrow keys or the pad to move. Press ? for game help.");
    if (!coarse.matches) term.focus();
  };
  socket.onmessage = e => term.write(new Uint8Array(e.data));
  socket.onclose = e => {
    if (!signedIn) return;
    el("start").hidden = false;
    el("start").textContent = e.code === 1000 ? "Play again" : "Reconnect";
    status(e.code === 1000 ? "Game session finished." : "Disconnected. Close any other HetNack tab and reconnect.");
  };
}
el("start").onclick = async () => { try { await session(); } catch (e) { status(e.message); } };
el("zoom").onclick = () => { zoom = !zoom; el("zoom").textContent = zoom ? "Fit screen" : "Zoom in"; sizeTerminal(); };
el("keyboard").onclick = () => term?.focus();
el("save").onclick = () => { send("S"); if (!coarse.matches) term?.focus(); };
el("logout").onclick = async () => {
  signedIn = false;
  if (socket) socket.close();
  await fetch("/logout");
  location.reload();
};
function keyButtons(parent, pairs) {
  for (const [name,key,label] of pairs) {
    const b = document.createElement("button");
    b.textContent = name;
    if (label) b.setAttribute("aria-label",label);
    b.onpointerdown = e => e.preventDefault();
    b.onclick = () => { send(key); if (!coarse.matches) term?.focus(); };
    parent.appendChild(b);
  }
}
keyButtons(el("dpad"),[["↖","y","Northwest"],["↑","k","North"],["↗","u","Northeast"],
  ["←","h","West"],["·",".","Wait"],["→","l","East"],["↙","b","Southwest"],["↓","j","South"],["↘","n","Southeast"]]);
keyButtons(el("actions"),[["Enter","\r"],["Space"," "],["Esc","\x1b"],["Yes","y"],["No","n"],
  ["Inventory","i"],["Pick up",","],["Search","s"],["Look",":"],["Up","<"],["Down",">"],["Help","?"]]);
window.addEventListener("resize", sizeTerminal);
async function session() {
  const r = await fetch("api/session", {cache:"no-store"});
  if (r.status === 401) {
    signedIn = false;
    el("game").hidden = true;
    el("login").hidden = false;
    status("");
    return;
  }
  if (!r.ok) throw Error("Account service unavailable. Reload to retry.");
  const data = await r.json();
  signedIn = true;
  el("who").textContent = data.player;
  el("login").hidden = true;
  el("game").hidden = false;
  connect();
}
session().catch(e => status(e.message));
