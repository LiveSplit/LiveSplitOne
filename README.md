# <img src="https://raw.githubusercontent.com/LiveSplit/LiveSplitOne/master/src/assets/icon.svg" alt="LiveSplit" height="42" align="top"/> LiveSplit One

[![Build Status](https://github.com/LiveSplit/LiveSplitOne/workflows/CI/badge.svg)](https://github.com/LiveSplit/LiveSplitOne/actions)

LiveSplit One is a version of LiveSplit that uses the multiplatform
[livesplit-core](https://github.com/LiveSplit/livesplit-core) library and web
technologies like React to create a new LiveSplit experience that
works on a lot of different platforms.

The web version of LiveSplit One is available [here](https://one.livesplit.org/).

The latest desktop version of LiveSplit One, with support for global hotkeys, can be downloaded [here](https://github.com/LiveSplit/LiveSplitOne/releases/latest).

> [!NOTE]
> This is not yet optimized for desktop usage. It's mostly the same as the web version and there is no update mechanism.

## Recovering an interrupted attempt

If you close LiveSplit One while running or paused, you can restore the
attempt the next time you open it in the same browser profile. Running
timers include the time away, using the device clock. Paused timers stay
paused. The recovery copy is stored locally in IndexedDB, separately from
your saved splits. It includes skipped segments, game time and pauses.

There is one recovery slot per browser profile and site. Starting another
attempt replaces the previous copy. Resetting or finishing removes the
active copy. Keep saving or exporting your splits as usual, especially
before clearing site data or changing devices.

## Build Instructions

In order to build LiveSplit One, you need to install
[npm](https://nodejs.org/en/download/) and the [Rust
compiler](https://www.rust-lang.org/). Make sure to recursively clone the
repository so that all git submodules are cloned as well:

```bash
git clone --recursive
```

Once you have cloned the repository and set up both npm and the Rust compiler, you need to install the WebAssembly target:

```bash
rustup target add wasm32-unknown-unknown
```

You also need to build wasm-bindgen:

```bash
cargo install wasm-bindgen-cli
```

You need to set up some npm modules before compiling the project:

```bash
npm install
```

You are now ready to build livesplit-core, which powers LiveSplit One:

```bash
npm run build:core
```

After building the core, run `npm run test:recovery` to exercise the generated
WebAssembly bindings and the recovery store with an in-memory IndexedDB.

Now you can build and host LiveSplit One:

```bash
npm run serve
```

## Browser Support

| Browser           | Compatibility | Known Issues                                                                                                                                                                                      |
| ----------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chrome            | ≥122          | [![GitHub issues by-label](https://img.shields.io/github/issues/LiveSplit/LiveSplitOne/Chromium.svg)](https://github.com/LiveSplit/LiveSplitOne/issues?q=is%3Aissue+is%3Aopen+label%3A"Chromium") |
| Firefox           | ≥131          | [![GitHub issues by-label](https://img.shields.io/github/issues/LiveSplit/LiveSplitOne/Firefox.svg)](https://github.com/LiveSplit/LiveSplitOne/issues?q=is%3Aissue+is%3Aopen+label%3AFirefox)     |
| Edge              | ≥122          | [![GitHub issues by-label](https://img.shields.io/github/issues/LiveSplit/LiveSplitOne/Chromium.svg)](https://github.com/LiveSplit/LiveSplitOne/issues?q=is%3Aissue+is%3Aopen+label%3A"Chromium") |
| Safari            | ≥18.4         |                                                                                                                                                                                                   |
| Opera             | ≥108          | [![GitHub issues by-label](https://img.shields.io/github/issues/LiveSplit/LiveSplitOne/Chromium.svg)](https://github.com/LiveSplit/LiveSplitOne/issues?q=is%3Aissue+is%3Aopen+label%3A"Chromium") |
| iOS               | ≥18.4         | [![GitHub issues by-label](https://img.shields.io/github/issues/LiveSplit/LiveSplitOne/iOS.svg)](https://github.com/LiveSplit/LiveSplitOne/issues?q=is%3Aissue+is%3Aopen+label%3AiOS)             |
| Android WebView   | ≥122          | [![GitHub issues by-label](https://img.shields.io/github/issues/LiveSplit/LiveSplitOne/Android.svg)](https://github.com/LiveSplit/LiveSplitOne/issues?q=is%3Aissue+is%3Aopen+label%3AAndroid)     |
| Chrome Android    | ≥122          | [![GitHub issues by-label](https://img.shields.io/github/issues/LiveSplit/LiveSplitOne/Android.svg)](https://github.com/LiveSplit/LiveSplitOne/issues?q=is%3Aissue+is%3Aopen+label%3AAndroid)     |
| Firefox Android   | ≥131          | [![GitHub issues by-label](https://img.shields.io/github/issues/LiveSplit/LiveSplitOne/Android.svg)](https://github.com/LiveSplit/LiveSplitOne/issues?q=is%3Aissue+is%3Aopen+label%3AAndroid)     |
| Internet Explorer | Unsupported   |                                                                                                                                                                                                   |
| Opera Mini        | Unsupported   |                                                                                                                                                                                                   |
