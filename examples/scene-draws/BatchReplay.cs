using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.TestTools;
using UnityEngine.Tilemaps;
using Object = UnityEngine.Object;

// Nine more scenes: joining meshes, joining sprites and skipping passes. The pictures come from the player camera.
public sealed partial class SceneReplay
{
    private static readonly Color Night = new Color32(17, 22, 48, 255);
    private static readonly string[] Island =
    {
        "WWWWWWWWWWWWWWWW", "WWWSSSSSSSSWWWWW", "WWSSGGGGGGSSSWWW", "WSSGGGGGGGGGSSWW", "WSGGGRRRRRGGGSWW",
        "WSGGGRGGGRGGGSSW", "WSSGGRGGGRRRRRSW", "WWSSGRGGGGGGGSSW", "WWWSSRSSSSSSSSWW", "WWWWWWWWWWWWWWWW"
    };

    // One box around everything a single draw covers.
    private void Frame(string view, Camera camera, IEnumerable<Renderer> items, float above = .03f)
    {
        camera.aspect = (float)Width / Height;
        Vector2 low = Vector2.one, high = Vector2.zero;
        foreach (Renderer item in items)
        for (int i = 0; i < 8; i++)
        {
            Vector3 corner = item.bounds.center + Vector3.Scale(item.bounds.extents, new Vector3(i % 2 * 2 - 1, i / 2 % 2 * 2 - 1, i / 4 * 2 - 1));
            Vector2 at = camera.WorldToViewportPoint(corner);
            low = Vector2.Min(low, at);
            high = Vector2.Max(high, at);
        }
        low = Vector2.Max(low - new Vector2(.02f, .03f), new Vector2(.015f, .025f));
        high = Vector2.Min(high + new Vector2(.02f, above), new Vector2(.985f, .975f));
        _record.marks.Add(new Mark { view = view, x = low.x, y = 1 - high.y, w = high.x - low.x, h = high.y - low.y, drawn = true });
    }

    private void Whole(string view) => _record.marks.Add(new Mark { view = view, x = .015f, y = .025f, w = .97f, h = .95f, drawn = true });

    private void Tops(string view, IEnumerable<Renderer> items)
    {
        foreach (Renderer item in items) Note(view, _player, new Vector3(item.bounds.center.x, item.bounds.max.y, item.bounds.center.z), true);
    }

    private void Look(Vector3 position, float pitch) => _player.transform.SetPositionAndRotation(position, Quaternion.Euler(pitch, 0, 0));

    // A flat stage with a painted background, one unit for every 100 pixels.
    private void Flat(Sprite background)
    {
        foreach (GameObject item in _scene.GetRootGameObjects()) Object.DestroyImmediate(item);
        Follow(Eye("Player"));
        _player.transform.position = Vector3.back * 10;
        _player.orthographic = true;
        _player.orthographicSize = Height / 200f;
        if (background) Put(background, null, Vector2.zero, -100);
        else _player.backgroundColor = Art.Hex("0b1423");
    }

    private static SpriteRenderer Put(Sprite sprite, Material material, Vector2 at, int order, float scale = 1)
    {
        SpriteRenderer item = new GameObject("Sprite").AddComponent<SpriteRenderer>();
        item.sprite = sprite;
        if (material) item.sharedMaterial = material;
        item.sortingOrder = order;
        item.transform.position = at;
        item.transform.localScale = Vector3.one * scale;
        return item;
    }

    private IEnumerator Compare(string name, Action none, Action before, Action after)
    {
        foreach (bool on in new[] { false, true })
        {
            string id = name + (on ? "-after" : "-before");
            none();
            yield return Read(id + "-empty", Array.Empty<Renderer>());
            (on ? after : before)();
            yield return Read(id, Array.Empty<Renderer>());
            Save(_player, id + "-screen");
        }
    }

