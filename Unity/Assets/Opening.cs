using UnityEngine;
using static UnityEngine.Mathf;

sealed class Opening
{
    public const float Duration = 11.92f;
    const float Catch = 8, Release = 9.68f;
    readonly Runner actor = new Runner();
    readonly Vector3 anchor = new Vector3(17.09619f, 178, -109);
    readonly Camera view;
    readonly Vector3 landing;
    public Opening(Camera camera, Vector3 spawn)
    {
        view = camera;
        landing = spawn - Vector3.up * .73f;
    }

    static float Ease(float t, float a, float b) => SmoothStep(0, 1, InverseLerp(a, b, t));

    static Vector3 Drop(float t)
    {
        float u = Max(0, t - 1.49f);
        float s = .43f * u + SmoothStep(0, 5 - .43f * (Catch - 1.49f), (u - 4) / (Catch - 5.49f));
        float jump = Ease(t, 1.27f, 1.49f);
        return new Vector3(0, 328.421f + .55f * jump + 6 * s - 9.5f * s * s, -205.99f + .21f * jump + 8 * s);
    }

    Vector3 Swing(float t)
    {
        Vector3 radius = Drop(Catch) - anchor;
        float u = (t - Catch) / (Release - Catch);
        float angle = Lerp(Asin(radius.z / radius.magnitude), .57f, u - .029f * Sin(2 * PI * u));
        return anchor + (new Vector3(radius.x, radius.y, 0).normalized * Cos(angle) + Vector3.forward * Sin(angle)) * radius.magnitude;
    }

    Vector3 Position(float t)
    {
        if (t < Catch) return Drop(t);
        if (t <= Release) return Swing(t);
        float u = InverseLerp(Release, 11.17f, t);
        Vector3 exit = Swing(Release);
        float absorb = Ease(t, 11.02f, 11.17f) - Ease(t, 11.2f, 11.82f);
        return new Vector3(SmoothStep(exit.x, landing.x, u),
            Lerp(exit.y, landing.y, u) + u * (1 - u) * (28 + 27 * u) - .55f * absorb,
            Lerp(exit.z, landing.z, u + .19f * u * u * (1 - u)));
    }

    void Shot(Vector3 offset, float height, float lens, float roll = 0, float shift = 0)
    {
        Vector3 center = actor.root.position;
        view.transform.position = center + offset;
        view.transform.LookAt(center + Vector3.up * height);
        view.fieldOfView = lens;
        view.transform.Rotate(0, -Rad2Deg * Atan(shift * view.aspect * Tan(.5f * Deg2Rad * lens)), roll);
    }

    public void Cover(float t)
    {
        actor.root.SetPositionAndRotation(Drop(0), Quaternion.Euler(0, 26, 0));
        actor.Pose(1, 0, 0, 0, Floor(t * 12) / 12 * 1.4f, 3, null);
        Shader.SetGlobalVector("_PoseShadow", new Vector4(0, 328, -205.99f, 1));
        Shot(new Vector3(.48f + .06f * Sin(t * .27f), .82f + .024f * Sin(t * .31f), 1.85f),
            .124f, 47 + 15 * (1 - Ease(view.aspect, .85f, 1.5f)), -4, .39f);
    }

    public void Hide()
    {
        actor.Hide();
        Shader.SetGlobalVector("_PoseShadow", Vector4.zero);
    }

