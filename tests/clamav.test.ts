import assert from 'node:assert/strict';
import { type AddressInfo, createServer } from 'node:net';
import test from 'node:test';
import { scanWithClamav } from '@hex-support/api/clamav';

async function withAntivirus(
  reply: string,
  run: (port: number) => Promise<void>,
) {
  const server = createServer((socket) => {
    let request = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      request = Buffer.concat([request, chunk]);
      if (request.length < 14) {
        return;
      }
      assert.equal(request.subarray(0, 10).toString(), 'zINSTREAM\0');
      const size = request.readUInt32BE(10);
      if (request.length >= 18 + size) {
        assert.equal(request.readUInt32BE(14 + size), 0);
        socket.end(reply);
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await run((server.address() as AddressInfo).port);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}
test('Scanner frames an INSTREAM request and accepts only a clean verdict', async () => {
  await withAntivirus('stream: OK\0', async (port) => {
    assert.equal(
      await scanWithClamav(Buffer.from('safe text'), '127.0.0.1', port),
      true,
    );
  });
});
test('Scanner rejects an infected verdict', async () => {
  await withAntivirus('stream: Test-Signature FOUND\0', async (port) => {
    assert.equal(
      await scanWithClamav(Buffer.from('sample text'), '127.0.0.1', port),
      false,
    );
  });
});
test('Scanner fails closed for an engine error', async () => {
  await withAntivirus('stream: Engine ERROR\0', async (port) => {
    await assert.rejects(
      scanWithClamav(Buffer.from('sample text'), '127.0.0.1', port),
      /did not provide/,
    );
  });
});
