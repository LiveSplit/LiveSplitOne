import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import "fake-indexeddb/auto";
import { openDB } from "idb";
import { createServer } from "vite";

// Exercise the actual generated bindings. The in-memory IndexedDB is the only
// substitute. Vite runs in middleware mode without opening a listening port.
globalThis.__lscPreload = await readFile(
    "src/livesplit-core/livesplit_core_bg.wasm",
);
const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    appType: "custom",
});
after(() => server.close());

const { Run, Segment, Timer, TimerPhase, Event } = await server.ssrLoadModule(
    "/src/livesplit-core/index.ts",
);
const { AttemptStorage } = await server.ssrLoadModule(
    "/src/storage/attempt.ts",
);
const { AttemptRecovery, restoreAttempt } = await server.ssrLoadModule(
    "/src/util/AttemptRecovery.ts",
);

async function storage(t) {
    const db = await openDB(t.name, 1, {
        upgrade(db) {
            db.createObjectStore("settings");
            db.createObjectStore("splitsData");
        },
    });
    t.after(() => db.close());
    return { db, store: new AttemptStorage(async () => db) };
}

function createTimer(count = 4) {
    const run = Run.new();
    for (let i = 1; i <= count; i++) {
        run.pushSegment(Segment.new(`Puzzle ${i}`));
    }
    return Timer.new(run);
}

for (const paused of [false, true]) {
    test(`restores a ${paused ? "paused" : "running"} 400-segment attempt`, async (t) => {
        const { db, store } = await storage(t);
        const original = createTimer(400);
        const saved = original.getRun().saveAsLssBytes().slice();
        await db.put("splitsData", saved, 1);
        const recorder = new AttemptRecovery(original, store, 1);
        recorder.handle(original.start());
        recorder.handle(original.split());
        recorder.handle(original.skipSplit());
        recorder.handle(original.split());
        if (paused) {
            recorder.handle(original.pause());
        }
        const before = original.currentTime().realTime().totalSeconds();
        original[Symbol.dispose]();
        const backup = await store.read(1);
        const restored = restoreAttempt(backup);
        t.after(() => restored[Symbol.dispose]());
        assert.equal(
            restored.currentPhase(),
            paused ? TimerPhase.Paused : TimerPhase.Running,
        );
        assert.equal(restored.currentSplitIndex(), 3);
        const after = restored.currentTime().realTime().totalSeconds();
        if (paused) {
            assert.equal(after, before);
            restored.resume();
        } else {
            assert.ok(after >= before);
        }
        assert.equal(restored.getRun().attemptHistoryLen(), 0);
        assert.equal(restored.getRun().attemptCount(), 1);
        restored.undoSplit();
        assert.equal(restored.currentSplitIndex(), 2);
        for (let i = 2; i < 400; i++) {
            restored.split();
        }
        assert.equal(restored.currentPhase(), TimerPhase.Ended);
        restored.reset(true);
        assert.equal(restored.getRun().attemptCount(), 1);
        assert.equal(restored.getRun().attemptHistoryLen(), 1);
        assert.deepEqual(await db.get("splitsData", 1), saved);
    });
}

test("clears a reset or finish, and recovers an undone finish", async (t) => {
    const { store } = await storage(t);
    const timer = createTimer(1);
    t.after(() => timer[Symbol.dispose]());
    const recorder = new AttemptRecovery(timer, store, undefined);
    recorder.handle(timer.start());
    assert.ok(await store.read(undefined));
    recorder.setKey(3);
    assert.equal(await store.read(4), undefined);
    assert.ok(await store.read(3));
    recorder.handle(timer.split());
    assert.equal(await store.read(3), undefined);
    recorder.handle(timer.undoSplit());
    assert.ok(await store.read(3));
    recorder.handle(timer.reset(false));
    assert.equal(await store.read(3), undefined);
});

test("an old tab cannot delete or overwrite a newer attempt", async (t) => {
    const { store } = await storage(t);
    const first = createTimer();
    const second = createTimer();
    t.after(() => first[Symbol.dispose]());
    t.after(() => second[Symbol.dispose]());
    const a = new AttemptRecovery(first, store, 1);
    const b = new AttemptRecovery(second, store, 1);
    a.handle(first.start());
    b.handle(second.start());
    const newest = await store.read(1);
    a.handle(first.split());
    a.clear();
    assert.deepEqual(await store.read(1), newest);
});

test("corrupt attempts and runs leave the normal splits available", async (t) => {
    const { store } = await storage(t);
    const timer = createTimer();
    t.after(() => timer[Symbol.dispose]());
    const recorder = new AttemptRecovery(timer, store, 2);
    recorder.handle(timer.start());
    const backup = await store.read(2);
    assert.equal(restoreAttempt({ ...backup, state: "invalid" }), null);
    assert.equal(restoreAttempt({ ...backup, run: new Uint8Array() }), null);
    assert.equal(timer.currentPhase(), TimerPhase.Running);
});

test("coalesces frequent updates and flushes the last pending one", async (t) => {
    const { store } = await storage(t);
    const timer = createTimer();
    t.after(() => timer[Symbol.dispose]());
    const recorder = new AttemptRecovery(timer, store, 1);
    recorder.handle(timer.start());
    const before = await store.read(1);
    for (let i = 1; i <= 20; i++) {
        timer.setCustomVariable("Count", String(i));
        recorder.handle(Event.CustomVariableSet);
    }
    assert.deepEqual(await store.read(1), before);
    recorder.flush();
    const latest = await store.read(1);
    assert.notEqual(latest.state, before.state);
    assert.deepEqual(latest.run, before.run);
});

test("a quota failure does not interrupt timing and the next event retries", async (t) => {
    const { store } = await storage(t);
    const timer = createTimer();
    t.after(() => timer[Symbol.dispose]());
    const write = store.write.bind(store);
    store.write = async () => {
        throw new DOMException("Full", "QuotaExceededError");
    };
    const recorder = new AttemptRecovery(timer, store, 1);
    recorder.handle(timer.start());
    assert.equal(await store.read(1), undefined);
    store.write = write;
    recorder.handle(timer.split());
    const restored = restoreAttempt(await store.read(1));
    assert.equal(restored.currentSplitIndex(), 1);
    restored[Symbol.dispose]();
});
