using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;

sealed partial class City
{
    public readonly Vector3 spawn;
    readonly List<Chunk> chunks = new List<Chunk>();
    readonly List<Train> trains = new List<Train>();
    readonly Transform[] traffic = new Transform[72];
    public readonly RoofKit kit;
    readonly Material surface = new Material(Resources.Load<Material>("ManhattanInk"));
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
        kit = new RoofKit(surface);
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
            {
                var p = Vector3.left * (j * 17);
                cars.Add(new Bounds(p + Vector3.up * 1.8f, new Vector3(16.6f, 3.5f, 3)), 13, 0xbcc6ce);
                cars.Add(new Bounds(p + Vector3.up * .67f, new Vector3(16.62f, .27f, 3.04f)), 15, 0xea2144);
                cars.Add(new Bounds(p + Vector3.up * 3.65f, new Vector3(15.8f, .24f, 2.85f)), 10, 0x394260);
                for (int k = -1; k <= 1; k++)
                {
                    var vent = p + new Vector3(k * 5, 3.93f, 0);
                    cars.Add(new Bounds(vent, new Vector3(2.75f, .34f, 1.91f)), 10, 0x787899);
                    cars.Add(new Bounds(vent - Vector3.up * 2.2f, new Vector3(.091f, 3.31f, 3.03f)), 10, 0x232338);
                }
                if (j == 0) for (int s = -1; s <= 1; s += 2)
                    cars.Add(new Bounds(p + new Vector3(8.31f, .96f, s), new Vector3(.14f, .41f, .37f)), 15, 0xfff6d3);
            }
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
                var center = item.box.center;
                var size = item.box.size;
                var bottom = center - Vector3.up * item.box.extents.y;
                // The baked collision proxies stay in the physics list. Replace only their visuals.
                if (item.style == 10 && Mathf.Abs(size.x - 4.65f) < .001f && Mathf.Abs(size.y - 5.65f) < .001f)
                {
                    kit.Add(kit.tank, bottom - Vector3.up * 3, Vector3.one);
                    continue;
                }
                if (item.style == 10 && Mathf.Abs(size.x - .29f) < .001f && size.y >= 7 && size.z < .3f)
                {
                    kit.Add(kit.spire, bottom, new Vector3(.83f, size.y / 15.6f, .83f));
                    continue;
                }
                if (item.style == 10 && Mathf.Abs(size.x - .19f) < .001f && size.z < .2f && size.y == 3)
                    continue;
                bool perch = size.x == 2.4f && size.z == 1.4f && Mathf.Abs(item.box.max.y - 328) < .01f;
                mesh.Add(item.box, perch ? 25 : item.style, item.color);
                if (perch)
                {
                    mesh.Box(0, 327.85f, -205.49f, 2.41f, .04f, .04f, 0xfe1244, 15);
                    for (int k = -5; k <= 5; k++)
                        mesh.Box(k * .207f, 327.7f, -205.492f, .112f, .094f, .021f, 0x1a112a);
                }
                if (item.style == 10 && bottom.y > 12 && size.y >= 1 && size.y < 2.5f &&
                    size.x > 2 && size.x < 9 && size.z > 2 && size.z < 11)
                {
                    float width = Mathf.Min(size.x, size.z) * .79f;
                    kit.Add(kit.fan, bottom + Vector3.up * size.y, new Vector3(width, 1.7f, width));
                }
                if (item.style < 10 && size.y > 14 && size.x > 6)
                {
                    var cap = bottom + Vector3.up * (size.y - .23f);
                    mesh.Add(new Bounds(cap, new Vector3(size.x + .56f, .43f, size.z + .56f)), 10, 0x494264);
                    var lip = cap + Vector3.up * .26f;
                    int trim = item.style == 2 ? 0xf39f62 : 0x638bcc;
                    int finish = item.style == 2 || item.style == 4 ? 15 : 10;
                    for (int s = -1; s <= 1; s += 2)
                    {
                        mesh.Add(new Bounds(lip + Vector3.forward * s * (size.z * .5f + .21f), new Vector3(size.x + .62f, .12f, .19f)), finish, trim);
                        mesh.Add(new Bounds(lip + Vector3.right * s * (size.x * .5f + .21f), new Vector3(.19f, .12f, size.z + .22f)), finish, trim);
                    }
                    if (bottom.y < 1 && size.x > 12 && size.z > 12)
                    {
                        Frontage(item.box, item.style);
                        mesh.Add(new Bounds(bottom + Vector3.up * 4.6f, new Vector3(size.x + 1.7f, .43f, size.z + 1.7f)), 10, 0x272137);
                        mesh.Add(new Bounds(bottom + Vector3.up * 4.39f, new Vector3(size.x + 1.51f, .12f, size.z + 1.51f)), 15,
                            item.style % 2 == 0 ? 0xff7856 : 0x4abfcc);
                    }
                }
                if (item.style == 10 && size.x == 6.4f && size.z == 13)
                {
                    for (int k = 0; k < 16; k++)
                    {
                        float z = center.z - 6.08f + k * .81f;
                        mesh.Add(new Bounds(new Vector3(center.x, 148.004f, z), new Vector3(6.34f, .012f, .778f)), 10, 0x474564);
                        mesh.Add(new Bounds(new Vector3(-10.88f, 148.016f, z), new Vector3(.23f, .015f, .64f)), 18, 0xfabb4f);
                    }
                    mesh.Add(new Bounds(new Vector3(center.x, 148.022f, 24.32f), new Vector3(6.4f, .026f, .34f)), 18, 0xff9836);
                }
                if (item.style == 12)
                {
                    for (int i = 0; i < 58; i++)
                    {
                        var foot = center + new Vector3(random.Next(-75, 76), .5f, random.Next(-33, 34));
                        float h = random.Next(4, 10);
                        kit.Add(kit.tree, foot, Vector3.one * (h / 8), i * 137);
                    }
                }
                if (item.style == 11 && item.box.size.x == 172)
                {
                    Avenue(center, random);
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
                    var front = center + Vector3.forward * (item.box.extents.z + .31f);
                    front.y = 16;
                    var panel = new Bounds(front, new Vector3(item.box.size.x * .8f, 18, .6f));
                    mesh.Add(panel, 16, random.Next(2) == 0 ? 0xf33665 : 0x25cce7);
                    chunk.boxes.Add(panel);
                    if (Mathf.Abs(center.x) - item.box.extents.x < 20)
                    {
                        var side = center - Vector3.right * Mathf.Sign(center.x) * (item.box.extents.x + .33f);
                        for (int k = 0; k < Mathf.Min(4, Mathf.FloorToInt((size.y - 6) / 19)); k++)
                        {
                            side.y = 15 + k * 19;
                            var board = new Bounds(side, new Vector3(.64f, 18, Mathf.Min(23, size.z - 1)));
                            mesh.Add(board, 16, 0xf04680);
                            chunk.boxes.Add(board);
                        }
                    }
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
            car.Box(0, .02f, 0, 2.6f, .029f, 5.42f, 0x100922, 26);
            car.Box(0, 1.605f, 0, 1.8f, .104f, 2.7f, i % 3 == 0 ? 0xffb437 : 0x9caab1);
            car.Box(0, .38f, -2.33f, 1.85f, .14f, .11f, 0x1a1021);
            car.Box(0, .65f, -2.33f, .56f, .2f, .1f, 0xffae42);
            for (int s = -1; s <= 1; s += 2)
            {
                for (int axle = -1; axle <= 1; axle += 2)
                    car.Add(new Bounds(new Vector3(.9f * s, .34f, axle * 1.43f), new Vector3(.26f, .66f, .72f)), 10, 0x141325);
                car.Add(new Bounds(new Vector3(.881f * s, 1.29f, .23f), new Vector3(.065f, .64f, .14f)), 10, 0x211929);
                if (i % 3 == 0 && s == 1)
                    car.Add(new Bounds(new Vector3(0, 1.7f, 0), new Vector3(.69f, .23f, .27f)), 15, 0xffb529);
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
        readonly List<Vector4> panels = new();
        readonly List<int> indices = new List<int>();
        static readonly Vector3[] axes = { Vector3.right, Vector3.up, Vector3.forward };

        public void Box(float x, float y, float z, float width, float height, float depth, int color, int style = 10) =>
            Add(new Bounds(new Vector3(x, y, z), new Vector3(width, height, depth)), style, color);

        // Tapered sections keep silhouettes readable on the small street characters.
        public void Section(float x, float z, int color, int style, params Vector3[] rings)
        {
            const int count = 9;
            int first = vertices.Count;
            for (int j = 0; j < rings.Length; j++)
            {
                Vector3 r = rings[j];
                for (int k = 0; k < count; k++)
                {
                    float a = k * 2 * Mathf.PI / count;
                    vertices.Add(new Vector3(x + r.y * Mathf.Sin(a), r.x, z + r.z * Mathf.Cos(a)));
                    colors.Add(new Color32((byte)(color >> 16), (byte)(color >> 8), (byte)color, (byte)style));
                    panels.Add(Vector4.zero);
                    if (j == 0) continue;
                    int lo = first + (j - 1) * count, l = lo + k, h = lo + (k + 1) % count;
                    indices.Add(l); indices.Add(h); indices.Add(h + count);
                    indices.Add(l); indices.Add(h + count); indices.Add(l + count);
                }
            }
        }

        public void Beam(Vector3 a, Vector3 b, float width, int color)
        {
            int first = vertices.Count;
            Add(new Bounds(Vector3.zero, new Vector3(width, (b - a).magnitude, width)), 10, color);
            Quaternion turn = Quaternion.FromToRotation(Vector3.up, b - a);
            for (int i = first; i < vertices.Count; i++) vertices[i] = (a + b) * .5f + turn * vertices[i];
        }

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
                    for (int m = 0; m < 4; m++)
                    {
                        colors.Add(color);
                        var delta = vertices[n + m] - b.center;
                        float u = i == 0 ? sign * delta.z : i == 2 ? -sign * delta.x : delta.x;
                        float w = i == 0 ? b.size.z : b.size.x, h = i == 1 ? b.size.z : b.size.y;
                        panels.Add(new Vector4(.5f + u / w, .5f + (i == 1 ? delta.z : delta.y) / h, w, h));
                    }
                    indices.Add(n); indices.Add(n + 1); indices.Add(n + 2);
                    indices.Add(n); indices.Add(n + 2); indices.Add(n + 3);
                }
        }

        public Mesh Build()
        {
            var mesh = new Mesh { indexFormat = IndexFormat.UInt32 };
            mesh.SetVertices(vertices);
            mesh.SetColors(colors);
            mesh.SetUVs(0, panels);
            mesh.SetTriangles(indices, 0);
            mesh.RecalculateNormals();
            mesh.UploadMeshData(true);
            return mesh;
        }

        public void Finish(GameObject root, Material mat)
        {
            root.AddComponent<MeshFilter>().sharedMesh = Build();
            root.AddComponent<MeshRenderer>().sharedMaterial = mat;
        }
    }
}