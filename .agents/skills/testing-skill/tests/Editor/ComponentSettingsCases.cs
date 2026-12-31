using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEditor.Compilation;
using UnityEngine;
using Object = UnityEngine.Object;

namespace Qin.UnitySamples.Tests
{
    public sealed class ComponentSettingsCases
    {
        private static readonly string Root = Directory.GetParent(Application.dataPath).Parent.FullName;
        private static readonly HashSet<string> Players = new HashSet<string>(CompilationPipeline.GetAssemblies(AssembliesType.Player).Select(a => a.name));

        private static readonly HashSet<string> NativeBases = new HashSet<string>
        {
            "AnchoredJoint2D", "AudioBehaviour", "Behaviour", "Collider", "Collider2D", "Effector2D",
            "GridLayout", "Joint", "Joint2D", "PhysicsUpdateBehaviour2D", "Renderer"
        };

        private static string Classify(Type type)
        {
            string assembly = type.Assembly.GetName().Name;
            if (!assembly.StartsWith("UnityEngine.") && assembly != "UnityEngine" && !Players.Contains(assembly)) return "editor";
            if (type.IsAbstract) return "abstract";
            if (type.ContainsGenericParameters) return "open generic";
            if (type == typeof(MonoBehaviour)) return "base class";
            if (type.Namespace == "UnityEngine" && NativeBases.Contains(type.Name)) return "native base";
            if (assembly == "UnityEngine.TestRunner" || assembly == "Unity.PerformanceTesting" || type.IsNestedPrivate) return "infrastructure";
            return "candidate";
        }

        private static Component Mount(Type type, GameObject parent)
        {
            bool ui = type == typeof(RectTransform) || type.Namespace == "UnityEngine.UI" || type.Namespace == "TMPro";
            GameObject child = ui ? new GameObject("Subject", typeof(RectTransform)) : new GameObject("Subject");
            child.SetActive(false);
            if (type.FullName == "UnityEngine.XR.ARFoundation.ARMeshManager")
                parent.AddComponent(TypeCache.GetTypesDerivedFrom<MonoBehaviour>().Single(t => t.FullName == "Unity.XR.CoreUtils.XROrigin"));
            child.transform.SetParent(parent.transform, false);
            if (type == typeof(ParticleSystemRenderer)) child.AddComponent<ParticleSystem>();
            if (type.Name == "VFXRenderer") child.AddComponent<UnityEngine.VFX.VisualEffect>();
            if (type.Namespace == "UnityEngine" && type.Name.StartsWith("Audio") && type.Name.EndsWith("Filter")) child.AddComponent<AudioSource>();
            if (type.Name == "VFXVisibilityEventBinder") child.AddComponent<MeshRenderer>();
            if (type.Name == "VFXMouseEventBinder" || type.Name == "VFXTriggerEventBinder" || type.Name == "VFXRigidBodyCollisionEventBinder") child.AddComponent<BoxCollider>();
            if (type.FullName == "UnityEngine.VFX.Utility.VFXHierarchyAttributeMapBinder")
            {
                // This package validates once before the required hierarchy reference can be assigned.
                UnityEngine.TestTools.LogAssert.Expect(LogType.Error, "Texture must have width greater than 0.");
                UnityEngine.TestTools.LogAssert.Expect(LogType.Exception, new System.Text.RegularExpressions.Regex("UnityException: Failed to create texture because of invalid parameters"));
                Component binder = child.AddComponent(type);
                using SerializedObject data = new SerializedObject(binder);
                data.FindProperty("HierarchyRoot").objectReferenceValue = parent.transform;
                data.ApplyModifiedPropertiesWithoutUndo();
                return binder;
            }
            Component existing = child.GetComponent(type);
            if (existing != null) return existing;
            if (type.Namespace != "UnityEngine.Rendering.HighDefinition" || !type.Name.StartsWith("Water")) return child.AddComponent(type);

            UnityEngine.Rendering.RenderPipelineAsset original = UnityEngine.Rendering.GraphicsSettings.defaultRenderPipeline;
            Type hdrp = type.Assembly.GetType("UnityEngine.Rendering.HighDefinition.HDRenderPipelineAsset");
            UnityEngine.Rendering.RenderPipelineAsset pipeline = (UnityEngine.Rendering.RenderPipelineAsset)ScriptableObject.CreateInstance(hdrp);
            try
            {
                UnityEngine.Rendering.GraphicsSettings.defaultRenderPipeline = pipeline;
                return child.AddComponent(type);
            }
            finally
            {
                UnityEngine.Rendering.GraphicsSettings.defaultRenderPipeline = original;
                Object.DestroyImmediate(pipeline);
            }
        }

