// Live updates from the add-on: reload the layout when another screen saves it,
// and reload the page when the add-on has been updated to a new build.
export const clientId = Math.random().toString(36).slice(2);

// Panagerry: this screen's name, view and views, sent to the add-on (it keeps a select
// entity per named screen in Home Assistant). Sent again after every reconnect.
let sock = null;
let report = null;
const sendReport = () => {
  try { if (sock?.readyState === 1) sock.send(JSON.stringify({ type: 'screen', screen: report })); } catch {}
};
export function reportScreen(r) {
  const next = r ? JSON.stringify(r) : null;
  if (next === (report ? JSON.stringify(report) : null)) return;
  report = r;
  sendReport();
}

export function connectLive({ onConfig, canReload }) {
  let build = null;
  let backoff = 1000;
  let first = true;
  const url = () => {
    const base = location.pathname.replace(/[^/]*$/, '');
    return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${base}api/live`;
  };
  const open = () => {
    const ws = new WebSocket(url());
    sock = ws;
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'hello') {
        backoff = 1000;
        if (build && msg.build !== build && canReload()) return location.reload();
        build = msg.build;
        sendReport();
        // After a reconnect we may have missed a save.
        if (!first) onConfig();
        first = false;
      } else if (msg.type === 'config' && msg.from !== clientId) onConfig();
    };
    ws.onclose = () => {
      setTimeout(open, backoff);
      backoff = Math.min(backoff * 2, 30000);
    };
  };
  open();
}
