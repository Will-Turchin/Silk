using UnityEngine;
using static UnityEngine.Mathf;
using static Tailor;

// An articulated silhouette for the cover and opening. Positive Z is forward.
sealed class Runner
{
    public readonly Transform root = Node(null, "Silk");
    readonly Transform chest, head;
    readonly Side[] sides;
    readonly LineRenderer line = Thread();
    readonly Material black = Dye(0x0b0a19), red = Dye(0xfa0935), sole = Dye(0x474265);

    class Side
    {
        readonly int side;
        readonly Transform thigh, shin, arm, forearm, shoe;
        public readonly Transform hand;
        readonly Transform[] fingers = new Transform[5];
        public Side(Runner suit, int s)
        {
            side = s;
            Transform root = suit.root;
            var dark = suit.black;
            var red = suit.red;
            thigh = Sew(root, "Quadriceps", dark, 24, R(-.11f, .001f, .001f), R(0, .058f, .063f),
                R(.18f, .063f, .07f), R(.58f, .088f, .095f), R(.82f, .094f, .104f), R(1, .084f, .092f), R(1.2f, .001f, .001f));
            shin = Sew(root, "Calf", dark, 20, R(-.056f, .023f, .018f), R(0, .038f, .041f), R(.21f, .034f, .043f),
                R(.57f, .06f, .074f, -.009f), R(.73f, .062f, .069f), R(.98f, .054f, .061f), R(1.13f, .001f, .001f));
            arm = Sew(root, "Sleeve", dark, 20, R(-.125f, .001f, .001f), R(.015f, .045f, .044f),
                R(.22f, .05f, .048f), R(.52f, .064f, .067f), R(.75f, .057f, .064f), R(1, .066f, .069f), R(1.2f, .001f, .001f));
            Sew(arm, "Shoulder", red, 24, R(.64f, .052f, .055f), R(.79f, .068f, .066f), R(.92f, .074f, .078f),
                R(1.06f, .074f, .076f), R(1.18f, .058f, .063f), R(1.236f, .042f, .04f), R(1.26f, .001f, .001f));
            forearm = Sew(root, "Gauntlet", dark, 20, R(-.045f, .026f, .025f), R(.06f, .033f, .034f),
                R(.31f, .041f, .042f), R(.71f, .055f, .057f), R(.89f, .05f, .051f), R(1, .044f, .045f), R(1.14f, .001f, .001f));
            Sew(forearm, "Hem", red, 18, R(.041f, .034f, .035f), R(.096f, .036f, .037f));
            shoe = Node(root, "Trainer");
            Sew(shoe, "Upper", red, 22, R(-.077f, .051f, .132f, .067f), R(-.058f, .057f, .144f, .072f),
                R(-.024f, .055f, .137f, .069f), R(.001f, .052f, .097f, .037f), R(.045f, .047f, .061f), R(.076f, .046f, .053f));
            Sew(shoe, "Sole", suit.sole, 20, R(-.092f, .001f, .001f, .073f), R(-.09f, .055f, .143f, .073f),
                R(-.068f, .059f, .147f, .073f), R(-.062f, .056f, .142f, .073f));
            Sew(shoe, "Tongue", dark, 18, R(-.04f, .057f, .114f, .048f), R(-.006f, .057f, .101f, .035f), R(.04f, .046f, .078f, .012f));
            for (int j = 0; j < 4; j++)
            {
                var lace = Sew(shoe, "Laces", red, 6, R(0, .003f, .003f), R(1, .003f, .003f));
                Link(lace, new Vector3(-.032f, .029f - j * .012f, .087f + j * .016f), new Vector3(.032f, .025f - j * .012f, .089f + j * .016f));
            }
            hand = Node(root, "Wrist");
            Sew(hand, "Glove", red, 16, R(-.108f, .016f, .01f), R(-.086f, .048f, .02f), R(-.048f, .045f, .024f),
                R(-.004f, .033f, .028f), R(.041f, .036f, .033f));
            Sew(hand, "Pad", dark, 16, R(-.089f, .046f, .019f), R(-.053f, .048f, .025f), R(-.015f, .036f, .029f));
            for (int j = 0; j < 5; j++)
            {
                var finger = Sew(hand, "Finger", red, 9, R(-.083f, .002f, .002f, .012f), R(-.075f, .009f, .009f, .009f),
                    R(-.04f, .01f, .01f), R(0, .011f, .011f), R(.009f, .007f, .007f));
                finger.localScale = new Vector3(1, j == 3 || j == 4 ? .82f : j == 1 ? 1.05f : .94f, 1);
                finger.localPosition = new Vector3((j == 4 ? -.038f : (j - 1.5f) * .022f) * s, j == 4 ? -.04f : -.088f, 0);
                fingers[j] = finger;
            }
        }

        static Vector3 Joint(Vector3 a, Vector3 b, Vector3 pole, float upper, float lower)
        {
            var axis = (b - a).normalized;
            float d = Clamp((b - a).magnitude, .03f, upper + lower - .0001f);
            float h = (d * d + upper * upper - lower * lower) / (2 * d);
            return a + axis * h + Vector3.ProjectOnPlane(pole, axis).normalized * Sqrt(Max(0, upper * upper - h * h));
        }

