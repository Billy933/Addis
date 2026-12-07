import { createFileRoute } from '@tanstack/react-router';
import { BlogIndex } from '../../features/cms/blog';
export const Route = createFileRoute('/blog/')({ component: BlogIndex });
