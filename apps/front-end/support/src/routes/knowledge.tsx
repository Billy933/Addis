import { createFileRoute } from '@tanstack/react-router';
import { Knowledge } from '../features/knowledge/knowledge-page';

export const Route = createFileRoute('/knowledge')({ component: Knowledge });