        private static readonly string[] Priority =
        {
            "field of view", "m_LocalPosition", "m_AnchoredPosition", "m_ApplyRootMotion", "m_PlayAutomatically",
            "Loop", "looping", "m_Intensity", "m_Interactable", "m_RaycastTarget", "m_IsOn", "m_UseGravity",
            "m_IsTrigger", "m_Radius", "m_PlayOnAwake", "m_Speed", "m_Weight", "m_Alpha", "m_Volume", "m_ReceiveShadows",
            "m_ScaleFactor", "m_Horizontal", "m_AllowSwitchOff", "m_SortingOrder", "m_Mass", "m_Damping", "m_IgnoreLayout",
            "m_IgnoreReversedGraphics", "m_Softness", "m_Spacing", "m_UseMotor", "m_UseLimits", "m_CollisionDetection",
            "m_DragThreshold", "m_Color", "m_Value", "m_Size", "m_Height", "m_GravityScale", "m_Width"
        };

        private static int Rank(SerializedProperty property)
        {
            string path = property.propertyPath;
            if (path == "m_Enabled") return 500;
            if (path == "m_AnchoredPosition" && property.serializedObject.targetObject is RectTransform) return 0;
            if (path == "m_LocalPosition" && property.serializedObject.targetObject is RectTransform) return 40;
            if (path == "m_TreeData") return 0;
            if (path == "_marker" || path == "_animator" || path == "_pulse" || path == "m_Mesh") return 5;
            if (path == "m_Script" || path.IndexOf("version", StringComparison.OrdinalIgnoreCase) >= 0) return int.MaxValue;
            int rank = Array.IndexOf(Priority, path);
            int depth = property.depth * 20;
            switch (property.propertyType)
            {
                case SerializedPropertyType.Boolean: return rank >= 0 ? rank : 60 + depth;
                case SerializedPropertyType.Float: return rank >= 0 ? rank : 70 + depth;
                case SerializedPropertyType.Color: return rank >= 0 ? rank : 75 + depth;
                case SerializedPropertyType.Vector2:
                case SerializedPropertyType.Vector3:
                case SerializedPropertyType.Vector4:
                case SerializedPropertyType.Vector2Int: return rank >= 0 ? rank : 80 + depth;
                case SerializedPropertyType.Integer: return rank >= 0 ? rank : 120 + depth;
                default: return int.MaxValue;
            }
        }

        private static string ReadValue(SerializedProperty field)
        {
            switch (field.propertyType)
            {
                case SerializedPropertyType.Boolean: return field.boolValue ? "true" : "false";
                case SerializedPropertyType.Float: return field.floatValue.ToString("G7", System.Globalization.CultureInfo.InvariantCulture);
                case SerializedPropertyType.Integer: return field.intValue.ToString();
                case SerializedPropertyType.Color: return field.colorValue.ToString("F3");
                case SerializedPropertyType.Vector2: return field.vector2Value.ToString("F3");
                case SerializedPropertyType.Vector3: return field.vector3Value.ToString("F3");
                case SerializedPropertyType.Vector4: return field.vector4Value.ToString("F3");
                case SerializedPropertyType.Vector2Int: return field.vector2IntValue.ToString();
                case SerializedPropertyType.ObjectReference:
                    if (field.objectReferenceValue == null) return "none";
                    if (field.objectReferenceValue is Component bound)
                    {
                        Component target = (Component)field.serializedObject.targetObject;
                        return bound.GetType().Name + (bound.transform == target.transform.root ? "@root" : "@other");
                    }
                    return field.objectReferenceValue.GetType().Name + "@" + field.objectReferenceValue.name;
                default: throw new ArgumentException(field.propertyPath);
            }
        }

