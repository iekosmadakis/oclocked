/** A timezone entry for display (IANA ID + metadata). */
export interface TimezoneItem {
  id: string
  city: string
  region: string
  popularityRank: number
}

/** A searchable city (current IANA ID + display city). */
export interface TimezoneSearchEntry {
  id: string
  city: string
  /** Other names that find this city: the zone's own name ("Malta" for Valletta) or a pre-rename one ("Kiev"). */
  aliases?: string[]
}
