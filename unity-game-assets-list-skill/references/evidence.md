# Reading the inventory

| Field | Evidence and use |
| --- | --- |
| `package.bytes`, `sha256` | Length and SHA-256 of the selected archive. The sum of compressed member lengths and `zipStructureBytes` reconciles to that length. |
| `members[id]` | Exact ZIP path, uncompressed bytes, compressed bytes and CRC. A packaged bundle is present even when its inner format is unsupported. `container` identifies Unity containers and the conventional local Addressables directory. |
| `assets[id]` | Each serialized object retains its member, serialized file, string-form 64-bit path ID, type and size. Scene records and loose files share this catalog. A duplicate in another member has a separate record. |
| `serializedBytes`, `streamBytes` | Native object bytes and known referenced stream lengths, before container compression. A Sprite entry describes its geometry and metadata. Follow `textureId` for its pixel storage. Shared streams and compression prevent an exact independent ZIP cost per nested object. |
| `source`, `sourceEvidence`, `keys` | Direct serialized container keys, built-in scene paths, full-rect texture links or resolved Resources keys. When the original path was stripped, the package and object locator still identify the shipped bytes. `sourceHints` are candidates for investigation. |
| `frameAssetIds` | Distinct Sprite objects reached through the clip's serialized pointer curves. The gallery shows a representative frame when one resolves. Folder names also help group animated artwork. |
| `playerSources` | The Unity Player log's used-asset table from the matching verified publisher run. Values retain Unity's original rounded units. It is a supplementary source index with overlapping evidence. |
| `preview`, `audio` | Local thumbnails of decoded packed images and short excerpts from packed audio. A zero-pixel runtime font placeholder has no image payload. |
| `issues`, `detailIssue` | Unreadable containers or source maps appear in coverage. Individual codec or property failures retain the object, its size and its locator. |

## Compressed category totals

The gallery starts from each physical ZIP member's measured compressed byte count. A standalone file receives its exact compressed size. Within a Unity container, measured objects share the member in proportion to their serialized bytes plus known stream lengths. The renderer assigns whole bytes using largest remainders, breaking ties by inventory ID. It marks individual allocations and category totals crossing a shared member with `≈`. The number is an attribution estimate and does not predict the marginal saving from removing the asset. An exclusive category receives the entire member once.

A scene locator without its own measured bytes has an unitemized size and sorts after measured entries. A zero-byte object keeps its measured zero. Compressed members without measurable payload go into the unattributed amount. Category amounts, unattributed files and ZIP structure reconcile to the physical package size. The package dialog also opens runtime files, engine objects, build paths and the verified comparison download. The [renderer](../scripts/gallery.py) derives this view from the original manifest.

## Optimization check

A green check applies to a **single-mip, uncompressed color texture** whose current texel payload is already the smallest eligible encoding in the four-format review. Width, height and every decoded RGBA8 channel must be preserved. RGB24 and RGB565 require opaque alpha. RGB565 and RGBA4444 require exactly representable channel values. Each receipt records current and smallest native byte counts, exact candidate formats and the decoded pixel hash. A Sprite can display its linked texture’s check. Its details open that texture and identify the reviewed payload. Other formats, multiple mips, audio and unreviewed objects receive no check.

For an eligible smaller format the reader writes the native texels under `candidates/`, decodes them with the target reader and compares the complete RGBA8 digest. The asset card links those verified bytes. Accept a game change through its target importer, rendering and gameplay checks. Source PNG compression, an importer flag, a small preview or a compressed archive entry cannot earn a texture check. Turn to the [Gold Panner case](gold-panner.md) for measured asset and transport examples.

## Reproduce the package comparison

Use the [lossless AAB comparison](../scripts/compare_aab.py) on an Android App Bundle with a new output filename. It rewrites the ZIP encoding, reads back all expanded member bytes, preserves member order and refuses a larger result. Apply the Android SDK's `bundletool validate --bundle=<candidate>` and JDK's `jarsigner -verify <candidate>` to the resulting AAB. Keep the signed release and verified local candidate identifiable by their distinct SHA-256 values. APK signature blocks use a different format.

The [UnityPy reader](https://github.com/K0lb3/UnityPy) supplies serialized-file and native media decoding. Use the pinned reader version for reproducible comparisons.