        private static void Change(SerializedProperty field, GameObject root, string path)
        {
            switch (field.propertyType)
            {
                case SerializedPropertyType.Boolean: field.boolValue = !field.boolValue; break;
                case SerializedPropertyType.Float:
                    float before = field.floatValue;
                    if (field.propertyPath == "m_DryLevel") field.floatValue = -300f;
                    else if (field.propertyPath == "m_LowpassResonanceQ") field.floatValue = 2f;
                    else if (field.propertyPath == "field of view") field.floatValue = 52f;
                    else field.floatValue = before > 2 ? before * 0.75f : before == 0.5f ? 0.75f : 0.5f;
                    break;
                case SerializedPropertyType.Integer: field.intValue = field.intValue == 1 ? 2 : 1; break;
                case SerializedPropertyType.Color: field.colorValue = new Color(0.25f, 0.5f, 0.75f, 1f); break;
                case SerializedPropertyType.Vector2: field.vector2Value = new Vector2(0.25f, 0.5f); break;
                case SerializedPropertyType.Vector3: field.vector3Value = new Vector3(0.25f, 0.5f, 0.75f); break;
                case SerializedPropertyType.Vector4: field.vector4Value = new Vector4(1f, 2f, 3f, 4f); break;
                case SerializedPropertyType.Vector2Int: field.vector2IntValue = new Vector2Int(2, 3); break;
                case SerializedPropertyType.ObjectReference:
                    switch (field.propertyPath)
                    {
                        case "_marker": field.objectReferenceValue = root.transform; break;
                        case "_animator": field.objectReferenceValue = root.GetComponent<Animator>(); break;
                        case "_pulse": field.objectReferenceValue = root.GetComponent<ChargePulseController>(); break;
                        case "m_TreeData":
                            Type treeData = TypeCache.GetTypesDerivedFrom<ScriptableObject>().First(t => t.Name == "TreeData");
                            ScriptableObject tree = ScriptableObject.CreateInstance(treeData);
                            AssetDatabase.CreateAsset(tree, Path.ChangeExtension(path, ".asset"));
                            field.objectReferenceValue = tree;
                            break;
                        case "m_Mesh": field.objectReferenceValue = Resources.GetBuiltinResource<Mesh>("Cube.fbx"); break;
                        default: throw new ArgumentException(field.propertyPath);
                    }
                    break;
                default: throw new ArgumentException(field.propertyPath);
            }
        }

        private static string Structure(GameObject root)
        {
            return string.Join("|", root.GetComponentsInChildren<Component>(true).Select(c => c == null ? "MISSING" : c.GetType().FullName));
        }

        private static string Choose(Component component)
        {
            using SerializedObject owner = new SerializedObject(component);
            SerializedProperty field = owner.GetIterator();
            int best = int.MaxValue;
            string choice = "";
            bool enter = true;
            while (field.NextVisible(enter))
            {
                enter = field.propertyType == SerializedPropertyType.Generic && !field.isArray && field.depth < 2;
                int score = Rank(field);
                if (field.editable && score < best)
                {
                    choice = field.propertyPath;
                    best = score;
                }
            }
            if (choice.Length == 0 && owner.FindProperty("m_Enabled") != null) choice = "m_Enabled";
            return choice;
        }

