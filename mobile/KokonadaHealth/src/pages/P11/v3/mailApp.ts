// "Open the mail app" (prototype :490): the inbox of the phone's own mail app (N-14), never a draft. Where the phone has none the
// link is not drawn: a button that does nothing is worse.
import { inboxAvailable, openInbox } from '../../../native/mail';

export const mailAppAvailable = (): Promise<boolean> => inboxAvailable();
export const openMailApp = (): Promise<boolean> => openInbox();
