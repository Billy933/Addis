import assert from 'node:assert/strict';
import test from 'node:test';
import { readProvisionPassword } from '../scripts/provision-password';

test('Admin provisioning accepts a secret environment password without reading stdin', async () => {
  const password = 'Provision-Test-Only-372!';
  const result = await readProvisionPassword(
    'admin',
    async () => {
      throw new Error('Noninteractive provisioning must not request input');
    },
    { SUPPORT_ADMIN_PASSWORD: password },
  );
  assert.equal(result, password);
});

test('Invalid environment passwords fail without exposing the secret or falling back to stdin', async () => {
  for (const password of [
    'Short-1!',
    'lowercase-only-372!',
    'UPPERCASE-ONLY-372!',
    'Missing-Digits-Only!',
    'MissingSymbols372',
    `Too-Long-372!${'x'.repeat(128)}`,
  ]) {
    await assert.rejects(
      readProvisionPassword(
        'admin',
        async () => {
          throw new Error('Invalid configuration must not fall back to input');
        },
        { SUPPORT_ADMIN_PASSWORD: password },
      ),
      (error: Error) => {
        assert.match(error.message, /Initial password must contain/);
        assert.ok(!error.message.includes(password));
        return true;
      },
    );
  }
});

test('An unset or empty admin secret preserves interactive and stdin provisioning', async () => {
  for (const environment of [{}, { SUPPORT_ADMIN_PASSWORD: '' }]) {
    const password = 'Input-Test-Only-372!';
    assert.equal(
      await readProvisionPassword('admin', async () => password, environment),
      password,
    );
  }
  await assert.rejects(
    readProvisionPassword('admin', async () => 'weak', {}),
    /Initial password must contain/,
  );
});

test('Customer provisioning cannot reuse the admin bootstrap password', async () => {
  const password = 'Customer-Test-Only-372!';
  assert.equal(
    await readProvisionPassword('user', async () => password, {
      SUPPORT_ADMIN_PASSWORD: 'Admin-Test-Only-372!',
    }),
    password,
  );
});
