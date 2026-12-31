using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;
using UnityEngine.UIElements;
using Object = UnityEngine.Object;

namespace Qin.UnitySamples.StarCatch.Editor
{
    public static class BuildStarCatch
    {
        private const string ScenePath = "Assets/Scenes/StarCatch.unity";
        private const string DataFolder = "Assets/SOFiles/";
        private const string PrefabFolder = "Assets/Prefabs/StarCatch/";

        [MenuItem("Tools/Star Catch/Build Scene")]
        public static void Build()
        {
            EnsureFolder("Assets/Scenes");
            EnsureFolder("Assets/SOFiles");
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            SOStarCatchConfig config = CreateConfig();
            SOStarCatchRunData run = CreateRunData(config);
            SOStarCatchSave save = LoadOrCreate<SOStarCatchSave>(DataFolder + "SOStarCatchSave.asset");
            FallingItemController item = CreateItemPrefab();
            CreateCamera();
            Collider2D basket = CreateBasket(config, run);
            Collider2D floor = CreateFloor();
            CreateManagers(config, run, save);
            CreateSceneController(item, basket, floor);
            CreateHud(run);

            if (run == null || save == null || item == null) throw new InvalidOperationException("A data asset or the item prefab was unloaded before binding.");
            if (!EditorSceneManager.SaveScene(scene, ScenePath)) throw new InvalidOperationException("Saving the Star Catch scene failed.");
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            AssetDatabase.SaveAssets();
        }

        private static SOStarCatchRunData CreateRunData(SOStarCatchConfig config)
        {
            SOStarCatchRunData run = LoadOrCreate<SOStarCatchRunData>(DataFolder + "SOStarCatchRunData.asset");
            SerializedObject binding = new SerializedObject(run);
            binding.FindProperty("_config").objectReferenceValue = config;
            binding.ApplyModifiedPropertiesWithoutUndo();
            return run;
        }

        private static SOStarCatchConfig CreateConfig()
        {
            SOStarCatchConfig config = LoadOrCreate<SOStarCatchConfig>(DataFolder + "SOStarCatchConfig.asset");
            SerializedObject binding = new SerializedObject(config);
            SerializedProperty items = binding.FindProperty("_items");
            items.arraySize = 2;
            SetItem(items.GetArrayElementAtIndex(0), FallingKind.Star, 10, 0, 1, 3.5f, 3f, new Color(1f, 0.84f, 0.25f));
            SetItem(items.GetArrayElementAtIndex(1), FallingKind.Bomb, 0, 1, 0, 4.5f, 1f, new Color(0.9f, 0.25f, 0.2f));
            binding.ApplyModifiedPropertiesWithoutUndo();
            return config;
        }

        private static void SetItem(SerializedProperty row, FallingKind kind, int catchScore, int catchDamage, int missDamage, float fallSpeed, float spawnWeight, Color color)
        {
            row.FindPropertyRelative("_kind").intValue = (int)kind;
            row.FindPropertyRelative("_catchScore").intValue = catchScore;
            row.FindPropertyRelative("_catchDamage").intValue = catchDamage;
            row.FindPropertyRelative("_missDamage").intValue = missDamage;
            row.FindPropertyRelative("_fallSpeed").floatValue = fallSpeed;
            row.FindPropertyRelative("_spawnWeight").floatValue = spawnWeight;
            row.FindPropertyRelative("_color").colorValue = color;
        }

        private static FallingItemController CreateItemPrefab()
        {
            GameObject root = new GameObject("FallingItem");
            root.SetActive(false);
            Rigidbody2D body = root.AddComponent<Rigidbody2D>();
            body.bodyType = RigidbodyType2D.Kinematic;
            CircleCollider2D shape = root.AddComponent<CircleCollider2D>();
            shape.radius = 0.3f;
            shape.isTrigger = true;
            GameObject visual = Visual("Body", root.transform, PrimitiveType.Sphere, Vector3.zero, Vector3.one * 0.6f);
            GameObject warning = Visual("Warning", root.transform, PrimitiveType.Cube, new Vector3(0f, 0.5f, 0f), new Vector3(0.5f, 0.08f, 0.08f));
            warning.SetActive(false);

            SerializedObject binding = new SerializedObject(root.AddComponent<FallingItemController>());
            binding.FindProperty("_body").objectReferenceValue = visual.GetComponent<Renderer>();
            binding.FindProperty("_warning").objectReferenceValue = warning;
            binding.ApplyModifiedPropertiesWithoutUndo();

            GameObject prefab = PrefabUtility.SaveAsPrefabAsset(root, PrefabFolder + "FallingItem/FallingItem.prefab");
            Object.DestroyImmediate(root);
            return prefab.GetComponent<FallingItemController>();
        }

        private static Collider2D CreateBasket(SOStarCatchConfig config, SOStarCatchRunData run)
        {
            GameObject root = new GameObject("Basket");
            root.transform.position = new Vector3(0f, -3.5f, 0f);
            root.AddComponent<Rigidbody2D>().bodyType = RigidbodyType2D.Kinematic;
            BoxCollider2D shape = root.AddComponent<BoxCollider2D>();
            shape.size = new Vector2(1.6f, 0.4f);
            shape.isTrigger = true;
            Visual("Body", root.transform, PrimitiveType.Cube, Vector3.zero, new Vector3(1.6f, 0.4f, 0.6f));

            SerializedObject binding = new SerializedObject(root.AddComponent<BasketController>());
            binding.FindProperty("_move").objectReferenceValue = MoveAction();
            binding.FindProperty("_config").objectReferenceValue = config;
            binding.FindProperty("_run").objectReferenceValue = run;
            binding.ApplyModifiedPropertiesWithoutUndo();
            PrefabUtility.SaveAsPrefabAssetAndConnect(root, PrefabFolder + "Basket/Basket.prefab", InteractionMode.AutomatedAction);
            return shape;
        }

