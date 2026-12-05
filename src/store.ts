import { useSyncExternalStore } from 'react';
import type { CostQuote, Doc, LayoutLock, PanelId, PartySize, SaveNodeInput, Scope, UiState } from './types';
import { docKey, ensureFreshSeed } from './dataVersion';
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

const defaultUi = (): UiState => ({
  scope: 'day',
  dayIndex: 0,
  panel: 'graph',
  selectedId: null,
  layoutLock: 'auto',
  party: 4,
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

function docLooksValid(value: Doc | null): value is Doc {
  return Boolean(value && value.itinerary && Array.isArray(value.itinerary.days) && value.itinerary.days.length > 0);
}

function loadEdition(party: PartySize): { doc: Doc; storageOk: boolean } {
  const stored = readJson<Doc>(docKey(party));
  if (docLooksValid(stored)) return { doc: stored, storageOk: true };
  const doc = seedDoc(party);
  const storageOk = writeJson(docKey(party), doc);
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
  const party: PartySize = stored.party === 2 ? 2 : 4;
  return {
    ...base,
    panel,
    scope,
    layoutLock,
    party,
    dayIndex: clampDayIndex(doc, typeof stored.dayIndex === 'number' ? stored.dayIndex : 0),
    selectedId: typeof stored.selectedId === 'string' ? stored.selectedId : null,
    editor: null,
  };
}

ensureFreshSeed();
const storedUi = readJson<Partial<UiState>>(UI_KEY);
const openingParty: PartySize = storedUi?.party === 2 ? 2 : 4;
const opened = {
  4: loadEdition(4),
  2: loadEdition(2),
};
const editions: Record<PartySize, Doc> = { 4: opened[4].doc, 2: opened[2].doc };
let party: PartySize = openingParty;
let doc = editions[party];
let ui = loadUi(doc, storedUi);
let storageOk = opened[4].storageOk && opened[2].storageOk;
let snapshot = { doc, ui, storageOk };

const listeners = new Set<() => void>();

function emit(): void {
  snapshot = { doc, ui, storageOk };
  listeners.forEach((listener) => listener());
}

function writeActive(): void {
  editions[party] = doc;
  storageOk = writeJson(docKey(party), doc);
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
  setParty(next: PartySize) {
    if (next === party || ui.editor) return;
    party = next;
    doc = editions[party];
    const selectedId =
      ui.selectedId && doc.itinerary.days.some((day) => day.nodes.some((node) => node.id === ui.selectedId))
        ? ui.selectedId
        : null;
    ui = {
      ...ui,
      party,
      editor: null,
      selectedId,
      dayIndex: clampDayIndex(doc, ui.dayIndex),
    };
    if (!writeJson(UI_KEY, ui)) storageOk = false;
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
    doc = seedDoc(party);
    writeActive();
    ui = { ...defaultUi(), layoutLock: ui.layoutLock, party };
    writeJson(UI_KEY, ui);
    emit();
  },
};
