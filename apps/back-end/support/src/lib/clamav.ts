import { createConnection } from 'node:net';

export async function scanWithClamav(
  bytes: Uint8Array,
  host: string,
  port: number,
): Promise<boolean> {
  if (bytes.length > 10 * 1024 * 1024) {
    throw new Error('File exceeds the scan limit');
  }
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port });
    let reply = '';
    let settled = false;
    const finish = (error: Error | null, clean = false) => {
      if (settled) {
        return;
      }
      settled = true;
      socket.destroy();
      if (error) {
        reject(error);
      } else {
        resolve(clean);
      }
    };
    socket.setTimeout(25000, () => finish(new Error('Antivirus timed out')));
    socket.once('error', () => finish(new Error('Antivirus is unavailable')));
    socket.once('connect', () => {
      socket.write('zINSTREAM\0');
      const size = Buffer.alloc(4);
      size.writeUInt32BE(bytes.length);
      socket.write(size);
      socket.write(bytes);
      socket.write(Buffer.alloc(4));
    });
    socket.on('data', (chunk: Buffer) => {
      reply += chunk.toString();
      if (reply.length > 4096) {
        finish(new Error('Invalid antivirus response'));
        return;
      }
      if (reply.includes('\0')) {
        const result = reply.split('\0')[0];
        if (result === 'stream: OK') {
          finish(null, true);
        } else if (result.endsWith(' FOUND')) {
          finish(null, false);
        } else {
          finish(
            new Error('Antivirus did not provide a clean or infected verdict'),
          );
        }
      }
    });
    socket.once('close', () => {
      if (!settled) {
        finish(new Error('Antivirus closed before returning a verdict'));
      }
    });
  });
}
