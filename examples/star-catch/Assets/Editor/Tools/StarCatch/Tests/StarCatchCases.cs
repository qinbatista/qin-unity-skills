using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using Unity.Collections;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.TestTools;
using UnityEngine.UIElements;
using Object = UnityEngine.Object;

namespace Qin.UnitySamples.StarCatch.Editor
{
    public sealed class StarCatchCases
    {
        private const string SaveRootVariable = "AI_MANAGER_PERSISTENCE_ROOT";

        [UnityTest]
        public IEnumerator ARunScoresCatchesCountsMissesAndEndsAtZeroLives()
        {
            Open();
            yield return new EnterPlayMode();
            yield return null;
            SOStarCatchConfig config = Data<SOStarCatchConfig>();
            SOStarCatchRunData run = Data<SOStarCatchRunData>();
            SOStarCatchSave save = Data<SOStarCatchSave>();
            FallingItemManager items = FallingItemManager.Instance;
            VisualElement root = Object.FindAnyObjectByType<UIDocument>().rootVisualElement;
            float basket = Object.FindAnyObjectByType<BasketController>().transform.position.x;

            Assert.That(run.Stage, Is.EqualTo(GameStage.Ready));
            Assert.That(items.GetComponentsInChildren<FallingItemController>(true), Has.Length.EqualTo(config.PoolSize));
            Assert.That(Falling(items), Is.Zero);
            Assert.That(root.Q("panel").style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(root.Q<Label>("lives").text, Is.EqualTo("3"));
            Assert.That(root.Q<Label>("title").text, Is.EqualTo("Star Catch"));

            Press(root.Q<Button>("start"));
            items.StopAllCoroutines();
            Assert.That(run.Stage, Is.EqualTo(GameStage.Playing));
            Assert.That(root.Q("panel").style.display.value, Is.EqualTo(DisplayStyle.None));

            items.Launch(FallingKind.None, basket);
            Assert.That(Falling(items), Is.Zero, "A kind without a config row never launches.");
            items.Launch(FallingKind.Star, basket);
            Assert.That(Falling(items), Is.EqualTo(1));
            yield return Await(() => run.Score == 10, "A caught star scores.");
            Assert.That(run.Lives, Is.EqualTo(3));
            Assert.That(Falling(items), Is.Zero);
            Assert.That(root.Q<Label>("score").text, Is.EqualTo("10"));

            items.Launch(FallingKind.Bomb, basket);
            yield return Await(() => run.Lives == 2, "A caught bomb costs a life.");
            Assert.That(run.Score, Is.EqualTo(10));
            Assert.That(root.Q<Label>("lives").text, Is.EqualTo("2"));

            items.Launch(FallingKind.Bomb, 3.5f);
            yield return Await(() => Falling(items) == 0, "A missed bomb lands.");
            Assert.That(run.Lives, Is.EqualTo(2));

            items.Launch(FallingKind.Star, 3.5f);
            yield return Await(() => run.Lives == 1, "A missed star costs a life.");
            Assert.That(run.Score, Is.EqualTo(10));

            items.Launch(FallingKind.Star, -3.5f);
            items.Launch(FallingKind.Star, -3.5f);
            yield return TickFor(0.3f);
            Assert.That(Falling(items), Is.EqualTo(2), "Overlapping items keep falling.");
            yield return Await(() => run.Stage == GameStage.GameOver, "The run ends at zero lives.");
            Assert.That(run.Lives, Is.Zero);
            Assert.That(Falling(items), Is.Zero, "Game over recalls the field.");
            Assert.That(root.Q("panel").style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(root.Q<Label>("title").text, Is.EqualTo("Game Over"));
            Assert.That(run.Best, Is.EqualTo(10));
            Assert.That(save.BestScore, Is.EqualTo(10));
            Assert.That(root.Q<Label>("best").text, Is.EqualTo("10"));

            Press(root.Q<Button>("start"));
            items.StopAllCoroutines();
            Assert.That(run.Stage, Is.EqualTo(GameStage.Playing));
            Assert.That(run.Score, Is.Zero);
            Assert.That(run.Lives, Is.EqualTo(3));
            Assert.That(root.Q<Label>("score").text, Is.EqualTo("0"));
            LogAssert.NoUnexpectedReceived();
        }

        [UnityTest]
        public IEnumerator TheJobMovesADetachedItemAndTheWarningFollowsTheCompletedState()
        {
            Open();
            yield return new EnterPlayMode();
            yield return null;
            SOStarCatchConfig config = Data<SOStarCatchConfig>();
            FallingItemManager items = FallingItemManager.Instance;
            Press(Object.FindAnyObjectByType<UIDocument>().rootVisualElement.Q<Button>("start"));
            items.StopAllCoroutines();

            items.Launch(FallingKind.Star, 3.5f);
            FallingItemController item = items.GetComponentInChildren<FallingItemController>(false);
            GameObject warning = item.transform.Find("Warning").gameObject;
            item.enabled = false;
            BatchProbe probe = new BatchProbe(config.PoolSize);
            items.StateCompleted += probe.Observe;

            yield return Await(() => item.transform.position.y < config.LowHeight - 0.2f, "The detached item keeps falling.");
            Assert.That(warning.activeSelf, Is.False, "A detached Controller leaves its presentation alone.");
            item.enabled = true;
            yield return Await(() => warning.activeSelf, "Reattaching applies the completed state.");
            yield return Await(() => Falling(items) == 0, "The item lands.");
            Assert.That(item.gameObject.activeSelf, Is.False);

            int completed = probe.Count;
            yield return TickFor(0.1f);
            Assert.That(probe.Count, Is.EqualTo(completed), "An empty field schedules no Job.");
            items.StateCompleted -= probe.Observe;
            probe.Check();

            items.Launch(FallingKind.Bomb, 3.5f);
            Assert.That(item.gameObject.activeSelf, Is.True, "The pool reuses the released item.");
            Assert.That(warning.activeSelf, Is.False, "A reused item starts without its warning.");
            Assert.That(items.GetComponentsInChildren<FallingItemController>(true), Has.Length.EqualTo(config.PoolSize));
            LogAssert.NoUnexpectedReceived();
        }

        [UnityTest]
        public IEnumerator TheTimerStaysInsideThePoolAndDuplicateManagersRetire()
        {
            Open();
            yield return new EnterPlayMode();
            yield return null;
            SOStarCatchConfig config = Data<SOStarCatchConfig>();
            SOStarCatchRunData run = Data<SOStarCatchRunData>();
            FallingItemManager items = FallingItemManager.Instance;
            StarCatchManager session = StarCatchManager.Instance;

            FallingItemManager extraItems = new GameObject("Duplicate items").AddComponent<FallingItemManager>();
            StarCatchManager extraSession = new GameObject("Duplicate session").AddComponent<StarCatchManager>();
            yield return null;
            Assert.That(extraItems == null, Is.True, "The duplicate item Manager retires.");
            Assert.That(extraSession == null, Is.True, "The duplicate session Manager retires.");
            Assert.That(FallingItemManager.Instance, Is.SameAs(items));
            Assert.That(StarCatchManager.Instance, Is.SameAs(session));
            Assert.That(run.Stage, Is.EqualTo(GameStage.Ready));

            GameObject holder = new GameObject("Holder");
            holder.SetActive(false);
            StarCatchManager replacement = Object.Instantiate(session, holder.transform);
            Object.Destroy(session.gameObject);
            yield return null;
            Assert.That(StarCatchManager.Instance == null, Is.True, "A destroyed Manager clears its registration.");
            replacement.transform.SetParent(null);
            yield return null;
            Assert.That(StarCatchManager.Instance, Is.SameAs(replacement), "A replacement registers.");
            Assert.That(run.Stage, Is.EqualTo(GameStage.Ready));

            Press(Object.FindAnyObjectByType<UIDocument>().rootVisualElement.Q<Button>("start"));
            yield return Await(() => Falling(items) >= 2, "The timer launches items.");
            foreach (FallingItemController item in items.GetComponentsInChildren<FallingItemController>(false))
                Assert.That(Mathf.Abs(item.transform.position.x), Is.LessThanOrEqualTo(config.SpawnHalfWidth));

            for (int extra = 0; extra < config.PoolSize * 2; extra++)
                items.Launch(FallingKind.Bomb, 4.4f);
            Assert.That(Falling(items), Is.EqualTo(config.PoolSize), "A full pool refuses another launch.");
            Assert.That(items.GetComponentsInChildren<FallingItemController>(true), Has.Length.EqualTo(config.PoolSize));
            LogAssert.NoUnexpectedReceived();
        }

        [UnityTest]
        public IEnumerator TheBasketFollowsInputOnlyWhilePlayingAndStopsAtTheEdge()
        {
            Open();
            yield return new EnterPlayMode();
            yield return null;
            SOStarCatchConfig config = Data<SOStarCatchConfig>();
            FallingItemManager items = FallingItemManager.Instance;
            Transform basket = Object.FindAnyObjectByType<BasketController>().transform;
            InputSystem.settings.backgroundBehavior = InputSettings.BackgroundBehavior.IgnoreFocus;
            InputSystem.settings.editorInputBehaviorInPlayMode = InputSettings.EditorInputBehaviorInPlayMode.AllDeviceInputAlwaysGoesToGameView;
            Keyboard keyboard = InputSystem.AddDevice<Keyboard>();
            try
            {
                InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.RightArrow));
                yield return TickFor(0.2f);
                Assert.That(basket.position.x, Is.Zero, "Input waits for the run.");
                InputSystem.QueueStateEvent(keyboard, new KeyboardState());
                yield return null;

                Press(Object.FindAnyObjectByType<UIDocument>().rootVisualElement.Q<Button>("start"));
                items.StopAllCoroutines();
                InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.RightArrow));
                yield return Await(() => basket.position.x > 0.5f, "The right arrow moves the basket right.");
                yield return Await(() => Mathf.Approximately(basket.position.x, config.BasketHalfWidth), "The basket stops at the edge.");
                yield return TickFor(0.2f);
                Assert.That(basket.position.x, Is.EqualTo(config.BasketHalfWidth));

