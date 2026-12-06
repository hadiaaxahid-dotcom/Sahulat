import 'dotenv/config';
import http from 'http';
import next from 'next';
import { createSocketServer } from './lib/socket';

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = http.createServer((req, res) => handle(req, res));
  createSocketServer(server);
  const port = Number(process.env.PORT || 3000);
  server.listen(port, () => {
    console.log(`Sahulat Next.js API listening on http://localhost:${port}`);
  });
});
