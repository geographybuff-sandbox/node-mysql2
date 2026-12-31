// probe.cjs <dir> <label> <expected results, comma separated>
// A star accepts any result. `dual.test` has to resolve to ::1 and 127.0.0.1 (/etc/hosts). No MySQL: the server is mysql2's own.
const path = require('node:path');
const process = require('node:process');
const [dir, label, expected] = process.argv.slice(2);
const mysql = require(path.resolve(dir, 'index.js'));
let seen;
const server = mysql.createServer((conn) => {
  seen = conn.stream.remoteAddress.replace('::ffff:', '');
  conn.on('error', () => {});
  conn.serverHandshake({
    protocolVersion: 10, serverVersion: 'probe', connectionId: 1, statusFlags: 2,
    characterSet: 8, capabilityFlags: 0xffffff ^ (32 | 2048), // no compression, no TLS
  });
});
const attempt = (localAddress, host) => new Promise((resolve) => {
  seen = undefined;
  let c;
  const timer = setTimeout(() => resolve('timeout'), 10000);
  try {
    c = mysql.createConnection({ host, port: server._server.address().port, localAddress });
  } catch (e) { clearTimeout(timer); return resolve(`throws ${e.code}`); }
  c.on('error', () => {});
  c.connect((err) => { clearTimeout(timer); c.destroy(); resolve(err ? err.code || err.message : `from ${seen}`); });
});
const pool = (localAddress) => new Promise((resolve) => {
  const p = mysql.createPool({ host: '127.0.0.1', port: server._server.address().port, localAddress });
  try { p.getConnection((err, c) => { c && c.release(); resolve(err ? err.code : `from ${seen}`); p.end(() => {}); }); }
  catch (e) { resolve(`throws ${e.code}`); }
});
server.listen(0, '::', async () => {
  const got = [
    ['no localAddress', await attempt(undefined, '127.0.0.1')],
    ['127.0.0.2 to 127.0.0.1', await attempt('127.0.0.2', '127.0.0.1')],
    ['127.0.0.1 to dual.test', await attempt('127.0.0.1', 'dual.test')],
    ['::1 to dual.test', await attempt('::1', 'dual.test')],
    ['192.0.2.1, not on this machine', await attempt('192.0.2.1', '127.0.0.1')],
    ['127.0.0.2 to ::1, other family', await attempt('127.0.0.2', '::1')],
    ['not an IP address', await attempt('eth0', '127.0.0.1')],
    ['not an IP address, pool.getConnection', await pool('eth0')],
  ];
  for (const [k, v] of got) console.log(`  ${k}: ${v}`);
  const want = expected.split(',');
  const ok = want.length === got.length && want.every((w, i) => w === '*' || w === got[i][1]);
  console.log(`RESULT probe ${label}: ${ok ? 'OK' : `DIFFERENT, expected ${expected}`}`);
  process.exit(ok ? 0 : 1);
});
