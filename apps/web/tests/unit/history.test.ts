import { describe, expect, it } from "vitest";
import { History } from "@/history/engine";

interface State {
  n: number;
}

describe("History", () => {
  it("undoes and redoes commits in order", () => {
    const h = new History<State>({ n: 0 });
    h.commit({ n: 1 }, { now: 0 });
    h.commit({ n: 2 }, { now: 10_000 });
    expect(h.present.n).toBe(2);
    expect(h.undo()).toBe(true);
    expect(h.present.n).toBe(1);
    expect(h.redo()).toBe(true);
    expect(h.present.n).toBe(2);
  });

  it("returns false when there is nothing to undo or redo", () => {
    const h = new History<State>({ n: 0 });
    expect(h.undo()).toBe(false);
    expect(h.redo()).toBe(false);
  });

  it("clears redo after a new commit", () => {
    const h = new History<State>({ n: 0 });
    h.commit({ n: 1 }, { now: 0 });
    h.undo();
    expect(h.canRedo).toBe(true);
    h.commit({ n: 9 }, { now: 0 });
    expect(h.canRedo).toBe(false);
  });

  it("merges commits with the same group key inside the window into one step", () => {
    const h = new History<State>({ n: 0 });
    h.commit({ n: 1 }, { groupKey: "typing", now: 0 });
    h.commit({ n: 2 }, { groupKey: "typing", now: 300 });
    h.commit({ n: 3 }, { groupKey: "typing", now: 600 });
    expect(h.depth).toBe(1);
    h.undo();
    expect(h.present.n).toBe(0);
  });

  it("starts a new step when the group key changes or the window expires", () => {
    const h = new History<State>({ n: 0 });
    h.commit({ n: 1 }, { groupKey: "a", now: 0 });
    h.commit({ n: 2 }, { groupKey: "b", now: 100 });
    h.commit({ n: 3 }, { groupKey: "b", now: 5_000 });
    expect(h.depth).toBe(3);
  });

  it("bounds the history depth and drops the oldest steps", () => {
    const h = new History<State>({ n: 0 }, 3);
    for (let i = 1; i <= 10; i += 1) h.commit({ n: i }, { now: i * 10_000 });
    expect(h.depth).toBe(3);
    h.undo();
    h.undo();
    h.undo();
    expect(h.undo()).toBe(false);
    expect(h.present.n).toBe(7);
  });

  it("tracks dirty state against the last saved snapshot", () => {
    const h = new History<State>({ n: 0 });
    expect(h.isDirty).toBe(false);
    h.commit({ n: 1 }, { now: 0 });
    expect(h.isDirty).toBe(true);
    h.markSaved();
    expect(h.isDirty).toBe(false);
    h.undo();
    expect(h.isDirty).toBe(true);
  });

  it("ignores a commit that returns the same object", () => {
    const state = { n: 0 };
    const h = new History<State>(state);
    h.commit(state);
    expect(h.depth).toBe(0);
  });

  it("reset clears all history", () => {
    const h = new History<State>({ n: 0 });
    h.commit({ n: 1 }, { now: 0 });
    h.reset({ n: 5 });
    expect(h.canUndo).toBe(false);
    expect(h.isDirty).toBe(false);
    expect(h.present.n).toBe(5);
  });

  it("rejects a limit below one", () => {
    expect(() => new History<State>({ n: 0 }, 0)).toThrow(RangeError);
  });

  it("survives a long random sequence of edits and returns to the start on undo-all", () => {
    const h = new History<State>({ n: 0 }, 1000);
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    let time = 0;
    for (let i = 0; i < 500; i += 1) {
      time += Math.floor(rand() * 2000);
      h.commit({ n: Math.floor(rand() * 1000) }, { now: time, groupKey: rand() < 0.3 ? "g" : undefined });
    }
    while (h.undo()) {
      /* walk back to the first state */
    }
    expect(h.present.n).toBe(0);
    while (h.redo()) {
      /* walk forward */
    }
    expect(h.canRedo).toBe(false);
  });
});
