# Tesseract

Reads the text in screenshots, inside the browser. Unmodified copies from npm, apart from the removed
source map references:

| File                                    | Package                                    | Licence    |
| --------------------------------------- | ------------------------------------------ | ---------- |
| `tesseract.esm.min.js`, `worker.min.js` | `tesseract.js` 7.0.0                       | Apache 2.0 |
| `tesseract-core-simd-lstm.wasm.js`      | `tesseract.js-core` 7.0.0                  | Apache 2.0 |
| `eng.traineddata.gz`                    | `@tesseract.js-data/eng`, `4.0.0_best_int` | Apache 2.0 |

They are hosted here so that no other server sees the visitors, and they only load when somebody adds
a picture.
