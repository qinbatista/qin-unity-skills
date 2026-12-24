// Unity 6.7, URP 17.7. Compile in an Editor folder of a disposable project copy.
using System;
using System.Collections.Generic;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;

namespace Qin.Lighting
{
    public static class QinLightingAudit
    {
        // Batch entry. Intentionally requires an explicit scene path and a separate process.
        public static void Run()
        {
            if (!Application.isBatchMode) throw new InvalidOperationException("Use a disposable batch project.");
            string[] _args = Environment.GetCommandLineArgs();
            int _index = Array.IndexOf(_args, "-qinScene");
            if (_index < 0 || _index + 1 >= _args.Length) throw new ArgumentException("Supply -qinScene Assets/.../Example.unity");
            string _path = _args[_index + 1];
            if (!AssetDatabase.LoadAssetAtPath<SceneAsset>(_path)) throw new ArgumentException($"Missing scene {_path}");
            EditorSceneManager.OpenScene(_path, OpenSceneMode.Single);
            if (Array.IndexOf(_args, "-qinRender") >= 0) RenderMainCamera();
            Inspect();
        }

        // Optional initialization for Volume sampling. Never replace a production render target permanently.
        private static void RenderMainCamera()
        {
            Camera _camera = Camera.main;
            if (!_camera || (_camera.TryGetComponent(out UniversalAdditionalCameraData _data) && _data.renderType == CameraRenderType.Overlay))
                throw new InvalidOperationException("Use an active MainCamera base camera or inspect through the game's render host.");
            RenderTexture _previous = _camera.targetTexture;
            RenderTexture _target = RenderTexture.GetTemporary(640, 360, 24);
            try
            {
                _camera.targetTexture = _target;
                _camera.Render();
            }
            finally
            {
                _camera.targetTexture = _previous;
                RenderTexture.ReleaseTemporary(_target);
            }
        }

