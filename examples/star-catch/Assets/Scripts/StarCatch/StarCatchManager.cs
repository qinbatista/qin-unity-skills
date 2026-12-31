using System;
using UnityEngine;

namespace Qin.UnitySamples.StarCatch
{
    public sealed class StarCatchManager : Singleton<StarCatchManager>
    {
        [SerializeField] private SOStarCatchRunData _run;
        [SerializeField] private SOStarCatchSave _save;

        public override void Awake()
        {
            base.Awake();
            if (Instance != this) return;
            _run.ResetSession();
        }

        private void OnEnable()
        {
            if (Instance != this) return;
            _run.BestChanged += SaveBest;
            _save.DataChanged += RestoreBest;
        }

        private void Start()
        {
            if (Instance == this) RestoreBest(nameof(SOStarCatchSave.BestScore));
        }

        private void OnDisable()
        {
            if (Instance != this) return;
            _run.BestChanged -= SaveBest;
            _save.DataChanged -= RestoreBest;
        }

        public override void OnDestroy()
        {
            try
            {
                if (Instance == this) _save.CloseData();
            }
            finally
            {
                base.OnDestroy();
            }
        }

        private async void SaveBest(int best)
        {
            _save.BestScore = best;
            try
            {
                await _save.FlushAsync();
            }
            catch (Exception error)
            {
                Debug.LogException(error);
            }
        }

        private void RestoreBest(string key)
        {
            _run.RestoreBest(_save.BestScore);
        }
    }
}
