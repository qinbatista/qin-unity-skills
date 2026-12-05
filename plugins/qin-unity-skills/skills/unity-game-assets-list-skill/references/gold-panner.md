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
| Paths in the same-build Player log | 4,603 |

The gallery for this release orders its first three media categories by estimated compressed share. Images and sprites account for 626,499,653 bytes, scene artwork for 26,995,565 bytes and audio for 25,726,661 bytes. All category amounts plus 235,388 bytes of ZIP structure reconcile to the AAB size. Use the [standard-library renderer](../scripts/gallery.py) to refresh this case from its saved manifest.

The scene bundles contain Main and Game. The Player's BuildSettings records Bootstrap. Music files resolve through the bundle's own container keys. The original paths, previews and excerpts live in the generated local gallery. Recreate it with the [Skill command](../SKILL.md#inspect-a-package) and the Release 78 publisher run.

The four-format pixel comparison reviewed 1,152 packed textures. Of those, 1,150 already used a smallest exact encoding. The `FlowShapeCarrier` and `WaterShapes` textures in `Assets/Prefabs/River/Preview/WaterShapes.asset` can preserve all channels at 16 bits per pixel. Their combined single-mip texel data goes from 2,304 to 1,152 bytes. Both RGBA4444 payloads were encoded and decoded again. Their RGBA8 hashes matched their originals. The gallery links each candidate from its texture card.

A separate ZIP-level comparison of the existing AAB reduced the file from 768,401,398 to 768,254,984 bytes. All 743 expanded members matched byte-for-byte by SHA-256. Android bundletool validated the result and jarsigner verified the existing JAR signature. The original release remains the source of the inventory.
