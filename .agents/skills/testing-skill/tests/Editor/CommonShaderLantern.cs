using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using Qin.Lighting2D;
using Qin.Lighting2D.Examples;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.TestTools;
using Object = UnityEngine.Object;
using Lesson = Qin.Lighting2D.Examples.LanternPlayback.Lesson;

public sealed partial class CommonShaderCases
{
    // Keep the original full-rect UVs on both draws so the existing data maps
    // rotate with the brass lantern and the hand stays on the courier.
    private Sprite CutAtGrip(Texture2D source, bool hanging)
    {
        int _size = source.width;
        Color32[] _pixels = source.GetPixels32();
        for (int _i = 0; _i < _pixels.Length; ++_i)
        {
            int _x = _i % _size, _y = _size - 1 - _i / _size;
            bool _lamp = _x >= 1018 && _y < 817 && (_y >= 521 ||
                (_x < 1064 && _y >= 489 + Mathf.Abs(_x - 1056)) || (_x > 1131 && _y >= 477));
            if (hanging != _lamp) _pixels[_i].a = 0;
        }
        var _texture = new Texture2D(_size, _size, TextureFormat.RGBA32, true);
        _texture.wrapMode = TextureWrapMode.Clamp;
        _texture.SetPixels32(_pixels);
        _texture.Apply(true, true);
        string _name = hanging ? "BrassLantern" : "Fox";
        string _path = _folder + "/" + _name + ".asset";
        AssetDatabase.CreateAsset(_texture, _path);
        var _sprite = Sprite.Create(_texture, new Rect(0, 0, _size, _size), Vector2.one * 0.5f, Ppu, 0, SpriteMeshType.FullRect);
        _sprite.name = _name;
        AssetDatabase.AddObjectToAsset(_sprite, _texture);
        return _sprite;
    }

