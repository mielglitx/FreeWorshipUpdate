import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import os from 'os';

const VIRTUAL_OR_VPN_ADAPTER_REGEX =
  /nordlynx|wireguard|\bwg\d*\b|vpn|tap|tun|tailscale|zerotier|hamachi|radmin|openvpn|proton|surfshark|mullvad|vethernet|hyper-v|wsl|docker|vmware|virtualbox|vbox|bluetooth|loopback|isatap|teredo/i;

function getLocalLanAdapters(): Array<{ name: string; ip: string }> {
  const nets = os.networkInterfaces();
  const physical: Array<{ name: string; ip: string; score: number }> = [];
  const fallback: Array<{ name: string; ip: string; score: number }> = [];

  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family !== 'IPv4' || net.internal) continue;
      const addr = net.address;
      if (!addr || addr.startsWith('169.254.')) continue;

      const isZeroMac = !net.mac || net.mac === '00:00:00:00:00:00';
      const isVirtual = isZeroMac || VIRTUAL_OR_VPN_ADAPTER_REGEX.test(name);

      let score = 0;
      if (/wi-?fi|wlan|wireless/i.test(name)) score += 30;
      else if (/ethernet|\blan\b|^en\d+$|^eth\d+$/i.test(name)) score += 25;
      else score += 10;

      if (addr.startsWith('192.168.')) score += 20;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(addr)) score += 12;
      else if (addr.startsWith('10.')) score += 8;

      const entry = { name, ip: addr, score };
      if (isVirtual) fallback.push(entry);
      else physical.push(entry);
    }
  }

  const chosen = physical.length > 0 ? physical : fallback;
  chosen.sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const result: Array<{ name: string; ip: string }> = [];
  for (const item of chosen) {
    if (!seen.has(item.ip)) {
      seen.add(item.ip);
      result.push({ name: item.name, ip: item.ip });
    }
  }
  return result.length > 0 ? result : [{ name: 'Localhost', ip: '127.0.0.1' }];
}

function getLocalLanIps(): string[] {
  return getLocalLanAdapters().map((a) => a.ip);
}

function freeworshipLanBridgePlugin(): Plugin {
  let latestPayload: unknown = null;
  let commandQueue: Array<{ id: string; command: unknown; timestamp: number }> = [];
  let connectionEvents: Array<{ type: 'connected' | 'disconnected'; ip: string; device: string; connectedCount: number; timestamp: number }> = [];
  const connectedClients = new Map<string, { key: string; ip: string; device: string; lastSeen: number }>();

  const pruneClients = () => {
    const now = Date.now();
    for (const [key, entry] of connectedClients.entries()) {
      if (now - entry.lastSeen > 12000) {
        connectedClients.delete(key);
        connectionEvents.push({
          type: 'disconnected',
          ip: entry.ip,
          device: entry.device,
          connectedCount: connectedClients.size,
          timestamp: now,
        });
      }
    }
  };

  return {
    name: 'freeworship-lan-bridge',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanPath = (req.url || '/').split('?')[0].toLowerCase().replace(/\/+$/, '') || '/';
        if (
          req.method === 'GET' &&
          (cleanPath === '/remote' ||
            cleanPath === '/apple' ||
            cleanPath === '/ios' ||
            cleanPath === '/controller' ||
            cleanPath === '/stage')
        ) {
          res.statusCode = 302;
          res.setHeader('Location', '/?view=android');
          res.end();
          return;
        }
        if (!req.url?.startsWith('/api/lan-') && req.url !== '/ping' && req.url !== '/health') {
          return next();
        }

        // CORS & Private Network Access headers so Android APK and mobile/desktop browsers connect cleanly
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', '*');
        res.setHeader('Access-Control-Allow-Private-Network', 'true');
        res.setHeader('Access-Control-Max-Age', '86400');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        pruneClients();
        const url = req.url || '';
        const rawIp = req.socket.remoteAddress || 'unknown';
        const cleanIp = rawIp.replace(/^::ffff:/i, '');
        const isClientQuery = url.includes('role=client') || url.includes('device=');
        const isOperator = url.includes('role=operator');

        if (!isOperator && (isClientQuery || (req.method === 'POST' && cleanIp !== '127.0.0.1' && cleanIp !== '::1'))) {
          let deviceName = 'Android 3rd Monitor';
          try {
            const parsed = new URL(url, 'http://localhost');
            const d = parsed.searchParams.get('device');
            if (d) deviceName = d;
          } catch {}
          const key = `${cleanIp}|${deviceName}`;
          const isNew = !connectedClients.has(key);
          const now = Date.now();
          connectedClients.set(key, { key, ip: cleanIp, device: deviceName, lastSeen: now });
          if (isNew) {
            connectionEvents.push({
              type: 'connected',
              ip: cleanIp,
              device: deviceName,
              connectedCount: connectedClients.size,
              timestamp: now,
            });
          }
        }

        if (req.url === '/ping' || req.url === '/health') {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: true,
              app: 'FreeWorship',
              status: 'online',
              port: 5173,
              connectedClients: connectedClients.size,
              connectedDevices: connectedClients.size,
            })
          );
          return;
        }

        if (req.url.startsWith('/api/lan-info') && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: true,
              app: 'FreeWorship',
              service: 'FreeWorship Studio LAN Server',
              ips: getLocalLanIps(),
              port: 5173,
              connectedClients: connectedClients.size,
              connectedDevices: connectedClients.size,
              devices: Array.from(connectedClients.values()),
            })
          );
          return;
        }

        if (req.url.startsWith('/api/lan-sync') && req.method === 'GET') {
          const pendingCommands = isOperator ? [...commandQueue] : [];
          if (isOperator && commandQueue.length > 0) {
            commandQueue = [];
          }
          const events = isOperator ? [...connectionEvents] : [];
          if (isOperator && connectionEvents.length > 0) {
            connectionEvents = [];
          }
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: true,
              app: 'FreeWorship',
              state: latestPayload,
              payload: latestPayload,
              commands: pendingCommands,
              connectionEvents: events,
              ips: getLocalLanIps(),
              port: 5173,
              connectedClients: connectedClients.size,
              connectedDevices: connectedClients.size,
            })
          );
          return;
        }

        if (req.url.startsWith('/api/lan-sync') && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const data = JSON.parse(body || '{}');
              if (data.type === 'STATE_UPDATE' && data.payload) {
                latestPayload = data.payload;
              } else if (data.type === 'REMOTE_COMMAND' && data.command) {
                commandQueue.push({
                  id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  command: data.command,
                  timestamp: Date.now(),
                });
              }
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), freeworshipLanBridgePlugin()],
  base: './',
  server: {
    port: 5173,
    strictPort: true,
    host: true,
  },
});
