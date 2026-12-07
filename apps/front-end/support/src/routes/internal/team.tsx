import { createFileRoute } from '@tanstack/react-router';
import { Team } from '../../features/team/team-page';

export const Route = createFileRoute('/internal/team')({ component: Team });
