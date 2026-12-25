// The account sheets and dialogs, drawn over whichever screen is current (the board's sheets are drawn by PebbleRoot).
// The step-up sheet is drawn over the sheet it came from, which stays mounted so nothing typed is lost (H-43).
import React from 'react';
import { useApp } from '../../app/AppContext';
import type { Sheet } from '../../state/v3/appStore';
import { DelDialog, ExpiredDialog, LogoutSheet, WdHeldDelDialog } from '../../pages/P9/v3/DeleteSheets';
import { ExpAuthDialog, ExpSheet, ShareSheet } from '../../pages/P9/v3/ExportSheets';
import { BioSheet, EmChgSheet, PwChgSheet, StepUpSheet } from '../../pages/P9/v3/StepUpSheets';
import { GLinkSheet, GUnlinkDialog } from '../../pages/P9/v3/GoogleLinkSheets';
import { LostDialog, NotMe2Dialog, NotMeDialog, RemoteWdDialog } from '../../pages/P9/v3/PhoneSheets';
import { GenresSheet } from '../../pages/P9/v3/GenresSheet';
import { LangSheet } from '../../pages/P9/v3/LangSheet';
import { AiReportSheet, NoMailDialog, PolChgSheet, RightsSheet, SupportSheet, TermsChgSheet } from '../../pages/P9/v3/SupportSheets';

function one(sheet: Sheet | null): React.ReactElement | null {
  if (!sheet) return null;
  switch (sheet.kind) {
    case 'logout': return <LogoutSheet />;
    case 'del': return <DelDialog />;
    case 'wdheldel': return <WdHeldDelDialog />;
    case 'expired': return <ExpiredDialog />;
    case 'exp': return <ExpSheet />;
    case 'expauth': return <ExpAuthDialog then={sheet.then} />;
    case 'share': return <ShareSheet momentId={sheet.momentId} />;
    case 'pwchg': return <PwChgSheet />;
    case 'emchg': return <EmChgSheet />;
    case 'glinkacct': return <GLinkSheet />;
    case 'gunlink': return <GUnlinkDialog />;
    case 'bio': return <BioSheet reason={sheet.for} />;
    case 'notme': return <NotMeDialog />;
    case 'notme2': return <NotMe2Dialog />;
    case 'lost': return <LostDialog />;
    case 'remotewd': return <RemoteWdDialog />;
    case 'support': return <SupportSheet />;
    case 'rights': return <RightsSheet />;
    case 'nomail': return <NoMailDialog />;
    case 'termschg': return <TermsChgSheet />;
    case 'polchg': return <PolChgSheet />;
    case 'genres': return <GenresSheet />;
    case 'lang': return <LangSheet />;
    case 'aireport': return <AiReportSheet sentence={sheet.sentence} momentId={sheet.momentId} sentenceKey={sheet.sentenceKey} />;
    default: return null;
  }
}

export function AccountSheets() {
  const sheet = useApp((s) => s.sheet);
  if (!sheet) return null;
  if (sheet.kind === 'stepup') {
    return <>{one(sheet.back)}<StepUpSheet /></>;
  }
  return one(sheet);
}
