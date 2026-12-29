# Sonus Pictus

Part of the [Sonivestigia Project](https://sai8951.github.io/sonivestigia-project/).

**Paint with sound.**

Sonus Pictus is an experimental web application that aims to transform sound into painterly visual expressions, regardless of the type or number of sound sources.

While [Vox Picta](https://github.com/sai8951/vox-picta) focuses on the human voice, Sonus Pictus explores a broader acoustic world, including musical instruments, environmental sounds, everyday noises, animal vocalizations, and overlapping sound sources.

## Status

**Early development — not yet released.**

The browser-based interface and acoustic analysis pipeline are implemented. Artistic mapping and painting generation for non-silent audio are still under development.

## Design Principles

- Sound as the source of artistic expression
- No restriction on the type or number of sound sources
- Client-side audio processing
- No audio uploads or persistent audio storage
- No runtime dependencies on external repositories or CDNs
- A consistent visual and interaction design shared with Vox Picta

## Current Features

- Audio and video file input
- Microphone input
- Acoustic analysis powered by Sonivestigia Omnia
- Japanese and English interfaces
- Artwork title editing
- Original PNG download
- Shareable PNG generation with an artwork title and project URL
- Social sharing and copyable post text
- Desktop and mobile browser support

Artwork generation is currently implemented only for silence.

## Acoustic Analysis

Sonus Pictus uses [Sonivestigia](https://github.com/sai8951/sonivestigia), a Python library for acoustic analysis.

Its Omnia module extracts acoustic features from arbitrary sound sources without requiring a single dominant pitch.

Sonus Pictus bundles the official [Sonivestigia 0.2.0 release](https://pypi.org/project/sonivestigia/0.2.0/). The wheel is verified against its published SHA-256 digest before use, and its integrity is checked again by the browser worker at initialization.

Python execution takes place entirely within the browser using Pyodide and NumPy.

## Silence

Silence is treated as a distinct artistic state.

When every sample of the analyzed mono PCM signal is exactly zero, Sonus Pictus generates a blank 1600 × 900 PNG.

The default artwork titles are:

- English: No sound detected.
- Japanese: 音が聴こえない

Low-amplitude sounds are not automatically classified as silence. Complete cancellation between audio channels during mono conversion may result in silence.

## Privacy

Audio is processed locally in the browser and temporarily held in memory.

No audio is uploaded to a server or persistently stored by the application. Reloading the page clears the current session.

Saved and shared artwork contains no input audio.

Long recordings may require substantial device memory.

## Local Development

From the repository root, run:

```sh
python3 -m http.server 8146 --bind 127.0.0.1 --directory web
```

Open [http://127.0.0.1:8146/](http://127.0.0.1:8146/).

Microphone access requires localhost or HTTPS.

Supported audio and video formats depend on the browser's audio decoder. Standard PCM WAV is recommended for reproducible testing.

### Sharing Preview

The artwork saving and sharing interface can be inspected without recording audio:

[http://127.0.0.1:8146/?preview=share](http://127.0.0.1:8146/?preview=share)

Click the artwork to download the original PNG. On mobile devices, use the browser's image-saving menu by pressing and holding the image.

The sharing interface provides a separate PNG with the artwork title and project URL displayed in a white strip below the original image.

Native image sharing is available on supported devices. Images must be attached manually when posting through the X posting interface.

## Project Structure

- `web/` — Self-contained browser application
- `web/assets/` — Sample audio and visual assets
- `web/runtime/` — Bundled Pyodide and NumPy runtime
- `web/worker.js` — Acoustic analysis worker
- `web/engine.js` — Browser-side analysis interface
- `web/i18n.js` — Japanese and English localization
- `tests/` — Browser integration tests
- `docs/` — Historical research and development records

## Development History

### Phase 0 — Acoustic Exploration

The initial development phase focused on observing and understanding the nine acoustic outputs of Sonivestigia Omnia using real-world recordings.

The exploratory environment included synchronized audio playback, acoustic feature visualization, batch and streaming analysis, and performance measurements.

Independent evaluation data reserved for Sonivestigia was not used during this exploration.

The original research records are retained in this repository:

- [Phase 0](docs/phase0.md)
- [Recording observations](docs/recordings-01.md)
- [Sonivestigia handoff](docs/sonivestigia-handoff.md)

The acoustic analysis and visualization interface has since been transferred to [Sonivestigia Analysis](https://github.com/sai8951/sonivestigia-analysis).

Sonus Pictus now focuses on artistic mapping, painting generation, and the artwork experience.

## Related Projects

| Project | Purpose |
| --- | --- |
| [Vox Picta](https://github.com/sai8951/vox-picta) | Transforming the human voice into painterly expressions |
| [Sonivestigia](https://github.com/sai8951/sonivestigia) | Acoustic analysis library |
| [Sonivestigia Analysis](https://github.com/sai8951/sonivestigia-analysis) | Interactive acoustic analysis and visualization workbench |

## Third-Party Licenses

- Sonivestigia — MIT License, included in the bundled wheel
- Pyodide — See [license](web/runtime/LICENSE)
- NumPy — License included in the bundled wheel

Additional information is available on the application's [Libraries page](web/libraries.html).
