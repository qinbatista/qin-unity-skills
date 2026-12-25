using System;
using System.IO;
using UnityEditor;
using UnityEngine;

// Run from a disposable Editor project. The input is the archived, post-optimization
// RGBA frame of each example. It is not the original game sprite or a device capture.
public static class CaptureAssetFormats
{
    public static void Run()
    {
        string source = Environment.GetEnvironmentVariable("QIN_CASE_LIBRARY");
        string output = Environment.GetEnvironmentVariable("QIN_FORMAT_OUTPUT");
        if (string.IsNullOrEmpty(source) || string.IsNullOrEmpty(output))
            throw new InvalidOperationException("Select the offline library and a private output folder.");
        var cases = new [] { "texture", "slice", "ripple", "atlas", "gradient", "caps", "blocks" };
        foreach (string id in cases)
        {
            string dir = Path.Combine(output, id);
            Directory.CreateDirectory(dir);
            var frame = File.ReadAllBytes(Path.Combine(source, "projects", id == "blocks" ? "texture" : id, "after.png"));
            File.WriteAllBytes(Path.Combine(dir, "input.png"), frame);
            var apple = id == "slice" || id == "caps" ? TextureFormat.ASTC_4x4 : TextureFormat.ASTC_6x6;
            var formats = id == "blocks"
                ? new [] { TextureFormat.ASTC_4x4, TextureFormat.ASTC_6x6, TextureFormat.ASTC_8x8,
                    TextureFormat.ASTC_12x12, TextureFormat.DXT1, TextureFormat.DXT5,
                    TextureFormat.ETC2_RGB, TextureFormat.ETC2_RGBA8 }
                : new [] { TextureFormat.DXT5, TextureFormat.ETC2_RGBA8, apple };
            foreach (var format in formats)
            {
                var pixels = new Texture2D(2, 2, TextureFormat.RGBA32, false);
                try
                {
                    if (!ImageConversion.LoadImage(pixels, frame, false))
                        throw new InvalidDataException(id);
                    int w = pixels.width;
                    int h = pixels.height;
                    if (pixels.format != TextureFormat.RGBA32)
                    {
                        var rgba = pixels.GetPixels32();
                        pixels.Reinitialize(w, h, TextureFormat.RGBA32, false);
                        pixels.SetPixels32(rgba);
                        pixels.Apply(false);
                    }
                    var original = pixels.GetPixels32();
                    if (id == "blocks")
                    {
                        // Use the same opaque reference for RGB-only and alpha-capable encoders.
                        var background = new Color32(23, 33, 51, 255);
                        for (int i = 0; i < original.Length; i++)
                        {
                            var c = original[i];
                            c = Color32.Lerp(background, c, c.a / 255f);
                            c.a = 255;
                            original[i] = c;
                        }
                        pixels.SetPixels32(original);
                        pixels.Apply(false);
                        if (format == formats[0])
                            File.WriteAllBytes(Path.Combine(dir, "RGBA32.png"), ImageConversion.EncodeToPNG(pixels));
                    }
                    EditorUtility.CompressTexture(pixels, format, TextureCompressionQuality.Best);
                    if (pixels.format != format || pixels.width != w || pixels.height != h || pixels.mipmapCount != 1)
                        throw new InvalidDataException($"{id} returned {pixels.format} {pixels.width}x{pixels.height}");
                    var data = pixels.GetRawTextureData();
                    int block = format == TextureFormat.ASTC_6x6 ? 6 :
                        format == TextureFormat.ASTC_8x8 ? 8 : format == TextureFormat.ASTC_12x12 ? 12 : 4;
                    int stride = format == TextureFormat.DXT1 || format == TextureFormat.ETC2_RGB ? 8 : 16;
                    if (data.Length != ((w + block - 1) / block) * ((h + block - 1) / block) * stride)
                        throw new InvalidDataException("Unexpected block count for " + id);
                    var target = Path.Combine(dir, format.ToString());
                    File.WriteAllBytes(target + ".bin", data);
                    Debug.Log($"BLOCKS {id} {format} {w}x{h} {data.Length}");
                    var decoded = new Texture2D(w, h, TextureFormat.RGBA32, false);
                    try
                    {
                        var result = pixels.GetPixels32();
                        decoded.SetPixels32(result);
                        decoded.Apply();
                        File.WriteAllBytes(target + ".png", ImageConversion.EncodeToPNG(decoded));
                        // Peak per-pixel error in premultiplied RGB and alpha, in 8-bit levels.
                        int changed = 0;
                        for (int i = 0; i < result.Length; i++)
                        {
                            Color32 left = original[i], right = result[i];
                            int error = Math.Abs(left.a - right.a);
                            error = Math.Max(error, ChannelError(left.r, right.r, left.a, right.a));
                            error = Math.Max(error, ChannelError(left.g, right.g, left.a, right.a));
                            error = Math.Max(error, ChannelError(left.b, right.b, left.a, right.a));
                            if (error > 8) changed++;
                            byte amount = (byte)Math.Min(255, error * 8);
                            result[i] = new Color32(amount, amount, amount, 255);
                        }
                        decoded.SetPixels32(result);
                        decoded.Apply(false);
                        File.WriteAllBytes(target + "-error.png", ImageConversion.EncodeToPNG(decoded));
                        File.WriteAllText(target + ".count", changed.ToString());
                    }
                    finally { UnityEngine.Object.DestroyImmediate(decoded); }
                }
                finally { UnityEngine.Object.DestroyImmediate(pixels); }
            }
            if (id == "blocks") WriteBlockComparison(dir);
        }
        Debug.Log("FORMAT COMPARISONS COMPLETE");
    }

    // Match the 48 px selection at (96, 96) from the top left of the offline inspector.
    private static void WriteBlockComparison(string dir)
    {
        var names = new [] { "RGBA32", "ASTC_4x4", "ASTC_6x6", "ASTC_12x12" };
        const int patch = 48, scale = 4, size = patch * scale, gap = 8;
        int width = names.Length * (size + gap) - gap;
        var sheet = new Texture2D(width, size, TextureFormat.RGBA32, false);
        var sample = new Texture2D(2, 2, TextureFormat.RGBA32, false);
        try
        {
            var pixels = new Color32[width * size];
            for (int i = 0; i < names.Length; i++)
            {
                if (!ImageConversion.LoadImage(sample, File.ReadAllBytes(Path.Combine(dir, names[i] + ".png"))) ||
                    sample.width != 256 || sample.height != 192)
                    throw new InvalidDataException("Missing or invalid sample " + names[i]);
                var data = sample.GetPixels32();
                int bottom = sample.height - 96 - patch;
                for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++)
                    pixels[y * width + i * (size + gap) + x] =
                        data[(bottom + y / scale) * sample.width + 96 + x / scale];
            }
            sheet.SetPixels32(pixels);
            sheet.Apply(false);
            File.WriteAllBytes(Path.Combine(dir, "comparison.png"), ImageConversion.EncodeToPNG(sheet));
        }
        finally
        {
            UnityEngine.Object.DestroyImmediate(sample);
            UnityEngine.Object.DestroyImmediate(sheet);
        }
    }

    private static int ChannelError(int a, int b, int leftAlpha, int rightAlpha)
    {
        return (Math.Abs(a * leftAlpha - b * rightAlpha) + 127) / 255;
    }
}
