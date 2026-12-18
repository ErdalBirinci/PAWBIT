import { afterEach, describe, expect, it } from 'vitest';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import { loadEnv } from '../src/env';
import { sendSmtpMail } from '../src/email';

interface FakeSmtpOptions {
  failAuth?: boolean;
  rejectRcpt?: boolean;
}

interface FakeSmtp {
  port: number;
  commands: string[];
  username: string | null;
  password: string | null;
  data: string | null;
  close: () => Promise<void>;
}

const servers: FakeSmtp[] = [];

afterEach(async () => {
  while (servers.length) await servers.pop()!.close();
});

function startFakeSmtp(options: FakeSmtpOptions = {}): Promise<FakeSmtp> {
  const sockets = new Set<net.Socket>();
  const state: FakeSmtp = {
    port: 0,
    commands: [],
    username: null,
    password: null,
    data: null,
    close: async () => {},
  };

  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.setEncoding('utf8');
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {
      /* client may close after an error reply */
    });

    let buffer = '';
    let inData = false;
    let dataBuffer = '';
    let authStep: 'none' | 'username' | 'password' = 'none';

    const send = (line: string) => {
      if (!socket.destroyed) socket.write(`${line}\r\n`);
    };

    send('220 fake-smtp.local ESMTP ready');

    socket.on('data', (chunk: string) => {
      buffer += chunk;
      for (;;) {
        if (inData) {
          const end = buffer.indexOf('\r\n.\r\n');
          if (end === -1) break;
          dataBuffer += buffer.slice(0, end);
          buffer = buffer.slice(end + 5);
          inData = false;
          state.data = dataBuffer;
          send('250 2.0.0 queued');
          continue;
        }
        const idx = buffer.indexOf('\r\n');
        if (idx === -1) break;
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);

        if (authStep === 'username') {
          state.username = line;
          authStep = 'password';
          send('334 UGFzc3dvcmQ6');
          continue;
        }
        if (authStep === 'password') {
          state.password = line;
          authStep = 'none';
          if (options.failAuth) send('535 5.7.8 Authentication credentials invalid');
          else send('235 2.7.0 Authentication successful');
          continue;
        }

        state.commands.push(line);
        if (line.startsWith('EHLO')) {
          socket.write('250-fake-smtp.local\r\n250-AUTH LOGIN PLAIN\r\n250 OK\r\n');
        } else if (line === 'AUTH LOGIN') {
          authStep = 'username';
          send('334 VXNlcm5hbWU6');
        } else if (line.startsWith('MAIL FROM:')) {
          send('250 2.1.0 OK');
        } else if (line.startsWith('RCPT TO:')) {
          if (options.rejectRcpt) send('550 5.1.1 Mailbox unavailable');
          else send('250 2.1.5 OK');
        } else if (line === 'DATA') {
          inData = true;
          dataBuffer = '';
          send('354 End data with <CR><LF>.<CR><LF>');
        } else if (line === 'QUIT') {
          send('221 2.0.0 Bye');
          socket.end();
        } else {
          send('250 OK');
        }
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo;
      state.port = address.port;
      state.close = () =>
        new Promise<void>((done) => {
          for (const s of sockets) s.destroy();
          server.close(() => done());
        });
      servers.push(state);
      resolve(state);
    });
  });
}

function smtpEnv(port: number) {
  return loadEnv({
    NODE_ENV: 'test',
    EMAIL_MODE: 'smtp',
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(port),
    SMTP_SECURE: '0',
    SMTP_USER: 'verify-user@example.com',
    SMTP_PASS: 'verify-pass',
    EMAIL_FROM: 'PAWBIT <no-reply@example.com>',
    CONTACT_EMAIL: 'support@example.com',
  });
}

describe('SMTP client', () => {
  it('sends a message with AUTH LOGIN, correct envelope and dot-stuffing', async () => {
    const smtp = await startFakeSmtp();
    await sendSmtpMail(
      smtpEnv(smtp.port),
      'recipient@example.com',
      'PAWBIT test subject',
      'Hello from the test.\n.leading dot line\nLast line.',
    );

    expect(smtp.username).toBe(Buffer.from('verify-user@example.com').toString('base64'));
    expect(smtp.password).toBe(Buffer.from('verify-pass').toString('base64'));
    const cmdNames = smtp.commands.map((c) => c.split(' ')[0]);
    const order = ['EHLO', 'AUTH', 'MAIL', 'RCPT', 'DATA', 'QUIT'];
    const positions = order.map((name) => cmdNames.indexOf(name));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(smtp.commands.find((c) => c.startsWith('MAIL FROM:'))).toBe('MAIL FROM:<no-reply@example.com>');
    expect(smtp.commands.find((c) => c.startsWith('RCPT TO:'))).toBe('RCPT TO:<recipient@example.com>');

    const data = smtp.data || '';
    expect(data).toContain('From: PAWBIT <no-reply@example.com>');
    expect(data).toContain('To: <recipient@example.com>');
    expect(data).toContain('Subject: PAWBIT test subject');
    expect(data).toContain('Hello from the test.\r\n..leading dot line\r\nLast line.');
  });

  it('rejects when the server refuses AUTH LOGIN credentials', async () => {
    const smtp = await startFakeSmtp({ failAuth: true });
    await expect(sendSmtpMail(smtpEnv(smtp.port), 'recipient@example.com', 'Test', 'Body')).rejects.toThrow(/535/);
    expect(smtp.commands.some((c) => c.startsWith('MAIL FROM:'))).toBe(false);
  });

  it('rejects when the server refuses the recipient', async () => {
    const smtp = await startFakeSmtp({ rejectRcpt: true });
    await expect(sendSmtpMail(smtpEnv(smtp.port), 'missing@example.com', 'Test', 'Body')).rejects.toThrow(/550/);
    expect(smtp.commands.includes('DATA')).toBe(false);
  });
});
