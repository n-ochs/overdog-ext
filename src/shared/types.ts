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
  /** Maps `PickRow.tournament` (CSV value) → name the user chose when the CSV used opaque IDs. */
  tournamentLabels: Record<string, string>;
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
  detachedWindowId: "overdog_detached_window_id_v1",
  tournamentLabels: "overdog_tournament_labels_v1",
  aiAssistant: "overdog_ai_assistant_v1",
} as const;

/** Optional BYO API key for chat completions (OpenAI-compatible). Stored only in extension local storage. */
export interface AiAssistantSettingsV1 {
  version: 1;
  /** Never send to content scripts or snapshots. */
  apiKey: string;
  /** Base URL without trailing slash, e.g. https://api.openai.com/v1 */
  baseUrl: string;
  model: string;
}

export const DEFAULT_AI_ASSISTANT: AiAssistantSettingsV1 = {
  version: 1,
  apiKey: "",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
};

/** Persisted drag position + chrome for the in-page exposure panel (content script). */
export interface OverlayUiStateV1 {
  version: 1;
  /** Pixel position; null means use default bottom-right anchor. */
  left: number | null;
  top: number | null;
  minimized: boolean;
  hidden: boolean;
}
