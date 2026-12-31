const mysql = require('./promise.js');
const at = { host: '127.0.0.1', port: 3399 };
(async () => {
  let root;
  for (let i = 0; !root; i++) {
    try { root = await mysql.createConnection({ ...at, user: 'root' }); }
    catch (e) { if (i > 60) throw e; await new Promise((r) => setTimeout(r, 2000)); }
  }
  const [[v]] = await root.query('SELECT VERSION() AS v');
  await root.query("CREATE USER IF NOT EXISTS 'app'@'127.0.0.2'");
  await root.end();
  for (const extra of [{}, { ssl: { rejectUnauthorized: false } }]) {
    const label = `PROOF ${process.argv[2].slice(0, 8)} MySQL ${v.v} tls=${!!extra.ssl}`;
    try {
      const c = await mysql.createConnection({ ...at, user: 'app', localAddress: '127.0.0.2', ...extra });
      const [[r]] = await c.query('SELECT USER() AS u');
      const [[s]] = await c.query("SHOW STATUS LIKE 'Ssl_cipher'");
      console.log(label, 'connected', r.u, 'cipher', s.Value);
      await c.end();
    } catch (e) { console.log(label, e.code, e.message); }
  }
})().catch((e) => { console.error(e); process.exit(1); });
