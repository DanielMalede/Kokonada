// RA-62, RA-156 (C-P2-4): how old a heart-rate reading may be and still count as present. One constant,
// read by the warm store's freshness check, the heart press's one-shot (P2) and Body's live number (P7).
//
// DEC-087 (OPEN, partly ruled) owns this value: its freshness limits per field are not ruled yet, so the
// number below is a placeholder that T9 holds for the owner's ruling. Changing it changes only this line.
export const LIVE_HR_MAX_AGE_MS = 30_000;
