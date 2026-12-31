using UnityEngine;

namespace Qin.UnitySamples.StarCatch
{
    public sealed class StarCatchSceneController : MonoBehaviour
    {
        [SerializeField] private FallingItemController _itemPrefab;
        [SerializeField] private Collider2D _basket;
        [SerializeField] private Collider2D _floor;

        private void Start()
        {
            FallingItemManager.Instance.Bind(_itemPrefab, _basket, _floor);
        }
    }
}