        public static void Inspect()
        {
            Scene _scene = SceneManager.GetActiveScene();
            UniversalRenderPipelineAsset _pipeline = GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset;
            Debug.Log($"[Lighting] scene={_scene.path} editor={Application.unityVersion} target={EditorUserBuildSettings.activeBuildTarget} quality={QualitySettings.names[QualitySettings.GetQualityLevel()]} mask={QualitySettings.shadowmaskMode}");
            Debug.Log($"[Lighting] graphics={AssetDatabase.GetAssetPath(GraphicsSettings.defaultRenderPipeline)} qualityOverride={AssetDatabase.GetAssetPath(QualitySettings.renderPipeline)} selected={AssetDatabase.GetAssetPath(_pipeline)}");
            if (!_pipeline) throw new InvalidOperationException("No selected URP asset. Check Graphics and Quality in this copy.");
            Debug.Log($"[Lighting] msaa={_pipeline.msaaSampleCount} shadowDistance={_pipeline.shadowDistance} cascades={_pipeline.shadowCascadeCount} mainAtlas={_pipeline.mainLightShadowmapResolution} additionalAtlas={_pipeline.additionalLightsShadowmapResolution} probes={_pipeline.lightProbeSystem} blending={_pipeline.reflectionProbeBlending} box={_pipeline.reflectionProbeBoxProjection} profile={AssetDatabase.GetAssetPath(_pipeline.volumeProfile)}");
            if (Lightmapping.TryGetLightingSettings(out LightingSettings _settings)) Debug.Log($"[Lighting] settings={AssetDatabase.GetAssetPath(_settings)} bakedGI={_settings.bakedGI} mixed={_settings.mixedBakeMode} texelsPerUnit={_settings.lightmapResolution} maxSize={_settings.lightmapMaxSize}");
            else Debug.Log("[Lighting] No explicit lighting settings asset");
            Debug.Log($"[Lighting] data={AssetDatabase.GetAssetPath(Lightmapping.lightingDataAsset)} maps={LightmapSettings.lightmaps.Length} ambient={RenderSettings.ambientMode} reflection={RenderSettings.defaultReflectionMode} intensity={RenderSettings.reflectionIntensity}");
            string[] _arguments = Environment.GetCommandLineArgs();
            bool _includeMeshes = Array.IndexOf(_arguments, "-qinMeshes") >= 0;
            bool _inventory = Array.IndexOf(_arguments, "-qinInventory") >= 0;
            if (_inventory) Debug.Log($"[LightingInventory] realtimeReflectionProbes={QualitySettings.realtimeReflectionProbes} renderScale={_pipeline.renderScale} scope=activeScene");
            foreach (GameObject _root in _scene.GetRootGameObjects())
            {
                foreach (Camera _camera in _root.GetComponentsInChildren<Camera>(true)) InspectCamera(_camera, _pipeline);
                foreach (Light _light in _root.GetComponentsInChildren<Light>(true))
                {
                    if (_inventory) InspectSubject(_light);
                    Debug.Log($"[Lighting] light={_light.name} active={_light.isActiveAndEnabled} type={_light.type} mode={_light.lightmapBakeType} shadows={_light.shadows} baked={_light.bakingOutput.isBaked} outputMode={_light.bakingOutput.lightmapBakeType} maskChannel={_light.bakingOutput.occlusionMaskChannel}");
                }
                foreach (ReflectionProbe _probe in _root.GetComponentsInChildren<ReflectionProbe>(true))
                {
                    if (_inventory) InspectSubject(_probe);
                    Debug.Log($"[Lighting] reflectionProbe={_probe.name} active={_probe.isActiveAndEnabled} type={_probe.mode} refresh={_probe.refreshMode} slicing={_probe.timeSlicingMode} resolution={_probe.resolution} center={_probe.center} size={_probe.size} blend={_probe.blendDistance} box={_probe.boxProjection} clip={_probe.nearClipPlane}..{_probe.farClipPlane}");
                }
                foreach (Volume _volume in _root.GetComponentsInChildren<Volume>(true))
                {
                    Debug.Log($"[Lighting] volume={_volume.name} active={_volume.isActiveAndEnabled} layer={_volume.gameObject.layer} global={_volume.isGlobal} colliders={_volume.GetComponents<Collider>().Length} blend={_volume.blendDistance} priority={_volume.priority} weight={_volume.weight} profile={AssetDatabase.GetAssetPath(_volume.sharedProfile)}");
                    if (!_volume.sharedProfile) continue;
                    foreach (VolumeComponent _component in _volume.sharedProfile.components)
                    {
                        if (!_component) continue;
                        int _checked = 0;
                        foreach (VolumeParameter _parameter in _component.parameters)
                        {
                            if (_parameter.overrideState) _checked++;
                        }
                        Debug.Log($"[Lighting] sharedOverride={_component.GetType().Name} active={_component.active} checked={_checked}");
                    }
                }
                foreach (LightProbeGroup _group in _root.GetComponentsInChildren<LightProbeGroup>(true))
                {
                    Debug.Log($"[Lighting] probeGroup={_group.name} active={_group.isActiveAndEnabled} positions={_group.probePositions.Length}");
                }
                if (_inventory)
                {
                    foreach (Renderer _receiver in _root.GetComponentsInChildren<Renderer>(true)) InspectSubject(_receiver);
#if ENABLE_TERRAIN
                    foreach (Terrain _terrain in _root.GetComponentsInChildren<Terrain>(true)) InspectSubject(_terrain);
#endif
                }
                if (!_includeMeshes) continue;
                foreach (MeshRenderer _mesh in _root.GetComponentsInChildren<MeshRenderer>(true))
                {
                    bool _contributes = GameObjectUtility.AnyStaticEditorFlagsSet(_mesh.gameObject, StaticEditorFlags.ContributeGI);
                    Debug.Log($"[Lighting] mesh={_mesh.name} active={_mesh.enabled && _mesh.gameObject.activeInHierarchy} contributeGI={_contributes} receive={_mesh.receiveGI} mapIndex={_mesh.lightmapIndex} probes={_mesh.lightProbeUsage} reflections={_mesh.reflectionProbeUsage}");
                }
            }
            Debug.Log($"[Lighting] inspected={_scene.path}");
        }

