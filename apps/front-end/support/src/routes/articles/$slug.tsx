import { createFileRoute } from '@tanstack/react-router';
import { Article } from '../../features/knowledge/article-page';

export const Route = createFileRoute('/articles/$slug')({ component: Article });
