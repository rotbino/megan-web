// پروکسی محلی :4000 → https://imach.ir — فقط برای تست بصری کارت با دیتای
// زنده در سندباکس (rewrite بیلد محلی روی 127.0.0.1:4000 قفل است).
// /api/v1/* و /uploads/* پاس داده می‌شود. بعد از تست: pkill -f stub-imach-proxy
import http from 'node:http';
import https from 'node:https';

const UPSTREAM = 'https://imach.ir';

const server = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const headers = { ...req.headers, host: 'imach.ir' };
    delete headers['accept-encoding']; // پاسخ فشرده دست‌نخورده به کلاینت محلی
    const up = https.request(
      `${UPSTREAM}${req.url}`,
      { method: req.method, headers },
      (ur) => {
        res.writeHead(ur.statusCode ?? 502, ur.headers);
        ur.pipe(res);
      },
    );
    up.on('error', (e) => {
      res.writeHead(502, { 'content-type': 'text/plain' });
      res.end(`proxy err: ${e.message}`);
    });
    if (chunks.length) up.write(Buffer.concat(chunks));
    up.end();
  });
});

server.listen(4000, '127.0.0.1', () => console.log('stub-imach-proxy :4000 → imach.ir'));
