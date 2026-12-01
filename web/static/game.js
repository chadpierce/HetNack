const el = id => document.getElementById(id);
let register = false, socket, term, signedIn = false;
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
  const viewport = el("viewport");
  if (!term || viewport.hidden) return;
  const screen = term.element.querySelector(".xterm-screen");
  if (!screen.offsetWidth || !screen.offsetHeight) return;
  const scale = Math.min(viewport.clientWidth / screen.offsetWidth,
                         viewport.clientHeight / screen.offsetHeight);
  el("terminal").style.transform = `translate(-50%, -50%) scale(${scale})`;
}
function connect() {
  if (socket && socket.readyState < WebSocket.CLOSING) return;
  el("start").hidden = true;
  status("Connecting…");
  socket = new WebSocket("wss://" + location.host + "/hetnack/api/play");
  socket.binaryType = "arraybuffer";
  socket.onopen = () => {
    document.querySelector("main").hidden = true;
    el("viewport").hidden = false;
    if (!term) {
      term = new Terminal({cols:80, rows:24, fontFamily:"monospace", fontSize:24,
        scrollback:400, cursorBlink:true, theme:{background:"#0a0d0b",foreground:"#e8e7db"}});
      term.open(el("terminal"));
      term.textarea.setAttribute("inputmode", "none");
      term.onData(send);
      new ResizeObserver(sizeTerminal).observe(term.element.querySelector(".xterm-screen"));
    }
    term.reset();
    sizeTerminal();
    term.focus();
  };
  socket.onmessage = e => term.write(new Uint8Array(e.data));
  socket.onclose = e => {
    el("viewport").hidden = true;
    document.querySelector("main").hidden = false;
    if (!signedIn) return;
    el("start").hidden = false;
    el("start").focus();
    el("start").textContent = e.code === 1000 ? "Play again" : "Reconnect";
    status(e.code === 1000 ? "Game session finished." : "Disconnected. Close any other HetNack tab and reconnect.");
  };
}
el("start").onclick = async () => { try { await session(); } catch (e) { status(e.message); } };
el("logout").onclick = async () => {
  signedIn = false;
  if (socket) socket.close();
  await fetch("/logout");
  location.reload();
};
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
  signedIn = true;
  el("login").hidden = true;
  el("game").hidden = false;
  connect();
}
session().catch(e => status(e.message));
