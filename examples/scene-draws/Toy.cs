using System.Collections.Generic;
using UnityEngine;

// Flat-shaded models built from a few primitives. Trees, mushrooms and dense models pass 300 vertices,
// so dynamic batching never merges them.
public sealed class Toy
{
    private readonly List<Vector3> _points = new List<Vector3>(), _normals = new List<Vector3>();
    private readonly List<Color> _colors = new List<Color>();
    private Matrix4x4 _place = Matrix4x4.identity;

    public Toy At(Vector3 position, Vector3 euler = default)
    {
        _place = Matrix4x4.TRS(position, Quaternion.Euler(euler), Vector3.one);
        return this;
    }

    private static Color Hex(string value) => ColorUtility.TryParseHtmlString("#" + value, out Color color) ? color : Color.magenta;

    private void Triangle(Vector3 a, Vector3 b, Vector3 c, Vector3 outward, Color color)
    {
        Vector3 normal = Vector3.Cross(b - a, c - a).normalized;
        if (Vector3.Dot(normal, outward) < 0)
        {
            (b, c) = (c, b);
            normal = -normal;
        }
        foreach (Vector3 point in new[] { a, b, c })
        {
            _points.Add(_place.MultiplyPoint3x4(point));
            _normals.Add(_place.MultiplyVector(normal));
            _colors.Add(color);
        }
    }

