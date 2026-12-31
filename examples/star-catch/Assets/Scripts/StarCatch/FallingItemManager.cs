using System;
using System.Collections;
using System.Collections.Generic;
using Unity.Collections;
using Unity.Jobs;
using UnityEngine;
using UnityEngine.Jobs;
using Random = UnityEngine.Random;

namespace Qin.UnitySamples.StarCatch
{
    public sealed class FallingItemManager : Singleton<FallingItemManager>
    {
        [SerializeField] private SOStarCatchConfig _config;
        [SerializeField] private SOStarCatchRunData _run;

        private FallingItemController[] _items;
        private TransformAccessArray _roots;
        private NativeArray<FallingItemState> _states;
        private FallingItemData[] _launched;
        private Stack<int> _free;
        private FallingItemJob _job;
        private Collider2D _basket;
        private Collider2D _floor;
        private WaitForSeconds _spawnWait;
        private Coroutine _spawning;
        private int _falling;
        private bool _bound;

        public event Action<NativeArray<FallingItemState>.ReadOnly> StateCompleted = delegate { };

        public override void Awake()
        {
            base.Awake();
            if (Instance != this) return;
            _spawnWait = new WaitForSeconds(_config.SpawnInterval);
        }

        private void OnEnable()
        {
            if (Instance == this) _run.StageChanged += ApplyStage;
        }

        private void OnDisable()
        {
            if (Instance == this) _run.StageChanged -= ApplyStage;
        }

        private void FixedUpdate()
        {
            if (_falling == 0) return;
            _job.DeltaTime = Time.fixedDeltaTime;
            _job.Schedule(_roots).Complete();
            StateCompleted.Invoke(_states.AsReadOnly());
        }

        public override void OnDestroy()
        {
            try
            {
                if (_bound)
                {
                    _roots.Dispose();
                    _states.Dispose();
                }
            }
            finally
            {
                base.OnDestroy();
            }
        }

        public void Bind(FallingItemController prefab, Collider2D basket, Collider2D floor)
        {
            if (_bound) throw new InvalidOperationException("The scene already owns a falling item pool.");
            if (prefab.gameObject.activeSelf) throw new ArgumentException("Save the falling item prefab inactive.", nameof(prefab));
            int size = _config.PoolSize;
            _items = new FallingItemController[size];
            _roots = new TransformAccessArray(size);
            _states = new NativeArray<FallingItemState>(size, Allocator.Persistent);
            _launched = new FallingItemData[size];
            _free = new Stack<int>(size);
            _job = new FallingItemJob { States = _states, LowHeight = _config.LowHeight };
            _basket = basket;
            _floor = floor;
            _bound = true;

            for (int slot = 0; slot < size; slot++)
            {
                FallingItemController item = Instantiate(prefab, transform);
                item.Bind(this, slot);
                _items[slot] = item;
                _roots.Add(item.transform);
                _free.Push(slot);
            }
        }

        internal void Launch(FallingKind kind, float x)
        {
            if (_free.Count == 0 || !_config.TryGetItem(kind, out FallingItemData data)) return;

            int slot = _free.Pop();
            FallingItemController item = _items[slot];
            item.transform.position = new Vector3(x, _config.SpawnHeight, 0f);
            item.Show(data.Color);
            _launched[slot] = data;
            _states[slot] = new FallingItemState { Phase = FallingPhase.Falling, Speed = data.FallSpeed };
            _falling++;
            item.gameObject.SetActive(true);
        }

        public void Settle(int slot, Collider2D other)
        {
            if (_states[slot].Phase == FallingPhase.Pooled || (other != _basket && other != _floor)) return;

            Release(slot);
            _run.Settle(_launched[slot], other == _basket);
        }

        private void ApplyStage(GameStage stage)
        {
            if (stage == GameStage.Playing)
            {
                _spawning = StartCoroutine(SpawnOnTimer());
                return;
            }

            StopCoroutine(_spawning);
            for (int slot = 0; slot < _items.Length; slot++)
            {
                if (_states[slot].Phase != FallingPhase.Pooled) Release(slot);
            }
        }

        private IEnumerator SpawnOnTimer()
        {
            while (true)
            {
                yield return _spawnWait;
                Launch(_config.PickKind(Random.value), Random.Range(-_config.SpawnHalfWidth, _config.SpawnHalfWidth));
            }
        }

        private void Release(int slot)
        {
            _states[slot] = default;
            _falling--;
            _free.Push(slot);
            _items[slot].gameObject.SetActive(false);
        }
    }
}
