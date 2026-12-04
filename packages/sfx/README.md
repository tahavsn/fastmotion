# @fastmotion/sfx

The sound library fastmotion's mixer uses: 320 sound effects from [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit), stored as lossless FLAC. Each sound comes with its sync point, level and notes on where it fits.

Part of [fastmotion](https://github.com/tahavsn/fastmotion). In a video, use any sound id (or a short name like `click`, `whoosh` or `riser`) as a cue name. The full list is in the agent skill's `references/sounds.md`.

- Sounds: CC0 1.0 (`LICENSE-SOUNDS`), free for any use with no credit needed.
- Code: MIT.

To update the sounds, run `pnpm import:sfx <path to a sfx-kit checkout>` in the repo root.
