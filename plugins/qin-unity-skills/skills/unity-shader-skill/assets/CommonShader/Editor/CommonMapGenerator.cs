using System;
using System.Collections.Generic;
using System.IO;
using Qin.Lighting2D.Examples;
using UnityEditor;
using UnityEngine;

namespace Qin.Lighting2D
{
    public static class CommonMapGenerator
    {
        private const string Menu = "Assets/Qin/Generate Common 2D Maps";

        [MenuItem(Menu, true)]
        private static bool CanGenerate() => IsSource(AssetDatabase.GetAssetPath(Selection.activeObject));

        [MenuItem(Menu)]
        private static void GenerateSelected()
        {
            string[] _maps = Generate(AssetDatabase.GetAssetPath(Selection.activeObject));
            EditorGUIUtility.PingObject(AssetDatabase.LoadAssetAtPath<Texture2D>(_maps[0]));
            Debug.Log("Generated Common 2D maps\n" + string.Join("\n", _maps));
        }

        [MenuItem("Assets/Qin/2D Lighting/Generate Normal Map", true)]
        [MenuItem("Assets/Qin/2D Lighting/Generate Interaction Mask", true)]
        [MenuItem("Assets/Qin/2D Lighting/Generate Region Mask", true)]
        private static bool CanGenerateMap() => CanGenerate();

        [MenuItem("Assets/Qin/2D Lighting/Generate Normal Map")]
        private static void Normal() => GenerateSelection(Channels.Normal, false);

        [MenuItem("Assets/Qin/2D Lighting/Generate Interaction Mask")]
        private static void Interaction() => GenerateSelection(Channels.Mask, true);

        [MenuItem("Assets/Qin/2D Lighting/Generate Region Mask")]
        private static void Region() => GenerateSelection(Channels.Mask, false);

        private static void GenerateSelection(Channels output, bool proximity)
        {
            var paths = Generate(AssetDatabase.GetAssetPath(Selection.activeObject), output,
                lighting: true, proximity: proximity);
            EditorGUIUtility.PingObject(AssetDatabase.LoadAssetAtPath<Texture2D>(paths[0]));
        }

        private static bool IsSource(string path)
        {
            if (string.IsNullOrEmpty(path) || !path.StartsWith("Assets/", StringComparison.Ordinal)
                || path.Contains("..") || path.Contains("\\")) return false;
            string _extension = Path.GetExtension(path).ToLowerInvariant();
            return _extension == ".png" || _extension == ".jpg" || _extension == ".jpeg";
        }

        [Flags]
        public enum Channels { Normal = 1, Mask = 2, Emission = 4, All = Normal | Mask | Emission }

        public static string[] Generate(string source) => Generate(source, Channels.All);

        // Optional bottom-up mattes, one byte per pixel. Preserve the original import and previous outputs.
        public static string[] Generate(string source, Channels outputs, byte[] interaction = null,
            int step = 1, byte[] strikeCoverage = null, bool lighting = false, bool proximity = false)
        {
            if (outputs == 0 || (outputs & ~Channels.All) != 0)
                throw new ArgumentOutOfRangeException(nameof(outputs));
            if ((interaction != null || strikeCoverage != null) && (outputs & Channels.Mask) == 0)
                throw new ArgumentException("A matte requires a Mask output.");
            if (!IsSource(source)) throw new ArgumentException("Select a PNG or JPEG under Assets.");
            Texture2D _image = new Texture2D(2, 2, TextureFormat.RGBA32, false, true);
            try
            {
                if (!_image.LoadImage(File.ReadAllBytes(source))) throw new InvalidDataException(source);
                int _width = _image.width, _height = _image.height;
                var _art = _image.GetPixels32();
                if (interaction != null && interaction.Length != _art.Length)
                    throw new ArgumentException("Match the source dimensions before packing the green channel.");
                var _maps = SurfaceMaps.Bake(_art, _width, _height, step, strikeCoverage, lighting);
                if (lighting && (outputs & Channels.Mask) != 0)
                    SurfaceMaps.PackResponse(_maps.mask, _art, proximity || interaction != null, interaction);
                else if (interaction != null)
                    for (int _i = 0; _i < _art.Length; ++_i)
                        _maps.mask[_i].g = (byte)((interaction[_i] * _art[_i].a + 127) / 255);
                string _stem = Path.ChangeExtension(source, null);
                _image.Reinitialize(_width, _height, TextureFormat.RGB24, false);

                string Save(string suffix, Color32[] pixels, bool normal = false)
                {
                    string _path = AssetDatabase.GenerateUniqueAssetPath(_stem + suffix + ".png");
                    _image.SetPixels32(pixels);
                    _image.Apply(false);
                    byte[] _png = _image.EncodeToPNG();
                    using (FileStream _stream = File.Open(_path, FileMode.CreateNew, FileAccess.Write))
                        _stream.Write(_png, 0, _png.Length);
                    AssetDatabase.ImportAsset(_path, ImportAssetOptions.ForceSynchronousImport);
                    TextureImporter _import = (TextureImporter)AssetImporter.GetAtPath(_path);
                    _import.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
                    _import.convertToNormalmap = false;
                    _import.sRGBTexture = false;
                    _import.npotScale = TextureImporterNPOTScale.None;
                    _import.wrapMode = TextureWrapMode.Clamp;
                    if (lighting && AssetImporter.GetAtPath(source) is TextureImporter original)
                        _import.filterMode = original.filterMode;
                    _import.mipmapEnabled = step > 1 && AssetImporter.GetAtPath(source) is TextureImporter _source
                        && _source.mipmapEnabled;
                    _import.textureCompression = TextureImporterCompression.Uncompressed;
                    _import.maxTextureSize = Mathf.Max(_import.maxTextureSize, Mathf.NextPowerOfTwo(Mathf.Max(_width, _height)));
                    _import.SaveAndReimport();
                    return _path;
                }

                var _files = new List<string>(3);
                if ((outputs & Channels.Normal) != 0) _files.Add(Save("_Normal", _maps.normal, true));
                if ((outputs & Channels.Mask) != 0) _files.Add(Save("_Mask", _maps.mask));
                if ((outputs & Channels.Emission) != 0) _files.Add(Save("_Emission", _maps.emission));
                return _files.ToArray();
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(_image);
            }
        }
    }
}