        private static string Exercise(Type type, string path, Dictionary<string, string> selected)
        {
            GameObject root = new GameObject("Fixture");
            root.SetActive(false);
            try
            {
                if (type == typeof(ChargePulseController)) root.AddComponent<Animator>();
                if (type == typeof(ChargePulseHudController)) root.AddComponent<ChargePulseController>();
                Component target = Mount(type, root);
                if (target == null) return "not attachable";
                if (target is AudioReverbFilter reverb) reverb.reverbPreset = AudioReverbPreset.User;
                if (PrefabUtility.SaveAsPrefabAsset(root, path) == null) return "initial save failed";
            }
            finally
            {
                Object.DestroyImmediate(root);
            }

            string setting;
            string before;
            string expected;
            string original;
            string label;
            string fieldType;
            GameObject editing = PrefabUtility.LoadPrefabContents(path);
            try
            {
                Component target = editing.transform.Find("Subject").GetComponent(type);
                if (target == null) return "not serialized";
                original = Structure(editing);
                setting = Choose(target);
                if (setting.Length == 0) return "no field";
                if (selected != null)
                {
                    if (!selected.TryGetValue(type.FullName, out string choice) || choice != setting)
                        return "plan mismatch\t" + setting;
                    setting = choice;
                }
                using SerializedObject owner = new SerializedObject(target);
                SerializedProperty field = owner.FindProperty(setting);
                fieldType = field.propertyType.ToString();
                label = field.displayName;
                before = ReadValue(field);
                Change(field, editing, path);
                expected = ReadValue(field);
                if (expected.EndsWith("@other")) return "bad target";
                if (expected == before) return $"unchanged\t{setting}\t{before}\t{expected}";
                if (!owner.ApplyModifiedPropertiesWithoutUndo()) return $"rejected\t{setting}\t{before}\t{expected}";
                if (PrefabUtility.SaveAsPrefabAsset(editing, path) == null) return "second save failed";
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(editing);
            }
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceSynchronousImport | ImportAssetOptions.ForceUpdate);
            GameObject saved = AssetDatabase.LoadAssetAtPath<GameObject>(path);
            GameObject instance = Object.Instantiate(saved);
            try
            {
                Component target = instance.transform.Find("Subject").GetComponent(type);
                using SerializedObject owner = new SerializedObject(target);
                string actual = ReadValue(owner.FindProperty(setting));
                string outcome = before != actual && actual == expected ? "pass" : "mismatch";
                if (Structure(instance) != original || original.Contains("MISSING")) outcome = "component change";
                return $"{outcome}\t{setting}\t{before}\t{expected}\t{actual}\t{label}\t{fieldType}";
            }
            finally
            {
                Object.DestroyImmediate(instance);
            }
        }

        [Test]
        public void ExtraControllerChangesTheComponentSignature()
        {
            GameObject panel = new GameObject("Panel");
            panel.SetActive(false);
            try
            {
                CanvasGroup group = panel.AddComponent<CanvasGroup>();
                string original = Structure(panel);
                group.alpha = 0.5f;
                Assert.That(Structure(panel), Is.EqualTo(original));
                panel.AddComponent<ReviewScreenController>();
                Assert.That(Structure(panel), Is.Not.EqualTo(original));
            }
            finally
            {
                Object.DestroyImmediate(panel);
            }
        }

