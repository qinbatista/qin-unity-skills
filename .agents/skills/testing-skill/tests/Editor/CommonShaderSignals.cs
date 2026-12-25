using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using Qin.Lighting2D.Examples;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.TestTools;
using Object = UnityEngine.Object;
using Lesson = Qin.Lighting2D.Examples.LanternPlayback.Lesson;

public sealed partial class CommonShaderCases
{
    // Measure each contribution before tone mapping. Nothing moves between samples.
    [UnityTest, Timeout(300000)]
    public IEnumerator MeasureLantern()
    {
        CreateLanternScene();
        yield return new EnterPlayMode();
        yield return null;
        var _rig = Object.FindAnyObjectByType<LanternPlayback>();
        _rig.animate = false;
        _rig.Sample(Lesson.Final, 0, true);
        var _camera = _rig.cameraData.GetComponent<Camera>();
        _rig.cameraData.renderPostProcessing = false;
        var _moon = GameObject.Find("Moonlight").GetComponent<Light2D>();
        var _flash = _rig.storm.GetComponent<Light2D>();
        CollectionAssert.Contains(_flash.targetSortingLayers, _rig.courier.sortingLayerID);
        Assert.That(_rig.carried.lightType, Is.EqualTo(Light2D.LightType.Point));
        Assert.That(_rig.carried.transform.parent, Is.EqualTo(_rig.lantern.transform));
        var _origin = _rig.carried.transform.position;
        var _target = new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGBHalf, RenderTextureReadWrite.Linear);
        Assert.That(_target.Create());
        _camera.targetTexture = _target;
        var _raw = new Texture2D(Width, Height, TextureFormat.RGBAHalf, false, true);
        string _folder = Path.Combine(Environment.GetEnvironmentVariable("UNITY_TASK_RUN"), "signals");
        Directory.CreateDirectory(_folder);

        void Tune(float relief, float radius, float ambient, float point, int lamps, float flash, float emission)
        {
            _moon.intensity = ambient;
            _rig.carried.intensity = point;
            _rig.carried.pointLightInnerRadius = 0;
            _rig.carried.pointLightOuterRadius = radius;
            _rig.carried.pointLightInnerRadius = radius * 0.12f;
            for (int _i = 0; _i < _rig.houseLights.Length; ++_i)
                _rig.houseLights[_i].enabled = (lamps & (1 << _i)) != 0;
            _rig.shop.sharedMaterial.SetFloat("_NormalStrength", 1.7f * relief);
            _rig.courier.sharedMaterial.SetFloat("_NormalStrength", 1.1f * relief);
            _rig.shop.sharedMaterial.SetFloat("_EmissionStrength", emission);
            _rig.storm.Sample(flash == 0 ? StormLight.Duration : 0);
        }

        void Read(string name)
        {
            Assert.That(_rig.carried.transform.position, Is.EqualTo(_origin));
            var _previous = RenderTexture.active;
            try
            {
                RenderPipeline.SubmitRenderRequest(_camera,
                    new UniversalRenderPipeline.SingleCameraRequest { destination = _target });
                RenderTexture.active = _target;
                _raw.ReadPixels(new Rect(0, 0, Width, Height), 0, 0, false);
                File.WriteAllBytes(Path.Combine(_folder, name + ".rgba16"), _raw.GetRawTextureData());
            }
            finally
            {
                RenderTexture.active = _previous;
            }
        }

        try
        {
            Tune(0, 0.34f, 0, 0, 0, 0, 0);
            yield return null;
            yield return null;
            Read("black");
            Tune(0, 0.34f, 0.17f, 0, 0, 0, 0);
            yield return null;
            Read("moon");
            for (int _n = 0; _n <= 2; ++_n)
            {
                for (int _r = 0; _r < 5; ++_r)
                {
                    Tune(_n, 0.14f + 0.10f * _r, 0, 4.6f, 0, 0, 0);
                    yield return null;
                    Read($"point{_n}{_r}");
                }
                for (int _i = 0; _i < 3; ++_i)
                {
                    Tune(_n, 0.34f, 0, 0, 1 << _i, 0, 0);
                    yield return null;
                    Read($"lamp{_n}{_i}");
                }
            }
            Tune(1, 0.34f, 0, 0, 0, 1, 0);
            yield return null;
            Read("flash");
            Tune(1, 0.34f, 0, 0, 0, 0, 6);
            yield return null;
            Read("emission");
            Tune(1, 0.34f, 0.17f, 4.6f, 7, 1, 6);
            yield return null;
            Read("combined");
            _rig.cameraData.renderPostProcessing = true;
            yield return null;
            Read("final");
            _rig.cameraData.renderPostProcessing = false;
            Tune(0, 0.34f, 0.17f, 2.3f, 0, 0, 0);
            yield return null;
            Read("half");
        }
        finally
        {
            _camera.targetTexture = null;
            _target.Release();
            Object.Destroy(_target);
            Object.Destroy(_raw);
        }
        yield return new ExitPlayMode();
    }
}
