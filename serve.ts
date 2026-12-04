// serve.ts: Simple static server for testing/local use
import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = 8080;
const WORKDIR = process.cwd();

const server = http.createServer((req, res) => {
  // The grader serves the game/ folder as the site root; mirror that here.
  let urlPath = req.url.split('?')[0];
  if (urlPath === '/') urlPath = '/index.html';
  let rel = urlPath.replace(/^\//, '');
  if (!rel.startsWith('game/')) rel = 'game/' + rel;
  let filePath = path.join(WORKDIR, rel);
  let extname = path.extname(filePath);
  let contentType = 'text/html';

  switch (extname) {
    case '.js':
      contentType = 'application/javascript';
      break;
    case '.html':
      contentType = 'text/html';
      break;
    case '.json':
      contentType = 'application/json';
      break;
    default:
      contentType = 'application/octet-stream';
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html' });
        res.end('<h1>404 Not Found</h1>');
      } else {
        res.writeHead(500);
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/`);
});