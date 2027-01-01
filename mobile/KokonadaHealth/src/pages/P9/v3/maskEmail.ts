// The account's address as the code sheet shows it (prototype MASKM, L1144): the first letter, three dots, then the domain.
// An address that is not one gives nothing, so the sheet draws no line rather than a wrong one.
export function maskEmail(email: string | null | undefined): string {
  const at = (email ?? '').lastIndexOf('@');
  if (at < 1 || at === (email ?? '').length - 1) return '';
  return `${(email as string)[0]}•••${(email as string).slice(at)}`;
}
