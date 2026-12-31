using System;
using UnityEngine;

namespace Qin.UnitySamples.StarCatch
{
    public enum FallingKind { None = 0, Star = 1, Bomb = 2 }

    [Serializable]
    public struct FallingItemData
    {
        [SerializeField] private FallingKind _kind;
        [SerializeField, Min(0)] private int _catchScore;
        [SerializeField, Min(0)] private int _catchDamage;
        [SerializeField, Min(0)] private int _missDamage;
        [SerializeField, Min(0.1f)] private float _fallSpeed;
        [SerializeField, Min(0f)] private float _spawnWeight;
        [SerializeField] private Color _color;

        public FallingKind Kind => _kind;
        public int CatchScore => _catchScore;
        public int CatchDamage => _catchDamage;
        public int MissDamage => _missDamage;
        public float FallSpeed => _fallSpeed;
        public float SpawnWeight => _spawnWeight;
        public Color Color => _color;
    }
}
