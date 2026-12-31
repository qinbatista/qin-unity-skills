using UnityEngine;
using UnityEngine.UIElements;

namespace Qin.UnitySamples.StarCatch
{
    [RequireComponent(typeof(UIDocument))]
    public sealed class StarCatchHudController : MonoBehaviour
    {
        [SerializeField] private UIDocument _document;
        [SerializeField] private SOStarCatchRunData _run;

        private Label _score;
        private Label _lives;
        private Label _best;
        private Label _title;
        private VisualElement _panel;
        private Button _start;

        private void OnEnable()
        {
            VisualElement root = _document.rootVisualElement;
            _score = root.Q<Label>("score");
            _lives = root.Q<Label>("lives");
            _best = root.Q<Label>("best");
            _title = root.Q<Label>("title");
            _panel = root.Q<VisualElement>("panel");
            _start = root.Q<Button>("start");
            _start.clicked += _run.Begin;
            _run.StageChanged += ShowStage;
            _run.ScoreChanged += ShowScore;
            _run.LivesChanged += ShowLives;
            _run.BestChanged += ShowBest;
            if (didStart) Start();
        }

        private void Start()
        {
            ShowStage(_run.Stage);
            ShowScore(_run.Score);
            ShowLives(_run.Lives);
            ShowBest(_run.Best);
        }

        private void OnDisable()
        {
            _start.clicked -= _run.Begin;
            _run.StageChanged -= ShowStage;
            _run.ScoreChanged -= ShowScore;
            _run.LivesChanged -= ShowLives;
            _run.BestChanged -= ShowBest;
        }

        private void ShowStage(GameStage stage)
        {
            _panel.style.display = stage == GameStage.Playing ? DisplayStyle.None : DisplayStyle.Flex;
            _title.text = stage == GameStage.GameOver ? "Game Over" : "Star Catch";
        }

        private void ShowScore(int score)
        {
            _score.text = score.ToString();
        }

        private void ShowLives(int lives)
        {
            _lives.text = lives.ToString();
        }

        private void ShowBest(int best)
        {
            _best.text = best.ToString();
        }
    }
}
