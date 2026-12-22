// The polyfill must be imported before anything else, as it may be required by
// other modules.
import "./polyfill";
import "./catchWasmError";
import { LiveSplit } from "./ui/LiveSplit";
import React from "react";
import { createRoot } from "react-dom/client";
import { Label, resolve } from "./localization";

import "./css/variables.css";
import "./css/main.css";

try {
    const {
        splits,
        recovery,
        splitsKey,
        layout,
        comparison,
        timingMethod,
        hotkeys,
        layoutWidth,
        layoutHeight,
        generalSettings,
    } = await LiveSplit.loadStoredData();

    async function requestWakeLock() {
        try {
            await (navigator as any)?.wakeLock?.request();
        } catch {
            // It's fine if it fails.
        }
    }

    requestWakeLock();

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
            requestWakeLock();
        }
    });

    // The renderer requires the fonts to be loaded before it gets created
    // as otherwise information may be cached incorrectly.
    try {
        const promises = [];
        for (const fontFace of document.fonts) {
            if (fontFace.family === "timer" || fontFace.family === "fira") {
                promises.push(fontFace.load());
            }
        }
        await Promise.all(promises);
    } catch {
        // If somehow something goes wrong, that's kind of bad, but we
        // should still have the fallback fonts that we can fall back to.
    }

    const container = document.getElementById("base");
    const root = createRoot(container!);
    root.render(
        <LiveSplit
            {...(splits === undefined ? {} : { splits })}
            {...(recovery === undefined ? {} : { recovery })}
            {...(layout === undefined ? {} : { layout })}
            {...(comparison === undefined ? {} : { comparison })}
            timingMethod={timingMethod}
            {...(hotkeys === undefined ? {} : { hotkeys })}
            {...(splitsKey === undefined ? {} : { splitsKey })}
            layoutWidth={layoutWidth}
            layoutHeight={layoutHeight}
            generalSettings={generalSettings}
        />,
    );
} catch (e: any) {
    if (e.name === "InvalidStateError") {
        alert(resolve(Label.LoadFailedPrivateBrowsing, undefined));
    } else {
        alert(`${resolve(Label.LoadFailedOutdatedBrowser, undefined)}\n\n${e}`);
    }
}
