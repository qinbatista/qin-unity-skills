using System;
using UnityEngine;

// Flat sprites painted in code, 100 pixels to a unit.
public static class Art
{
    private const int Fine = 4;

    public static Color Hex(string value) => ColorUtility.TryParseHtmlString("#" + value, out Color color) ? color : Color.magenta;

    // Average 4 × 4 samples per pixel. A clear sample lowers the alpha only.
    private static Texture2D Paint(int width, int height, Func<float, float, Color> at)
    {
        var picture = new Texture2D(width, height, TextureFormat.RGBA32, false, true) { wrapMode = TextureWrapMode.Clamp };
        var pixels = new Color[width * height];
        for (int i = 0; i < pixels.Length; i++)
        {
            Color sum = Color.clear;
            for (int k = 0; k < Fine * Fine; k++)
            {
                Color c = at(i % width + (k % Fine + .5f) / Fine, i / width + (k / Fine + .5f) / Fine);
                sum += new Color(c.r * c.a, c.g * c.a, c.b * c.a, c.a);
            }
            pixels[i] = sum.a > 0 ? new Color(sum.r / sum.a, sum.g / sum.a, sum.b / sum.a, sum.a / Fine / Fine) : Color.clear;
        }
        picture.SetPixels(pixels);
        picture.Apply();
        return picture;
    }

    private static bool Oval(float x, float y, float cx, float cy, float rx, float ry) => (x - cx) * (x - cx) / rx / rx + (y - cy) * (y - cy) / ry / ry < 1;
    private static Color Gray(float value) => new Color(value, value, value, 1);

    public static Sprite Whole(Texture2D picture) => Sprite.Create(picture, new Rect(0, 0, picture.width, picture.height), Vector2.one * .5f, 100);

    // White, so that the sprite color or the material color decides the look.
    public static Sprite Balloon() => Whole(Paint(130, 200, (x, y) =>
        Oval(x, y, 42, 158, 11, 17) ? Color.white
        : Oval(x, y, 65, 136, 55, 62) ? Gray(Oval(x, y, 57, 143, 52, 58) ? .9f : .78f)
        : y > 62 && y < 78 && Mathf.Abs(x - 65) < (80 - y) * .7f ? Gray(.78f)
        : y < 63 && Mathf.Abs(x - 65 - 4 * Mathf.Sin(y / 9)) < 1.8f ? Gray(.6f) : Color.clear));

    public static Sprite Plate() => Whole(Paint(190, 190, (x, y) =>
        Oval(x, y, 95, 95, 60, 60) ? Hex("dfe8f1") : Oval(x, y, 95, 95, 64, 64) ? Hex("b9c8d8") : Oval(x, y, 95, 95, 90, 90) ? Hex("f8fbff")
        : Oval(x, y, 95, 91, 92, 92) ? new Color(.2f, .1f, 0, .35f) : Color.clear));

    public static Sprite Apple() => Whole(Paint(110, 120, (x, y) =>
        Oval((x - 72) * .8f + (y - 103) * .6f, (y - 103) * .8f - (x - 72) * .6f, 0, 0, 17, 8) ? Hex("5fae45")
        : Mathf.Abs(x - 55 - (y - 82) * .15f) < 3.5f && y > 78 && y < 108 ? Hex("7a5033")
        : Oval(x, y, 33, 66, 8, 13) ? Hex("ff9a8c")
        : Oval(x, y, 39, 52, 32, 38) || Oval(x, y, 71, 52, 32, 38) ? Hex("e8443a") : Color.clear));

    private static float Noise(int x, int y) => Mathf.Repeat(Mathf.Sin(x * 12.9898f + y * 78.233f) * 43758.547f, 1);

    // Grass, sand, water and stone. The colors match at every edge, so any two of one kind join.
    private static Color Ground(int kind, float x, float y)
    {
        int size = Tile;
        switch (kind)
        {
            case 0:
                foreach (var tuft in new[] { new Vector2(16, 14), new Vector2(46, 40) })
                    if (y > tuft.y && y < tuft.y + 11 && Mathf.Abs(Mathf.Abs(x - tuft.x) - (y - tuft.y) * .45f) < 1.6f) return Hex("569a43");
                return Hex("78b85c");
            case 1:
                return Oval(x, y, 15, 48, 2.6f, 2.6f) || Oval(x, y, 50, 22, 2.6f, 2.6f) || Oval(x, y, 33, 9, 2, 2) ? Hex("d6b364") : Hex("f2d892");
            case 2:
                foreach (float line in new[] { 18f, 48f })
                    if (Mathf.Abs(y - line - 3 * Mathf.Sin(x * 2 * Mathf.PI / 22)) < 1.6f && x > (line > 30 ? 8 : 26) && x < (line > 30 ? 40 : 60)) return Hex("a5dcf7");
                return Hex("56aee2");
            default:
                float row = Mathf.Floor(y / (size / 3f)), shift = Mathf.Repeat(x + row % 2 * size / 4f, size / 2f);
                return Mathf.Repeat(y, size / 3f) < 2.4f || shift < 2.4f ? Hex("7f8896") : Hex("b3bbc7");
        }
    }

    public const int Tile = 66;

    // The same four tiles as four pictures, or side by side in one picture.
    public static Sprite[] Tiles(bool together)
    {
        var tiles = new Sprite[4];
        Texture2D sheet = together ? Paint(4 * Tile, Tile, (x, y) => Ground((int)(x / Tile), x % Tile, y)) : null;
        for (int i = 0; i < 4; i++)
        {
            int kind = i;
            Texture2D picture = together ? sheet : Paint(Tile, Tile, (x, y) => Ground(kind, x, y));
            picture.filterMode = FilterMode.Point;
            tiles[i] = Sprite.Create(picture, new Rect(together ? i * Tile : 0, 0, Tile, Tile), Vector2.one * .5f, 100, 0, SpriteMeshType.FullRect);
        }
        return tiles;
    }

    public static Sprite Clouds(int width, int height) => Whole(Paint(width, height, (x, y) =>
    {
        foreach (var cloud in new[] { new Vector3(170, 560, 1), new Vector3(560, 610, .8f), new Vector3(900, 520, 1.1f), new Vector3(420, 330, .8f), new Vector3(760, 300, .7f) })
        {
            float u = (x - cloud.x) / cloud.z, v = (y - cloud.y) / cloud.z;
            if (v > -20 && (Oval(u, v, 0, 0, 46, 34) || Oval(u, v, -46, -8, 34, 22) || Oval(u, v, 46, -8, 38, 24))) return Hex("d9f0fd");
        }
        return y < 70 + 22 * Mathf.Sin(x / 150) ? Hex("78b85c") : Hex("9ed6f5");
    }));

    public static Sprite Table(int width, int height) => Whole(Paint(width, height, (x, y) =>
    {
        int row = (int)(y / 110);
        return y % 110 < 4 || Mathf.Abs(x - 200 - row * 397 % 830) < 2 ? Hex("8a5a37") : Hex(row % 2 == 0 ? "b98357" : "b17b50");
    }));
}