    private void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 outward, Color color)
    {
        Triangle(a, b, c, outward, color);
        Triangle(a, c, d, outward, color);
    }

    // Turn a profile of radius and height around the vertical axis.
    public Toy Lathe(string hex, int sides, params Vector2[] profile)
    {
        Color color = Hex(hex);
        float middle = (profile[0].y + profile[profile.Length - 1].y) / 2;
        for (int i = 1; i < profile.Length; i++)
        for (int k = 0; k < sides; k++)
        {
            Vector3 Point(Vector2 p, int step) => new Vector3(p.x * Mathf.Cos(step * 2 * Mathf.PI / sides), p.y, p.x * Mathf.Sin(step * 2 * Mathf.PI / sides));
            Vector2 low = profile[i - 1], high = profile[i];
            Vector3 a = Point(low, k), b = Point(low, k + 1), c = Point(high, k + 1), d = Point(high, k);
            bool flat = Mathf.Approximately(low.y, high.y);
            Vector3 outward = flat ? Vector3.up * (low.y < middle ? -1 : 1) : Vector3.ProjectOnPlane(a + b + c + d, Vector3.up);
            if (high.x > 0) Triangle(a, c, d, outward, color);
            if (low.x > 0) Triangle(a, b, c, outward, color);
        }
        return this;
    }

    public Toy Disc(string hex, float radius, float y)
    {
        for (int k = 0; k < 14; k++)
        {
            float a = k * Mathf.PI / 7, b = (k + 1) * Mathf.PI / 7;
            Triangle(new Vector3(0, y, 0), new Vector3(radius * Mathf.Cos(a), y, radius * Mathf.Sin(a)),
                new Vector3(radius * Mathf.Cos(b), y, radius * Mathf.Sin(b)), Vector3.up, Hex(hex));
        }
        return this;
    }

    public Toy Box(string hex, Vector3 center, Vector3 size)
    {
        for (int axis = 0; axis < 3; axis++)
        foreach (int side in new[] { -1, 1 })
        {
            Vector3 n = Vector3.zero, u = Vector3.zero, v = Vector3.zero;
            n[axis] = side * size[axis] / 2;
            u[(axis + 1) % 3] = size[(axis + 1) % 3] / 2;
            v[(axis + 2) % 3] = size[(axis + 2) % 3] / 2;
            Quad(center + n - u - v, center + n + u - v, center + n + u + v, center + n - u + v, n, Hex(hex));
        }
        return this;
    }

    // A gable roof along the x axis.
    public Toy Roof(string hex, float width, float depth, float bottom, float height)
    {
        Color color = Hex(hex);
        float x = width / 2, z = depth / 2, top = bottom + height;
        foreach (int side in new[] { -1, 1 })
        {
            Quad(new Vector3(-x, bottom, side * z), new Vector3(x, bottom, side * z), new Vector3(x, top, 0), new Vector3(-x, top, 0), new Vector3(0, 1, side), color);
            Triangle(new Vector3(side * x, bottom, -z), new Vector3(side * x, bottom, z), new Vector3(side * x, top, 0), new Vector3(side, 0, 0), color);
        }
        Quad(new Vector3(-x, bottom, -z), new Vector3(x, bottom, -z), new Vector3(x, bottom, z), new Vector3(-x, bottom, z), Vector3.down, color);
        return this;
    }

    // The first point is the eye. The others follow the edge of what it sees.
    public static Mesh Fan(params Vector2[] outline)
    {
        var toy = new Toy();
        Vector3 Lift(Vector2 p) => new Vector3(p.x, .05f, p.y);
        for (int i = 2; i < outline.Length; i++) toy.Triangle(Lift(outline[0]), Lift(outline[i - 1]), Lift(outline[i]), Vector3.up, Color.white);
        return toy.Build("View");
    }

    // Split every triangle in four without changing the shape.
    public Toy Dense()
    {
        while (_points.Count <= 300)
        {
            Vector3[] p = _points.ToArray(), n = _normals.ToArray();
            Color[] c = _colors.ToArray();
            _points.Clear();
            _normals.Clear();
            _colors.Clear();
            for (int i = 0; i < p.Length; i += 3)
            {
                Vector3 ab = (p[i] + p[i + 1]) / 2, bc = (p[i + 1] + p[i + 2]) / 2, ca = (p[i + 2] + p[i]) / 2;
                foreach (Vector3 point in new[] { p[i], ab, ca, ab, p[i + 1], bc, ca, bc, p[i + 2], ab, bc, ca })
                {
                    _points.Add(point);
                    _normals.Add(n[i]);
                    _colors.Add(c[i]);
                }
            }
        }
        return this;
    }

    public Mesh Build(string name)
    {
        var mesh = new Mesh { name = name };
        mesh.SetVertices(_points);
        mesh.SetNormals(_normals);
        mesh.SetColors(_colors);
        int[] order = new int[_points.Count];
        for (int i = 0; i < order.Length; i++) order[i] = i;
        mesh.SetTriangles(order, 0);
        mesh.RecalculateBounds();
        return mesh;
    }

    private static Vector2 P(float radius, float height) => new Vector2(radius, height);

    public static Mesh Tree(bool round)
    {
        Toy tree = new Toy().Disc("5fa04c", 1.35f, .02f).Lathe("7a5033", 14, P(.24f, 0), P(.18f, 1.2f));
        if (round) tree.Lathe("ffa63d", 14, P(0, .9f), P(.85f, 1.2f), P(1.2f, 1.9f), P(1.05f, 2.7f), P(.6f, 3.2f), P(0, 3.4f));
        else tree.Lathe("1f7d4d", 14, P(0, .8f), P(1.25f, .8f), P(0, 2.3f)).Lathe("28935a", 14, P(0, 1.6f), P(1f, 1.6f), P(0, 2.95f)).Lathe("36aa69", 14, P(0, 2.4f), P(.74f, 2.4f), P(0, 3.6f));
        return tree.Build("Tree");
    }

    public static Mesh Mushroom()
    {
        Toy cap = new Toy().Lathe("fff0d2", 14, P(.08f, 0), P(.06f, .2f))
            .Lathe("e8443a", 14, P(0, .17f), P(.2f, .17f), P(.19f, .24f), P(.13f, .32f), P(0, .36f));
        foreach (Vector3 dot in new[] { new Vector3(-.07f, .32f, -.09f), new Vector3(.09f, .31f, -.08f), new Vector3(.02f, .34f, .07f) })
            cap.Box("ffffff", dot, Vector3.one * .06f);
        return cap.Build("Mushroom");
    }

    public static Mesh Wall(float width, float height)
    {
        Toy wall = new Toy().Box("8b5a48", new Vector3(0, height / 2, 0), new Vector3(width, height, 1));
        const float w = 1.5f, h = .8f;
        for (int row = 0; row * h < height - .1f; row++)
        for (float x = -width / 2 - row % 2 * w / 2; x < width / 2; x += w)
        {
            float left = Mathf.Max(x + .05f, -width / 2), right = Mathf.Min(x + w - .05f, width / 2);
            if (right > left) wall.Box(((int)(x * 7) + row) % 3 == 0 ? "c98468" : "ba7157", new Vector3((left + right) / 2, row * h + h / 2, 0), new Vector3(right - left, h - .1f, 1.08f));
        }
        return wall.Build("Wall");
    }

    public static Mesh Ground() => new Toy().Box("78b85c", new Vector3(0, -.5f, 60), new Vector3(400, 1, 400)).Build("Ground");

    // Six separate models, or the same outline in one simple model.
    public static Mesh[] House() => new[]
    {
        new Toy().Box("ffe3b0", new Vector3(0, 1.1f, 0), new Vector3(3.4f, 2.2f, 2.8f)).Build("Walls"),
        new Toy().Roof("d9513f", 4f, 3.4f, 2.2f, 1.6f).Build("Roof"),
        new Toy().Box("80502f", new Vector3(-.75f, .75f, -1.42f), new Vector3(.9f, 1.5f, .12f)).Box("ffd66b", new Vector3(-.45f, .75f, -1.5f), Vector3.one * .12f).Build("Door"),
        new Toy().Box("ffffff", new Vector3(.8f, 1.25f, -1.41f), new Vector3(1.1f, .95f, .1f)).Box("61b7ea", new Vector3(.8f, 1.25f, -1.44f), new Vector3(.86f, .7f, .1f)).Build("Window"),
        new Toy().Box("8b93a5", new Vector3(1.1f, 3.2f, .5f), new Vector3(.55f, 1.5f, .55f)).Box("6d7588", new Vector3(1.1f, 3.98f, .5f), new Vector3(.72f, .16f, .72f)).Build("Chimney"),
        new Toy().Box("ffffff", new Vector3(0, .55f, -2.4f), new Vector3(3.8f, .14f, .1f)).Box("ffffff", new Vector3(-1.7f, .4f, -2.4f), new Vector3(.18f, .8f, .18f))
            .Box("ffffff", new Vector3(-.57f, .4f, -2.4f), new Vector3(.18f, .8f, .18f)).Box("ffffff", new Vector3(.57f, .4f, -2.4f), new Vector3(.18f, .8f, .18f))
            .Box("ffffff", new Vector3(1.7f, .4f, -2.4f), new Vector3(.18f, .8f, .18f)).Build("Fence")
    };

    // Eight different things that never move.
    public static Mesh[] Village() => new[]
    {
        Cottage().Dense().Build("Cottage"), Tree(false), Tree(true),
        new Toy().Box("ffffff", new Vector3(0, .95f, 0), new Vector3(4.2f, .18f, .12f)).Box("ffffff", new Vector3(0, .5f, 0), new Vector3(4.2f, .18f, .12f))
            .Box("ffffff", new Vector3(-1.9f, .65f, 0), new Vector3(.24f, 1.3f, .24f)).Box("ffffff", new Vector3(-.63f, .65f, 0), new Vector3(.24f, 1.3f, .24f))
            .Box("ffffff", new Vector3(.63f, .65f, 0), new Vector3(.24f, 1.3f, .24f)).Box("ffffff", new Vector3(1.9f, .65f, 0), new Vector3(.24f, 1.3f, .24f)).Dense().Build("Fence"),
        new Toy().Lathe("99a2b1", 7, P(1.25f, 0), P(1.1f, .7f), P(.5f, 1.25f), P(0, 1.35f)).Dense().Build("Rock"),
        new Toy().Lathe("a8683c", 12, P(0, 0), P(.62f, 0), P(.78f, .7f), P(.62f, 1.4f), P(0, 1.4f)).Lathe("5b6270", 12, P(.74f, .3f), P(.79f, .45f)).Lathe("5b6270", 12, P(.79f, .95f), P(.74f, 1.1f)).Dense().Build("Barrel"),
        new Toy().Lathe("4b5266", 12, P(.35f, 0), P(.12f, .3f), P(.1f, 2.8f)).Lathe("ffd66b", 8, P(.22f, 2.8f), P(.42f, 3.4f)).Lathe("4b5266", 8, P(.55f, 3.4f), P(0, 3.85f)).Dense().Build("Lamp"),
        new Toy().Lathe("99a2b1", 12, P(1.05f, 0), P(1.05f, 1f), P(.8f, 1f)).Disc("56aee2", .82f, .8f).Box("80502f", new Vector3(-.95f, 1.5f, 0), new Vector3(.16f, 2f, .16f))
            .Box("80502f", new Vector3(.95f, 1.5f, 0), new Vector3(.16f, 2f, .16f)).Roof("d9513f", 2.6f, 1.8f, 2.4f, .8f).Dense().Build("Well")
    };

    // Eight parts of a car. Each keeps its own place, so the parts also fit when joined.
    public static Mesh[] Car()
    {
        Toy Wheel(float x, float z) => new Toy().At(new Vector3(x, .45f, z), new Vector3(90, 0, 0)).Lathe("2f3646", 16, P(0, -.18f), P(.5f, -.18f), P(.5f, .18f), P(0, .18f)).Lathe("cfd6e2", 16, P(0, -.2f), P(.26f, -.2f), P(.26f, .2f), P(0, .2f));
        return new[]
        {
            new Toy().Box("e8443a", new Vector3(0, .85f, 0), new Vector3(4.2f, .75f, 1.9f)).Dense().Build("Body"),
            new Toy().Box("f7f9fc", new Vector3(-.25f, 1.6f, 0), new Vector3(2.1f, .8f, 1.6f)).Box("61b7ea", new Vector3(-.25f, 1.6f, 0), new Vector3(1.7f, .56f, 1.66f)).Box("61b7ea", new Vector3(-.25f, 1.6f, 0), new Vector3(2.16f, .56f, 1.3f)).Dense().Build("Cabin"),
            Wheel(-1.3f, -.95f).Dense().Build("Wheel"), Wheel(1.3f, -.95f).Dense().Build("Wheel"), Wheel(-1.3f, .95f).Dense().Build("Wheel"), Wheel(1.3f, .95f).Dense().Build("Wheel"),
            new Toy().Box("ffd66b", new Vector3(2.12f, .95f, -.6f), new Vector3(.12f, .3f, .4f)).Dense().Build("Light"), new Toy().Box("ffd66b", new Vector3(2.12f, .95f, .6f), new Vector3(.12f, .3f, .4f)).Dense().Build("Light")
        };
    }

    // A lamp for the night and the flat disc that carries its glow.
    public static Mesh Post() => new Toy().Lathe("6b7390", 12, P(.35f, 0), P(.12f, .3f), P(.1f, 2.6f)).Dense().Build("Post");

    public static Mesh Disc(float radius)
    {
        var mesh = new Mesh { name = "Glow" };
        const int sides = 128;
        var points = new Vector3[sides * 3];
        var uv = new Vector2[sides * 3];
        for (int i = 0; i < points.Length; i++)
        {
            float a = (i / 3 + (i % 3 == 2 ? 1 : 0)) * 2 * Mathf.PI / sides;
            uv[i] = i % 3 == 0 ? Vector2.zero : new Vector2(Mathf.Cos(a), -Mathf.Sin(a));
            points[i] = uv[i] * radius;
        }
        int[] order = new int[points.Length];
        for (int i = 0; i < order.Length; i++) order[i] = i;
        mesh.vertices = points;
        mesh.uv = uv;
        mesh.normals = System.Array.ConvertAll(points, _ => Vector3.back);
        mesh.SetTriangles(order, 0);
        mesh.RecalculateBounds();
        return mesh;
    }

    public static Mesh SimpleHouse() => Cottage().Build("Simple");

    private static Toy Cottage() => new Toy().Box("ffe3b0", new Vector3(0, 1.1f, 0), new Vector3(3.4f, 2.2f, 2.8f)).Roof("d9513f", 4f, 3.4f, 2.2f, 1.6f)
        .Box("80502f", new Vector3(-.75f, .75f, -1.42f), new Vector3(.9f, 1.5f, .12f)).Box("61b7ea", new Vector3(.8f, 1.25f, -1.42f), new Vector3(1f, .8f, .1f));
}
