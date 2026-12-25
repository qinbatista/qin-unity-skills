#if UNITY_EDITOR
using System;
using UnityEngine;
using UnityEngine.U2D;

namespace Qin.UnityAssets
{
    // Optional Editor fixture for the receiving project's 2D SpriteShape package.
    // Create a sibling or child in a disposable scene. The caller owns A/B visibility and cleanup.
    public static class SpriteShapeTrial
    {
        public readonly struct Knot
        {
            public readonly Vector2 Position;
            public readonly Vector2 Left;
            public readonly Vector2 Right;
            public readonly float Height;

            public Knot(Vector2 position, Vector2 left = default, Vector2 right = default, float height = 1f)
            {
                Position = position;
                Left = left;
                Right = right;
                Height = height;
            }
        }

        public static SpriteShapeController Create(SpriteRenderer source, SpriteShape profile, Material material,
            Knot[] knots, SpriteShapeGeometryCreator creator = null)
        {
            if (!source || !source.gameObject.scene.IsValid() || source.flipX || source.flipY ||
                source.maskInteraction != SpriteMaskInteraction.None || !material)
                throw new ArgumentException("Use a live unflipped, unmasked source and an edge material.");
            if (!profile || profile.angleRanges.Count != 1 || profile.angleRanges[0].sprites.Count != 1 ||
                profile.fillTexture || profile.useSpriteBorders)
                throw new ArgumentException("Use one open edge with one unbordered period and no fill.");
            Sprite edge = profile.angleRanges[0].sprites[0];
            if (!edge || edge.packed || edge.border != Vector4.zero || edge.rect !=
                new Rect(0, 0, edge.texture.width, edge.texture.height))
                throw new ArgumentException("Use a dedicated full-texture edge period.");
            if (knots == null || knots.Length < 2)
                throw new ArgumentException("Supply at least two distinct knots.");
            for (int i = 0; i < knots.Length; i++)
            {
                Knot point = knots[i];
                if (!float.IsFinite(point.Height + point.Position.sqrMagnitude +
                        point.Left.sqrMagnitude + point.Right.sqrMagnitude) || point.Height <= 0f ||
                    (i > 0 && point.Position == knots[i - 1].Position))
                    throw new ArgumentException("Check coordinates, duplicate knots and positive heights.");
            }
            GameObject instance = new GameObject("Sprite Shape trial");
            try
            {
                instance.layer = source.gameObject.layer;
                instance.transform.SetParent(source.transform, false);
                SpriteShapeController shape = instance.AddComponent<SpriteShapeController>();
                shape.autoUpdateCollider = false;
                shape.enableTangents = true;
                shape.spriteShape = profile;
                if (creator) shape.spriteShapeCreator = creator;
                Spline path = shape.spline;
                path.Clear();
                path.isOpenEnded = true;
                for (int i = 0; i < knots.Length; i++)
                {
                    Knot point = knots[i];
                    path.InsertPointAt(i, point.Position);
                    path.SetTangentMode(i, ShapeTangentMode.Broken);
                    path.SetLeftTangent(i, point.Left);
                    path.SetRightTangent(i, point.Right);
                    path.SetHeight(i, point.Height);
                }
                SpriteShapeRenderer renderer = shape.spriteShapeRenderer;
                renderer.sharedMaterials = new[] { material, material };
                renderer.sortingLayerID = source.sortingLayerID;
                renderer.sortingOrder = source.sortingOrder;
                renderer.color = source.color;
                shape.RefreshSpriteShape();
                shape.BakeMesh().Complete();
                return shape;
            }
            catch
            {
                UnityEngine.Object.DestroyImmediate(instance);
                throw;
            }
        }

        // Geometric budget, independent of the generator's actual UVs. Check the baked result on screen.
        public static float EstimatePeriods(SpriteShapeController shape, int steps = 64)
        {
            if (!shape || steps < 1 || !shape.spline.isOpenEnded || shape.spline.GetPointCount() < 2)
                throw new ArgumentException("Expected an open edge and a positive subdivision count.");
            Sprite edge = shape.spriteShape.angleRanges[0].sprites[0];
            Spline path = shape.spline;
            float distance = 0f;
            Vector3 previous = path.GetPosition(0);
            for (int i = 1; i < path.GetPointCount(); i++)
            {
                Vector3 start = previous;
                Vector3 end = path.GetPosition(i);
                Vector3 a = start + path.GetRightTangent(i - 1);
                Vector3 b = end + path.GetLeftTangent(i);
                for (int sample = 1; sample <= steps; sample++)
                {
                    float t = (float)sample / steps;
                    float u = 1f - t;
                    Vector3 next = u * u * u * start + 3f * u * t * (u * a + t * b) + t * t * t * end;
                    distance += Vector3.Distance(previous, next);
                    previous = next;
                }
            }
            return distance * edge.pixelsPerUnit / edge.rect.width;
        }
    }
}
#endif