        // A saved scene can suggest motion or stale bake flags. It cannot prove immobility.
        private static void InspectSubject(Component subject)
        {
            Stack<string> _path = new Stack<string>();
            List<string> _signals = new List<string>();
            bool _motion = subject is SkinnedMeshRenderer or TrailRenderer || subject.GetType().Name == "ParticleSystemRenderer";
            if (_motion) _signals.Add(subject.GetType().Name);
            for (Transform _node = subject.transform; _node; _node = _node.parent)
            {
                _path.Push($"{_node.name}[{_node.GetSiblingIndex()}]");
                foreach (Component _driver in _node.GetComponents<Component>())
                {
                    if (!_driver)
                    {
                        _signals.Add($"{_node.name}:MissingScript");
                        continue;
                    }
                    string _type = _driver.GetType().Name;
                    if (_type is "Animator" or "Animation" or "Rigidbody" or "CharacterController" or "NavMeshAgent" or "PlayableDirector" or "ArticulationBody" || _type.EndsWith("Constraint", StringComparison.Ordinal))
                        _motion = true;
                    else if (_driver is not MonoBehaviour || _driver is UniversalAdditionalLightData) continue;
                    _signals.Add($"{_node.name}:{_type}");
                }
            }
            StaticEditorFlags _flags = GameObjectUtility.GetStaticEditorFlags(subject.gameObject);
            bool _gi = (_flags & StaticEditorFlags.ContributeGI) != 0;
            bool _capture = (_flags & StaticEditorFlags.ReflectionProbeStatic) != 0;
            string _hint = _motion ? "MotionCandidate" : _signals.Count > 0 ? "Review" : _gi || _capture ? "StaticCandidate" : "Unknown";
            bool _reviewBake = (_gi || _capture) && (_motion || _signals.Count > 0);
            bool _enabled = subject.gameObject.activeInHierarchy;
            string _settings = "";
            if (subject is Renderer _renderer)
            {
                _enabled &= _renderer.enabled && !_renderer.forceRenderingOff;
                bool _emissionKeyword = Array.Exists(_renderer.sharedMaterials, material => material && material.IsKeywordEnabled("_EMISSION"));
                _settings = $"cast={_renderer.shadowCastingMode} receiveShadows={_renderer.receiveShadows} map={_renderer.lightmapIndex} probes={_renderer.lightProbeUsage} reflections={_renderer.reflectionProbeUsage} emissionKeyword={_emissionKeyword}";
                if (_renderer is MeshRenderer _mesh) _settings += $" receiveGI={_mesh.receiveGI}";
            }
            if (subject is Behaviour _behaviour) _enabled &= _behaviour.enabled;
            if (subject is Light _light) _settings = $"mode={_light.lightmapBakeType} shadows={_light.shadows} mask={_light.cullingMask} range={_light.range} intensity={_light.intensity}";
            if (subject is ReflectionProbe _probe)
            {
                bool _blocked = _probe.mode == ReflectionProbeMode.Realtime && !QualitySettings.realtimeReflectionProbes;
                _settings = $"mode={_probe.mode} refresh={_probe.refreshMode} mask={_probe.cullingMask} resolution={_probe.resolution} qualityBlocksRealtime={_blocked}";
            }
            Debug.Log($"[LightingSubject] path={string.Join("/", _path)} kind={subject.GetType().Name} active={_enabled} hint={_hint} drivers=[{string.Join(",", _signals)}] contributeGI={_gi} captureStatic={_capture} reviewBake={_reviewBake} {_settings}");
        }

