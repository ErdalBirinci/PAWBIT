/**
 * Minimal dependency-free SMTP client for transactional e-mail (verification, password reset).
 * Supports implicit TLS (port 465) and STARTTLS upgrade (port 587/25) with AUTH LOGIN.
 * Kept in a separate module so delivery failures never crash a request.
 */
import net from 'node:net';
import tls from 'node:tls';
import type { Env } from './env';

type Socket = net.Socket | tls.TLSSocket;

class LineReader {
  private buf = '';
  private queue: string[] = [];
  private waiter: ((line: string) => void) | null = null;
  private failure: Error | null = null;
  private onData = (chunk: Buffer | string) => {
    this.buf += chunk.toString();
    let idx: number;
    while ((idx = this.buf.indexOf('\r\n')) >= 0) {
      const line = this.buf.slice(0, idx);
      this.buf = this.buf.slice(idx + 2);
      if (this.waiter) {
        const w = this.waiter;
        this.waiter = null;
        w(line);
      } else {
        this.queue.push(line);
      }
    }
  };
  private onError = (err: Error) => {
    this.failure = err;
    if (this.waiter) {
      const w = this.waiter;
      this.waiter = null;
      w('');
    }
  };
  constructor(private socket: Socket) {
    socket.on('data', this.onData);
    socket.on('error', this.onError);
  }
  detach(): void {
    this.socket.off('data', this.onData);
    this.socket.off('error', this.onError);
  }
  next(timeoutMs: number): Promise<string> {
    if (this.queue.length > 0) return Promise.resolve(this.queue.shift()!);
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiter = null;
        reject(new Error('SMTP timeout'));
      }, timeoutMs);
      this.waiter = (line) => {
        clearTimeout(timer);
        if (this.failure) reject(this.failure);
        else resolve(line);
      };
    });
  }
}

function connect(host: string, port: number, secure: boolean, timeoutMs: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket: Socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });
    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      reject(new Error('SMTP connect timeout'));
    });
    socket.once(secure ? 'secureConnect' : 'connect', () => {
      socket.setTimeout(0);
      resolve(socket);
    });
    socket.once('error', reject);
  });
}

interface SmtpReply {
  code: number;
  lines: string[];
}

class Session {
  reader: LineReader;
  constructor(public socket: Socket, private timeoutMs: number) {
    this.reader = new LineReader(socket);
  }
  async readReply(): Promise<SmtpReply> {
    const lines: string[] = [];
    let line = await this.reader.next(this.timeoutMs);
    lines.push(line);
    while (line.length > 3 && line[3] === '-') {
      line = await this.reader.next(this.timeoutMs);
      lines.push(line);
    }
    return { code: Number(line.slice(0, 3)), lines };
  }
  async cmd(command: string, expect: number[], hide = false): Promise<SmtpReply> {
    this.socket.write(`${command}\r\n`);
    const reply = await this.readReply();
    if (!expect.includes(reply.code)) {
      if (!hide) throw new Error(`SMTP command failed (${command.split(' ')[0]}): ${reply.code} ${reply.lines.join(' ')}`);
      throw new Error(`SMTP command failed: ${reply.code}`);
    }
    return reply;
  }
  async upgradeTls(host: string): Promise<void> {
    this.reader.detach();
    this.socket.removeAllListeners('close');
    await new Promise<void>((resolve, reject) => {
      const secure = tls.connect({ socket: this.socket as net.Socket, servername: host }, () => resolve());
      secure.once('error', reject);
      this.socket = secure;
    });
    this.reader = new LineReader(this.socket);
  }
  close(): void {
    try {
      this.socket.end();
    } catch {
      /* ignore */
    }
  }
}

function encodeHeader(value: string): string {
  // eslint-disable-next-line no-control-regex
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

function addressOf(from: string): string {
  const m = from.match(/<([^>]+)>/);
  return (m ? m[1] : from).trim();
}

export function smtpConfigured(env: Env): boolean {
  return env.emailMode === 'smtp' && !!env.smtpHost;
}

/** Send a plain-text transactional e-mail over SMTP. Throws on any protocol or network error. */
export async function sendSmtpMail(env: Env, to: string, subject: string, text: string): Promise<void> {
  const timeoutMs = 15_000;
  let socket = await connect(env.smtpHost, env.smtpPort, env.smtpSecure, timeoutMs);
  let session = new Session(socket, timeoutMs);
  try {
    let reply = await session.readReply();
    if (reply.code !== 220) throw new Error(`SMTP greeting failed: ${reply.code}`);

    let ehlo = await session.cmd('EHLO pawbit.local', [250]);
    if (!env.smtpSecure && ehlo.lines.some((l) => /STARTTLS/i.test(l))) {
      await session.cmd('STARTTLS', [220]);
      await session.upgradeTls(env.smtpHost);
      ehlo = await session.cmd('EHLO pawbit.local', [250]);
    }
    if (env.smtpUser) {
      const authLine = ehlo.lines.join(' ');
      if (!/AUTH/i.test(authLine)) throw new Error('SMTP server does not advertise AUTH');
      await session.cmd('AUTH LOGIN', [334]);
      await session.cmd(Buffer.from(env.smtpUser, 'utf8').toString('base64'), [334], true);
      await session.cmd(Buffer.from(env.smtpPass, 'utf8').toString('base64'), [235], true);
    }

    const fromAddr = addressOf(env.emailFrom);
    await session.cmd(`MAIL FROM:<${fromAddr}>`, [250]);
    await session.cmd(`RCPT TO:<${to}>`, [250, 251]);
    await session.cmd('DATA', [354]);

    const date = new Date().toUTCString();
    const msgId = `<${Date.now()}.${Math.random().toString(36).slice(2)}@${fromAddr.split('@')[1] || 'localhost'}>`;
    const headers = [
      `From: ${env.emailFrom}`,
      `To: <${to}>`,
      `Reply-To: ${env.contactEmail}`,
      `Subject: ${encodeHeader(subject)}`,
      `Date: ${date}`,
      `Message-ID: ${msgId}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: 8bit',
      'Auto-Submitted: auto-generated',
    ];
    // Dot-stuffing per RFC 5321, normalised to CRLF line endings.
    const body = text.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
    session.socket.write(`${headers.join('\r\n')}\r\n\r\n${body}\r\n.\r\n`);
    const done = await session.readReply();
    if (done.code !== 250) throw new Error(`SMTP DATA failed: ${done.code}`);
    try {
      await session.cmd('QUIT', [221]);
    } catch {
      /* server may close after 250 */
    }
  } finally {
    session.close();
  }
  void socket;
}
