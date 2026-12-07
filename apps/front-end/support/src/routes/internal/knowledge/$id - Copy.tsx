import { createFileRoute } from '@tanstack/react-router';
import { ArticleEditor } from '../../../features/knowledge/article-editor-page';

export const Route = createFileRoute('/internal/knowledge/$id - Copy')({
  component: ArticleEditor,
});
