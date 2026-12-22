import { Event, Run, Timer } from "../livesplit-core";
import type { AttemptBackup, AttemptStorage } from "../storage/attempt";

// Only adopt the restored timer once both the LSS and the active state are
// valid. A damaged checkpoint must not prevent loading the normal splits.
export function restoreAttempt(backup: AttemptBackup): Timer | null {
    using parsed = Run.parseArray(backup.run, "");
    if (!parsed.parsedSuccessfully()) {
        return null;
    }
    const timer = Timer.new(parsed.unwrap());
    if (timer !== null && timer.restoreAttempt(backup.state)) {
        return timer;
    }
    timer?.[Symbol.dispose]();
    return null;
}

export class AttemptRecovery {
    private readonly timer: Timer;
    private readonly storage: AttemptStorage;
    private id: string | undefined;
    private splitsKey: number | undefined;
    private pending: ReturnType<typeof setTimeout> | undefined;

    public constructor(
        timer: Timer,
        storage: AttemptStorage,
        splitsKey: number | undefined,
    ) {
        this.timer = timer;
        this.storage = storage;
        this.splitsKey = splitsKey;
    }

    public setKey(key: number | undefined) {
        this.splitsKey = key;
        if (this.id !== undefined) {
            this.save();
        }
    }

    public handle(event: Event) {
        switch (event) {
            case Event.Reset:
            case Event.Finished:
                this.clear();
                return;
            case Event.ComparisonChanged:
            case Event.TimingMethodChanged:
                // Already persisted by the main settings code.
                return;
            case Event.GameTimeSet:
            case Event.LoadingTimesSet:
            case Event.CustomVariableSet:
                // Auto splitters can issue these commands every frame. Save
                // at most once per second, but always flush on a real split.
                if (this.id !== undefined && this.pending === undefined) {
                    this.pending = setTimeout(() => this.save(), 1000);
                }
                return;
            default:
                this.save();
        }
    }

    public save() {
        this.cancelPending();
        const state = this.timer.saveAttempt();
        if (state === null) {
            return;
        }
        let run: Uint8Array<ArrayBuffer> | undefined;
        if (this.id === undefined) {
            // getRandomValues also works on HTTP when testing a LAN build.
            this.id = crypto.getRandomValues(new Uint32Array(4)).join("-");
            // Run.saveAsLssBytes() omits the current attempt's provisional
            // history entry. Copy the view before any further WASM call.
            run = this.timer.getRun().saveAsLssBytes().slice();
        }
        const data = { id: this.id, splitsKey: this.splitsKey, state };
        void this.storage.write(data, run).catch(() => {
            // Quota and private-browsing failures are non-fatal. On the next
            // user action retry the complete pair, even if the first save failed.
            if (this.id === data.id) {
                this.id = undefined;
            }
        });
    }

    public clear() {
        this.cancelPending();
        if (this.id !== undefined) {
            void this.storage.remove(this.id).catch(() => {});
            this.id = undefined;
        }
    }

    public flush = () => {
        if (this.pending !== undefined) {
            this.save();
        }
    };

    private cancelPending() {
        clearTimeout(this.pending);
        this.pending = undefined;
    }
}
