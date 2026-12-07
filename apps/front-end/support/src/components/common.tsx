import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  buttonVariants,
  Input,
  Skeleton,
} from '@mesob/ui/components';
import {
  IconArrowUpRight,
  IconBook,
  IconFileInvoice,
  IconPlug,
  IconRocket,
  IconSearch,
  IconShieldCheck,
  IconUsers,
  IconWallet,
} from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useSession } from '../hooks/use-session';
import { CmsHeading } from '../features/cms/website-content';

export const categoryIcons: Record<string, typeof IconBook> = {
  'getting-started': IconRocket,
  invoices: IconFileInvoice,
  payments: IconWallet,
  account: IconUsers,
  integrations: IconPlug,
  troubleshooting: IconShieldCheck,
};

export function A({
  to,
  children,
  className = '',
  onClick,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const classes = className.split(/\s+/);
  const isButton =
    classes.includes('button-link') || classes.includes('floating-chat');
  const mesobClasses = isButton
    ? buttonVariants(
        classes.includes('secondary') ? { variant: 'outline' } : {},
      )
    : '';
  return (
    <Link to={to} className={`${mesobClasses} ${className}`} onClick={onClick}>
      {children}
    </Link>
  );
}

export function Arrow() {
  return <IconArrowUpRight size={17} stroke={1.25} />;
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) {
    return null;
  }
  return (
    <Alert variant="destructive" role="alert">
      <AlertDescription>
        {error instanceof Error ? error.message : String(error)}
      </AlertDescription>
    </Alert>
  );
}

export function Loading() {
  return (
    <div className="loading-stack" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}

export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <IconBook size={28} stroke={1.25} />
      <h2>{title}</h2>
      <div>{children}</div>
    </div>
  );
}

export function Heading({
  eyebrow,
  title,
  children,
  action,
  cmsHeadingKey,
  headingAs = 'h1',
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  cmsHeadingKey?: string;
  headingAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        {cmsHeadingKey ? (
          <CmsHeading cmsKey={cmsHeadingKey} as={headingAs}>
            {title}
          </CmsHeading>
        ) : (
          <h1>{title}</h1>
        )}
        {children && <div className="muted">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ value }: { value: string }) {
  return (
    <Badge
      variant="light"
      color={
        ['operational', 'resolved', 'clean', 'published'].includes(value)
          ? 'green'
          : ['outage', 'urgent', 'rejected'].includes(value)
            ? 'red'
            : value === 'unknown'
              ? 'gray'
              : 'blue'
      }
    >
      {value.replaceAll('_', ' ')}
    </Badge>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: Field wraps the input or select supplied through children.
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Search({
  initial = '',
  onSearch,
  placeholder = 'Search for answers, guides, and more…',
}: {
  initial?: string;
  onSearch: (value: string) => void;
  placeholder?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <form
      className="search-box"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSearch(value);
      }}
    >
      <IconSearch size={20} stroke={1.25} />
      <Input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      <Button type="submit" variant="ghost" size="sm">
        Search
      </Button>
    </form>
  );
}

export function Pager({
  page,
  total,
  size = 25,
  onChange,
}: {
  page: number;
  total: number;
  size?: number;
  onChange: (page: number) => void;
}) {
  return (
    <div className="pager">
      <span>
        {total} results · Page {page} of {Math.max(1, Math.ceil(total / size))}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={page * size >= total}
        onClick={() => onChange(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}

export function Guard({
  staff = true,
  roles,
  children,
}: {
  staff?: boolean;
  roles?: string[];
  children: ReactNode;
}) {
  const { actor, loading, error } = useSession();
  if (loading) {
    return <Loading />;
  }
  if (error) {
    return <ErrorBox error={error} />;
  }
  if (!actor) {
    return (
      <Empty title="Sign in to continue">
        <p>Staff sign-in is required to open this workspace.</p>
        <A className="button-link" to="/internal/sign-in">
          Sign in <Arrow />
        </A>
      </Empty>
    );
  }
  if (
    (staff && !actor.staffRole) ||
    (roles && !roles.includes(actor.staffRole || ''))
  ) {
    return (
      <Empty title="You don’t have access to this workspace.">
        <A to="/">Return to support home</A>
      </Empty>
    );
  }
  return children;
}

export function formatTime(value: string | Date | null | undefined) {
  return value
    ? new Date(value).toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Not recorded';
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="content">{children}</div>;
}
