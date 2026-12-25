using System.Collections;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

// Each comparison changes a single candidate in the same isolated Play Mode scene.
static partial class GateTrials
{
    public static IEnumerator Meshes(Camera cam, ReadView view, Mesh cube, Material surface)
    {
        cam.transform.SetPositionAndRotation(new Vector3(0, 3, 9), Quaternion.Euler(16, 0, 0));
        // Eight fences in this lane, another sixteen in two lanes outside the camera.
        var pieces = Enumerable.Range(0, 24).Select(i => new CombineInstance {
            mesh = cube,
            transform = Matrix4x4.TRS(new Vector3((i % 4 - 1.5f) * 1.875f + i / 8 * 32,
                1, 13 + (i / 4 % 2) * 4), Quaternion.identity, new Vector3(1.25f, 2, .25f))
        }).ToArray();
        MeshRenderer Section(Mesh mesh, string name)
        {
            var o = new GameObject(name);
            o.AddComponent<MeshFilter>().sharedMesh = mesh;
            var r = o.AddComponent<MeshRenderer>();
            r.sharedMaterials = Enumerable.Repeat(surface, mesh.subMeshCount).ToArray();
            r.shadowCastingMode = ShadowCastingMode.Off;
            return r;
        }
        var piecesByLane = pieces.Select(part => {
            var r = Section(cube, "Fence");
            r.transform.position = part.transform.GetColumn(3);
            r.transform.localScale = part.transform.lossyScale;
            return r;
        }).ToArray();
        yield return view.Capture("fences-separate");
        foreach (var r in piecesByLane.Take(8)) Object.Destroy(r.gameObject);
        IEnumerator CaptureGroup(int count, bool join, string name)
        {
            var combined = new Mesh();
            combined.CombineMeshes(pieces.Take(count).ToArray(), join);
            Assert.AreEqual(join ? 1 : count, combined.subMeshCount);
            var batch = Section(combined, name);
            yield return view.Capture(name);
            Object.Destroy(batch.gameObject);
            Object.Destroy(combined);
        }
        yield return CaptureGroup(8, false, "fences-sections");
        yield return CaptureGroup(8, true, "fences-lane");
        foreach (var r in piecesByLane.Skip(8)) Object.Destroy(r.gameObject);
        yield return CaptureGroup(24, true, "fences-all");
    }

    public static IEnumerator Sprites(ReadView view, SpriteRenderer sign)
    {
        var img = new Texture2D(18, 18, TextureFormat.RGBA32, false) {filterMode = FilterMode.Point};
        for (int y = 0; y < 18; y++) for (int x = 0; x < 18; x++) {
            float radius = Mathf.Abs(x - 8.5f) + Mathf.Abs(y - 8.5f);
            img.SetPixel(x, y, radius > 9 ? Color.clear : radius > 7 ? new Color32(17, 43, 66, 255)
                : radius > 4 ? new Color32(36, 220, 191, 255) : new Color32(215, 255, 210, 255));
        }
        img.Apply();
        var gem = Sprite.Create(img, new Rect(0,0,18,18), Vector2.one * .5f, 10, 0, SpriteMeshType.FullRect);
        var actors = Enumerable.Range(0, 12).Select(i => {
            var sr = Object.Instantiate(sign);
            if (i % 2 == 1) sr.sprite = gem;
            sr.transform.position = new Vector3((i % 6 - 2.5f) * 2.5f, -1.5f + i / 6 * 2.55f, 0);
            return sr;
        }).ToArray();
        foreach (bool overlap in new[]{false, true}) {
            if (overlap) actors[1].transform.position = actors[2].transform.position + new Vector3(-.55f, .25f, 0);
            string tag = overlap ? "cross" : "apart";
            for (int i = 0; i < actors.Length; i++) actors[i].sortingOrder = 1 + i;
            yield return view.Capture(tag + "-alternating");
            for (int i = 0; i < actors.Length; i++) actors[i].sortingOrder = 2 + i / 2 + (i % 2) * 6;
            yield return view.Capture(tag + "-grouped");
            if (overlap) {
                // Preserve this pair's original order. The other ten sprites do not intersect.
                actors[1].sortingOrder = 1;
                yield return view.Capture("cross-preserved");
            }
        }
        foreach (var item in actors) Object.Destroy(item.gameObject);
        Object.Destroy(gem);
        Object.Destroy(img);
    }
}