    [UnityTest]
    public IEnumerator Batches()
    {
        Open();

        // 1. Eight different things that never move. They share a material, so one batch holds them all.
        Stage();
        Look(new Vector3(0, 11.5f, -4.5f), 36.5f);
        Vector3[] spots =
        {
            new Vector3(-6.4f, 0, 13), new Vector3(-2f, 0, 13), new Vector3(2.2f, 0, 13), new Vector3(-4.7f, 0, 6.6f), new Vector3(-.9f, 0, 6.6f),
            new Vector3(2f, 0, 6.6f), new Vector3(4.7f, 0, 6.2f), new Vector3(6.6f, 0, 13)
        };
        MeshRenderer[] items = Toy.Village().Select((mesh, i) => Place(mesh, _toy, spots[i])).ToArray();
        Tops("draws-before", items);
        Frame("draws-after", _player, items);
        yield return Pair("draws", items, on =>
        {
            if (!on) return;
            foreach (MeshRenderer item in items) item.enabled = true;
            StaticBatchingUtility.Combine(items.Select(item => item.gameObject).ToArray(), new GameObject("Village"));
        }, null, 1, 0, null);

        // 2. Twelve copies of one tree.
        Stage();
        Look(new Vector3(0, 13, -5), 42);
        Material pine = Paint("Toy");
        items = Enumerable.Range(0, 12).Select(i => Place(Toy.Tree(false), pine, new Vector3(-6.3f + i % 4 * 4.2f + (i / 4 % 2 - .5f) * .9f, 0, 14.6f - i / 4 * 4.7f))).ToArray();
        foreach (MeshRenderer item in items) item.GetComponent<MeshFilter>().sharedMesh = items[0].GetComponent<MeshFilter>().sharedMesh;
        Tops("instances-before", items);
        Frame("instances-after", _player, items);
        yield return Pair("instances", items, on => pine.enableInstancing = on, null, 1, 0, null);

        // 3. A car of eight parts, then the same car as one mesh.
        Stage();
        Trees(_toy, new Vector3(-6.5f, 0, 19), new Vector3(5.8f, 0, 17), new Vector3(9f, 0, 25), new Vector3(-12f, 0, 27));
        Transform car = new GameObject("Car").transform;
        MeshRenderer[] parts = Toy.Car().Select(mesh => Place(mesh, _toy, Vector3.zero)).ToArray();
        var joined = new Mesh { name = "Car" };
        joined.CombineMeshes(parts.Select(part => new CombineInstance { mesh = part.GetComponent<MeshFilter>().sharedMesh, transform = Matrix4x4.identity }).ToArray(), true);
        MeshRenderer whole = Place(joined, _toy, Vector3.zero);
        foreach (MeshRenderer part in parts.Append(whole)) part.transform.SetParent(car, false);
        car.SetPositionAndRotation(new Vector3(0, 0, 11), Quaternion.Euler(0, 24, 0));
        yield return Pair("combine", parts.Append(whole).ToArray(), on =>
        {
            foreach (MeshRenderer part in parts) part.enabled = !on;
            whole.enabled = on;
        }, null, 1, 0, null);
        car.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
        foreach (GameObject item in _scene.GetRootGameObjects()) if (item.name == "Tree") item.SetActive(false);
        Shader.SetGlobalColor("_ToySky", Color.clear);
        Aim(new Vector3(.1f, 1.35f, 0), 28, 14.5f, -24);
        foreach (MeshRenderer part in parts) part.enabled = false;
        whole.enabled = true;
        Save(_map, "combine-after");
        Frame("combine-after", _map, new Renderer[] { whole });
        whole.enabled = false;
        // Pull the parts apart so that each one can carry its number.
        Vector3[] apart = { Vector3.zero, new Vector3(0, 1.5f, 0), new Vector3(-.4f, .06f, -2f), new Vector3(.7f, .06f, -2f), new Vector3(-2.7f, .5f, 1.5f), new Vector3(1.5f, .7f, 2.4f), new Vector3(1.4f, .1f, -.6f), new Vector3(1.4f, .1f, .5f) };
        for (int i = 0; i < parts.Length; i++)
        {
            parts[i].enabled = true;
            parts[i].transform.localPosition = apart[i];
            Bounds bounds = parts[i].bounds;
            Note("combine-before", _map, i == 0 ? bounds.center + new Vector3(0, .1f, -1) : bounds.center + Vector3.up * bounds.extents.y, true);
        }
        Save(_map, "combine-before");
        Shader.SetGlobalColor("_ToySky", Sky);

        // 4. Balloons in eight colors. A material for each color, or one material and the sprite color.
        Shader plain = Shader.Find("Sprites/Default");
        var shared = new Material(plain);
        Flat(Art.Clouds(Width, Height));
        Color[] colors = new[] { "e8443a", "ffa63d", "ffd93b", "4fbf5f", "35b3c4", "4a7df0", "9a62e0", "f06fae" }.Select(Art.Hex).ToArray();
        Sprite shape = Art.Balloon();
        SpriteRenderer[] sprites = colors.Select((_, i) => Put(shape, shared, new Vector2(-4.27f + 1.22f * i, i % 2 == 0 ? .85f : -.55f), i, 1.15f)).ToArray();
        Material[] own = colors.Select(color => new Material(plain) { color = color }).ToArray();
        Tops("tint-before", sprites);
        Frame("tint-after", _player, sprites, .13f);
        yield return Pair("tint", sprites, on =>
        {
            for (int i = 0; i < sprites.Length; i++)
            {
                sprites[i].sharedMaterial = on ? shared : own[i];
                sprites[i].color = on ? colors[i] : Color.white;
            }
        }, null, 1, 0, null);

        // 5. Six plates with an apple on each, from two pictures. The order decides how often the picture changes.
        Flat(Art.Table(Width, Height));
        Sprite plate = Art.Plate(), apple = Art.Apple();
        Vector2 Seat(int i) => new Vector2(-3.3f + i % 3 * 3.3f, i < 3 ? 1.55f : -1.55f);
        SpriteRenderer[] plates = Enumerable.Range(0, 6).Select(i => Put(plate, shared, Seat(i), 0, 1.4f)).ToArray();
        SpriteRenderer[] apples = Enumerable.Range(0, 6).Select(i => Put(apple, shared, Seat(i) + Vector2.up * .06f, 1, 1.15f)).ToArray();
        for (int i = 0; i < 6; i++)
        {
            Note("sorting-before", _player, Seat(i) + new Vector2(-.95f, .72f), true);
            Note("sorting-before", _player, Seat(i) + new Vector2(.05f, .1f), true);
        }
        Frame("sorting-first", _player, plates);
        Frame("sorting-second", _player, plates);
        yield return Pair("sorting", plates.Concat(apples).ToArray(), on =>
        {
            for (int i = 0; i < 6; i++)
            {
                plates[i].sortingOrder = on ? 0 : 2 * i;
                apples[i].sortingOrder = on ? 1 : 2 * i + 1;
            }
        }, null, 1, 0, null);
        foreach (SpriteRenderer item in apples) item.enabled = false;
        Save(_player, "sorting-first");

        // 6. An island of four kinds of tile. Four pictures, or all four in one picture.
        Flat(null);
        Grid grid = new GameObject("Island").AddComponent<Grid>();
        grid.cellSize = new Vector3(Art.Tile / 100f, Art.Tile / 100f, 0);
        grid.transform.position = new Vector3(-8, -5) * Art.Tile / 100f;
        var map = new GameObject("Ground", typeof(Tilemap), typeof(TilemapRenderer));
        map.transform.SetParent(grid.transform, false);
        Tilemap tiles = map.GetComponent<Tilemap>();
        TilemapRenderer ground = map.GetComponent<TilemapRenderer>();
        ground.mode = TilemapRenderer.Mode.Chunk;
        ground.sharedMaterial = shared;
        void Lay(bool together, int only = -1)
        {
            Tile[] kinds = Art.Tiles(together).Select(sprite =>
            {
                Tile tile = ScriptableObject.CreateInstance<Tile>();
                tile.sprite = sprite;
                return tile;
            }).ToArray();
            tiles.ClearAllTiles();
            for (int y = 0; y < Island.Length; y++)
            for (int x = 0; x < Island[y].Length; x++)
            {
                int kind = "GSWR".IndexOf(Island[y][x]);
                if (only < 0 || only == kind) tiles.SetTile(new Vector3Int(x, Island.Length - 1 - y, 0), kinds[kind]);
            }
        }
        yield return Pair("tiles", new Renderer[] { ground }, on => Lay(on), null, 1, 0, null);
        Whole("tiles-after");
        for (int i = 0; i < 4; i++)
        {
            Lay(false, i);
            yield return null;
            Save(_player, "tiles-" + (i + 1));
            Whole("tiles-" + (i + 1));
        }

        // 7. Four lamps at night. Their glow has a core and a ring, in two passes or in one.
        Shader.SetGlobalColor("_ToySky", Night);
        Shader.SetGlobalFloat("_ToyNight", 1);
        Shader.SetGlobalVector("_GlowShow", Vector2.one);
        Stage();
        Look(new Vector3(0, 2.7f, 0), 3);
        _player.backgroundColor = Night;
        Material twice = Paint("GlowTwice"), once = Paint("GlowOnce");
        Mesh glow = Toy.Disc(1.1f);
        spots = new[] { new Vector3(-3.1f, 2.9f, 7.6f), new Vector3(-1.2f, 2.9f, 9.4f), new Vector3(1.1f, 2.9f, 7.6f), new Vector3(3.9f, 2.9f, 9.4f) };
        foreach (Vector3 spot in spots) Place(Toy.Post(), _toy, new Vector3(spot.x, 0, spot.z), 0);
        items = spots.Select(spot => Place(glow, twice, spot)).ToArray();
        foreach (MeshRenderer item in items) item.transform.rotation = _player.transform.rotation;
        foreach (string view in new[] { "passes-core", "passes-ring", "passes-after" })
        foreach (Vector3 spot in spots) Note(view, _player, spot + Vector3.up * .85f, true);
        yield return Pair("passes", items, on =>
        {
            foreach (MeshRenderer item in items) item.sharedMaterial = on ? once : twice;
        }, null, 1, 0, null);
        Shader.SetGlobalVector("_GlowShow", Vector2.right);
        Save(_player, "passes-core");
        Shader.SetGlobalVector("_GlowShow", Vector2.up);
        Save(_player, "passes-ring");
        Shader.SetGlobalVector("_GlowShow", Vector2.one);
        Shader.SetGlobalFloat("_ToyNight", 0);
        Shader.SetGlobalColor("_ToySky", Sky);

        // 8. One tree and twelve mushrooms in the sun. Every shadow is one more draw of its model.
        Material toy = _toy;
        _toy = Paint("Shade");
        Stage();
        _toy.name = "Shade";
        _scene.GetRootGameObjects().First(item => item.name == "Ground").GetComponent<MeshRenderer>().receiveShadows = true;
        Look(new Vector3(0, 5.6f, 0), 27);
        QualitySettings.shadows = UnityEngine.ShadowQuality.HardOnly;
        QualitySettings.shadowResolution = UnityEngine.ShadowResolution.VeryHigh;
        QualitySettings.shadowDistance = 40;
        QualitySettings.shadowCascades = 1;
        Light sun = new GameObject("Sun").AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.shadows = LightShadows.Hard;
        sun.transform.rotation = Quaternion.Euler(42, 62, 0);
        MeshRenderer tree = Place(Toy.Tree(false), _toy, new Vector3(-3.4f, 0, 12.6f));
        Mesh mushroom = Toy.Mushroom();
        items = new[] { new Vector2(1.9f, 13.9f), new Vector2(4.6f, 13.4f), new Vector2(.6f, 11.6f), new Vector2(3.2f, 11.4f), new Vector2(5.4f, 10.9f), new Vector2(-1.2f, 9.8f),
            new Vector2(1.5f, 9.4f), new Vector2(3.9f, 9f), new Vector2(-3.4f, 8.6f), new Vector2(-.6f, 7.7f), new Vector2(2.2f, 7.4f), new Vector2(-2.5f, 6.8f) }
            .Select(spot => Place(mushroom, _toy, new Vector3(spot.x, 0, spot.y))).ToArray();
        foreach (MeshRenderer item in items) item.transform.localScale = Vector3.one * 2.4f;
        void Cast(bool large, bool small)
        {
            tree.shadowCastingMode = large ? ShadowCastingMode.On : ShadowCastingMode.Off;
            foreach (MeshRenderer item in items) item.shadowCastingMode = small ? ShadowCastingMode.On : ShadowCastingMode.Off;
        }
        yield return Compare("casters", () => Cast(false, false), () => Cast(true, true), () => Cast(true, false));
        foreach (string view in new[] { "casters-before", "casters-after" })
        foreach (MeshRenderer item in items.Prepend(tree))
        {
            Vector3 middle = item.transform.position + Vector3.up * (item == tree ? 1.3f : .62f), sunlight = sun.transform.forward;
            Note(view, _player, middle - sunlight * (middle.y / sunlight.y), view == "casters-before" || item == tree);
        }
        _toy = toy;

        // 9. Four full-screen effects wait at strength 0. Each still copies the whole screen.
        Stage();
        Trees(_toy, new Vector3(-3.6f, 0, 11), new Vector3(4.3f, 0, 13), new Vector3(-6.6f, 0, 17), new Vector3(7.4f, 0, 18));
        Place(Toy.SimpleHouse(), _toy, new Vector3(.4f, 0, 13)).transform.rotation = Quaternion.Euler(0, 24, 0);
        FlashPass[] effects = new[] { "e3241f", "39c24a", "58c4ff", "a04df0" }.Select(color =>
        {
            FlashPass effect = _player.gameObject.AddComponent<FlashPass>();
            effect.paint = Paint("Flash");
            effect.paint.SetColor("_Color", Art.Hex(color));
            return effect;
        }).ToArray();
        void Run(bool on) { foreach (FlashPass effect in effects) effect.enabled = on; }
        yield return Compare("blit", () => Run(false), () => Run(true), () => Run(false));
        for (int i = 0; i < effects.Length; i++)
        {
            effects[i].enabled = true;
            effects[i].paint.SetFloat("_Strength", 1);
            Save(_player, "blit-" + (i + 1));
            Whole("blit-" + (i + 1));
            effects[i].enabled = false;
        }

        File.WriteAllText(Path.Combine(_run, "frames", "batch.json"), JsonUtility.ToJson(_record, true));
        foreach (GameObject item in _scene.GetRootGameObjects()) Object.DestroyImmediate(item);
    }
}
