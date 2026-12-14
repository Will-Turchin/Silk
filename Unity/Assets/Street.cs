using UnityEngine;

// Small silhouettes repeat down each long avenue. Their collision remains part of the block.
sealed partial class City
{
    readonly Mesh signal = Signal(), lamp = Lamp(), stairs = Stairs(), awning = Awning();
    readonly Mesh[] walkers = { Walker(0xbd3346,0x844331), Walker(0x3089b4,0xe8ae76),
        Walker(0xffb12a,0x9f5540), Walker(0x614792,0xe69a74) };

    static Mesh Lamp()
    {
        var m = new Geometry();
        m.Box(0, .4f, 0, .39f, .8f, .39f, 0x27263f);
        m.Box(0, 3.34f, 0, .145f, 6.66f, .145f, 0x514569);
        m.Box(0, 6.57f, 1.05f, .137f, .14f, 2.26f, 0x514569);
        m.Beam(new Vector3(0, 5.41f, 0), new Vector3(0, 6.57f, 1.2f), .075f, 0x454165);
        m.Box(0, 6.5f, 2.27f, .69f, .26f, 1.59f, 0x312d46);
        m.Box(0, 6.33f, 2.27f, .55f, .17f, 1.41f, 0xffdeb1, 15);
        m.Box(0, 4.26f, .54f, .063f, 1.94f, 1.01f, 0x4164b6, 16);
        return m.Build();
    }

    static Mesh Signal()
    {
        var m = new Geometry();
        m.Box(0, .47f, 0, .53f, .94f, .53f, 0x28243c);
        m.Box(0, 2.8f, 0, .19f, 5.6f, .19f, 0x5b5979);
        m.Box(0, 5.41f, 2.15f, .19f, .18f, 4.48f, 0x53546c);
        m.Beam(new Vector3(0, 4.3f, 0), new Vector3(0, 5.41f, 2.62f), .103f, 0x454368);
        m.Box(0, 4.71f, 4, .45f, 1.42f, .61f, 0xf4941e);
        m.Box(0, 3.06f, -.46f, .56f, .67f, .55f, 0xf98128);
        for (int s = -1; s <= 1; s += 2)
        {
            m.Box(s * .294f, 3.06f, -.46f, .05f, .41f, .36f, 0xff3029, 15);
            for (int i = 0; i < 3; i++)
            {
                m.Box(s * .26f, 5.14f - i * .43f, 4, .14f, .39f, .41f, 0x211930);
                m.Box(s * .342f, 5.14f - i * .43f, 4, .041f, .26f, .29f, 0x140f21, 22 + i);
            }
        }
        return m.Build();
    }

    static Mesh Stairs()
    {
        var m = new Geometry();
        const int dark = 0x231a33;
        m.Box(0, 0, .7f, 4.58f, .141f, 1.44f, dark);
        m.Box(0, 1, 1.39f, 4.58f, .096f, .1f, 0x734762);
        for (int j = -5; j <= 5; j++) m.Box(.45f * j, .51f, 1.39f, .044f, 1, .042f, dark);
        for (int s = -1; s <= 1; s += 2)
        {
            m.Box(s * 2.25f, 1, .71f, .071f, .09f, 1.42f, dark);
            m.Beam(new Vector3(-1.84f, 0, .62f + s * .41f), new Vector3(1.84f, 3.75f, .62f + s * .41f), .088f, dark);
            m.Beam(new Vector3(s * 2, -.83f, 0), new Vector3(s * 2, 0, 1.2f), .114f, dark);
        }
        for (int j = 1; j < 11; j++) m.Box(-1.84f + 3.68f * j / 11, 3.75f * j / 11, .62f, .32f, .053f, .9f, 0x3f3851);
        return m.Build();
    }

    static Mesh Awning()
    {
        var m = new Geometry();
        m.Box(0, 3.42f, .95f, 7.93f, .16f, 2.12f, 0xf35365, 19);
        m.Box(0, 3.15f, 1.96f, 7.93f, .45f, .18f, 0xf35365, 19);
        m.Box(0, 3.38f, 1.89f, 8.01f, .068f, .32f, 0xfdcc78, 15);
        for (int s = -1; s <= 1; s += 2)
        {
            m.Box(s * 3.85f, 2.3f, .12f, .26f, 4.6f, .42f, 0x35314a);
            m.Box(s * 1.04f, 1.56f, .16f, .1f, 3.12f, .14f, 0x271d31);
            m.Box(s * .16f, 1.31f, .17f, .074f, .61f, .087f, 0xffce71, 15);
        }
        m.Box(0, 1.55f, .15f, .12f, 3.1f, .16f, 0x21192b);
        m.Box(0, 3.06f, .16f, 2.18f, .14f, .18f, 0x403759);
        return m.Build();
    }

