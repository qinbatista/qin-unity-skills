using System;
using UnityEngine;

namespace Qin.Lighting2D.Examples
{
    /// <summary>Offline 2D map generation from one untrimmed, bottom-up sRGB sprite.</summary>
    public static class SurfaceMaps
    {
        // Use a larger step on sprites rendered smaller than their source dimensions.
        public static (Color32[] normal, Color32[] mask, Color32[] emission) Bake(
            Color32[] art, int width, int height, int step = 1, byte[] maskCoverage = null, bool smoothRelief = false)
        {
            if (art == null || width <= 0 || height <= 0 || (long)width * height != art.Length
                || (maskCoverage != null && maskCoverage.Length != art.Length)
                || step < 1 || step > Math.Max(width, height))
                throw new ArgumentException("Supply a complete sprite and a positive sampling step.");
            float[] relief = new float[art.Length];
            Color32[] emission = new Color32[art.Length];
            for (int i = 0; i < art.Length; ++i)
            {
                Color c = art[i];
                float luminance = Vector3.Dot(new Vector3(c.r, c.g, c.b), new Vector3(0.26f, 0.64f, 0.1f));
                relief[i] = (0.2f + 0.8f * luminance) * c.a;
                // A conservative fallback. Override this channel for hand-selected emitters.
                float highlight = Mathf.InverseLerp(0.78f, 1, luminance);
                emission[i] = c * (highlight * highlight * c.a);
            }
            int Index(int x, int y) => Mathf.Clamp(y, 0, height - 1) * width + Mathf.Clamp(x, 0, width - 1);
            if (smoothRelief)
            {
                // Suppress single-pixel noise across the slope without bleeding hidden RGB into the silhouette.
                float[] row = new float[art.Length];
                for (int y = 0; y < height; ++y)
                for (int x = 0; x < width; ++x)
                    row[y * width + x] = (relief[Index(x - step, y)] + 2 * relief[y * width + x] +
                        relief[Index(x + step, y)]) * .25f;
                for (int y = 0; y < height; ++y)
                for (int x = 0; x < width; ++x)
                    relief[y * width + x] = (row[Index(x, y - step)] + 2 * row[y * width + x] +
                        row[Index(x, y + step)]) * .25f;
            }
            float H(int x, int y) => relief[Index(x, y)];
            // Resolve broad surfaces as well as local ink lines. The window slides in constant
            // work per pixel and is bounded by the source size and the projected sample spacing.
            int radius = Mathf.Clamp(Mathf.Min(width, height) / 32, step * 2, step * 12);
            float[] broad = null;
            if (smoothRelief)
            {
                broad = new float[art.Length];
                float[] row = new float[art.Length];
                int size = radius * 2 + 1;
                for (int y = 0; y < height; ++y)
                {
                    double sum = 0;
                    for (int k = -radius; k <= radius; ++k) sum += H(k, y);
                    for (int x = 0; x < width; ++x)
                    {
                        row[y * width + x] = (float)(sum / size);
                        sum += H(x + radius + 1, y) - H(x - radius, y);
                    }
                }
                for (int x = 0; x < width; ++x)
                {
                    double sum = 0;
                    for (int k = -radius; k <= radius; ++k) sum += row[Index(x, k)];
                    for (int y = 0; y < height; ++y)
                    {
                        broad[y * width + x] = (float)(sum / size);
                        sum += row[Index(x, y + radius + 1)] - row[Index(x, y - radius)];
                    }
                }
            }
            Color32[] normals = new Color32[art.Length];

            for (int y = 0; y < height; ++y)
            for (int x = 0; x < width; ++x)
            {
                int p = y * width + x;
                Color c = art[p];
                if (c.a <= 0)
                {
                    normals[p] = new Color32(128, 128, 255, 255);
                    continue;
                }
                float Slope(int u, int v) => 2.1f * (H(x - u, y - v) - H(x + u, y + v))
                    + 1.05f * (H(x - 3 * u, y - 3 * v) - H(x + 3 * u, y + 3 * v));
                Vector3 slope = new Vector3(Slope(step, 0), Slope(0, step), 1);
                if (broad != null)
                {
                    slope.x += 1.9f * (broad[Index(x - radius, y)] - broad[Index(x + radius, y)]);
                    slope.y += 1.9f * (broad[Index(x, y - radius)] - broad[Index(x, y + radius)]);
                }
                Vector3 n = slope.normalized * 0.5f + Vector3.one * 0.5f;
                normals[p] = new Color(n.x, n.y, n.z);
            }
            return (normals, MaskFromNormals(normals, art, maskCoverage), emission);
        }

        // Keep R for upward edges. G follows visible highlights on independent objects only.
        // The optional painter's matte replaces the luminance estimate, including zero coverage.
        public static void PackResponse(Color32[] mask, Color32[] art, bool proximity, byte[] matte = null)
        {
            if (mask == null || art == null || mask.Length != art.Length ||
                (matte != null && matte.Length != art.Length))
                throw new ArgumentException("Supply matching response, artwork and matte pixels.");
            for (int i = 0; i < art.Length; ++i)
            {
                Color c = art[i];
                float luma = .26f * c.r + .64f * c.g + .1f * c.b;
                float response = matte != null ? matte[i] / 255f :
                    Mathf.SmoothStep(.10f, 1f, Mathf.InverseLerp(.18f, .80f, luma));
                byte green = proximity ? (byte)Mathf.RoundToInt(art[i].a * response) : (byte)0;
                mask[i] = new Color32(mask[i].r, green, 0, 255);
            }
        }

        // Input is an uncompressed RGB tangent-space normal map, before Unity texture packing.
        // Only positive tangent Y selects upper edges. Alpha and the matte limit coverage.
        public static Color32[] MaskFromNormals(Color32[] normals, Color32[] art, byte[] selection = null)
        {
            if (normals == null || art == null || normals.Length != art.Length
                || (selection != null && selection.Length != art.Length))
                throw new ArgumentException("Supply matching normal, artwork and selection pixels.");
            Color32[] mask = new Color32[normals.Length];
            for (int i = 0; i < normals.Length; ++i)
            {
                float coverage = art[i].a / 255f;
                if (selection != null) coverage *= selection[i] / 255f;
                if (coverage <= 0) continue;
                // Match CommonShader.LightMask. Decode the green channel before thresholding.
                float normalY = normals[i].g * (2f / 255f) - 1f;
                float edge = Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(0.30f, 0.70f, normalY));
                byte value = (byte)Mathf.RoundToInt(255f * coverage * edge);
                mask[i] = new Color32(value, value, value, 255);
            }
            return mask;
        }
    }
}
