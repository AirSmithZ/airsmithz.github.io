/**
 * 种子数据（anzTrip.json、待办、参考、行李、要装的 App）改动后，把 DATA_VERSION 加 1。
 * 启动时若和 localStorage 的 anz-data-version 不一致，就清掉没被人手改过的内容缓存。
 * 界面偏好（侧栏宽度、总览列宽、当前天）不在这里。
 */
export const DATA_VERSION = 46;

const VERSION_KEY = 'anz-data-version';
const MANUAL_KEY = 'anz-prep-manual';

/** 改成按人数分键之前，行程存在这一条里。启动时并进四人那一档。 */
export const DOC_KEY = 'anz-mobile-doc-v1';

export function docKey(party: 4 | 2): string {
  return `anz-mobile-doc-v1-${party}`;
}

/** 法国意大利单独一条，不跟澳新的四人、两人混在一起。 */
export function editionDocKey(edition: '4' | '2' | 'jan'): string {
  if (edition === 'jan') return 'anz-mobile-doc-v1-jan';
  return docKey(edition === '2' ? 2 : 4);
}

const PREP_KINDS = ['todo', 'note', 'pack', 'app'] as const;
export type PrepStorageKind = (typeof PREP_KINDS)[number];

export const PREP_KEYS: Record<PrepStorageKind, string> = {
  todo: 'anz-prep-todo-v2',
  note: 'anz-prep-note-v4',
  pack: 'anz-prep-pack-v3',
  app: 'anz-prep-app-v2',
};

/** 当前键还不存在时，准备列表会从这些旧键带过勾选状态。版本不一致时删掉，避免换键后又合并回来。 */
export const LEGACY_PREP_KEY: Record<PrepStorageKind, string> = {
  todo: 'anz-prep-todo-v1',
  note: 'anz-prep-note-v3',
  pack: 'anz-prep-pack-v2',
  app: 'anz-prep-app-v1',
};

type ManualFlags = Record<PrepStorageKind, boolean>;

function blankManual(): ManualFlags {
  return { todo: false, note: false, pack: false, app: false };
}

function readManual(): ManualFlags {
  const flags = blankManual();
  try {
    const raw = localStorage.getItem(MANUAL_KEY);
    if (!raw) return flags;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return flags;
    const record = parsed as Record<string, unknown>;
    for (const kind of PREP_KINDS) flags[kind] = record[kind] === true;
    return flags;
  } catch {
    return flags;
  }
}

function writeManual(flags: ManualFlags): void {
  localStorage.setItem(MANUAL_KEY, JSON.stringify(flags));
}

function docIsManual(raw: string): boolean {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return false;
    return (parsed as { origin?: unknown }).origin === 'local';
  } catch {
    return false;
  }
}

let applied = false;

/** 在任何内容缓存读、写之前调用。同一轮页面加载只处理一次。 */
export function ensureFreshSeed(): void {
  if (applied) return;
  try {
    if (localStorage.getItem(VERSION_KEY) !== String(DATA_VERSION)) {
      const manual = readManual();
      for (const key of [DOC_KEY, docKey(4), docKey(2), editionDocKey('jan')]) {
        const docRaw = localStorage.getItem(key);
        if (docRaw != null && !docIsManual(docRaw)) localStorage.removeItem(key);
      }
      for (const kind of PREP_KINDS) {
        if (!manual[kind]) localStorage.removeItem(PREP_KEYS[kind]);
      }
      for (const kind of PREP_KINDS) localStorage.removeItem(LEGACY_PREP_KEY[kind]);
      localStorage.setItem(VERSION_KEY, String(DATA_VERSION));
    }
    moveLegacyDoc();
    applied = true;
  } catch {
    applied = false;
  }
}

/** 旧的单份行程归到四人。两人那一档没有旧数据。 */
function moveLegacyDoc(): void {
  try {
    const legacy = localStorage.getItem(DOC_KEY);
    const four = docKey(4);
    if (legacy && !localStorage.getItem(four)) localStorage.setItem(four, legacy);
    if (legacy) localStorage.removeItem(DOC_KEY);
  } catch {
    // 搬不走就留在旧键上，下次再试。
  }
}

export function markPrepManual(kind: PrepStorageKind): void {
  try {
    const flags = readManual();
    flags[kind] = true;
    writeManual(flags);
  } catch {
    // 标记写失败时，列表本身仍会保存。
  }
}

export function clearPrepManual(kind: PrepStorageKind): void {
  try {
    const flags = readManual();
    flags[kind] = false;
    writeManual(flags);
  } catch {
    // 重置后的列表已经写回种子；标记清不掉时，下次版本变化会把它留下。
  }
}
