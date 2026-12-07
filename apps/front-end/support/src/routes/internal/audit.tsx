import { createFileRoute } from '@tanstack/react-router';
import { Audit } from '../../features/audit/audit-page';

export const Route = createFileRoute('/internal/audit')({ component: Audit });
