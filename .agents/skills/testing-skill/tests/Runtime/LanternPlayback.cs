using UnityEngine;
using UnityEngine.Rendering.Universal;

namespace Qin.Lighting2D.Examples
{
    // The recording and the playable scene use this same driver. The lamp is a
    // rigid sprite rotating at the grip. Its light never moves independently.
    public sealed class LanternPlayback : MonoBehaviour
    {
        public enum Lesson { PointLight, Normal, Mask, Emission, Final }
        public Lesson chapter = Lesson.PointLight;
        public bool lampOn = true;
        public bool animate = true;
        public Transform grip;
        public Light2D carried;
        public Light2D[] houseLights;
        public StormLight storm;
        public SpriteRenderer shop, courier, lantern;
        public UniversalAdditionalCameraData cameraData;

        private Material _shop, _courier;
        private float _time;
        private int _previous = -1;

        private void Awake()
        {
            _shop = shop.material;
            _courier = courier.material;
            lantern.sharedMaterial = _courier;
        }

        private void Update()
        {
            if (!animate) return;
            _time += Time.deltaTime;
            Sample(chapter, _time, lampOn);
        }

        public void Sample(Lesson step, float seconds, bool lightOn)
        {
            bool _final = step == Lesson.Final;
            bool _masked = (int)step >= (int)Lesson.Mask;
            if (_previous != (int)step)
            {
                _previous = (int)step;
                foreach (Light2D _light in houseLights) _light.enabled = _final;
                cameraData.renderPostProcessing = _final;
                float _normal = step == Lesson.PointLight ? 0 : 1;
                _shop.SetFloat("_UseNormalMap", _normal);
                _courier.SetFloat("_UseNormalMap", _normal);
                _shop.SetFloat("_UseMaskMap", _masked ? 1 : 0);
                _courier.SetFloat("_UseMaskMap", _masked ? 1 : 0);
                _shop.SetFloat("_UseHDR", _final || step == Lesson.Emission ? 1 : 0);
                storm.gameObject.SetActive(_masked);
            }

            float _swing = Mathf.Sin(Mathf.PI * seconds);
            grip.localRotation = Quaternion.Euler(0, 0, 31 * _swing);
            carried.enabled = lightOn;
            if (_masked)
            {
                float _age = Mathf.Repeat(seconds, _final ? 6 : 4) - (_final ? 3 : 1);
                storm.Sample(step == Lesson.Emission ? 0 : _age < 0 ? StormLight.Duration : _age);
            }
            if (_final) _shop.SetFloat("_EmissionStrength", 6);
            else if (step == Lesson.Emission)
                _shop.SetFloat("_EmissionStrength", 3 * (1 + Mathf.Cos(0.5f * Mathf.PI * seconds)));
        }

        private void OnDestroy()
        {
            if (_shop) Destroy(_shop);
            if (_courier) Destroy(_courier);
        }
    }
}
