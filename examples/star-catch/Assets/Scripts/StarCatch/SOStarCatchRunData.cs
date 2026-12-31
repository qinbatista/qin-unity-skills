using System;
using UnityEngine;

namespace Qin.UnitySamples.StarCatch
{
    [CreateAssetMenu(menuName = "Star Catch/Run Data")]
    public sealed class SOStarCatchRunData : ScriptableObject
    {
        [SerializeField] private SOStarCatchConfig _config;

        [NonSerialized] private GameStage _stage;
        [NonSerialized] private int _score;
        [NonSerialized] private int _lives;
        [NonSerialized] private int _best;

        public GameStage Stage => _stage;
        public int Score => _score;
        public int Lives => _lives;
        public int Best => _best;

        public event Action<GameStage> StageChanged = delegate { };
        public event Action<int> ScoreChanged = delegate { };
        public event Action<int> LivesChanged = delegate { };
        public event Action<int> BestChanged = delegate { };

        public void ResetSession()
        {
            _stage = GameStage.Ready;
            _score = 0;
            _lives = _config.StartingLives;
            _best = 0;
        }

        public void RestoreBest(int best)
        {
            SetBest(Mathf.Max(_best, best));
        }

        public void Begin()
        {
            if (_stage == GameStage.Playing) return;
            SetScore(0);
            SetLives(_config.StartingLives);
            SetStage(GameStage.Playing);
        }

        public void Settle(FallingItemData item, bool caught)
        {
            if (_stage != GameStage.Playing) return;
            if (caught) SetScore(_score + item.CatchScore);
            SetLives(Mathf.Max(0, _lives - (caught ? item.CatchDamage : item.MissDamage)));
            if (_lives > 0) return;
            SetBest(Mathf.Max(_best, _score));
            SetStage(GameStage.GameOver);
        }

        private void SetStage(GameStage stage)
        {
            if (_stage == stage) return;
            _stage = stage;
            StageChanged.Invoke(stage);
        }

        private void SetScore(int score)
        {
            if (_score == score) return;
            _score = score;
            ScoreChanged.Invoke(score);
        }

        private void SetLives(int lives)
        {
            if (_lives == lives) return;
            _lives = lives;
            LivesChanged.Invoke(lives);
        }

        private void SetBest(int best)
        {
            if (_best == best) return;
            _best = best;
            BestChanged.Invoke(best);
        }
    }
}