        public void Pose(Quaternion torso, float low, float wide, float tuck, float reach, float wave)
        {
            int s = side;
            float cast = s == 1 ? reach : 0;
            var hip = new Vector3(.087f * s, 0, 0);
            var ankle = Vector3.Lerp(new Vector3(s * (.12f + .17f * tuck + s * .048f), -.879f + tuck * (s == 1 ? .37f : .115f),
                -.086f - tuck * .35f - wave * .08f - .06f * s), new Vector3(s > 0 ? .36f : -.5f, -.33f, s > 0 ? .082f : -.21f), low);
            var knee = Joint(hip, ankle, new Vector3(s * (.27f + 1.09f * low), .14f, 1), .452f, .445f);
            Link(thigh, knee, hip);
            Link(shin, ankle, knee);
            shoe.localPosition = ankle;
            shoe.localRotation = Quaternion.Euler((44 + 36 * tuck + 13 * wave) * (1 - low) * Mathf.Clamp01(wide + tuck + Mathf.Abs(wave)), s * (13 + 38 * low), -11 * s * tuck);
            var shoulder = torso * new Vector3(.192f * s, .52f, 0);
            var wrist = Vector3.Lerp(new Vector3(s * (.29f + .48f * wide), -.059f + .48f * wide + .09f * wave, -.13f - .04f * wave),
                new Vector3(s > 0 ? .106f : -.22f, -.276f, s > 0 ? .402f : .349f), low);
            wrist = Vector3.Lerp(wrist, new Vector3(.38f, .948f, .35f), cast);
            var elbow = Joint(shoulder, wrist, new Vector3(.38f * s, -.36f, -.9f), .333f, .317f);
            Link(arm, elbow, shoulder);
            Link(forearm, wrist, elbow);
            hand.localPosition = wrist;
            hand.localRotation = Quaternion.FromToRotation(Vector3.down,
                Vector3.Lerp((wrist - elbow).normalized, new Vector3(.23f * s, -.74f, .61f), low));
            for (int j = 0; j < 5; j++)
                fingers[j].localRotation = Quaternion.Euler((j == 1 || j == 2 ? -107 * cast : 0) - 9 * (1 - wide), 0,
                    s * (j == 4 ? -56 : (j - 1.5f) * (7 + 9 * wide)));
        }
    }

    public Runner()
    {
        chest = Sew(root, "Jersey", Dye(0xffffff, "Jersey"), 48,
            R(-.103f, .005f, .01f), R(-.076f, .114f, .084f), R(0, .166f, .115f), R(.08f, .153f, .106f),
            R(.18f, .127f, .091f), R(.26f, .137f, .105f), R(.34f, .163f, .112f), R(.43f, .196f, .123f, .011f),
            R(.49f, .208f, .123f, .014f), R(.532f, .214f, .106f), R(.56f, .175f, .093f), R(.59f, .108f, .074f), R(.625f, .056f, .059f));
        Sew(chest, "Collar", black, 24, R(.553f, .083f, .073f), R(.623f, .062f, .067f, .014f), R(.707f, .066f, .07f, .038f), R(.732f, .041f, .048f, .045f));
        head = Sew(chest, "Mask", Dye(0xffffff, "Visor"), 56,
            R(-.017f, .003f, .004f, .044f), R(-.009f, .042f, .049f, .043f), R(.02f, .068f, .078f, .033f),
            R(.061f, .085f, .098f, .024f), R(.095f, .097f, .11f, .015f), R(.13f, .105f, .119f, .007f), R(.161f, .108f, .123f),
            R(.19f, .106f, .117f, -.005f), R(.219f, .095f, .104f, -.009f), R(.24f, .082f, .091f, -.01f),
            R(.258f, .061f, .07f, -.01f), R(.27f, .039f, .044f, -.01f), R(.277f, .001f, .001f, -.01f));
        head.localPosition = new Vector3(0, .643f, .052f);
        sides = new[] { new Side(this, -1), new Side(this, 1) };
    }

    public void Hide()
    {
        line.enabled = false;
        root.gameObject.SetActive(false);
    }

    public void Pose(float low, float wide, float tuck, float reach, float beat, float turn, Vector3? anchor)
    {
        root.gameObject.SetActive(true);
        float wave = Sin(beat);
        chest.localRotation = Quaternion.Euler(7.5f + low * 33 - wide * 15 - 1.65f * wave, turn * .38f, 2.3f * wave - 4.8f * low);
        head.localRotation = Quaternion.Euler(-2 - low * 30 + wide * 13 - reach * 28 - 2 * wave, turn - 9 * wave, 4 * wave - 8 * low);
        for (int j = 0; j < 2; j++) sides[j].Pose(chest.localRotation, low, wide, tuck, reach, wave * (2 * j - 1) * (1 - low));
        line.enabled = anchor.HasValue;
        if (!line.enabled) return;
        line.positionCount = 2;
        line.SetPosition(0, sides[1].hand.position);
        line.SetPosition(1, anchor.Value);
    }
}