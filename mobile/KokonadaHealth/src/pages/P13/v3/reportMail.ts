// The mail the crash screen offers ("לשלוח דיווח במייל", prototype:887): the error code, the version and the phone model, and
// nothing else: no health data, no moments, no message, no stack, no account. The person reads it in their mail app before
// sending (that is what the note under the button promises). Only built when a support address exists.
import { t, type Lang } from '../../../i18n/v3/t';

/** A header value must not carry a line break (a new header), so line breaks in a part are dropped. */
const oneLine = (value: string) => value.replace(/[\r\n]+/g, ' ').trim();

export function buildReportMailto({ to, code, version, model, lang }: { to: string; code: string; version: string; model: string; lang: Lang }): string {
  const subject = `Kokonada ${oneLine(code)}`;
  const body = [
    t('crash.code', lang, { code: oneLine(code) }),
    `${t('crash.mail.version', lang)}: ${oneLine(version)}`,
    `${t('crash.mail.model', lang)}: ${oneLine(model)}`,
  ].join('\n');
  return `mailto:${encodeURIComponent(oneLine(to)).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
