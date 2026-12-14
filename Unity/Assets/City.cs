using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

sealed class City
{
    public readonly Vector3 spawn;
    readonly List<Chunk> chunks = new List<Chunk>();
    readonly List<Train> trains = new List<Train>();
    readonly Transform[] traffic = new Transform[72];
    readonly Material surface = new Material(Resources.Load<Shader>("City"));
    Vector3 last = Vector3.one * 10000;
    float lastDistance;

    class Chunk
    {
        public GameObject root;
        public Bounds bounds;
        public List<Bounds> boxes = new List<Bounds>();
        public GameObject physics;
    }

    class Train
    {
        public Transform body;
        public float start, end, y, z;
    }

    static Vector3 Read(BinaryReader stream) =>
        new Vector3(stream.ReadSingle(), stream.ReadSingle(), stream.ReadSingle());

    public City()
    {
        using var stream = new BinaryReader(new MemoryStream(Resources.Load<TextAsset>("Manhattan").bytes));
        spawn = Read(stream);
        int count = (int)stream.ReadSingle();
        for (int i = 0; i < count; i++)
        {
            var train = new Train
            {
                start = stream.ReadSingle(),
                end = stream.ReadSingle(),
                y = stream.ReadSingle(),
                z = stream.ReadSingle(),
                body = new GameObject("Express").transform
            };
            trains.Add(train);
            var cars = new Geometry();
            for (int j = 0; j < 7; j++)
                cars.Add(new Bounds(new Vector3(-j * 17, 1.8f, 0), new Vector3(16.6f, 3.5f, 3)), 13, 0xbcc6ce);
            cars.Finish(train.body.gameObject, surface);
        }
        var groups = new Dictionary<Vector2Int, List<(Bounds box, int style, int color)>>();
        count = (int)stream.ReadSingle();
        for (int i = 0; i < count; i++)
        {
            var b = new Bounds(Read(stream), Read(stream));
            int style = (int)stream.ReadSingle(), color = (int)stream.ReadSingle();
            var key = new Vector2Int(Mathf.FloorToInt(b.center.x / 344), Mathf.FloorToInt(b.center.z / 336));
            if (!groups.TryGetValue(key, out var group))
                groups[key] = group = new List<(Bounds, int, int)>();
            group.Add((b, style, color));
        }
        foreach (var group in groups.Values)
        {
            var chunk = new Chunk { root = new GameObject("City block"), bounds = group[0].box };
            var mesh = new Geometry();
            var random = new System.Random(group.Count);
            foreach (var item in group)
            {
                chunk.bounds.Encapsulate(item.box);
                chunk.boxes.Add(item.box);
                mesh.Add(item.box, item.style, item.color);
                var center = item.box.center;
                if (item.style == 12)
                {
                    for (int i = 0; i < 58; i++)
                    {
                        var foot = center + new Vector3(random.Next(-75, 76), .5f, random.Next(-33, 34));
                        float h = random.Next(4, 10);
                        mesh.Add(new Bounds(foot + Vector3.up * h * .3f, new Vector3(.42f, h * .6f, .42f)), 10, 0x705340);
                        mesh.Add(new Bounds(foot + Vector3.up * h * .74f, Vector3.one * h * .61f), 12,
                            i % 2 == 0 ? 0x567536 : 0x396852);
                    }
                }
                if (item.style == 11 && item.box.size.x == 172)
                {
                    for (int i = -2; i <= 2; i++)
                    {
                        var foot = center + new Vector3(i * 30, .5f, 33);
                        mesh.Add(new Bounds(foot + Vector3.up * 3, new Vector3(.18f, 6, .18f)), 10, 0x46515f);
                        mesh.Add(new Bounds(foot + Vector3.up * 6, new Vector3(.52f, .36f, 1.6f)), 15, 0xffcf82);
                    }
                }
                if (item.style < 10 && center.z < -84 && center.z > -490 && Mathf.Abs(center.x) < 172 &&
                    item.box.min.y < 1 && item.box.size.y > 27 && item.box.size.x > 12)
                {
                    var front = center + Vector3.forward * item.box.extents.z;
                    front.y = 16;
                    var panel = new Bounds(front, new Vector3(item.box.size.x * .8f, 18, .6f));
                    mesh.Add(panel, 16, random.Next(2) == 0 ? 0xf33665 : 0x25cce7);
                    chunk.boxes.Add(panel);
                }
            }
            mesh.Finish(chunk.root, surface);
            chunks.Add(chunk);
        }
        var sea = new Geometry();
        sea.Add(new Bounds(Vector3.down * 2, new Vector3(18000, 1, 18000)), 14, 0x23476a);
        sea.Finish(new GameObject("Water"), surface);
        for (int i = 0; i < traffic.Length; i++)
        {
            var car = new Geometry();
            car.Add(new Bounds(Vector3.up * .6f, new Vector3(1.9f, .9f, 4.6f)), 10, i % 3 == 0 ? 0xffad27 : 0x7b8699);
            car.Add(new Bounds(Vector3.up * 1.28f, new Vector3(1.74f, .62f, 2.65f)), 10, 0x314668);
            for (int s = -1; s <= 1; s += 2)
            {
                var lamp = new Vector3(.64f * s, .72f, 2.3f);
                car.Add(new Bounds(lamp, new Vector3(.42f, .25f, .1f)), 15, 0xffe6a8);
                lamp.z *= -1;
                car.Add(new Bounds(lamp, new Vector3(.42f, .25f, .1f)), 15, 0xf32b2b);
            }
            traffic[i] = new GameObject("Traffic").transform;
            car.Finish(traffic[i].gameObject, surface);
        }
    }

