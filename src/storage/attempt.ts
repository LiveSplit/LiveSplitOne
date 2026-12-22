import type { IDBPDatabase } from "idb";

// Keep a recovery copy separate from the user's library. An unfinished
// attempt must never quietly overwrite an explicitly saved splits file.
const ATTEMPT = "activeAttempt";
const RUN = "activeAttemptRun";

interface Checkpoint {
    id: string;
    splitsKey: number | undefined;
    state: string;
}

export interface AttemptBackup extends Checkpoint {
    run: Uint8Array<ArrayBuffer>;
}

export class AttemptStorage {
    private readonly database: () => Promise<IDBPDatabase<unknown>>;

    public constructor(database: () => Promise<IDBPDatabase<unknown>>) {
        this.database = database;
    }

    public async read(
        key: number | undefined,
    ): Promise<AttemptBackup | undefined> {
        const db = await this.database();
        const tx = db.transaction("settings");
        const data: Checkpoint | undefined = await tx.store.get(ATTEMPT);
        // Never pair a checkpoint with a different set of splits. A timer
        // created without a library entry is recoverable in its own right.
        if (
            data == null ||
            typeof data.id !== "string" ||
            typeof data.state !== "string" ||
            (data.splitsKey !== undefined && data.splitsKey !== key)
        ) {
            return undefined;
        }
        const run: unknown = await tx.store.get(RUN);
        if (
            !(run instanceof Uint8Array) ||
            !(run.buffer instanceof ArrayBuffer)
        ) {
            return undefined;
        }
        return { ...data, run: run as Uint8Array<ArrayBuffer> };
    }

    // The large, mostly static LSS and the first checkpoint commit together.
    // Subsequent events only need to replace the small attempt record.
    public async write(data: Checkpoint, run?: Uint8Array<ArrayBuffer>) {
        const db = await this.database();
        const tx = db.transaction("settings", "readwrite");
        if (run !== undefined) {
            await tx.store.put(run, RUN);
        } else {
            const previous: Checkpoint | undefined =
                await tx.store.get(ATTEMPT);
            if (previous?.id !== data.id) {
                return;
            }
        }
        await tx.store.put(data, ATTEMPT);
        await tx.done;
    }

    public async remove(id: string) {
        const db = await this.database();
        const tx = db.transaction("settings", "readwrite");
        // Another tab may have started or recovered an attempt meanwhile.
        const previous: Checkpoint | undefined = await tx.store.get(ATTEMPT);
        if (previous?.id === id) {
            await tx.store.delete(ATTEMPT);
            await tx.store.delete(RUN);
        }
        await tx.done;
    }
}
