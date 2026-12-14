using UnityEngine;
using static UnityEngine.Mathf;

// Elliptical sections in metres. The longitudinal seam runs down the back.
static class Tailor
{
    public static Material Dye(int rgb, string art = null)
    {
        var ink = new Material(Resources.Load<Shader>("Suit"));
        ink.color = new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255);
        if (art != null) ink.mainTexture = Resources.Load<Texture2D>(art);
        return ink;
    }

    public static Transform Node(Transform parent, string name)
    {
        var t = new GameObject(name).transform;
        t.SetParent(parent, false);
        return t;
    }

    public static Transform Sew(Transform parent, string name, Material dye, int steps, params Vector4[] rings)
    {
        var t = Node(parent, name);
        int stride = steps + 1;
        var v = new Vector3[stride * rings.Length];
        var normals = new Vector3[v.Length];
        var uv = new Vector2[v.Length];
        var tris = new int[(rings.Length - 1) * steps * 6];
        int k = 0;
        for (int j = 0; j < rings.Length; j++)
        {
            Vector4 r = rings[j];
            Vector4 dr = rings[Min(rings.Length - 1, j + 1)] - rings[Max(0, j - 1)];
            for (int m = 0; m <= steps; m++)
            {
                int a = j * stride + m;
                float u = (float)m / steps, angle = (u - .5f) * PI * 2;
                float s = Sin(angle), c = Cos(angle);
                v[a] = new Vector3(s * r.y, r.x, c * r.z + r.w);
                normals[a] = Vector3.Cross(new Vector3(c * r.y, 0, -s * r.z),
                    new Vector3(s * dr.y, dr.x, c * dr.z + dr.w)).normalized;
                uv[a] = new Vector2(u, InverseLerp(rings[0].x, rings[^1].x, r.x));
                if (j == 0 || m == 0) continue;
                tris[k++] = a - stride - 1; tris[k++] = a - stride; tris[k++] = a;
                tris[k++] = a - stride - 1; tris[k++] = a; tris[k++] = a - 1;
            }
        }
        var mesh = new Mesh { name = name, vertices = v, normals = normals, uv = uv, triangles = tris };
        t.gameObject.AddComponent<MeshFilter>().sharedMesh = mesh;
        t.gameObject.AddComponent<MeshRenderer>().sharedMaterial = dye;
        return t;
    }

    public static Vector4 R(float y, float x, float z, float center = 0) => new Vector4(y, x, z, center);

    public static void Link(Transform part, Vector3 from, Vector3 to)
    {
        var axis = to - from;
        part.localPosition = from;
        part.localScale = new Vector3(1, axis.magnitude, 1);
        part.localRotation = Quaternion.FromToRotation(Vector3.up, axis);
    }

    public static LineRenderer Thread()
    {
        var line = new GameObject("Silk filament").AddComponent<LineRenderer>();
        var dye = Dye(0xffffff);
        dye.SetFloat("_Thread", 1);
        line.sharedMaterial = dye;
        line.startWidth = .011f;
        line.endWidth = .20f;
        line.numCornerVertices = 3;
        line.enabled = false;
        return line;
    }
}