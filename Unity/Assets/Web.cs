using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

sealed class Web
{
    public readonly List<Vector3> points = new List<Vector3>();
    public Vector3 Pivot => points[0];
    public float tension, boost;
    float length, tail, age, reel, drive;

    public Web(Vector3 p, Vector3 anchor)
    {
        length = Vector3.Distance(p, anchor);
        points.Add(anchor);
    }

    static bool Blocked(Vector3 a, Vector3 b, out RaycastHit hit) =>
        Physics.Raycast(a, b - a, out hit, (b - a).magnitude - .005f, 1);

    // Unfold adjacent faces and pick the shortest reachable edge.
    static bool Bend(Vector3 a, Vector3 b, Bounds box, out Vector3 best)
    {
        best = default;
        float cost = float.PositiveInfinity;
        box.Expand(.04f);
        for (int k = 0; k < 3; k++)
            for (int mask = 0; mask < 4; mask++)
            {
                int i = (k + 1) % 3, j = (k + 2) % 3;
                var edge = Vector3.zero;
                edge[i] = (mask & 1) == 0 ? box.min[i] : box.max[i];
                edge[j] = (mask & 2) == 0 ? box.min[j] : box.max[j];
                edge[k] = a[k];
                float da = (edge - a).magnitude;
                edge[k] = b[k];
                float db = (edge - b).magnitude;
                edge[k] = Clamp(Lerp(a[k], b[k], da / Max(.00001f, da + db)), box.min[k], box.max[k]);
                if (edge.y < .2f || Blocked(a, edge, out _)) continue;
                float score = (edge - a).magnitude + (edge - b).magnitude + (Blocked(edge, b, out _) ? 5000 : 0);
                if (score < cost) { cost = score; best = edge; }
            }
        return !float.IsInfinity(cost);
    }

    public bool Route(Vector3 p)
    {
        while (points.Count > 1 && !Blocked(p, points[1], out _))
        {
            tail -= (Pivot - points[1]).magnitude;
            points.RemoveAt(0);
        }
        for (int i = 0; i < points.Count; i++)
        {
            Vector3 a = i == 0 ? p : points[i - 1], b = points[i];
            if (!Blocked(a, b, out var hit)) continue;
            if (points.Count >= 6 || !Bend(a, b, hit.collider.bounds, out var edge)) return false;
            float extra = (a - edge).magnitude + (edge - b).magnitude - (a - b).magnitude;
            length += Max(0, extra - .02f);
            tail += i == 0 ? (edge - b).magnitude : extra;
            points.Insert(i, edge);
        }
        return true;
    }

    public void Wind(Vector3 p, Vector3 v, Options t, float dt, bool retract, bool lift)
    {
        age += dt;
        float free = length - tail, slack = free - (p - Pivot).magnitude;
        float take = age < 1.35f ? Min(55, Max(0, slack - .2f) / dt) * Min(1, t.assist) : 0;
        float clearance = Clamp((free - Pivot.y + 8) * 1.7f, 0, 15) * t.assist;
        float launch = age < .7f && v.sqrMagnitude < 196 ? 8 * t.assist : 0;
        float target = Max(Max(clearance, launch), retract ? t.retraction : lift ? 8 : 0);
        reel += Clamp(target - reel, -65 * dt, 45 * dt);
        float amount = Max(0, Min(Max(reel, take) * dt, Min(free - 2.8f, slack + .75f * t.elasticity)));
        drive = Min(reel, amount / dt);
        length -= amount;
    }

    public void Pull(Vector3 p, ref Vector3 v, Options t, float dt)
    {
        var radial = p - Pivot;
        float radius = radial.magnitude, stretch = radius - (length - tail);
        tension = 0;
        if (radius < .00001f || stretch < 0) return;
        radial /= radius;
        float k = 440 / t.elasticity;
        tension = Max(0, k * stretch + 1.48f * Sqrt(k) * t.damping * (Vector3.Dot(v, radial) + drive));
        v -= radial * (tension * dt);
    }
}
