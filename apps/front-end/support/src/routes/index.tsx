import { createFileRoute } from '@tanstack/react-router';
import { MarketingHome } from '../features/marketing/marketing-page';

export const Route = createFileRoute('/')({ component: MarketingHome });
