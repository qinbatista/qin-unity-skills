using UnityEngine;

// One full-screen effect on the player camera. It costs a draw even at strength 0.
public sealed class FlashPass : MonoBehaviour
{
    public Material paint;
    private void OnRenderImage(RenderTexture from, RenderTexture to) => Graphics.Blit(from, to, paint);
}
