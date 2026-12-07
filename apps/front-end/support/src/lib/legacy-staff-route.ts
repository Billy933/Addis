export function legacyStaffDestination(location: {
  pathname: string;
  searchStr: string;
  hash: string;
}) {
  const pathname = location.pathname.replace(/\/+$/, '');
  const target =
    pathname === '/sign-in'
      ? '/internal/sign-in'
      : pathname === '/account'
        ? '/internal/account'
        : `/internal${pathname.slice('/agent'.length)}`;
  return `${target}${location.searchStr}${location.hash ? `#${location.hash}` : ''}`;
}
