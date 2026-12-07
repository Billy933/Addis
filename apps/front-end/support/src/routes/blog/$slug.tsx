import { createFileRoute } from '@tanstack/react-router';
import { BlogPost } from '../../features/cms/blog';
export const Route = createFileRoute('/blog/$slug')({ component: BlogPost });
