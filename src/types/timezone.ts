/** A timezone entry for display (IANA ID + metadata). */
export interface TimezoneItem {
  id: string
  city: string
  region: string
  popularityRank: number
}

/** A searchable timezone (current IANA ID + display city). */
export interface TimezoneSearchEntry {
  id: string
  city: string
  /** City name before an IANA rename (e.g. "Kiev"), so old spellings still match. */
  formerCity?: string
}
