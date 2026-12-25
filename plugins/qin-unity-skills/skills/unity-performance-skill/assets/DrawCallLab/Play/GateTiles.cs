using System.Collections;
using UnityEngine;
using UnityEngine.Tilemaps;
using Object = UnityEngine.Object;

static partial class GateTrials
{
    public static IEnumerator Tiles(ReadView view)
    {
        // A rooftop path fits in one chunk. Tile, geometry and neighbors stay fixed.
        var grid = new GameObject("Roof grid", typeof(Grid));
        var go = new GameObject("Paving", typeof(Tilemap), typeof(TilemapRenderer));
        go.layer = 9;
        go.transform.SetParent(grid.transform);
        go.transform.localPosition = new Vector3(-7,-2.5f,0);
        var field = go.GetComponent<Tilemap>();
        var renderer = go.GetComponent<TilemapRenderer>();
        renderer.sortingOrder = 3;
        renderer.sharedMaterial = new Material(Shader.Find("Sprites/Default"));
        Texture2D Texture(int width) =>
            new Texture2D(width,16,TextureFormat.RGBA32,false) {filterMode=FilterMode.Point};
        var sheet = Texture(32);
        for (int x = 0; x < 32; x++) for (int y = 0; y < 16; y++) {
            int u = x % 16;
            var main = x < 16 ? new Color32(78,118,150,255) : new Color32(41,79,116,255);
            var pixel = u == 0 || y == 0 ? new Color32(18,32,56,255)
                : u == 1 || y == 15 ? new Color32(112,165,193,255)
                : x >= 16 && Mathf.Abs(u-8)+Mathf.Abs(y-8)<5 ? new Color32(250,197,91,255)
                : main;
            sheet.SetPixel(x,y,pixel);
        }
        sheet.Apply();
        foreach (bool packed in new[]{false,true}) {
            var tiles = new Tile[2];
            for (int i = 0; i < 2; i++) {
                var tex = packed ? sheet : Texture(16);
                if (!packed) {
                    tex.SetPixels(sheet.GetPixels(i*16,0,16,16));
                    tex.Apply();
                }
                var tile = ScriptableObject.CreateInstance<Tile>();
                tile.sprite = Sprite.Create(tex,new Rect(packed ? i*16 : 0,0,16,16),Vector2.one*.5f,16,0,SpriteMeshType.FullRect);
                tiles[i] = tile;
            }
            for (int x=0;x<14;x++) for (int y=0;y<4;y++)
                field.SetTile(new Vector3Int(x,y,0),tiles[(x+y)%2]);
            field.RefreshAllTiles();
            string name = packed ? "tilepage" : "tilepair";
            // The two output sizes are separate controlled pairs. Never compare across scales.
            go.transform.localScale = Vector3.one;
            renderer.mode = TilemapRenderer.Mode.Chunk;
            yield return view.Capture(name+"-50px");
            go.transform.localScale = new Vector3(.96f, .96f, 1);
            renderer.mode = TilemapRenderer.Mode.Individual;
            yield return view.Capture(name+"-individual");
            renderer.mode = TilemapRenderer.Mode.Chunk;
            yield return view.Capture(name+"-chunk");
            field.ClearAllTiles();
            foreach (var tile in tiles) {
                if (!packed) Object.Destroy(tile.sprite.texture);
                Object.Destroy(tile.sprite);
                Object.Destroy(tile);
            }
        }
        Object.Destroy(sheet);
        Object.Destroy(renderer.sharedMaterial);
        Object.Destroy(grid);
    }
}