        private static void InspectCamera(Camera camera, UniversalRenderPipelineAsset pipeline)
        {
            UniversalAdditionalCameraData _data = camera.GetComponent<UniversalAdditionalCameraData>();
            int _index = -1;
            if (_data)
            {
                using SerializedObject _camera = new SerializedObject(_data);
                _index = _camera.FindProperty("m_RendererIndex").intValue;
            }
            using SerializedObject _asset = new SerializedObject(pipeline);
            int _defaultIndex = _asset.FindProperty("m_DefaultRendererIndex").intValue;
            int _slot = _index == -1 ? _defaultIndex : _index;
            ReadOnlySpan<ScriptableRendererData> _renderers = pipeline.rendererDataList;
            if (_slot < 0 || _slot >= _renderers.Length || !_renderers[_slot])
            {
                Debug.LogWarning($"[Lighting] camera={camera.name} invalid slot={_slot}, checking default={_defaultIndex}");
                _slot = _defaultIndex;
            }
            if (_slot < 0 || _slot >= _renderers.Length || !_renderers[_slot]) throw new InvalidOperationException("Missing default renderer");
            ScriptableRendererData _renderer = _renderers[_slot];
            string _path = _renderer is UniversalRendererData _universal ? _universal.renderingMode.ToString() : _renderer.GetType().Name;
            Debug.Log($"[Lighting] camera={camera.name} active={camera.isActiveAndEnabled} ortho={camera.orthographic} stack={_data?.renderType} requestedSlot={_index} selectedSlot={_slot} renderer={AssetDatabase.GetAssetPath(_renderer)} requestedPath={_path} post={_data?.renderPostProcessing}");
            foreach (ScriptableRendererFeature _feature in _renderer.rendererFeatures)
            {
                if (!_feature) Debug.LogWarning("[Lighting] missing Renderer Feature");
                else Debug.Log($"[Lighting] feature={_feature.GetType().Name} active={_feature.isActive}");
            }
            LayerMask _mask = _data ? _data.volumeLayerMask : (LayerMask)1;
            Transform _trigger = _data && _data.volumeTrigger ? _data.volumeTrigger : camera.transform;
            Debug.Log($"[Lighting] trigger={_trigger.name} mask={_mask.value} position={_trigger.position}");
            VolumeManager _manager = VolumeManager.instance;
            if (!_manager.isInitialized || GraphicsSettings.currentRenderPipeline != pipeline || !(RenderPipelineManager.currentPipeline is UniversalRenderPipeline))
            {
                Debug.Log("[Lighting] Volume stack unavailable before URP initialization. Inspect after rendering the camera.");
                return;
            }
            Debug.Log($"[Lighting] globalDefault={AssetDatabase.GetAssetPath(_manager.globalDefaultProfile)} qualityDefault={AssetDatabase.GetAssetPath(_manager.qualityDefaultProfile)}");
            VolumeStack _stack = _manager.CreateStack();
            try
            {
                _manager.Update(_stack, _trigger, _mask);
                ScreenSpaceReflectionVolumeSettings _ssr = _stack.GetComponent<ScreenSpaceReflectionVolumeSettings>();
                if (_ssr != null)
                {
                    bool _linear = _ssr.marchingMethod.value == ScreenSpaceReflectionVolumeSettings.MarchingMethod.Linear;
                    string _length = _linear ? _ssr.maxRayLength.value.ToString() : "n/a (hierarchical)";
                    string _fade = _linear ? _ssr.rayLengthFade.value.ToString() : "n/a";
                    Debug.Log($"[Lighting] sampledSSR={_ssr.mode.value} method={_ssr.marchingMethod.value} length={_length} strength={_ssr.reflectionStrength.value} rayLengthFade={_fade} steps={_ssr.maxRaySteps.value} smoothness={_ssr.minimumSmoothness.value} edgeFade={_ssr.screenEdgeFadeDistance.value} compute={SystemInfo.supportsComputeShaders}");
                }
                ScreenSpaceAmbientOcclusionVolumeOverride _ao = _stack.GetComponent<ScreenSpaceAmbientOcclusionVolumeOverride>();
                if (_ao != null) Debug.Log($"[Lighting] sampledAO={_ao.mode} intensity={_ao.intensity} radius={_ao.radius} falloff={_ao.falloffDistance} direct={_ao.directLightingStrength}");
                SurfaceCacheGIVolumeOverride _gi = _stack.GetComponent<SurfaceCacheGIVolumeOverride>();
                if (_gi != null) Debug.Log($"[Lighting] sampledSurfaceCache={_gi.enabled.value} size={_gi.volumeSize.value} intensity={_gi.intensity.value}");
            }
            finally
            {
                _manager.DestroyStack(_stack);
            }
        }
    }
}
