using UnityEngine;
using System.Collections.Generic;

// Keep only one mesh per Blender prototype. Draw in local groups for distance culling.
sealed class RoofKit
{
    [System.Serializable]
    public class Part
    {
        public float[] vertices = null;
        public int[] faces = null, colors = null;

        public Mesh Build(string name)
        {
            var v = new Vector3[faces.Length];
            var c = new Color32[v.Length];
            var indices = new int[v.Length];
            for (int j = 0; j < v.Length; j++)
            {
                int k = faces[j] * 3, rgb = colors[j / 3];
                v[j] = new Vector3(vertices[k], vertices[k + 1], vertices[k + 2]);
                c[j] = new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 17);
                indices[j] = j;
            }
            var m = new Mesh { name = name, vertices = v, colors32 = c, triangles = indices };
            m.RecalculateNormals();
            m.UploadMeshData(true);
            return m;
        }
    }

    [System.Serializable]
    class Kit
    {
        public Part Cistern = null, Rotor = null, Lantern = null, PlaneTree = null;
    }

    public readonly Mesh tank, fan, spire, tree;
    readonly Material mat;
    readonly Dictionary<(Mesh, int, int), List<Matrix4x4>> groups = new();

    public RoofKit(Material material)
    {
        mat = material;
        mat.enableInstancing = true;
        var data = JsonUtility.FromJson<Kit>(Resources.Load<TextAsset>("SilkKit").text);
        tank = data.Cistern.Build("Cistern");
        spire = data.Lantern.Build("Lantern");
        fan = data.Rotor.Build("Rotor");
        tree = data.PlaneTree.Build("Plane tree");
    }

    public void Add(Mesh mesh, Vector3 basePoint, Vector3 scale, float yaw = 0)
    {
        var key = (mesh, Mathf.FloorToInt(basePoint.x / 344), Mathf.FloorToInt(basePoint.z / 336));
        if (!groups.TryGetValue(key, out var matrices)) groups[key] = matrices = new List<Matrix4x4>();
        matrices.Add(Matrix4x4.TRS(basePoint, Quaternion.Euler(0, yaw, 0), scale));
    }

    public void Draw(Camera view, float reach)
    {
        var settings = new RenderParams(mat) { camera = view };
        foreach (var entry in groups)
        {
            var (mesh, x, z) = entry.Key;
            float range = mesh == fan ? 230 : mesh == tree ? 510 : mesh == tank ? 720 : mesh == spire ? reach : 285;
            Vector3 delta = view.transform.position - new Vector3(x * 344 + 172, 0, z * 336 + 168);
            if (delta.x * delta.x + delta.z * delta.z > (range + 241) * (range + 241)) continue;
            var batch = entry.Value;
            for (int j = 0; j < batch.Count; j += 500)
                Graphics.RenderMeshInstanced(settings, mesh, 0, batch, Mathf.Min(500, batch.Count - j), j);
        }
    }
}