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
            _label.text = $"{_gun.Ammo}";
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

        private void Show(int ammo) => _label.text = $"{ammo}";
    }

    public sealed class Enemy
    {
        private bool _active;
        public int Checks { get; private set; }
        public int Ticks { get; private set; }
        public int Labels { get; private set; }
        public int Health = 100;
        public bool IsActive { get { Checks++; return _active; } set => _active = value; }
        public void Tick() => Ticks++;
        public string Describe() { Labels++; return $"HP {Health}"; }
    }

    public sealed class ActiveBefore
    {
        public Enemy[] _enemies;

        public void Step()
        {
            foreach (Enemy enemy in _enemies)
                if (enemy.IsActive) enemy.Tick();
        }
    }

    public sealed class ActiveAfter
    {
        private readonly List<Enemy> _active = new List<Enemy>();

        public void Join(Enemy enemy) => _active.Add(enemy);
        public void Leave(Enemy enemy) => _active.Remove(enemy);

        public void Step()
        {
            foreach (Enemy enemy in _active) enemy.Tick();
        }
    }

    public sealed class LogsBefore
    {
        public ILogger _logger;
        public Enemy[] _enemies;

        public void Report()
        {
            foreach (Enemy enemy in _enemies)
                _logger.Log(LogType.Log, enemy.Describe());
        }
    }

    public sealed class LogsAfter
    {
        public ILogger _logger;
        public Enemy[] _enemies;

        public void Report()
        {
            if (!_logger.IsLogTypeAllowed(LogType.Log)) return;
            foreach (Enemy enemy in _enemies)
                _logger.Log(LogType.Log, enemy.Describe());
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
            _pool = new ObjectPool<Bullet>(
                () => Instantiate(_prefab));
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
            foreach (int value in damage)
                if (value > min) hits.Add(value);
            return hits;
        }
    }

    public sealed class AllocAfter
    {
        private readonly List<int> _hits = new List<int>();

        public List<int> Filter(int[] damage, int min)
        {
            _hits.Clear();
            foreach (int value in damage)
                if (value > min) _hits.Add(value);
            return _hits;
        }
    }

    public sealed class EmitBefore : MonoBehaviour
    {
        public ParticleSystem _prefab;

        public void Hit(Vector3 point)
        {
            ParticleSystem sparks = Instantiate(
                _prefab, point, Quaternion.identity);
            Destroy(sparks.gameObject, 1f);
        }
    }

    public sealed class EmitAfter : MonoBehaviour
    {
        public ParticleSystem _sparks;
        private ParticleSystem.EmitParams _burst = new ParticleSystem.EmitParams { applyShapeToPosition = true };

        public void Hit(Vector3 point)
        {
            _burst.position = point;
            _sparks.Emit(_burst, 8);
        }
    }

    public abstract class Water : MonoBehaviour
    {
        public readonly List<RenderTexture> Films = new List<RenderTexture>();
        protected void Simulate(RenderTexture film, Vector2 point)
        {
            Graphics.SetRenderTarget(film);
            GL.Clear(false, true, new Color(point.x, point.y, 1));
            Graphics.SetRenderTarget(null);
            Films.Add(film);
        }
    }

    public sealed class WaterBefore : Water
    {
        public void Splash(Vector2 point)
        {
            RenderTexture film = new RenderTexture(256, 256, 0);
            Simulate(film, point);
            Destroy(film, 1f);
        }
    }

    public sealed class WaterAfter : Water
    {
        private RenderTexture _film;

        private void Awake()
        {
            _film = new RenderTexture(256, 256, 0);
        }

        private void OnDestroy() => Destroy(_film);

        public void Splash(Vector2 point)
        {
            Simulate(_film, point);
        }
    }
}
