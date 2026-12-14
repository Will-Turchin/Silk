using UnityEngine;
using static Tailor;

sealed class Hands
{
    readonly Transform wrist;
    readonly Transform[] digits = new Transform[4];
    readonly Transform[] tips = new Transform[4];
    readonly LineRenderer line;
    readonly int side;

    public Hands(Transform view, int side)
    {
        this.side = side;
        wrist = Node(view, "Casting glove");
        var dark = Dye(0x101121);
        var red = Dye(0xfa0634);
        var edge = Dye(0x69203c);
        var shell = Dye(0x272347);
        var arm = Sew(wrist, "Sleeve", dark, 22,
            R(-.49f, .076f, .076f), R(-.34f, .072f, .069f), R(-.23f, .066f, .063f),
            R(-.13f, .048f, .049f), R(-.042f, .037f, .036f), R(.019f, .036f, .031f));
        arm.localRotation = Quaternion.Euler(62, 0, 0);
        for (int i = 0; i < 3; i++)
        {
            float z = -.121f + i * .032f, radius = .051f - i * .0045f;
            Sew(arm, "Cuff", i == 1 ? shell : red, 20, R(z, radius, radius),
                R(z + .006f, radius + .003f, radius + .003f), R(z + .023f, radius, radius),
                R(z + .026f, radius - .004f, radius - .004f));
        }
        Sew(wrist, "Palm", dark, 20, R(-.042f, .028f, .026f), R(-.013f, .037f, .031f),
            R(.043f, .051f, .028f), R(.077f, .047f, .022f), R(.086f, .034f, .012f)).localRotation = Quaternion.Euler(90, 0, 0);
        // Layered hexagonal backplate and two inset chevrons.
        for (int i = 0; i < 3; i++)
        {
            float width = .045f - i * .0052f;
            var plate = Sew(wrist, "Cartridge", i == 1 ? red : shell, 6,
                R(0, width, width), R(.005f, width, width), R(.006f, .0001f, .0001f));
            plate.localPosition = new Vector3(0, .024f + .0036f * i, .023f);
        }
        for (int s = -1; s <= 1; s += 2)
            for (int k = 0; k < 2; k++)
            {
                var mark = Sew(wrist, "Inlay", red, 6, R(0, .002f, .002f), R(1, .002f, .002f));
                Link(mark, new Vector3(s * .015f, .038f, .014f + .011f * k), new Vector3(0, .038f, .026f + .011f * k));
            }
        for (int i = 0; i < 5; i++)
        {
            var digit = Node(wrist, i == 4 ? "Thumb" : "Finger");
            digit.localPosition = i == 4 ? new Vector3(-side * .039f, -.008f, .012f) :
                new Vector3((i - 1.5f) * .023f * side, .001f, .069f - Mathf.Abs(i - 1.5f) * .003f);
            if (i < 4) digits[i] = digit;
            else digit.localRotation = Quaternion.Euler(105, -side * 47, 0);
            digit.localScale = Vector3.one * (i == 3 ? .84f : i == 4 ? 1.18f : i == 1 ? 1.07f : 1);
            Sew(digit, "Knuckle", red, 12, R(-.009f, .01f, .01f), R(.012f, .012f, .014f), R(.036f, .011f, .011f), R(.046f, .008f, .01f));
            Sew(digit, "Flex seam", edge, 12, R(.033f, .0116f, .012f), R(.048f, .011f, .011f));
            var tip = Sew(digit, "Fingertip", red, 12, R(-.005f, .01f, .01f), R(.013f, .011f, .011f),
                R(.032f, .009f, .009f), R(.039f, .006f, .006f), R(.042f, .001f, .001f));
            if (i < 4) tips[i] = tip;
            tip.localPosition = Vector3.up * .047f;
            tip.localRotation = Quaternion.Euler(21, 0, 0);
        }
        line = Thread();
        wrist.gameObject.SetActive(false);
    }

    public void Draw(Web web, bool visible, float speed, float beat, float fov)
    {
        wrist.gameObject.SetActive(visible);
        line.enabled = visible && web != null;
        if (!visible) return;
        bool fired = web != null;
        float lift = Mathf.Clamp01(speed / 64);
        float zoom = Mathf.Tan(fov * Mathf.Deg2Rad * .5f);
        float sway = Mathf.Sin(beat * (2.7f + lift * 4) + side) * .009f;
        wrist.localPosition = new Vector3(side * (fired ? .32f : .56f) * zoom,
            (fired ? -.24f : -.408f + lift * .06f) * zoom + sway, .43f);
        wrist.localRotation = Quaternion.Euler(fired ? -16 : -9, -side * (fired ? 16 : 24), side * (fired ? 146 : 27));
        for (int i = 0; i < 4; i++)
        {
            bool folded = fired && (i == 1 || i == 2);
            digits[i].localRotation = Quaternion.Euler(folded ? 183 : 95 - 16 * lift + i * 2,
                (i - 1.5f) * side * (fired ? 12 : 7), 0);
            tips[i].localRotation = Quaternion.Euler(folded ? 70 : 22 - 13 * lift, 0, 0);
        }
        if (!fired) return;
        line.positionCount = web.points.Count + 1;
        line.SetPosition(0, wrist.TransformPoint(0, -.022f, .034f));
        for (int j = 0; j < web.points.Count; j++) line.SetPosition(j + 1, web.points[j]);
    }
}