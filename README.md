# Buat Iim.

A birthday letter from Kakak, presented in a single Three.js camera shot. Tap the gift or press **Buka kadonya**. The letter appears automatically after 5.5 seconds. Choose **Buka kadonya lagi** below the paper to restart the silent opening.

## Run locally

Use Node.js 24 and npm. From this folder, run

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open [the gift](http://127.0.0.1:5173/gift-for-iim/). If the port is occupied, use the URL Vite prints. The site uses local assets and fonts. There is no backend.

## Add Nina by .Feast

1. Place an authorized copy at `public/audio/nina.mp3`. Use the same recording for calibration and playback.
2. Refresh the development page after adding the file. Rebuild any existing production copy. If the file cannot be played, the gift still opens silently.
3. Nina starts when the full letter becomes interactive, 5.5 seconds after opening the gift. In this recording the initial consonant of “Tumbuh” is at about 85.871 seconds. The cue at 85.85 seconds leaves room for a 20 ms gain ramp to 70% volume.
4. To fine-tune by ear, open [the development calibration panel](http://127.0.0.1:5173/gift-for-iim/?calibrate). **Dengarkan dari sini** auditions the entrance. **Dari 1 detik sebelumnya** includes the preceding second for comparison. Move the cue by 0.01 seconds with the minus and plus buttons. **Tandai lirik** captures the current position. **Pratinjau** tests the full shot. **Ulangi** stops playback and resets the gift.
5. Press **Salin konfigurasi** and save the desired `lyricCueSeconds` value in `src/config.ts`. Panel changes last until you reload. The panel is excluded from production.

The browser downloads and decodes the MP3 in advance. The first tap unlocks the audio context. The letter controls playback, so slow loading never stalls the camera. If the file arrives late, playback starts at the same cue once ready. Browsers without Web Audio use native MP3 playback, where seeking and volume control depend on the device.

## Edit the experience

- `src/config.ts` holds the recipient, age, letter, audio and animation settings. The recipient and age also update the gift tag. `letterRevealTime` controls the duration and final reveal.
- `src/scene.ts`, `src/ribbon.ts`, `src/materials.ts` and `src/interior.ts` build and animate the 3D scene. The hollow box, lid, tag, ribbon, table and envelope use geometry. The defocused room, walnut grain and clouds use local WebP textures.
- `src/main.tsx` controls the opening, accessible HTML letter, replay and fallback. Reduced motion and unavailable WebGL use a gentle reveal at the same musical cue.
- `src/music.ts` and `src/clock.ts` handle playback and timing.

## Verify

```sh
npm test
npm run build
npm run preview
```

For browser checks, leave the development server running on port 5173. Run `npx playwright install chromium webkit` if needed, then `node tests/browser.mjs`. Set `GIFT_URL` to test a local production preview instead. The tests use the actual local MP3, check silence during the opening and measure playback start against the interactive letter, and save screenshots in `qa/`. Without the MP3, only silent fallback runs.

The suite covers keyboard and touch, camera motion, rapid taps, replay, scroll reset, mute, delayed loading, calibration, missing audio, reduced motion and WebGL fallback. WebKit emulation does not establish physical iPhone performance or speaker latency.

## GitHub Pages

[Open the birthday gift](https://mzmubarok.github.io/gift-for-iim/). Vite uses the project base path `/gift-for-iim/` for the HTML, scripts, fonts, textures and recording.

Every push to `main` runs `.github/workflows/pages.yml`. It installs the locked dependencies on Node.js 24, tests the timing, builds the site and publishes only `dist/`. The repository uses GitHub Actions as its Pages source. The workflow can also be started manually in the Actions tab.

The letter and the complete MP3 are publicly accessible. The development calibration panel is omitted from production.
