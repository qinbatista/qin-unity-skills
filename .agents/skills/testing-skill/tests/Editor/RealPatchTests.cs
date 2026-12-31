using NUnit.Framework;
using System.Collections;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.TestTools;

namespace Qin.UnitySamples.Tests
{
    public sealed class RealPatchTests
    {
        [UnityTest]
        public IEnumerator SceneAndPrefabAfterStartup()
        {
            EditorSceneManager.OpenScene("Assets/Scenes/ChargePulse.unity");
            yield return new EnterPlayMode();
            yield return null;
            Assert.That(Camera.main.orthographic, Is.True);
            Assert.That(Camera.main.orthographicSize, Is.EqualTo(4.6f));
            ChargePulseController pulse = Object.FindFirstObjectByType<ChargePulseController>();
            Assert.That(pulse.GetComponent<Animator>().applyRootMotion, Is.False);
            Assert.That(pulse.GetComponentInChildren<ParticleSystem>(true).main.simulationSpeed, Is.EqualTo(0.75f));
            MeshRenderer ring = pulse.transform.Find("Visuals/Ring").GetComponent<MeshRenderer>();
            MeshRenderer core = pulse.transform.Find("Visuals/Core").GetComponent<MeshRenderer>();
            Assert.That(ring.receiveShadows, Is.False);
            Assert.That(core.receiveShadows, Is.False);
            Assert.That(ring.shadowCastingMode, Is.EqualTo(UnityEngine.Rendering.ShadowCastingMode.Off));
            Assert.That(core.shadowCastingMode, Is.EqualTo(UnityEngine.Rendering.ShadowCastingMode.Off));
            yield return new ExitPlayMode();
        }
    }
}
