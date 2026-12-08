"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  applyLineEdit,
  applySettings,
  createInitialDemoState,
  emptyState,
  ingestEmail,
  restoreDocument,
  runAll,
  summarize,
} from "@/lib/demo";
import { stamp } from "@/lib/format";
import { buildShipments } from "@/lib/reconcile";
import { SAMPLE_EMAILS } from "@/lib/samples";
import { validateSettings } from "@/lib/settings";
import type { DemoState, Settings, ShipmentResult, ViewId } from "@/lib/types";

const STORAGE_KEY = "interbank-fx-ocr-demo-v1";

const VIEWS: ViewId[] = [
  "dashboard",
  "inbox",
  "ocr",
  "reconcile",
  "history",
  "sheet",
  "logs",
  "settings",
  "manual",
  "approach",
];

type Store = {
  state: DemoState;
  view: ViewId;
  busy: boolean;
  progress: string;
  shipments: ShipmentResult[];
  selectedShipmentId: string | null;
  selectedDocId: string | null;
  selectedEmailId: string | null;
  setView: (view: ViewId) => void;
  selectShipment: (id: string, view?: ViewId) => void;
  selectDoc: (id: string) => void;
  selectEmail: (id: string) => void;
  processEmail: (id: string) => Promise<void>;
  processAll: () => Promise<void>;
  reset: () => void;
  showSample: () => void;
  saveSettings: (settings: Settings) => string | null;
  editLine: (docId: string, index: number, patch: { amount?: number; rate?: number }) => void;
  restoreDoc: (docId: string) => void;
  markNoticesRead: () => void;
};

const Ctx = createContext<Store | null>(null);

function hydrate(raw: string): DemoState | null {
  try {
    const data = JSON.parse(raw) as DemoState;
    if (!data || !Array.isArray(data.docs) || !data.settings || !Array.isArray(data.logs)) return null;
    return data;
  } catch {
    return null;
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState>(createInitialDemoState);
  const [view, setViewState] = useState<ViewId>("dashboard");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [ready, setReady] = useState(false);
  const [selectedShipmentId, setSelectedShipmentId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(SAMPLE_EMAILS[0].id);
  const stateRef = useRef(state);
  const busyRef = useRef(false);
  stateRef.current = state;

  const shipments = useMemo(() => buildShipments(state.docs, state.settings), [state.docs, state.settings]);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const next = hydrate(saved);
      if (next) setState(next);
    }
    const hash = window.location.hash.replace("#", "") as ViewId;
    if (VIEWS.includes(hash)) setViewState(hash);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [ready, state]);

  function go(next: ViewId) {
    setViewState(next);
    window.history.replaceState(null, "", `#${next}`);
  }

  async function processEmail(id: string) {
    if (busyRef.current) return;
    const email = SAMPLE_EMAILS.find((item) => item.id === id);
    if (!email) return;
    busyRef.current = true;
    setBusy(true);
    setProgress(email.subject);
    await sleep(420);
    setState((current) => ingestEmail(current, email, stamp()));
    busyRef.current = false;
    setBusy(false);
    setProgress("");
  }

  async function processAll() {
    if (busyRef.current) return;
    const snapshot = stateRef.current;
    const pending = SAMPLE_EMAILS.filter(
      (email) =>
        email.label === snapshot.settings.gmailLabel &&
        email.attachments.some((attachment) => !snapshot.docs.some((doc) => doc.attachmentId === attachment.id)),
    );
    if (pending.length === 0) {
      setState((current) => ({
        ...current,
        logs: [
          ...current.logs,
          {
            id: `L${current.seq + 1}`,
            at: stamp(),
            level: "info",
            message: "未取込のメールはありません。",
          },
        ],
        seq: current.seq + 1,
      }));
      return;
    }
    busyRef.current = true;
    setBusy(true);
    let current = snapshot;
    for (let index = 0; index < pending.length; index += 1) {
      setProgress(`${index + 1} / ${pending.length}　${pending[index].subject}`);
      await sleep(240);
      current = ingestEmail(current, pending[index], stamp());
      setState(current);
    }
    setState(summarize(current, stamp()));
    busyRef.current = false;
    setBusy(false);
    setProgress("");
  }

  function reset() {
    setState(emptyState(stateRef.current.settings));
    setSelectedDocId(null);
    setSelectedShipmentId(null);
    setSelectedEmailId(SAMPLE_EMAILS[0].id);
    go("inbox");
  }

  function showSample() {
    setState(runAll(SAMPLE_EMAILS, stateRef.current.settings));
    go("dashboard");
  }

  function saveSettings(settings: Settings): string | null {
    const error = validateSettings(settings);
    if (error) return error;
    setState((current) => applySettings(current, settings, stamp()));
    return null;
  }

  const value: Store = {
    state,
    view,
    busy,
    progress,
    shipments,
    selectedShipmentId,
    selectedDocId,
    selectedEmailId,
    setView: go,
    selectShipment: (id, next) => {
      setSelectedShipmentId(id);
      if (next) go(next);
    },
    selectDoc: (id) => {
      setSelectedDocId(id);
      go("ocr");
    },
    selectEmail: setSelectedEmailId,
    processEmail,
    processAll,
    reset,
    showSample,
    saveSettings,
    editLine: (docId, index, patch) => setState((current) => applyLineEdit(current, docId, index, patch, stamp())),
    restoreDoc: (docId) => setState((current) => restoreDocument(current, docId, stamp())),
    markNoticesRead: () =>
      setState((current) => ({ ...current, notices: current.notices.map((notice) => ({ ...notice, read: true })) })),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo(): Store {
  const store = useContext(Ctx);
  if (!store) throw new Error("StoreProvider の外で useDemo が呼ばれました。");
  return store;
}