        [UnityEngine.TestTools.UnityTest]
        public System.Collections.IEnumerator ToggleAndSliderDriveExistingComponents()
        {
            yield return new UnityEngine.TestTools.EnterPlayMode();
            using EditorCaseAssets assets = new EditorCaseAssets();
            GameObject root = new GameObject("Settings", typeof(RectTransform));
            GameObject info = new GameObject("Info", typeof(RectTransform), typeof(CanvasGroup));
            GameObject check = new GameObject("Show", typeof(RectTransform), typeof(UnityEngine.UI.Image), typeof(UnityEngine.UI.Toggle));
            GameObject level = new GameObject("Opacity", typeof(RectTransform), typeof(UnityEngine.UI.Slider));
            GameObject canvas = new GameObject("UI", typeof(RectTransform), typeof(Canvas), typeof(UnityEngine.UI.GraphicRaycaster));
            GameObject input = new GameObject("Input", typeof(UnityEngine.EventSystems.EventSystem));
            try
            {
                info.transform.SetParent(root.transform, false);
                check.transform.SetParent(root.transform, false);
                level.transform.SetParent(root.transform, false);
                UnityEngine.UI.Toggle toggle = check.GetComponent<UnityEngine.UI.Toggle>();
                UnityEngine.UI.Slider slider = level.GetComponent<UnityEngine.UI.Slider>();
                toggle.isOn = true;
                UnityEditor.Events.UnityEventTools.AddPersistentListener(toggle.onValueChanged, info.SetActive);
                System.Reflection.MethodInfo setter = typeof(CanvasGroup).GetProperty("alpha").SetMethod;
                UnityEngine.Events.UnityAction<float> setAlpha = (UnityEngine.Events.UnityAction<float>)Delegate.CreateDelegate(typeof(UnityEngine.Events.UnityAction<float>), info.GetComponent<CanvasGroup>(), setter);
                UnityEditor.Events.UnityEventTools.AddPersistentListener(slider.onValueChanged, setAlpha);
                string path = $"{assets.Folder}/Settings.prefab";
                Assert.That(PrefabUtility.SaveAsPrefabAsset(root, path), Is.Not.Null);
                Object.Destroy(root);
                yield return null;
                AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceSynchronousImport | ImportAssetOptions.ForceUpdate);
                root = Object.Instantiate(AssetDatabase.LoadAssetAtPath<GameObject>(path), canvas.transform, false);
                info = root.transform.Find("Info").gameObject;
                toggle = root.GetComponentInChildren<UnityEngine.UI.Toggle>();
                slider = root.GetComponentInChildren<UnityEngine.UI.Slider>();
                Assert.That(toggle.onValueChanged.GetPersistentEventCount(), Is.EqualTo(1));
                Assert.That(slider.onValueChanged.GetPersistentEventCount(), Is.EqualTo(1));
                yield return null;
                UnityEngine.EventSystems.EventSystem events = input.GetComponent<UnityEngine.EventSystems.EventSystem>();
                RectTransform hit = (RectTransform)toggle.transform;
                CanvasPointer.ClickCenter(events, hit);
                Assert.That(info.activeSelf, Is.False);
                CanvasPointer.ClickCenter(events, hit);
                Assert.That(info.activeSelf, Is.True);
                CanvasGroup group = info.GetComponent<CanvasGroup>();
                slider.value = 0.25f;
                Assert.That(group.alpha, Is.EqualTo(0.25f));
                root.SetActive(false);
                root.SetActive(true);
                slider.value = 0.75f;
                Assert.That(group.alpha, Is.EqualTo(0.75f));
            }
            finally
            {
                if (root != null) Object.Destroy(root);
                Object.Destroy(input);
                Object.Destroy(canvas);
            }
            yield return new UnityEngine.TestTools.ExitPlayMode();
        }

        [Test]
        public void RoundTrip()
        {
            Assert.That(File.Exists(Path.Combine(Root, "unity-task.json")), Is.True, "Run in an isolated project directly under a tagged workspace.");
            string choices = Path.Combine(Root, "choices.tsv");
            Dictionary<string, string> selected = File.Exists(choices)
                ? File.ReadLines(choices).Select(line => line.Split('\t')).ToDictionary(parts => parts[0], parts => parts[1])
                : null;
            Dictionary<string, byte[]> scripts = Directory.GetFiles(Application.dataPath, "*.cs", SearchOption.AllDirectories).ToDictionary(name => name, File.ReadAllBytes);
            List<string> failures = new List<string>();
            int passed = 0;
            using EditorCaseAssets assets = new EditorCaseAssets();
            using StreamWriter report = new StreamWriter(Path.Combine(Root, "round.tsv")) { AutoFlush = true };
            report.WriteLine("type\tassembly\tstatus\tproperty\tbefore\texpected\tactual\tlabel\tkind");
            int id = 0;
            foreach (Type type in TypeCache.GetTypesDerivedFrom<Component>().OrderBy(t => t.FullName, StringComparer.Ordinal))
            {
                string status = Classify(type);
                if (status == "candidate")
                {
                    Debug.Log("Probe " + type.FullName);
                    try
                    {
                        status = Exercise(type, $"{assets.Folder}/T{++id}.prefab", selected);
                    }
                    catch (Exception error)
                    {
                        status = error.GetType().Name + "\t" + error.Message.Replace('\n', ' ').Replace('\t', ' ');
                    }
                    if (status.StartsWith("pass\t")) passed++;
                    else if (status != "not serialized" || (selected != null && selected.ContainsKey(type.FullName))) failures.Add(type.FullName + " " + status);
                }
                report.WriteLine($"{type.FullName}\t{type.Assembly.GetName().Name}\t{status}");
            }
            CollectionAssert.AreEquivalent(scripts.Keys, Directory.GetFiles(Application.dataPath, "*.cs", SearchOption.AllDirectories));
            foreach (KeyValuePair<string, byte[]> source in scripts)
                CollectionAssert.AreEqual(source.Value, File.ReadAllBytes(source.Key), source.Key);
            Assert.That(failures, Is.Empty, string.Join("\n", failures));
            Assert.That(passed, Is.GreaterThan(0));
            if (selected != null) Assert.That(passed, Is.EqualTo(selected.Count));
        }
    }
}
