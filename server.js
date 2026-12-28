const http = require('http');
const { WebSocketServer } = require('ws');
const { spawn } = require('child_process');
const port = process.env.PORT || 10000;
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('HiRadio Puente OK');
});
const wss = new WebSocketServer({ server });
wss.on('connection', (ws) => {
  let ff = null;
  ws.on('message', (data, isBinary) => {
    if (!ff && !isBinary) {
      let c;
      try { c = JSON.parse(data.toString()); }
      catch (e) { ws.close(1008, 'Datos invalidos'); return; }
      if (c.server !== 'link.zeno.fm') { ws.close(1008, 'Servidor no permitido'); return; }
      const mount = c.mount.startsWith('/') ? c.mount : '/' + c.mount;
      const url = 'icecast://' + encodeURIComponent(c.user || 'source') + ':' +
        encodeURIComponent(c.password) + '@' + c.server + ':' + (c.port || 80) + mount;
      ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'warning', '-i', 'pipe:0',
        '-vn', '-ac', '2', '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '128k',
        '-content_type', 'audio/mpeg', '-f', 'mp3', url]);
      ff.stderr.on('data', (d) => console.log('ffmpeg:', d.toString().trim()));
      ff.on('exit', (code) => { console.log('ffmpeg salio', code); if (ws.readyState === 1) ws.close(); });
      ff.stdin.on('error', () => {});
      return;
    }
    if (ff && isBinary && ff.stdin.writable) ff.stdin.write(data);
  });
  ws.on('close', () => {
    if (ff) {
      try { ff.stdin.end(); } catch (e) {}
      setTimeout(() => { try { ff.kill('SIGTERM'); } catch (e) {} }, 1500);
    }
  });
});
server.listen(port, () => console.log('HiRadio Puente en puerto', port));
