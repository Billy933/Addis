import { createFileRoute } from '@tanstack/react-router';
import { ContactSales } from '../features/marketing/contact-page';

export const Route = createFileRoute('/contact')({ component: ContactSales });
