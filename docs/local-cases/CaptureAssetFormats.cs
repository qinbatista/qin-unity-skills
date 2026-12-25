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
        var cases = new [] { "texture", "slice", "ripple", "atlas", "gradient", "caps" };
        foreach (string id in cases)
        {
            string dir = Path.Combine(output, id);
            Directory.CreateDirectory(dir);
            var frame = File.ReadAllBytes(Path.Combine(source, "projects", id, "after.png"));
            File.WriteAllBytes(Path.Combine(dir, "input.png"), frame);
            var apple = id == "slice" || id == "caps" ? TextureFormat.ASTC_4x4 : TextureFormat.ASTC_6x6;
            foreach (var format in new [] { TextureFormat.DXT5, TextureFormat.ETC2_RGBA8, apple })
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
                    EditorUtility.CompressTexture(pixels, format, TextureCompressionQuality.Best);
                    if (pixels.format != format || pixels.width != w || pixels.height != h || pixels.mipmapCount != 1)
                        throw new InvalidDataException($"{id} returned {pixels.format} {pixels.width}x{pixels.height}");
                    var data = pixels.GetRawTextureData();
                    int block = format == TextureFormat.ASTC_6x6 ? 6 : 4;
                    if (data.Length != ((w + block - 1) / block) * ((h + block - 1) / block) * 16)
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
        }
        Debug.Log("FORMAT COMPARISONS COMPLETE");
    }

    private static int ChannelError(int a, int b, int leftAlpha, int rightAlpha)
    {
        return (Math.Abs(a * leftAlpha - b * rightAlpha) + 127) / 255;
    }
}
