using UnityEngine;

// Camera color alpha carries log depth from the city and costume shaders.
[RequireComponent(typeof(Camera))]
sealed class Press : MonoBehaviour
{
    Material ink;

    void OnEnable()
    {
        var view = GetComponent<Camera>();
        view.allowHDR = true;
        view.allowMSAA = false;
        ink = new Material(Resources.Load<Shader>("Press"));
        Shader.SetGlobalTexture("_Pigment", Resources.Load<Texture2D>("Pigment"));
        Shader.SetGlobalTexture("_Posters", Resources.Load<Texture2D>("Broadway"));
    }

    void OnRenderImage(RenderTexture src, RenderTexture dest)
    {
        int w = Mathf.Max(1, src.width / 5), h = Mathf.Max(1, src.height / 5);
        var a = RenderTexture.GetTemporary(w, h, 0, RenderTextureFormat.ARGBHalf);
        var b = RenderTexture.GetTemporary(w, h, 0, RenderTextureFormat.ARGBHalf);
        Graphics.Blit(src, a, ink, 0);
        Graphics.Blit(a, b, ink, 1);
        ink.SetTexture("_Glow", b);
        Graphics.Blit(src, dest, ink, 2);
        RenderTexture.ReleaseTemporary(b);
        RenderTexture.ReleaseTemporary(a);
    }

    void OnDisable() { Destroy(ink); }
}