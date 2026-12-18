import { useSyncExternalStore } from 'react';
import { setActiveTrip } from './activeTrip';
import { editionDocKey, ensureFreshSeed } from './dataVersion';
import { editionId, type EditionId } from './tripCatalog';
import type { CostQuote, Doc, LayoutLock, PanelId, PartySize, SaveNodeInput, Scope, TripId, UiState } from './types';
import {
  applyAddDay,
  applyDelete,
  applyExtras,
  applyPlaceNode,
  applySave,
  applySetDayRegion,
  applyTravelers,
  clampDayIndex,
  seedDoc,
} from './trip';

const UI_KEY = 'anz-mobile-ui-v1';
/** 旧版曾把登录写进 sessionStorage。现在登录只活在这一次打开的页面里，启动时清掉残留。 */
const LEGACY_SESSION_KEY = 'anz-session-v1';

const defaultUi = (): UiState => ({
  scope: 'day',
  dayIndex: 0,
  panel: 'graph',
  selectedId: null,
  layoutLock: 'auto',
  party: 4,
  trip: 'anz',
  editor: null,
});

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function clearLegacySession(): void {
  try {
    sessionStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    /* 清不掉也不再读取它 */
  }
}

function docLooksValid(value: Doc | null): value is Doc {
  return Boolean(value && value.itinerary && Array.isArray(value.itinerary.days) && value.itinerary.days.length > 0);
}

function loadEdition(id: EditionId): { doc: Doc; storageOk: boolean } {
  const trip: TripId = id === 'jan' ? 'jan' : 'anz';
  const party: PartySize = id === 'anz-2' ? 2 : 4;
  const key = editionDocKey(id === 'jan' ? 'jan' : party === 2 ? '2' : '4');
  const stored = readJson<Doc>(key);
  if (docLooksValid(stored)) return { doc: stored, storageOk: true };
  const doc = seedDoc(party, trip);
  const storageOk = writeJson(key, doc);
  return { doc, storageOk };
}

function loadUi(doc: Doc, stored: Partial<UiState> | null): UiState {
  const base = defaultUi();
  if (!stored) return base;
  const panel: PanelId =
    stored.panel === 'overview' || stored.panel === 'map' || stored.panel === 'cost' || stored.panel === 'graph'
      ? stored.panel
      : 'graph';
  const scope: Scope = stored.scope === 'all' ? 'all' : 'day';
  const layoutLock: LayoutLock =
    stored.layoutLock === 'portrait' || stored.layoutLock === 'landscape' || stored.layoutLock === 'auto'
      ? stored.layoutLock
      : 'auto';
  const trip: TripId = stored.trip === 'jan' ? 'jan' : 'anz';
  const party: PartySize = trip === 'jan' ? 4 : stored.party === 2 ? 2 : 4;
  return {
    ...base,
    panel,
    scope,
    layoutLock,
    party,
    trip,
    dayIndex: clampDayIndex(doc, typeof stored.dayIndex === 'number' ? stored.dayIndex : 0),
    selectedId: typeof stored.selectedId === 'string' ? stored.selectedId : null,
    editor: null,
  };
}

ensureFreshSeed();
const storedUi = readJson<Partial<UiState>>(UI_KEY);
const openingTrip: TripId = storedUi?.trip === 'jan' ? 'jan' : 'anz';
const openingParty: PartySize = storedUi?.party === 2 ? 2 : 4;
setActiveTrip(openingTrip);
const opened = {
  'anz-4': loadEdition('anz-4'),
  'anz-2': loadEdition('anz-2'),
  jan: loadEdition('jan'),
};
const editions: Record<EditionId, Doc> = {
  'anz-4': opened['anz-4'].doc,
  'anz-2': opened['anz-2'].doc,
  jan: opened.jan.doc,
};
let edition: EditionId = editionId(openingTrip, openingParty);
let party: PartySize = openingTrip === 'jan' ? 4 : openingParty;
let doc = editions[edition];
let ui = loadUi(doc, storedUi);
clearLegacySession();
let signedIn = false;
let storageOk = opened['anz-4'].storageOk && opened['anz-2'].storageOk && opened.jan.storageOk;
let snapshot = { doc, ui, storageOk, signedIn };

const listeners = new Set<() => void>();

function emit(): void {
  snapshot = { doc, ui, storageOk, signedIn };
  listeners.forEach((listener) => listener());
}

function adopt(nextTrip: TripId, nextParty: PartySize): void {
  const nextEdition = editionId(nextTrip, nextParty);
  const switched = nextEdition !== edition;
  setActiveTrip(nextTrip);
  edition = nextEdition;
  party = nextTrip === 'jan' ? 4 : nextParty;
  doc = editions[edition];
  const selectedId =
    !switched && ui.selectedId && doc.itinerary.days.some((day) => day.nodes.some((node) => node.id === ui.selectedId))
      ? ui.selectedId
      : null;
  ui = {
    ...ui,
    party,
    trip: nextTrip,
    editor: null,
    selectedId,
    dayIndex: switched ? 0 : clampDayIndex(doc, ui.dayIndex),
  };
}

