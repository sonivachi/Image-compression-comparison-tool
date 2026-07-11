# COMPRESS/LAB

A browser-based tool for comparing image compression levels side by side — upload an image, adjust quality with a slider, and see exactly what you're trading in file size versus visual fidelity.

Everything runs client-side using the Canvas API. No image is ever uploaded to a server.

## Features

- **Drag-and-drop or click-to-browse** image upload (JPEG, PNG, WebP input)
- **Live quality slider** (1–100%) that recompresses the image in real time
- **Output format selector** — JPEG or WebP
- **Before/after comparison** with a draggable divider over the actual image
- **Metrics panel**:
  - Original file size
  - Compressed file size
  - Compression ratio
  - Space saved (%)
  - Image dimensions
  - Estimated quality loss (PSNR-based, with a plain-language label: negligible / minor / visible / significant)
- **Download** the compressed image directly, with quality level in the filename

## Tech stack

- HTML, CSS, vanilla JavaScript
- Canvas API for compression (`canvas.toBlob`) and pixel-level quality comparison
- No frameworks, no build step, no dependencies

## Running it

No server, no `npm install`, nothing to build. Just open `index.html` in a browser:

```bash
# Clone or download this repo, then just open the file
open index.html
```

Or double-click `index.html`, or serve the folder with any static server (e.g. the VS Code Live Server extension) if you prefer.

## How quality loss is estimated

Since there's no ground-truth "quality" metric for a single image, the app computes **PSNR (Peak Signal-to-Noise Ratio)** between the original and compressed image:

1. Both images are downsampled to a small fixed size for performance.
2. Pixel-by-pixel RGB differences are calculated (Mean Squared Error).
3. PSNR is derived from the MSE and mapped to a readable label:

| PSNR (dB) | Label |
|---|---|
| ≥ 45 | Negligible — visually lossless |
| 35–45 | Minor — hard to notice |
| 25–35 | Visible — noticeable on close inspection |
| < 25 | Significant — clearly softer / blockier |

This is a heuristic, not a perceptual metric like SSIM — it's meant to give a quick, honest signal, not a lab-grade measurement.

## Notes / limitations

- PNG is not offered as an **output** format. Canvas quality parameters only affect lossy codecs (JPEG/WebP); re-encoding PNG wouldn't respond to the quality slider.
- Images with a longest edge over 2600px are downscaled internally before compression to keep the browser responsive. This only affects the working canvas — the reported file sizes and ratios are taken from the actual compressed output.
- Converting a PNG with transparency to JPEG will flatten the alpha channel to a solid background, since JPEG doesn't support transparency.

## Project structure

```
index.html    # markup
style.css     # styling
script.js     # upload, compression, comparison slider, metrics logic
README.md
```

## License

MIT