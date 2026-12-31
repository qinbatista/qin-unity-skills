using System;
using Unity.Collections;
using UnityEngine;

namespace Qin.UnitySamples.StarCatch
{
    [RequireComponent(typeof(Rigidbody2D), typeof(CircleCollider2D))]
    public sealed class FallingItemController : MonoBehaviour
    {
        private static readonly int ColorId = Shader.PropertyToID("_Color");

        [SerializeField] private Renderer _body;
        [SerializeField] private GameObject _warning;

        private FallingItemManager _owner;
        private Action<NativeArray<FallingItemState>.ReadOnly> _applyState;
        private MaterialPropertyBlock _tint;
        private int _slot;
        private bool _low;

        private void OnEnable()
        {
            _owner.StateCompleted += _applyState;
        }

        private void OnDisable()
        {
            _owner.StateCompleted -= _applyState;
        }

        private void OnTriggerEnter2D(Collider2D other)
        {
            _owner.Settle(_slot, other);
        }

        private void ApplyState(NativeArray<FallingItemState>.ReadOnly states)
        {
            bool low = states[_slot].Phase == FallingPhase.Low;
            if (low == _low) return;
            _low = low;
            _warning.SetActive(low);
        }

        public void Bind(FallingItemManager owner, int slot)
        {
            _owner = owner;
            _slot = slot;
            _applyState = ApplyState;
            _tint = new MaterialPropertyBlock();
        }

        public void Show(Color color)
        {
            _tint.SetColor(ColorId, color);
            _body.SetPropertyBlock(_tint);
            _low = false;
            _warning.SetActive(false);
        }
    }
}