                InputSystem.QueueStateEvent(keyboard, new KeyboardState());
                yield return TickFor(0.1f);
                float rest = basket.position.x;
                yield return TickFor(0.2f);
                Assert.That(basket.position.x, Is.EqualTo(rest), "Releasing the key stops the basket.");

                InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.A));
                yield return Await(() => basket.position.x < rest - 0.5f, "The A key moves the basket left.");
                InputSystem.QueueStateEvent(keyboard, new KeyboardState());
            }
            finally
            {
                InputSystem.RemoveDevice(keyboard);
            }
            LogAssert.NoUnexpectedReceived();
        }

        [UnityTest]
        public IEnumerator TheBestScoreSurvivesANewPlaySession()
        {
            Open();
            yield return new EnterPlayMode();
            yield return null;
            SOStarCatchRunData run = Data<SOStarCatchRunData>();
            SOStarCatchSave save = Data<SOStarCatchSave>();
            FallingItemManager items = FallingItemManager.Instance;
            bool committed = false;
            void Commit(string key) => committed = true;
            save.SnapshotCommitted += Commit;
            Press(Object.FindAnyObjectByType<UIDocument>().rootVisualElement.Q<Button>("start"));
            items.StopAllCoroutines();

            items.Launch(FallingKind.Star, 0f);
            yield return Await(() => run.Score == 10, "A caught star scores.");
            items.Launch(FallingKind.Star, 3.5f);
            items.Launch(FallingKind.Star, 3.5f);
            items.Launch(FallingKind.Star, 3.5f);
            yield return Await(() => run.Stage == GameStage.GameOver, "Three missed stars end the run.");
            Assert.That(save.BestScore, Is.EqualTo(10));
            yield return Await(() => committed, "Game over checkpoints the best score.");
            save.SnapshotCommitted -= Commit;

            yield return new ExitPlayMode();
            yield return new EnterPlayMode();
            Label best = Object.FindAnyObjectByType<UIDocument>().rootVisualElement.Q<Label>("best");
            yield return Await(() => best.text == "10", "The saved best score loads in the background.");
            Assert.That(Data<SOStarCatchRunData>().Score, Is.Zero);
            LogAssert.NoUnexpectedReceived();
        }

        [UnityTearDown]
        public IEnumerator ExitScene()
        {
            if (Application.isPlaying) yield return new ExitPlayMode();
            string root = Environment.GetEnvironmentVariable(SaveRootVariable);
            Environment.SetEnvironmentVariable(SaveRootVariable, null);
            if (!string.IsNullOrEmpty(root)) FileUtil.DeleteFileOrDirectory(root);
        }

        private static void Open()
        {
            string root = Path.GetFullPath(FileUtil.GetUniqueTempPathInProject());
            Directory.CreateDirectory(root);
            Environment.SetEnvironmentVariable(SaveRootVariable, root);
            EditorSceneManager.OpenScene("Assets/Scenes/StarCatch.unity");
        }

        private static T Data<T>() where T : ScriptableObject => AssetDatabase.LoadAssetAtPath<T>("Assets/SOFiles/" + typeof(T).Name + ".asset");

        private static int Falling(FallingItemManager items) => items.GetComponentsInChildren<FallingItemController>(false).Length;

        private static void Press(Button button)
        {
            using (NavigationSubmitEvent input = NavigationSubmitEvent.GetPooled())
            {
                input.target = button;
                button.SendEvent(input);
            }
        }

        private static IEnumerator TickFor(float seconds)
        {
            float finish = Time.fixedTime + seconds;
            yield return Await(() => Time.fixedTime >= finish, "Physics advances.");
        }

        private static IEnumerator Await(Func<bool> isReady, string message)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 10d;
            while (!isReady() && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(isReady(), Is.True, message);
        }

        private sealed class BatchProbe
        {
            private readonly int _expectedCount;
            private float _lastStep = float.NegativeInfinity;
            private bool _duplicated;
            private bool _wrongCount;

            public int Count { get; private set; }

            public BatchProbe(int expectedCount) => _expectedCount = expectedCount;

            public void Observe(NativeArray<FallingItemState>.ReadOnly states)
            {
                _wrongCount |= states.Length != _expectedCount;
                _duplicated |= _lastStep == Time.fixedTime;
                _lastStep = Time.fixedTime;
                Count++;
            }

            public void Check()
            {
                Assert.That(Count, Is.GreaterThan(1));
                Assert.That(_wrongCount, Is.False);
                Assert.That(_duplicated, Is.False);
            }
        }
    }
}