    private void CreateLanternScene()
    {
        LanternPlayback _rig = new GameObject("Lantern lesson").AddComponent<LanternPlayback>();
        _rig.shop = Art("TeaHouse", Width, Vector3.zero, 0);
        _rig.courier = Art("Courier", 285, Position(552, 680), 2);
        GroundContact();
        foreach (SpriteRenderer _draw in new[] { _rig.shop, _rig.courier })
        {
            var _material = _draw.sharedMaterial;
            _material.SetTexture("_NormalMap", ImportLabMap(_draw, "Normal", true));
            _material.SetTexture("_MaskTex", ImportLabMap(_draw, "Mask"));
            if (_draw == _rig.shop) _material.SetTexture("_EmissionMap", ImportLabMap(_draw, "Emission"));
            _material.SetFloat("_ReceiveLights", 1);
            _material.SetFloat("_UseNormalMap", 0);
            _material.SetFloat("_UseMaskMap", 0);
            _material.SetFloat("_UseHDR", 0);
            CommonShader2D.RefreshMaps(_material);
            EditorUtility.SetDirty(_material);
        }
        var _art = new Texture2D(2, 2);
        Assert.That(_art.LoadImage(File.ReadAllBytes(_folder + "/Courier.png")));
        _rig.courier.sprite = CutAtGrip(_art, false);
        _rig.grip = new GameObject("Grip").transform;
        _rig.grip.SetParent(_rig.courier.transform, false);
        _rig.grip.localPosition = new Vector3(1099-627, 627-497, 0) / Ppu;
        _rig.lantern = new GameObject("Lantern").AddComponent<SpriteRenderer>();
        _rig.lantern.sprite = CutAtGrip(_art, true);
        Object.DestroyImmediate(_art);
        _rig.lantern.transform.SetParent(_rig.grip, false);
        _rig.lantern.transform.localPosition = -_rig.grip.localPosition;
        _rig.lantern.sortingOrder = 1;
        CommonShader2D.BindNew(_rig.lantern, _rig.courier.sharedMaterial);

        var _night = new GameObject("Moonlight").AddComponent<Light2D>();
        _night.lightType = Light2D.LightType.Global;
        _night.color = new Color(0.32f, 0.55f, 1);
        _night.intensity = 0.17f;
        _rig.carried = Point("Point Light 2D", Position(662, 693), new Color(1, 0.42f, 0.095f), 4.6f, 340, 145);
        _rig.carried.transform.SetParent(_rig.lantern.transform, true);
        _rig.houseLights = new[] {
            Point("Bell", Position(231, 422), new Color(0.11f, 0.97f, 0.83f), 3.2f, 355, 188),
            Point("Window", Position(1283, 256), new Color(1, 0.48f, 0.18f), 2.4f, 575, 225),
            Point("Door lamp", Position(1520, 398), new Color(1, 0.43f, 0.12f), 3.4f, 415, 230)
        };
        foreach (Light2D _lamp in _rig.houseLights) _lamp.enabled = false;
        var _sky = new GameObject("White flash");
        _sky.SetActive(false);
        var _flash = _sky.AddComponent<Light2D>();
        // An inactive lamp can serialize an empty target list before Light2D.Awake.
        _flash.targetSortingLayers = new[] { _rig.shop.sortingLayerID };
        _flash.blendStyleIndex = 3;
        _flash.lightType = Light2D.LightType.Global;
        _flash.color = Color.white;
        _rig.storm = _sky.AddComponent<StormLight>();
        _rig.storm.bolt = ImportBolt();
        _rig.storm.bolt.enabled = false;

        var _camera = new GameObject("Game camera").AddComponent<Camera>();
        _camera.gameObject.tag = "MainCamera";
        _camera.transform.position = Vector3.back * 2;
        _camera.orthographic = true;
        _camera.orthographicSize = Height * 0.5f / Ppu;
        _camera.allowHDR = true;
        _camera.clearFlags = CameraClearFlags.SolidColor;
        _camera.backgroundColor = Color.black;
        _rig.cameraData = _camera.GetUniversalAdditionalCameraData();
        _rig.cameraData.renderPostProcessing = false;
        var _volume = new GameObject("Final bloom").AddComponent<Volume>();
        _volume.isGlobal = true;
        var _profile = ScriptableObject.CreateInstance<VolumeProfile>();
        AssetDatabase.CreateAsset(_profile, _folder + "/Bloom.asset");
        var _bloom = _profile.Add<Bloom>();
        _bloom.threshold.Override(1.05f);
        _bloom.intensity.Override(0.75f);
        _bloom.scatter.Override(0.75f);
        _bloom.highQualityFiltering.Override(true);
        AssetDatabase.AddObjectToAsset(_bloom, _profile);
        var _tone = _profile.Add<Tonemapping>();
        _tone.mode.Override(TonemappingMode.Neutral);
        AssetDatabase.AddObjectToAsset(_tone, _profile);
        EditorUtility.SetDirty(_profile);
        _volume.sharedProfile = _profile;
        AssetDatabase.SaveAssets();
        string _scene = _folder + "/Lantern.unity";
        Assert.That(EditorSceneManager.SaveScene(_rig.gameObject.scene, _scene));
        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(_scene, true) };
        EditorSceneManager.OpenScene(_scene);
    }

    [UnityTest, Timeout(900000)]
    public IEnumerator RecordLantern()
    {
        CreateLanternScene();
        yield return new EnterPlayMode();
        yield return null;
        Assert.That(Application.isPlaying, Is.True);
        var _rig = Object.FindFirstObjectByType<LanternPlayback>();
        _rig.animate = false;
        var _camera = _rig.cameraData.GetComponent<Camera>();
        var _targets = _rig.storm.GetComponent<Light2D>().targetSortingLayers;
        CollectionAssert.Contains(_targets, _rig.shop.sortingLayerID);
        CollectionAssert.Contains(_targets, _rig.courier.sortingLayerID);
        Assert.That(_rig.carried.lightType, Is.EqualTo(Light2D.LightType.Point));
        Assert.That(_rig.carried.transform.parent, Is.EqualTo(_rig.lantern.transform));
        Assert.That(_rig.carried.pointLightOuterRadius, Is.EqualTo(0.34f).Within(0.001f));
        var _frame = new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGBHalf, RenderTextureReadWrite.Linear);
        Assert.That(_frame.Create());
        _camera.targetTexture = _frame;
        const int Fps = 24;
        try
        {
            foreach (string _clip in new[] { "off", "point", "normal", "mask", "emission", "final" })
            {
                Lesson _step = _clip == "off" || _clip == "point" ? Lesson.PointLight : Enum.Parse<Lesson>(_clip, true);
                int _count = Fps * (_clip == "final" ? 6 : _clip == "mask" || _clip == "emission" ? 4 : 2);
                var _start = Vector3.zero;
                for (int _i = 0; _i < _count; ++_i)
                {
                    _rig.Sample(_step, _i / (float)Fps, _clip != "off");
                    yield return null;
                    if (_i == 0)
                    {
                        yield return null;
                        _start = _rig.carried.transform.position;
                        var _active = Array.FindAll(Object.FindObjectsByType<Light2D>(FindObjectsSortMode.None),
                            light => light.isActiveAndEnabled && light.lightType == Light2D.LightType.Point);
                        int _expected = _clip == "off" ? 0 : _clip == "final" ? 4 : 1;
                        Assert.That(_active.Length, Is.EqualTo(_expected));
                        Assert.That(_rig.cameraData.renderPostProcessing, Is.EqualTo(_clip == "final"));
                        Assert.That(_rig.shop.sharedMaterial.GetFloat("_UseHDR"),
                            Is.EqualTo(_step == Lesson.Emission || _step == Lesson.Final ? 1 : 0));
                        Assert.That(_rig.shop.sharedMaterial.GetFloat("_UseNormalMap"), Is.EqualTo(_step == Lesson.PointLight ? 0 : 1));
                        Debug.Log($"Lantern Play Mode {_clip} point count={_active.Length} center={_start:F4} frames={_count}");
                    }
                    if (_i == 12) Assert.That(_rig.carried.transform.position.x - _start.x, Is.GreaterThan(0.015f));
                    Frame(_camera, $"lab/{_clip}/{_i:D3}", true);
                }
            }
        }
        finally
        {
            _camera.targetTexture = null;
            _frame.Release();
            Object.Destroy(_frame);
        }
        yield return new ExitPlayMode();
    }
}
