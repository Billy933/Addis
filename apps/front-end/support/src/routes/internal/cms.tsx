import { createFileRoute } from '@tanstack/react-router';
import { CmsAdmin } from '../../features/cms/cms-admin';
export const Route = createFileRoute('/internal/cms')({ component: CmsAdmin });
