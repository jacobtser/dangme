"use client";

import { useEffect, useState } from "react";

/**
 * Work that keeps going when the learner leaves a page.
 *
 * A translation, a generated voice or a picture lookup is started here
 * instead of inside the page component. If the learner moves to another
 * module, the request still finishes; when they come back, the page reads
 * the finished result (or keeps waiting for it). Finished results are also
 * kept in sessionStorage, so they survive a page reload in the same tab.
 */

export type TaskState<I, R> = {
  status: "running" | "done" | "error";
  input: I;
  result?: R;
  error?: string;
  startedAt: number;
};

type Listener = () => void;

const tasks = new Map<string, TaskState<unknown, unknown>>();
const listeners = new Map<string, Set<Listener>>();
const STORE_PREFIX = "kwenoki.task.";

function emit(key: string) {
  listeners.get(key)?.forEach((listener) => listener());
}

function persist(key: string, state: TaskState<unknown, unknown>) {
  if (typeof window === "undefined" || state.status === "running") return;
  try {
    window.sessionStorage.setItem(STORE_PREFIX + key, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the in-memory copy still covers this visit.
  }
}

function restore(key: string): TaskState<unknown, unknown> | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.sessionStorage.getItem(STORE_PREFIX + key);
    return raw ? (JSON.parse(raw) as TaskState<unknown, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

export function getTask<I, R>(key: string): TaskState<I, R> | undefined {
  const live = tasks.get(key) ?? restore(key);
  if (live && !tasks.has(key)) tasks.set(key, live);
  return live as TaskState<I, R> | undefined;
}

/**
 * Start (or restart) the task under `key`. Only the newest run may write its
 * result, so an older request that finishes late cannot overwrite it.
 */
export function startTask<I, R>(
  key: string,
  input: I,
  run: () => Promise<R>,
  describeError: (error: unknown) => string,
  /** false for results that cannot be stored as text (audio, pictures). */
  keepAfterReload = true,
): Promise<TaskState<I, R>> {
  const state: TaskState<I, R> = { status: "running", input, startedAt: Date.now() };
  tasks.set(key, state as TaskState<unknown, unknown>);
  emit(key);
  return run().then(
    (result) => {
      const finished: TaskState<I, R> = { ...state, status: "done", result };
      if (tasks.get(key) === (state as TaskState<unknown, unknown>)) {
        tasks.set(key, finished as TaskState<unknown, unknown>);
        if (keepAfterReload) persist(key, finished as TaskState<unknown, unknown>);
        emit(key);
      }
      return finished;
    },
    (error: unknown) => {
      const failed: TaskState<I, R> = { ...state, status: "error", error: describeError(error) };
      if (tasks.get(key) === (state as TaskState<unknown, unknown>)) {
        tasks.set(key, failed as TaskState<unknown, unknown>);
        if (keepAfterReload) persist(key, failed as TaskState<unknown, unknown>);
        emit(key);
      }
      return failed;
    },
  );
}

export function clearTask(key: string) {
  tasks.delete(key);
  try {
    window.sessionStorage.removeItem(STORE_PREFIX + key);
  } catch {
    // Nothing stored.
  }
  emit(key);
}

/** Re-renders whenever the task under `key` changes. */
export function useTask<I, R>(key: string): TaskState<I, R> | undefined {
  const [state, setState] = useState<TaskState<I, R> | undefined>(undefined);
  useEffect(() => {
    const update = () => setState(getTask<I, R>(key));
    update();
    const set = listeners.get(key) ?? new Set<Listener>();
    set.add(update);
    listeners.set(key, set);
    return () => {
      set.delete(update);
    };
  }, [key]);
  return state;
}

/**
 * Forget every task, in memory and in sessionStorage. Called on sign-out and
 * on the sign-in page, so the next account on this browser never sees the
 * previous person's translations or speech.
 */
export function clearAllTasks() {
  const keys = new Set(tasks.keys());
  tasks.clear();
  try {
    for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
      const name = window.sessionStorage.key(i);
      if (name?.startsWith(STORE_PREFIX)) {
        keys.add(name.slice(STORE_PREFIX.length));
        window.sessionStorage.removeItem(name);
      }
    }
  } catch {
    // Storage blocked: nothing was kept there.
  }
  keys.forEach(emit);
}
