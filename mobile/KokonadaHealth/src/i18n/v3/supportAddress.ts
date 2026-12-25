// The support address is a bracketed placeholder until the owner gives the real one (UI-863, DAN-185). Nothing treats a placeholder
// as an address: no mail app is opened with it and no sentence says a mail app is missing because of it (W-03).
export const addressIsSet = (addr: string): boolean => addr.length > 0 && !addr.startsWith('[');
