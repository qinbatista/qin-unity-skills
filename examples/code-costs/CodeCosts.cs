using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Pool;

// Both sides of every row on the Code Optimization page. The page copies its excerpts from this file.
namespace CodeCosts
{
    public sealed class Label
    {
        private string _text;
        public int Writes { get; private set; }
        public string text { get => _text; set { _text = value; Writes++; } }
    }

    public sealed class Gun
    {
        private int _ammo;
        public event Action<int> AmmoChanged;
        public int Ammo
        {
            get => _ammo;
            set
            {
                if (_ammo == value) return;
                _ammo = value;
                AmmoChanged?.Invoke(value);
            }
        }
    }

    public abstract class Hud : MonoBehaviour
    {
        public Gun _gun;
        public Label _label;
    }

    public sealed class HudBefore : Hud
    {
        private void Update()
        {
            _label.text = "Ammo " + _gun.Ammo;
        }
    }

    public sealed class HudAfter : Hud
    {
        private void OnEnable()
        {
            _gun.AmmoChanged += Show;
            Show(_gun.Ammo);
        }

        private void OnDisable() => _gun.AmmoChanged -= Show;

        private void Show(int ammo) => _label.text = "Ammo " + ammo;
    }

    public sealed class Door
    {
        public bool IsOpen;
    }

    public sealed class Enemy
    {
        private bool _alive = true;
        public int Checks { get; private set; }
        public int Calls { get; private set; }
        public int Labels { get; private set; }
        public int Health = 100;
        public LoopAfter Room;
        public bool IsAlive { get { Checks++; return _alive; } }
        public void Die()
        {
            _alive = false;
            if (!Room) return;
            Calls++;
            Room.OnEnemyDied();
        }
        public string Describe() { Labels++; return "HP " + Health; }
    }

    public sealed class LoopBefore : MonoBehaviour
    {
        public Enemy[] _enemies;
        public Door _door;

        private void Update()
        {
            int alive = 0;
            for (int i = 0; i < _enemies.Length; i++) if (_enemies[i].IsAlive) alive++;
            _door.IsOpen = alive == 0;
        }
    }

    public sealed class LoopAfter : MonoBehaviour
    {
        public Enemy[] _enemies;
        public Door _door;
        private int _alive;

        private void Start() => _alive = _enemies.Length;

        // Enemy.Die calls this once.
        public void OnEnemyDied()
        {
            _alive--;
            _door.IsOpen = _alive == 0;
        }
    }

    public sealed class LogsBefore
    {
        public ILogger _logger;
        public Enemy[] _enemies;

        public void Report()
        {
            foreach (Enemy enemy in _enemies) _logger.Log(LogType.Log, enemy.Describe());
        }
    }

    public sealed class LogsAfter
    {
        public ILogger _logger;
        public Enemy[] _enemies;

        public void Report()
        {
            if (!_logger.IsLogTypeAllowed(LogType.Log)) return;
            foreach (Enemy enemy in _enemies) _logger.Log(LogType.Log, enemy.Describe());
        }
    }

    public sealed class Bullet : MonoBehaviour
    {
        public static int Created;
        private Action<Bullet> _done;
        private void Awake() => Created++;
        public void Launch(Action<Bullet> done) { _done = done; gameObject.SetActive(true); }
        public void Hit() { gameObject.SetActive(false); _done(this); }
    }

    public sealed class PoolBefore : MonoBehaviour
    {
        public Bullet _prefab;

        public Bullet Fire()
        {
            Bullet bullet = Instantiate(_prefab);
            bullet.Launch(Recycle);
            return bullet;
        }

        private void Recycle(Bullet bullet) => Destroy(bullet.gameObject);
    }

    public sealed class PoolAfter : MonoBehaviour
    {
        public Bullet _prefab;
        private ObjectPool<Bullet> _pool;

        private void Awake()
        {
            _pool = new ObjectPool<Bullet>(() => Instantiate(_prefab));
        }

        public Bullet Fire()
        {
            Bullet bullet = _pool.Get();
            bullet.Launch(Recycle);
            return bullet;
        }

        private void Recycle(Bullet bullet) => _pool.Release(bullet);
    }

    public sealed class AllocBefore
    {
        public List<int> Filter(int[] damage, int min)
        {
            List<int> hits = new List<int>();
            foreach (int value in damage) if (value > min) hits.Add(value);
            return hits;
        }
    }

    public sealed class AllocAfter
    {
        private readonly List<int> _hits = new List<int>();

        public List<int> Filter(int[] damage, int min)
        {
            _hits.Clear();
            foreach (int value in damage) if (value > min) _hits.Add(value);
            return _hits;
        }
    }
}
