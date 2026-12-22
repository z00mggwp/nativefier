import * as http from 'http';
import { AddressInfo } from 'net';

import { encodePng } from './helpers/pngToIco';

/*
  A small site for the tests. Real sites change, and many of them
  do not answer to the servers on which the tests run.
*/

const page = (title: string): string => `<!doctype html>
<html><head><title>${title}</title><link rel="icon" href="/icon.png" sizes="256x256"></head>
<body><header>Header</header>
<nav><a id="internal" href="/pricing">Pricing</a> <a id="external" href="https://example.com/outside">Outside</a></nav>
<p>pear apple pear APPLE apple</p><i id="ready"></i></body></html>`;

function icon(): Buffer {
  const size = 256;
  const rgba = Buffer.alloc(size * size * 4, 255);
  for (let i = 0; i < size * size; i++) {
    // Colorful enough not to become a very small file
    rgba.set([i % 251, (i * 7) % 253, (i >> 8) % 256], i * 4);
  }
  return encodePng({ width: size, height: size, rgba });
}

export async function startTestSite(): Promise<{
  url: string;
  stop: () => void;
  /** How often a wrong name or password was sent */
  logins: () => number;
}> {
  const picture = icon();
  let refused = 0;
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    if (pathname === '/icon.png') {
      response.setHeader('Content-Type', 'image/png');
      response.end(picture);
      return;
    }
    response.setHeader('Content-Type', 'text/html');
    if (pathname === '/login') {
      const expected = `Basic ${Buffer.from('user:pass').toString('base64')}`;
      if (request.headers.authorization !== expected) {
        if (request.headers.authorization) {
          refused++;
        }
        response.statusCode = 401;
        response.setHeader('WWW-Authenticate', 'Basic realm="test"');
        response.end('<title>Failure</title><p>Failure</p>');
        return;
      }
      response.end('<title>Success</title><p>Success</p>');
      return;
    }
    response.end(page(pathname === '/pricing' ? 'Pricing' : 'TestSite'));
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    logins: (): number => refused,
    stop: (): void => {
      server.closeAllConnections();
      server.close();
    },
  };
}