    static Mesh Walker(int coat, int skin)
    {
        var m = new Geometry();
        m.Section(0, 0, coat, 20, new(.74f, .16f, .13f), new(.78f, .218f, .166f), new(1.07f, .181f, .14f),
            new(1.33f, .239f, .146f), new(1.415f, .215f, .131f), new(1.46f, .086f, .084f));
        m.Box(0, .02f, 0, 1.29f, .029f, 1.05f, 0x180d2e, 27);
        m.Box(0, 1.49f, 0, .154f, .21f, .15f, skin, 20);
        m.Section(0, .024f, skin, 20, new(1.49f, .064f, .085f), new(1.6f, .112f, .124f), new(1.73f, .117f, .12f), new(1.79f, .051f, .062f));
        m.Section(0, -.023f, 0x23172b, 20, new(1.633f, .109f, .107f), new(1.71f, .132f, .148f),
            new(1.78f, .12f, .131f), new(1.84f, .06f, .061f), new(1.85f, .001f, .001f));
        m.Box(0, 1.13f, -.21f, .36f, .49f, .21f, 0x20192e, 20);
        for (int s = -1; s <= 1; s += 2)
        {
            m.Section(.102f * s, 0, 0x2e2c4d, 21, new(.093f, .063f, .078f), new(.46f, .069f, .085f), new(.84f, .095f, .121f));
            m.Box(.107f * s, .067f, .049f, .174f, .13f, .29f, 0x443a59, 21);
            m.Section(.251f * s, 0, coat, 21, new(.85f, .056f, .061f), new(1.17f, .077f, .084f), new(1.364f, .068f, .071f), new(1.41f, .006f, .008f));
            m.Box(.251f * s, .82f, 0, .091f, .16f, .113f, skin, 21);
        }
        return m.Build();
    }

    void Avenue(Vector3 center, System.Random random)
    {
        for (int s = -1; s <= 1; s += 2)
        {
            var foot = center + new Vector3(74.4f * s, .5f, 0);
            for (int j = -1; j <= 1; j++)
            {
                kit.Add(lamp, foot + Vector3.forward * (j * 23), Vector3.one, s * 90);
                kit.Add(kit.tree, foot + Vector3.forward * (j * 22 + 9), Vector3.one * random.Next(63, 96) * .01f, j * 137);
            }
            for (int j = -1; j <= 1; j += 2)
                kit.Add(signal, foot + Vector3.forward * (j * 33.5f), Vector3.one, s * 90);
            for (int j = 0; j < 8; j++)
            {
                var start = foot + new Vector3(-s * random.Next(14, 42) * .1f, 0, random.Next(-28, 29));
                kit.Add(walkers[random.Next(4)], start, Vector3.one * random.Next(88, 112) * .01f, j % 2 * 180);
            }
        }
    }

    void Frontage(Bounds b, int style)
    {
        int side = b.center.z > Mathf.Round(b.center.z / 84) * 84 ? -1 : 1;
        Vector3 face = new Vector3(b.center.x, 0, b.center.z + side * b.extents.z);
        if (style == 0 || style == 1 || style == 7)
        {
            int floors = Mathf.Min(23, Mathf.RoundToInt(b.size.y / 3.74f));
            for (int j = 2; j < floors - 1; j++)
                kit.Add(stairs, face + new Vector3(b.size.x * .19f, j * 3.75f, 0), Vector3.one, side == 1 ? 0 : 180);
        }
        if (style == 0 || style == 7 || style == 1 || style == 6)
            kit.Add(awning, face, Vector3.one, side == 1 ? 0 : 180);
        float edge = Mathf.Round(b.center.x / 172) * 172 - b.center.x;
        if (Mathf.Abs(edge) - b.extents.x < 20 && b.size.z > 20)
        {
            float x = b.center.x + Mathf.Sign(edge) * b.extents.x;
            kit.Add(awning, new Vector3(x, 0, b.center.z), Vector3.one, Mathf.Sign(edge) * 90);
        }
    }
}