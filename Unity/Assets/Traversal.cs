using UnityEngine;
using static UnityEngine.Mathf;

sealed class Traversal : MonoBehaviour
{
    const float Step = 1f / 120;
    public readonly Web[] webs = new Web[2];
    public readonly Vector3?[] targets = new Vector3?[2];
    public bool direct;
    public Vector3 velocity;
    public System.Action<float> effect;
    CharacterController body;
    float clock, coyote, buffer;
    bool grounded;
    public Vector3 Eye => transform.position;

    public void Warp(Vector3 eye)
    {
        if (!body)
        {
            gameObject.layer = 2;
            body = gameObject.AddComponent<CharacterController>();
            body.height = 1.85f;
            body.center = Vector3.down * .775f;
            body.radius = .33f;
            body.skinWidth = .025f;
            body.stepOffset = .34f;
            body.minMoveDistance = 0;
        }
        body.enabled = false;
        transform.position = eye;
        body.enabled = true;
        velocity = Vector3.zero;
        clock = coyote = buffer = 0;
        grounded = false;
        Release();
    }

    public void Release() => webs[0] = webs[1] = null;

    public void Recover(Vector3 fallback)
    {
        Vector3 best = fallback;
        float score = float.PositiveInfinity;
        foreach (var c in Physics.OverlapSphere(Eye, 180, 1))
        {
            Bounds b = c.bounds;
            if (b.size.x < 6 || b.size.z < 6 || b.max.y < 15) continue;
            Vector3 roof = b.center + Vector3.up * (b.extents.y + 1.72f);
            if (Physics.CheckCapsule(roof, roof - Vector3.up * 1.32f, .34f, 1)) continue;
            float cost = (roof - Eye).magnitude + Max(0, 60 - roof.y);
            if (cost < score) { best = roof; score = cost; }
        }
        Warp(best);
    }

    Vector3? Assisted(Vector3 forward, Vector3 right, float pitch)
    {
        float speed = new Vector2(velocity.x, velocity.z).magnitude;
        float ahead = Clamp(47 + speed * .66f + Max(0, -velocity.y) * .23f, 33, 103);
        float slope = Clamp(.78f - Max(0, -velocity.y) * .006f + .54f * Max(0, 1 - Eye.y / 48) + .6f * pitch, .24f, 2.35f);
        float best = float.PositiveInfinity;
        Vector3? point = null;
        for (int j = 0; j < 5; j++)
            for (int k = 0; k < 6; k++)
            {
                Vector3 ray = forward + right * (.075f + .12f * k) + Vector3.up * (slope * (.45f + .33f * j));
                if (!Physics.Raycast(Eye, ray, out var hit, 205, 1) || hit.distance < 5) continue;
                var delta = hit.point - Eye;
                float cost = Abs(Vector3.Dot(delta, forward) - ahead) + Abs(delta.y - ahead * slope) * .65f +
                    Abs(Vector3.Dot(delta, right) - 18) * .4f;
                if (cost < best) { best = cost; point = hit.point + hit.normal * .015f; }
            }
        return point;
    }

    public void Advance(float dt, Vector3 look, Options t)
    {
        Vector3 forward = Vector3.ProjectOnPlane(look, Vector3.up).normalized;
        Vector3 right = Vector3.Cross(Vector3.up, forward);
        bool Held(int k) => Input.GetKey(t.keys[k]);
        Vector3 wish = (forward * ((Held(0) ? 1 : 0) - (Held(1) ? 1 : 0)) + right * ((Held(3) ? 1 : 0) - (Held(2) ? 1 : 0))).normalized;
        direct = Physics.Raycast(Eye, look, out var hit, 205, 1) && hit.distance >= 2.8f;
        for (int i = 0; i < 2; i++)
        {
            if (!Held(i + 4)) webs[i] = null;
            targets[i] = webs[i]?.Pivot ?? (direct ? hit.point + hit.normal * .015f :
                t.autoAim ? Assisted(forward, right * (2 * i - 1), look.y) : (Vector3?)null);
            if (Held(i + 4) && webs[i] == null && targets[i].HasValue)
            {
                webs[i] = new Web(Eye, targets[i].Value);
                effect?.Invoke(i == 0 ? .91f : 1.1f);
            }
        }
        if (Input.GetKeyDown(t.keys[6])) buffer = .13f;
        clock += Min(dt, .25f);
        while (clock >= Step)
        {
            Tick(wish, t, Held(6), Held(7), Held(8));
            clock -= Step;
        }
    }