    public void Update(Vector3 eye, float time, float distance)
    {
        for (int i = 0; i < traffic.Length; i++)
        {
            int sign = i % 2 == 0 ? 1 : -1;
            float avenue = Mathf.Round(eye.x / 172) + i % 3 - 1;
            float z = eye.z + Mathf.Repeat(41 * i + sign * time * (11 + i % 5) - eye.z, 840) - 420;
            var car = traffic[i];
            car.gameObject.SetActive(Mathf.Abs(avenue) < 7 && z > -1300 && z < 1570);
            car.position = new Vector3(avenue * 172 + sign * (i % 4 < 2 ? 3 : 7), 0, z);
            car.rotation = Quaternion.Euler(0, sign == 1 ? 0 : 180, 0);
        }
        foreach (var t in trains)
            t.body.position = new Vector3(t.start + Mathf.Repeat(time * 23 + t.z * 17, t.end - t.start), t.y, t.z);
        if ((eye - last).sqrMagnitude < 225 && distance == lastDistance) return;
        lastDistance = distance;
        last = eye;
        foreach (var c in chunks)
        {
            float d = c.bounds.SqrDistance(eye);
            c.root.SetActive(d < distance * distance);
            if (d < 270 * 270 && !c.physics)
            {
                c.physics = new GameObject("Anchor surfaces");
                c.physics.transform.SetParent(c.root.transform);
                foreach (var box in c.boxes)
                {
                    var collider = c.physics.AddComponent<BoxCollider>();
                    collider.center = box.center;
                    collider.size = box.size;
                }
            }
            if (c.physics) c.physics.SetActive(d < 270 * 270);
        }
        Physics.SyncTransforms();
    }

    // One draw per district. Alpha stores the facade style, RGB the original palette.
    sealed class Geometry
    {
        readonly List<Vector3> vertices = new List<Vector3>();
        readonly List<Color32> colors = new List<Color32>();
        readonly List<int> indices = new List<int>();
        static readonly Vector3[] axes = { Vector3.right, Vector3.up, Vector3.forward };

        public void Add(Bounds b, int style, int rgb)
        {
            var color = new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, (byte)style);
            for (int i = 0; i < 3; i++)
                for (int sign = -1; sign <= 1; sign += 2)
                {
                    int j = (i + 1) % 3, k = (i + 2) % 3;
                    Vector3 center = b.center + axes[i] * (sign * b.extents[i]);
                    Vector3 a = axes[j] * b.extents[j], v = axes[k] * (sign * b.extents[k]);
                    int n = vertices.Count;
                    vertices.Add(center - a - v); vertices.Add(center + a - v);
                    vertices.Add(center + a + v); vertices.Add(center - a + v);
                    for (int m = 0; m < 4; m++) colors.Add(color);
                    indices.Add(n); indices.Add(n + 1); indices.Add(n + 2);
                    indices.Add(n); indices.Add(n + 2); indices.Add(n + 3);
                }
        }

        public void Finish(GameObject root, Material mat)
        {
            var mesh = new Mesh { indexFormat = IndexFormat.UInt32 };
            mesh.SetVertices(vertices);
            mesh.SetColors(colors);
            mesh.SetTriangles(indices, 0);
            mesh.RecalculateNormals();
            mesh.UploadMeshData(true);
            root.AddComponent<MeshFilter>().sharedMesh = mesh;
            root.AddComponent<MeshRenderer>().sharedMaterial = mat;
        }
    }
}
