# H1 WP1 result (light, post, quality)

Measured with SwiftShader, 1280x720, on a loaded machine (frame times are noisy). "Base" = same code as main, same procedure.
Procedure note: A1 high was measured with a one-shot ext_lane shot (`/tmp` script: 6.5 s after start). In that procedure the baseline is 37.6, medium 38.1, high 70.3 (the full capture.cjs procedure gives a baseline of 53.2).

| Check | Baseline | Value | Result |
|---|---|---|---|
| A1 lantern box mean, High | 53.2 (capture.cjs) / 37.6 (one-shot) | 70.3 (one-shot; +87% over its baseline) | pass |
| A1 cone axis / 60 px beside, High | 1.22 | 1.52 | pass (>= 1.25) |
| A1 cone ratio, Medium (tuned) | 1.22 | 1.34 | ok |
| A2 halo 20 px outside lamp glass vs Low | 0 | Medium +25.7, High +29.6 | pass (>= +12) |
| A3 SMAA on at Medium/High | off | on. Hard-step edge count, SMAA on vs off at Medium: -27% (1499 vs 2050); High also better. Versus Low it is not -40%: Low renders at 0.75 scale and is blurrier, so the metric is confounded | partial (SMAA works; the -40% vs Low is not met by this metric) |
| A4 frame time Low / Medium | 1.0 | 0.20-0.37 | pass (<= 0.7) |
| A4 frame time High / Medium | - | 1.1-1.4 (medium 2.4-3.1 s/frame under load) | pass (<= 1.8) |
| A5 quality UI | none | buttons in title and pause; live apply; saved in localStorage; `?q=` overrides without saving; `window.__quality` and `qualitychange` event | pass |
| G1 draw calls (Medium) | - | ext_lane 237, ext_far 152, parlour 342, kitchen 409 (includes post passes) | pass |
| G3 build and errors | - | `vite build` ok; 0 console or shader errors at low, medium, high (outside, plus interior at low/medium/high) | pass |
| G4 parlour p95 (Medium) | 83 | 103 | pass (>= 90). Other views brightness at Medium vs base: ext_lane 47.0 to 47.4, ext_far 50.3 to 54.8, hall 46.9 to 49.0, dining 45.0 to 50.5, kitchen 31.9 to 33.4 |

Notes
- Medium: puddles and fog keep their code and settings; the changes are the small bloom, SMAA, a tuned cone and a brighter-halo bloom.
- First-run auto-tune is skipped on software renderers (SwiftShader/llvmpipe), so tests stay on Medium.
- Low renders and outputs at 0.75 scale (canvas 720x405, CSS-upscaled); High outputs at 1.25x (1200x675), volumetric shafts 12 steps, SSAO 10 samples, 1024 shadow maps, PCFSoft. The puddle reflector render target is resized live (no change to puddles.js).
- Photo capture crop uses the canvas scale so it still works at High/Low.
- Capture helper: `detail_loop/capture_q.cjs` (env PORT, Q).