    static float Smooth(float x, float low, float high) => SmoothStep(0, 1, InverseLerp(low, high, x));

    void Tick(Vector3 wish, Options t, bool jump, bool dive, bool retract)
    {
        bool attached = webs[0] != null || webs[1] != null;
        Vector3 lateral = Vector3.ProjectOnPlane(velocity, Vector3.up);
        float speed = velocity.magnitude, horizontal = lateral.magnitude;
        coyote = grounded ? .105f : Max(0, coyote - Step);
        if (buffer > 0 && coyote > 0)
        {
            grounded = false;
            buffer = coyote = 0;
            velocity.y = 11.5f;
            velocity += wish * 4;
        }
        buffer -= Step;
        if (grounded && !attached)
            velocity += Vector3.MoveTowards(lateral, wish * 9.8f, (39 + Max(0, horizontal - 9.8f) * .7f) * Step) - lateral;
        velocity /= 1 + speed * t.drag * (dive ? .46f : 1) * Step;
        Vector3 force = Vector3.down * t.gravity * (dive ? 1.72f : 1);
        if (!grounded || attached)
        {
            float along = Vector3.Dot(lateral.normalized, wish);
            force += wish * t.acceleration * (1 - .8f * Smooth(speed, 53, 98));
            if (horizontal > 1)
            {
                float steer = t.steering * Min(horizontal * 2.6f, (attached ? 44 : 23) / Max(.24f, Sqrt(Max(0, 1 - along * along))));
                force += (wish - lateral.normalized * along) * steer;
            }
            Vector3 side = Vector3.Cross(Vector3.up, wish);
            float load = 0;
            bool powered = false;
            foreach (var web in webs)
            {
                if (web == null) continue;
                load += Vector3.Dot((web.Pivot - Eye).normalized, side) * web.tension;
                if (jump && !dive) { powered |= web.boost < .62f; web.boost += Step; }
            }
            if (powered) force.y += 28;
            if (horizontal > 8)
            {
                force -= side * Clamp(load * .65f, -28, 28) * Smooth(along, .65f, 1) * t.assist;
                if (Physics.Raycast(Eye, velocity, out var hit, speed * .72f, 1) && hit.normal.y == 0)
                {
                    float into = -Vector3.Dot(hit.normal, velocity);
                    if (into > 0 && into < horizontal * .8f)
                        force += hit.normal * (Min(55, into * 1.5f / Max(.06f, (hit.distance - .7f) / speed)) * t.assist);
                }
            }
        }
        velocity += force * (Step * .5f);
        for (int i = 0; i < 2; i++)
        {
            var web = webs[i];
            if (web == null) continue;
            if (!web.Route(Eye)) { webs[i] = null; continue; }
            web.Wind(Eye, velocity, t, Step, retract, jump && web.boost < .62f);
            web.Pull(Eye, ref velocity, t, Step * .5f);
        }
        var flags = body.Move(velocity * Step);
        if (!grounded && (flags & CollisionFlags.Below) != 0 && velocity.y < -4) effect?.Invoke(.45f);
        grounded = (flags & CollisionFlags.Below) != 0;
        velocity += force * (Step * .5f);
        for (int i = 1; i >= 0; i--) webs[i]?.Pull(Eye, ref velocity, t, Step * .5f);
        if (grounded && velocity.y < 0 || (flags & CollisionFlags.Above) != 0 && velocity.y > 0) velocity.y = 0;
    }

    void OnControllerColliderHit(ControllerColliderHit hit)
    {
        if (Abs(hit.normal.y) < .5f && Vector3.Dot(velocity, hit.normal) < 0)
            velocity = Vector3.ProjectOnPlane(velocity, hit.normal);
    }
}
