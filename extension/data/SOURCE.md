# Bundled Public-Domain Texts

## Douay-Rheims Bible (`dra.json`)

- **Text:** The Holy Bible, Douay-Rheims 1899 American Edition (Challoner Revision). Public domain.
- **Source dataset:** [yoarikso/douayrheimsbible](https://github.com/yoarikso/douayrheimsbible) (`douayrheims-json/EntireBible-DOUAYRHEIMS.json`, MIT License).
- **Transformations:** Keyed by modern Catholic canonical book names across all 73 books (`1-Samuel` → `1 Samuel`, `SongOfSongs` → `Song of Songs`, etc.), metadata keys removed, and minified as JSON.

## 366-Day Calendar of Saints (`saints.json`)

- **Coverage:** Every calendar date (`01-01` through `12-31`, including `02-29`).
- **Source:** Compiled from [Wikidata](https://www.wikidata.org/) (`P411 = Q43115`, feast day `P841`) with direct English Wikipedia links, supplemented with General Roman Calendar entries for days without a Wikidata feast-day entry.
- **License:** CC0 1.0 Public Domain Dedication (Wikidata structured data).
