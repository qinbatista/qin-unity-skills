# Gold Panner

The Android 1.0.0 Release 78 AAB provided the physical inventory. Its publisher receipt identifies the source revision `dd4f09bfb7bd9786ed7b28641a1c156636ca2085` and the package SHA-256 `b3a7a3c66ff475a908de3bb85233e35ae0834a5d91e727d21d25c31496bf9252`.

| Measured boundary | Result |
| --- | ---: |
| Original Android App Bundle | 768,401,398 bytes |
| Physical files in the ZIP directory | 743 |
| Local Addressables bundles | 555 |
| Serialized Unity objects | 11,785 |
| Scenes | Bootstrap, Main, Game |
| Texture2D / Sprite / AudioClip | 1,432 / 1,504 / 87 |
| Physical media records / logical gallery items | 4,807 / 3,095 |
| Paths in the same-build Player log | 4,603 |

The 3,095 gallery items own 728,093,239 attributed compressed bytes. Each of the 4,807 physical media records contributes to one item. The rest of the archive is accounted for in the physical ledger, including 235,388 bytes of ZIP structure. Use the [standard-library renderer](../scripts/gallery.py) to refresh the grouped JSON and webpage from the saved manifest.

At 1280 × 720, the built-in browser displayed 18 columns and 180 fully visible cards, up from 10 columns and 100 cards in version 3.4.0. At 390 × 740, the same gallery displayed five columns and 50 complete cards, up from three columns and 33 cards. Both measurements start at the top of the all-assets view.

The 45 packed records for the Camp Photoshop export share one card. The auction export folder contains several separately identified source documents. The four native sprite-frame animations each have one card. The two packed copies of `AuctionCanceledBear` reference the same 160 distinct sprites. Its single group includes both clips, both exclusive controllers and the texture, for 165 charged records. Their combined compressed share is 1,677,608 bytes.

The scene bundles contain the named native payloads for Main and Game. The Player contains Bootstrap in `level0`. The same-revision tree contains four Apple and Unity Analytics sample scenes under `Packages/` and one LevelPlay sample under `OptionalPackages/`. All five are absent from the release's three scene payloads. Music files resolve through bundle container keys. Recreate the local gallery with the [Skill command](../SKILL.md#inspect-a-package) and the Release 78 publisher run.

The four-format pixel comparison reviewed 1,152 packed textures. Of those, 1,150 already used a smallest exact encoding. The `FlowShapeCarrier` and `WaterShapes` textures in `Assets/Prefabs/River/Preview/WaterShapes.asset` can preserve all channels at 16 bits per pixel. Their combined single-mip texel data goes from 2,304 to 1,152 bytes. Both RGBA4444 payloads were encoded and decoded again. Their RGBA8 hashes matched their originals. The gallery links each candidate from its texture card.

A separate ZIP-level comparison of the existing AAB reduced the file from 768,401,398 to 768,254,984 bytes. All 743 expanded members matched byte-for-byte by SHA-256. Android bundletool validated the result and jarsigner verified the existing JAR signature. The original release remains the source of the inventory.
