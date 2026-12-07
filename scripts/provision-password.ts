import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(14)
  .max(128)
  .regex(/[A-Z]/)
  .regex(/[a-z]/)
  .regex(/[0-9]/)
  .regex(/[^a-zA-Z0-9]/);

export async function readProvisionPassword(
  type: 'user' | 'admin',
  readInput: () => Promise<string>,
  environment: NodeJS.ProcessEnv = process.env,
) {
  const configured = type === 'admin' && environment.SUPPORT_ADMIN_PASSWORD;
  const result = passwordSchema.safeParse(configured || (await readInput()));
  if (!result.success) {
    throw new Error(
      'Initial password must contain 14–128 characters, including uppercase and lowercase letters, a number and a symbol.',
    );
  }
  return result.data;
}