    public void Frame(float t)
    {
        // Stepped drawing clock for the joints. Travel, lens and rope endpoints stay continuous.
        float b = Floor(t * 12) / 12;
        float low = 1 - Ease(b, 1.21f, 1.49f) + Ease(t, 11.02f, 11.17f) - Ease(t, 11.2f, 11.82f);
        float wide = Ease(b, 1.46f, 2.28f) - .78f * Ease(b, 3.34f, 4.36f) + .68f * Ease(b, 5.55f, 6.72f)
            - .62f * Ease(b, 7.39f, 7.99f) + .51f * Ease(b, Release, 10.31f) - .79f * Ease(b, 10.45f, 11.17f);
        float reach = Ease(b, 7.29f, 7.71f) - Ease(b, Release, 10.11f);
        float tuck = Ease(b, 1.49f, 1.87f) - .83f * Ease(b, 1.9f, 2.71f) + .65f * Ease(b, 5.71f, 6.42f)
            - .67f * Ease(b, 6.74f, 7.72f) + .67f * Ease(b, 8.28f, 9.05f) - .82f * Ease(b, 9.89f, 11.17f);
        float flip = 87 * Ease(t, 1.54f, 2.53f) + 95 * Ease(t, 3.05f, 4.28f) + 141 * Ease(t, 5.6f, 7.46f)
            + 53 * Ease(t, 7.77f, 9.09f) - 16 * Ease(t, 9.27f, 10.89f);
        float turn = 34 - 32 * Ease(t, .42f, 1.39f) + 10 * Ease(t, 2.7f, 3.91f) - 37 * Ease(t, 5.94f, 7.34f) + 25 * Ease(t, 8.07f, 9.79f);
        actor.root.SetPositionAndRotation(Position(t), Quaternion.Euler(-flip, turn, 14 * Sin(b * 2) * Ease(t, 1.4f, 2.6f) * (1 - Ease(t, 10, 11))));
        actor.Pose(low, wide, tuck, reach, b * 3.7f, 9 - 17 * Ease(b, .41f, 1.3f) + 29 * reach + 31 * Ease(b, 10.96f, 11.76f),
            t >= 7.74f && t < Release ? anchor : null);
        var pos = actor.root.position;
        float level = t < 2 ? 328 : landing.y - .97f;
        Shader.SetGlobalVector("_PoseShadow", new Vector4(pos.x, level, pos.z,
            1 - Ease(t, 1.29f, 1.66f) + Ease(t, 10.98f, 11.17f)));
        if (t < 1.14f)
            Shot(new Vector3(.54f - .27f * t, .79f, 1.18f - .29f * t), .47f, 44, -6);
        else if (t < 2.19f)
        {
            float q = Ease(t, 1.14f, 2.19f);
            Shot(new Vector3(-2.5f - 4 * q, 1.13f - 5.5f * q, 2.93f + 13 * q), .14f - 3.91f * q, 49 + 18 * q, -11 - 7 * q);
        }
        else if (t < 3.84f)
        {
            float q = Ease(t, 2.19f, 3.84f);
            Shot(new Vector3(-.09f + .52f * q, 2.51f + 2.91f * q, -.68f + .14f * q), 0, 64 + 10 * q, -18 + 48 * q, .28f - .21f * q);
        }
        else if (t < 5.98f) Shot(new Vector3(-.05f, -1.21f - .82f * Ease(t, 3.84f, 5.98f), -6.5f - 3.9f * Ease(t, 3.84f, 5.98f)), 0, 65, 180);
        else if (t < 7.4f)
        {
            float q = Ease(t, 5.98f, 7.4f);
            Shot(new Vector3(-1.51f + .8f * q, 2.66f - 2.04f * q, 4.2f - 3 * q), .16f, 64, -46 + 52 * q);
        }
        else if (t < 8.16f) Shot(new Vector3(1.58f + 2.5f * Ease(t, 7.4f, 8.16f), -.26f, 1.51f), .32f, 60, 13);
        else if (t < 9.91f)
        {
            float q = Ease(t, 8.16f, 9.91f);
            Shot(new Vector3(-6.1f + 4.2f * q, 2.1f + .4f * q, 2 - 6.65f * q), .54f, 67, -19 + 28 * q, -.09f);
        }
        else if (t < 10.88f) Shot(new Vector3(1.48f, .51f, -4.15f), 0, 64, -7);
        else
        {
            float q = Ease(t, 11.23f, Duration);
            Shot(new Vector3(2.14f - 1.77f * q, .93f, 2.56f - 1.49f * q), -.036f + .58f * q, 56 - 7 * q, 4 * (1 - q));
        }
    }
}