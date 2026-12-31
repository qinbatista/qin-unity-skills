using UnityEngine;
using UnityEngine.InputSystem;

namespace Qin.UnitySamples.StarCatch
{
    [RequireComponent(typeof(Rigidbody2D), typeof(BoxCollider2D))]
    public sealed class BasketController : MonoBehaviour
    {
        [SerializeField] private InputActionReference _move;
        [SerializeField] private SOStarCatchConfig _config;
        [SerializeField] private SOStarCatchRunData _run;

        private float _axis;

        private void OnEnable()
        {
            _move.action.performed += ReadAxis;
            _move.action.canceled += ReadAxis;
            _run.StageChanged += ApplyStage;
            if (didStart) ApplyStage(_run.Stage);
        }

        private void Start()
        {
            ApplyStage(_run.Stage);
        }

        private void OnDisable()
        {
            _run.StageChanged -= ApplyStage;
            _move.action.performed -= ReadAxis;
            _move.action.canceled -= ReadAxis;
            _move.action.Disable();
            _axis = 0f;
        }

        private void Update()
        {
            if (_axis == 0f) return;
            Vector3 position = transform.position;
            float x = Mathf.Clamp(position.x + _axis * _config.BasketSpeed * Time.deltaTime, -_config.BasketHalfWidth, _config.BasketHalfWidth);
            if (x == position.x) return;
            position.x = x;
            transform.position = position;
        }

        private void ReadAxis(InputAction.CallbackContext context)
        {
            _axis = context.ReadValue<float>();
        }

        private void ApplyStage(GameStage stage)
        {
            if (stage == GameStage.Playing)
            {
                _move.action.Enable();
                return;
            }

            _move.action.Disable();
            _axis = 0f;
        }
    }
}