function writeActive(): void {
  editions[edition] = doc;
  const key = editionDocKey(edition === 'jan' ? 'jan' : party === 2 ? '2' : '4');
  storageOk = writeJson(key, doc);
}

function commitDoc(next: Doc): void {
  doc = next;
  writeActive();
  writeJson(UI_KEY, ui);
  emit();
}

function commitUi(next: UiState): void {
  ui = next;
  if (!writeJson(UI_KEY, ui)) storageOk = false;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

export function useTrip() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export const actions = {
  setPanel(panel: PanelId) {
    commitUi({ ...ui, panel });
  },
  setScope(scope: Scope) {
    commitUi({ ...ui, scope });
  },
  setDay(dayIndex: number) {
    if (ui.editor) return;
    commitUi({ ...ui, dayIndex: clampDayIndex(doc, dayIndex), scope: 'day' });
  },
  pickOverviewDay(dayIndex: number) {
    if (ui.editor) return;
    commitUi({ ...ui, dayIndex: clampDayIndex(doc, dayIndex) });
  },
  selectNode(nodeId: string | null) {
    if (ui.editor) return;
    const found = nodeId
      ? doc.itinerary.days.findIndex((day) => day.nodes.some((node) => node.id === nodeId))
      : -1;
    commitUi({
      ...ui,
      selectedId: nodeId,
      editor: null,
      dayIndex: found >= 0 ? found : ui.dayIndex,
    });
  },
  setLayoutLock(layoutLock: LayoutLock) {
    commitUi({ ...ui, layoutLock });
  },
  signIn(nextTrip: TripId, nextParty: PartySize) {
    adopt(nextTrip, nextParty);
    signedIn = true;
    if (!writeJson(UI_KEY, ui)) storageOk = false;
    emit();
  },
  signOut() {
    signedIn = false;
    if (ui.editor) ui = { ...ui, editor: null };
    emit();
  },
  beginCreate() {
    if (ui.editor) return;
    const dayIndex = clampDayIndex(doc, ui.dayIndex);
    commitUi({
      ...ui,
      dayIndex,
      editor: {
        token: Date.now(),
        mode: 'create',
        dayIndex,
        nodeId: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      },
    });
  },
  closeDetail() {
    commitUi({ ...ui, editor: null, selectedId: null });
  },
  beginEdit(nodeId: string) {
    const found = doc.itinerary.days.findIndex((day) => day.nodes.some((node) => node.id === nodeId));
    if (found < 0) return;
    commitUi({
      ...ui,
      dayIndex: found,
      selectedId: nodeId,
      editor: { token: Date.now(), mode: 'edit', dayIndex: found, nodeId },
    });
  },
  cancelEditor() {
    commitUi({ ...ui, editor: null });
  },
  saveNode(input: SaveNodeInput) {
    doc = applySave(doc, input);
    writeActive();
    ui = {
      ...ui,
      editor: null,
      selectedId: input.node.id,
      dayIndex: input.dayIndex,
    };
    writeJson(UI_KEY, ui);
    emit();
  },
  placeNode(
    dayIndex: number,
    nodeId: string,
    patch: { region?: string; overview_offset?: { x: number; y: number } | null },
  ) {
    if (ui.editor) return;
    commitDoc(applyPlaceNode(doc, dayIndex, nodeId, patch));
  },
  addDay() {
    if (ui.editor || doc.itinerary.days.length === 0) return -1;
    const next = applyAddDay(doc);
    const dayIndex = next.itinerary.days.length - 1;
    doc = next;
    ui = { ...ui, dayIndex, selectedId: null, scope: 'all', panel: ui.panel === 'cost' ? ui.panel : 'graph' };
    writeActive();
    writeJson(UI_KEY, ui);
    emit();
    return dayIndex;
  },
  addRegion(name: string, dayIndex: number) {
    if (ui.editor) return false;
    const trimmed = name.trim();
    if (!trimmed) return false;
    const taken =
      doc.itinerary.extra_regions?.includes(trimmed) ||
      doc.itinerary.days.some((day) => {
        if (day.region?.trim() === trimmed) return true;
        return day.nodes.some((node) => (node.region?.trim() || day.region?.trim() || '其他') === trimmed);
      });
    if (taken) return false;
    commitDoc(applySetDayRegion(doc, dayIndex, trimmed));
    return true;
  },
  deleteNode(nodeId: string) {
    doc = applyDelete(doc, nodeId);
    writeActive();
    ui = {
      ...ui,
      editor: ui.editor?.nodeId === nodeId ? null : ui.editor,
      selectedId: ui.selectedId === nodeId ? null : ui.selectedId,
    };
    writeJson(UI_KEY, ui);
    emit();
  },
  setTravelers(travelers: number) {
    commitDoc(applyTravelers(doc, travelers));
  },
  setExtras(extras: CostQuote[]) {
    commitDoc(applyExtras(doc, extras));
  },
  resetSeed() {
    doc = seedDoc(party, ui.trip);
    writeActive();
    ui = { ...defaultUi(), layoutLock: ui.layoutLock, party, trip: ui.trip };
    writeJson(UI_KEY, ui);
    emit();
  },
};
