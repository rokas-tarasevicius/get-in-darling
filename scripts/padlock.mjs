// A key and a certificate that live for one run, so that our own servers can speak HTTP/2 as GitHub Pages and Vercel do: browsers only speak it behind a padlock. Chrome is told to trust exactly
// this one key; with every fault forgiven it would keep nothing between visits.
import { execFileSync } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** `tls` for `published` and `fronted`, `args` for `withChrome`. */
export function padlock() {
  const dir = mkdtempSync(join(tmpdir(), 'bl-padlock-')), key = join(dir, 'key.pem'), cert = join(dir, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], { stdio: 'ignore' });
    const tls = { key: readFileSync(key), cert: readFileSync(cert) }; return { tls, args: [`--ignore-certificate-errors-spki-list=${createHash('sha256').update(new X509Certificate(tls.cert).publicKey.export({ type: 'spki', format: 'der' })).digest('base64')}`] };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
