# PinGuide

[Open PinGuide](https://peterkuo.github.io/pin-guide/) · [App directory](https://peterkuo.github.io/webApps/)

Drop numbered pins on one overview photo using a 3× anti-thumb touch-offset loupe, auto-detect wire colors via RGB → HSL, export a crisp single **1080px PNG master-detail instruction card** (overview + 3× macro crops) ready for LINE or chat, and track **reverse reassembly checklists (N → 1)** locally.

100% client-side, zero uploads, offline-ready, and no accounts required.

## Highlights

- **Overview + 3× Macro Card**: Ends the “too far to read labels, too close to locate” problem in one shareable PNG.
- **Anti-Thumb 3× Touch-Offset Loupe**: Holding or dragging floats a crosshair magnifier above your finger (flipping below near the top edge) with live coordinate and wire-color readout.
- **Auto Wire Color Detection**: Averages a local pixel patch around the pin and converts RGB → HSL to label Red, Orange, Yellow, Green, Blue, Purple, Pink, Brown, Black, Gray, or White. Tap any color pill to override.
- **Reverse Reassembly Checklist**: Unplug in order `1 → N`, then reinstall in reverse `N → 1` with 3× macro crop thumbnails. State and photo stay saved in local IndexedDB (with `localStorage` metadata fallback).
- **Sample / Demo Mode**: One-tap high-resolution synthetic patch & power panel with 3 sample pins—no camera needed to test or demo on desktop.
- **WebRTC + File Fallback**: Supports live rear-camera capture on HTTPS devices, system camera/file picker, and drag-and-drop images.

## Privacy & Page Views

All photos, pins, notes, and checklist states remain strictly inside your browser. Nothing is ever uploaded.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/pin-guide/`. The request sends only a fixed title and random cache buster—excluding URL parameters, fragments, photos, pins, and notes. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates & Offline Use

Browser tabs check for updates when opened or reloaded. An installed Home Screen app keeps a separate copy and updates only when you choose **? → Check for updates and install**.

Press **Ctrl+S**, **⌘S**, or **? → Download offline HTML** to save a standalone single-file HTML copy. Downloaded HTML files never auto-update.

- **iPhone / iPad**: Open in Safari → Share → Add to Home Screen.
- **Android**: Open in Chrome → ⋮ → Install or Add to Home screen.

## Version History

Open **?** and expand **Version history** while online to open or download older releases with isolated storage.

## Development

Requires Node.js 22.15+ (or 24+) and Git:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author & License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Knowledge](docs/KNOWLEDGE.md)
