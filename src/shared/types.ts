export type AppearanceId = string;
export type DraftEntryId = string;

export interface PickRow {
  draftEntry: DraftEntryId;
  appearance: AppearanceId;
  tournament: string;
  firstName: string;
  lastName: string;
  position: string;
  team: string;
  pickNumber: string;
}

export interface ApiSettings {
  slateId: string;
  scoringTypeId: string;
  product: string;
  productExperienceId: string;
  stateConfigId: string;
}

export const DEFAULT_API_SETTINGS: ApiSettings = {
  slateId: "8f9df7e5-d6ab-4a51-87e1-f91f5c806912",
  scoringTypeId: "ccf300b0-9197-5951-bd96-cba84ad71e86",
  product: "fantasy",
  productExperienceId: "018e1234-5678-9abc-def0-123456789002",
  stateConfigId: "8176bf5b-d026-4be0-b6b8-02f1f101a8c6",
};

export interface PlayerIndexEntry {
  firstName: string;
  lastName: string;
  position: string;
  playerId: string;
  teamId: string;
}

export interface ExposureSnapshot {
  denominator: number;
  exposureByAppearance: Record<AppearanceId, number>;
  picks: PickRow[];
  tournamentFilter: string | null;
  importedAt: string | null;
}

export interface LivePickHint {
  appearanceIds: AppearanceId[];
  draftEntryIds: DraftEntryId[];
  url: string;
}

export const STORAGE_KEYS = {
  picks: "overdog_picks_v1",
  tournamentFilter: "overdog_tournament_filter_v1",
  importedAt: "overdog_imported_at_v1",
  playerIndex: "overdog_player_index_v1",
  playerIndexAt: "overdog_player_index_at_v1",
  apiSettings: "overdog_api_settings_v1",
  overlayUi: "overdog_overlay_ui_v1",
} as const;

/** Persisted drag position + chrome for the in-page exposure panel (content script). */
export interface OverlayUiStateV1 {
  version: 1;
  /** Pixel position; null means use default bottom-right anchor. */
  left: number | null;
  top: number | null;
  minimized: boolean;
  hidden: boolean;
}
