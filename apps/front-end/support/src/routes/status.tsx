import { createFileRoute } from '@tanstack/react-router';
import { Status } from '../features/status/status-page';

export const Route = createFileRoute('/status')({ component: Status });
