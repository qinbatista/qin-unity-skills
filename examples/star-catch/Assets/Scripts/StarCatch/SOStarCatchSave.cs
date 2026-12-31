using UnityEngine;

namespace Qin.UnitySamples.StarCatch
{
    [CreateAssetMenu(menuName = "Star Catch/Save")]
    public sealed class SOStarCatchSave : SODataController
    {
        [SerializeField] private int _bestScore;
        public override SODataMode? RequiredMode => SODataMode.LocalFile;
        public int BestScore { get => Read(ref _bestScore); set => Write(ref _bestScore, Mathf.Max(0, value)); }
    }
}