        private static InputActionReference MoveAction()
        {
            foreach (Object asset in AssetDatabase.LoadAllAssetsAtPath("Assets/Settings/StarCatchInput.inputactions"))
            {
                if (asset is InputActionReference reference && reference.action.name == "Move") return reference;
            }
            throw new InvalidOperationException("The input asset has no Move action.");
        }

        private static Collider2D CreateFloor()
        {
            GameObject floor = new GameObject("Floor");
            floor.transform.position = new Vector3(0f, -5f, 0f);
            BoxCollider2D shape = floor.AddComponent<BoxCollider2D>();
            shape.size = new Vector2(24f, 1f);
            shape.isTrigger = true;
            return shape;
        }

        private static void CreateManagers(SOStarCatchConfig config, SOStarCatchRunData run, SOStarCatchSave save)
        {
            SerializedObject session = new SerializedObject(new GameObject("StarCatchManager").AddComponent<StarCatchManager>());
            session.FindProperty("_run").objectReferenceValue = run;
            session.FindProperty("_save").objectReferenceValue = save;
            session.ApplyModifiedPropertiesWithoutUndo();

            SerializedObject items = new SerializedObject(new GameObject("FallingItemManager").AddComponent<FallingItemManager>());
            items.FindProperty("_config").objectReferenceValue = config;
            items.FindProperty("_run").objectReferenceValue = run;
            items.ApplyModifiedPropertiesWithoutUndo();
        }

        private static void CreateSceneController(FallingItemController item, Collider2D basket, Collider2D floor)
        {
            SerializedObject binding = new SerializedObject(new GameObject("StarCatchScene").AddComponent<StarCatchSceneController>());
            binding.FindProperty("_itemPrefab").objectReferenceValue = item;
            binding.FindProperty("_basket").objectReferenceValue = basket;
            binding.FindProperty("_floor").objectReferenceValue = floor;
            binding.ApplyModifiedPropertiesWithoutUndo();
        }

        private static void CreateHud(SOStarCatchRunData run)
        {
            string folder = PrefabFolder + "Hud/";
            PanelSettings panel = AssetDatabase.LoadAssetAtPath<PanelSettings>(folder + "StarCatchPanel.asset");
            if (panel == null)
            {
                panel = ScriptableObject.CreateInstance<PanelSettings>();
                AssetDatabase.CreateAsset(panel, folder + "StarCatchPanel.asset");
            }
            panel.scaleMode = PanelScaleMode.ScaleWithScreenSize;
            panel.referenceResolution = new Vector2Int(1920, 1080);
            panel.screenMatchMode = PanelScreenMatchMode.Expand;
            panel.themeStyleSheet = AssetDatabase.LoadAssetAtPath<ThemeStyleSheet>(folder + "StarCatchTheme.tss");
            EditorUtility.SetDirty(panel);

            GameObject hud = new GameObject("StarCatchHud");
            UIDocument document = hud.AddComponent<UIDocument>();
            document.panelSettings = panel;
            document.visualTreeAsset = AssetDatabase.LoadAssetAtPath<VisualTreeAsset>(folder + "StarCatchHud.uxml");
            SerializedObject binding = new SerializedObject(hud.AddComponent<StarCatchHudController>());
            binding.FindProperty("_document").objectReferenceValue = document;
            binding.FindProperty("_run").objectReferenceValue = run;
            binding.ApplyModifiedPropertiesWithoutUndo();
        }

        private static void CreateCamera()
        {
            GameObject view = new GameObject("Main Camera");
            view.tag = "MainCamera";
            view.transform.position = new Vector3(0f, 0f, -10f);
            Camera camera = view.AddComponent<Camera>();
            camera.orthographic = true;
            camera.orthographicSize = 5.5f;
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = new Color(0.04f, 0.07f, 0.1f);
            Light light = new GameObject("Directional Light").AddComponent<Light>();
            light.type = LightType.Directional;
            light.transform.rotation = Quaternion.Euler(40f, -30f, 0f);
        }

        private static GameObject Visual(string name, Transform parent, PrimitiveType shape, Vector3 position, Vector3 scale)
        {
            GameObject visual = GameObject.CreatePrimitive(shape);
            visual.name = name;
            Object.DestroyImmediate(visual.GetComponent<Collider>());
            visual.transform.SetParent(parent, false);
            visual.transform.localPosition = position;
            visual.transform.localScale = scale;
            return visual;
        }

        private static T LoadOrCreate<T>(string path) where T : ScriptableObject
        {
            T asset = AssetDatabase.LoadAssetAtPath<T>(path);
            if (asset != null) return asset;
            asset = ScriptableObject.CreateInstance<T>();
            AssetDatabase.CreateAsset(asset, path);
            return asset;
        }

        private static void EnsureFolder(string path)
        {
            if (AssetDatabase.IsValidFolder(path)) return;
            AssetDatabase.CreateFolder("Assets", path.Substring("Assets/".Length));
        }
    }
}
