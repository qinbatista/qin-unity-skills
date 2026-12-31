using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Qin.UnitySamples.StarCatch
{
    [CreateAssetMenu(menuName = "Star Catch/Config")]
    public sealed class SOStarCatchConfig : ScriptableObject, ISerializationCallbackReceiver
    {
        [SerializeField] private FallingItemData[] _items = Array.Empty<FallingItemData>();
        [SerializeField, Min(1)] private int _startingLives = 3;
        [SerializeField, Min(1)] private int _poolSize = 16;
        [SerializeField, Min(0.05f)] private float _spawnInterval = 0.7f;
        [SerializeField, Min(0f)] private float _spawnHalfWidth = 4f;
        [SerializeField] private float _spawnHeight = 6f;
        [SerializeField] private float _lowHeight = -1.5f;
        [SerializeField, Min(0f)] private float _basketSpeed = 9f;
        [SerializeField, Min(0f)] private float _basketHalfWidth = 4.5f;

        [NonSerialized] private Dictionary<FallingKind, FallingItemData> _byKind;
        [NonSerialized] private float _totalWeight;

        public int StartingLives => _startingLives;
        public int PoolSize => _poolSize;
        public float SpawnInterval => _spawnInterval;
        public float SpawnHalfWidth => _spawnHalfWidth;
        public float SpawnHeight => _spawnHeight;
        public float LowHeight => _lowHeight;
        public float BasketSpeed => _basketSpeed;
        public float BasketHalfWidth => _basketHalfWidth;

        public bool TryGetItem(FallingKind kind, out FallingItemData item)
        {
            if (_byKind == null) BuildIndex();
            return _byKind.TryGetValue(kind, out item);
        }

        public FallingKind PickKind(float roll)
        {
            if (_byKind == null) BuildIndex();
            float remaining = Mathf.Clamp01(roll) * _totalWeight;
            for (int index = 0; index < _items.Length; index++)
            {
                remaining -= _items[index].SpawnWeight;
                if (remaining < 0f) return _items[index].Kind;
            }
            return _items[_items.Length - 1].Kind;
        }

        private void BuildIndex()
        {
            Dictionary<FallingKind, FallingItemData> index = new Dictionary<FallingKind, FallingItemData>(_items.Length);
            float total = 0f;
            foreach (FallingItemData item in _items)
            {
                if (item.Kind == FallingKind.None || !index.TryAdd(item.Kind, item)) throw new InvalidDataException($"Expected one row for each falling kind. Found '{item.Kind}' in {name}.");
                total += item.SpawnWeight;
            }
            if (total <= 0f) throw new InvalidDataException($"Expected a positive spawn weight in {name}.");
            _totalWeight = total;
            _byKind = index;
        }

        private void OnValidate() => _byKind = null;
        public void OnAfterDeserialize() => _byKind = null;
        public void OnBeforeSerialize() { }
    }
}
