using UnityEngine;

public sealed partial class Silk
{
    static readonly string[] tabs = { "Controls", "Camera", "Graphics", "Audio", "Physics" };
    static readonly string[] actions ={"Forward","Back","Left","Right","Left web","Right web","Jump / pull up",
        "Dive","Reel in","Recover","Previous song","Next song"};
    static readonly Color cyan = new Color(.25f, .95f, .93f);
    static readonly Color red = new Color(1, .023f, .21f), navy = new Color(.042f, .026f, .112f), paper = new Color(1, .987f, .89f);
    Font condensed, italic;
    Texture2D logo, shade, strip;
    int tab, binding = -1;
    GUIStyle label, button;
    float width;

    void LoadArt()
    {
        logo = Resources.Load<Texture2D>("Wordmark");
        condensed = Resources.Load<Font>("Barlow-normal");
        italic = Resources.Load<Font>("Barlow-italic");
        shade = new Texture2D(768, 720) { wrapMode = TextureWrapMode.Clamp };
        strip = new Texture2D(512, 96) { wrapMode = TextureWrapMode.Clamp };
        for (int y = 0; y < shade.height; y++)
            for (int x = 0; x < shade.width; x++)
            {
                float mask = Mathf.SmoothStep(1, 0, (x + y * .13f) / 766);
                float dot = Mathf.SmoothStep(1, 0, (Mathf.Pow((x + (y / 7) % 2 * 3) % 7 - 3, 2) + Mathf.Pow(y % 7 - 3, 2)) / 7);
                shade.SetPixel(x, y, new Color(.031f, .015f, .103f, mask * (.78f + .22f * dot)));
            }
        for (int y = 0; y < strip.height; y++)
            for (int x = 0; x < strip.width; x++)
            {
                float u = x - y * .235f;
                float alpha = u > 3 && (u < 466 || u > 476 && u < 487) ? 1 : 0;
                float ink = Mathf.Pow(x % 7 - 3, 2) + Mathf.Pow(y % 7 - 3, 2) < 4 ? .79f : 1;
                strip.SetPixel(x, y, new Color(ink, ink, ink, alpha));
            }
        shade.Apply(false, true);
        strip.Apply(false, true);
    }

    void Band(float x, float y, float w, float h, Color col)
    {
        GUI.color = col;
        GUI.DrawTexture(new Rect(x, y, w, h), strip);
        GUI.color = Color.white;
    }

    bool CoverButton(float x, float y, string text, bool main = false)
    {
        var rect = new Rect(x, y, main ? 288 : 224, main ? 57 : 42);
        bool hover = rect.Contains(Event.current.mousePosition);
        if (main)
        {
            Band(x - 6, y + 7, 288, 57, cyan);
            Band(x - 3, y + 5, 288, 57, navy);
            Band(x, y, 288, 57, hover ? paper : red);
            Box(x + 209, y + 27, 28, 3, hover ? navy : paper);
            var saved = GUI.matrix;
            for (int side = -1; side <= 1; side += 2)
            {
                GUIUtility.RotateAroundPivot(45 * side, new Vector2(x + 238, y + 28));
                Box(x + 222, y + 27, 16, 3, hover ? navy : paper);
                GUI.matrix = saved;
            }
        }
        else Band(x, y, 224, 42, hover ? cyan : new Color(.06f, .035f, .14f, .88f));
        var style = new GUIStyle(button) { font = italic, fontSize = main ? 30 : 21, alignment = TextAnchor.MiddleLeft };
        style.padding = new RectOffset(main ? 36 : 28, 0, 0, 0);
        style.normal.textColor = style.hover.textColor = style.active.textColor = hover ? navy : paper;
        return GUI.Button(rect, text, style);
    }

    void CloseSettings()
    {
        binding = -1;
        Apply();
        city.Update(view.transform.position, elapsed, reach);
        Change(parent);
    }

    static void Box(float x, float y, float w, float h, Color color)
    {
        GUI.color = color;
        GUI.DrawTexture(new Rect(x, y, w, h), Texture2D.whiteTexture);
        GUI.color = Color.white;
    }

    void Text(float x, float y, string text, int size, Color color)
    {
        label.fontSize = size;
        label.normal.textColor = color;
        GUI.Label(new Rect(x, y, 900, size * 1.6f), text, label);
    }

    bool Button(float x, float y, float w, string text, bool highlight = false)
    {
        var rect = new Rect(x, y, w, 40);
        bool active = highlight || rect.Contains(Event.current.mousePosition);
        Box(x, y, w, 40, active ? cyan : new Color(.13f, .099f, .224f, .96f));
        Box(x, y, 3, 40, active ? red : new Color(.33f, .26f, .51f));
        button.normal.textColor = button.hover.textColor = button.active.textColor = active ? Color.black : Color.white;
        return GUI.Button(rect, text, button);
    }

    void OnGUI()
    {
        float scale = Mathf.Min(Screen.height / 720f, Screen.width / 960f);
        width = Screen.width / scale;
        GUI.matrix = Matrix4x4.Scale(new Vector3(scale, scale, 1));
        label ??= new GUIStyle(GUI.skin.label) { font = condensed };
        button ??= new GUIStyle(GUIStyle.none) { alignment = TextAnchor.MiddleCenter, fontSize = 17, font = condensed };
        if (mode == Mode.Opening)
        {
            Box(0, 0, width, 37, navy);
            Box(0, 683, width, 37, navy);
            Text(width - 128, 689, "SPACE   /   SKIP", 16, paper);
            if (openingTime >= 7.74f && openingTime < 8.11f)
            {
                GUIUtility.RotateAroundPivot(-13, new Vector2(width * .65f, 247));
                label.font = italic;
                Text(width * .65f - 5, 242, "THWIP!", 72, cyan);
                Text(width * .65f + 5, 249, "THWIP!", 72, red);
                Text(width * .65f, 244, "THWIP!", 72, paper);
                label.font = condensed;
            }
            return;
        }
        if (mode == Mode.Flight) { Hud(); return; }
        if (mode == Mode.Settings)
        {
            Box(0, 0, width, 720, new Color(.025f, .014f, .09f, .63f));
            Settings();
            return;
        }
        GUI.DrawTexture(new Rect(0, 0, width * .66f, 720), shade);
        float margin = width * .077f;
        float logoWidth = Mathf.Min(496, width * .405f);
        Band(margin, 103, 238, 29, cyan);
        Text(margin + 17, 105, mode == Mode.Menu ? "MIDTOWN MANHATTAN    /    01" : "FLIGHT PAUSED", 16, navy);
        GUI.DrawTexture(new Rect(margin - 25, 139, logoWidth, logoWidth * 248 / 570), logo, ScaleMode.StretchToFill);
        if (CoverButton(margin, 380, mode == Mode.Menu ? "START" : "RESUME", true))
        {
            if (mode == Mode.Menu) Begin(); else Resume();
            return;
        }
        if (CoverButton(margin, 460, "SETTINGS")) { parent = mode; Change(Mode.Settings); return; }
        if (CoverButton(margin, 512, mode == Mode.Menu ? "QUIT" : "MAIN MENU"))
        {
            if (mode == Mode.Paused) Change(Mode.Menu);
            else
            {
#if UNITY_EDITOR
                UnityEditor.EditorApplication.isPlaying=false;
#else
                Application.Quit();
#endif
            }
        }
        Box(margin, 652, 4, 22, red);
        Text(margin + 15, 649, skies[t.sky].ToUpperInvariant() + "     /     NEW YORK CITY", 17, paper);
    }

    void Hud()
    {
        if (t.reticle)
        {
            Box(width / 2 - 3, 357, 6, 6, player.direct ? cyan : Color.white);
            for (int i = 0; i < 2; i++)
                if (player.targets[i].HasValue)
                    Box(width / 2 + (i * 2 - 1) * 15 - 2, 355, 3, 10, player.webs[i] != null ? cyan : Color.white);
        }
        if (elapsed < 7)
        {
            Band(25, 612, 539, 74, navy);
            Box(34, 622, 4, 54, red);
            Text(54, 622, $"{t.keys[0]}{t.keys[1]}{t.keys[2]}{t.keys[3]}   Move      {t.keys[6]}   Jump / pull      {t.keys[7]}   Dive      {t.keys[8]}   Reel      {t.keys[9]}   Recover", 16, paper);
            Text(54, 649, "NOW PLAYING    /    " + sound.Title, 16, cyan);
        }
        if (t.numbers || debug)
            Text(25, 23, $"{player.velocity.magnitude:F1} m/s     {player.Eye.y:F0} m", 19, Color.white);
        if (debug)
            Text(25, 56, $"{1 / Time.smoothDeltaTime:F0} FPS     L {player.webs[0]?.tension ?? 0:F0}     R {player.webs[1]?.tension ?? 0:F0}", 15, cyan);
    }

    void Settings()
    {
        float x = width / 2 - 365;
        Box(x - 35, 49, 790, 632, red);
        Box(x - 30, 44, 790, 632, navy);
        Box(x - 30, 44, 790, 4, cyan);
        Text(x, 68, "SETTINGS", 31, Color.white);
        for (int i = 0; i < tabs.Length; i++)
            if (Button(x + i * 147, 133, 141, tabs[i], tab == i)) { binding = -1; tab = i; }
        float y = 197;
        void Slider(string title, ref float value, float min, float max)
        {
            Text(x, y, title, 16, Color.white);
            value = GUI.HorizontalSlider(new Rect(x + 265, y + 7, 340, 24), value, min, max);
            Text(x + 637, y, value.ToString(max < .1f ? "F5" : "F2"), 16, cyan);
            y += 46;
        }
        void Toggle(string title, ref bool value)
        {
            if (Button(x, y, 440, title + (value ? "    ON" : "    OFF"), value)) value = !value;
            y += 49;
        }
        if (tab == 0)
        {
            var e = Event.current;
            if (binding >= 0 && (e.type == EventType.KeyDown || e.type == EventType.MouseDown))
            {
                KeyCode code = e.isMouse ? (KeyCode)((int)KeyCode.Mouse0 + e.button) : e.keyCode;
                if (code != KeyCode.None && code != KeyCode.Escape)
                {
                    int other = System.Array.IndexOf(t.keys, code);
                    if (other >= 0) t.keys[other] = t.keys[binding];
                    t.keys[binding] = code;
                }
                binding = -1;
                e.Use();
            }
            for (int i = 0; i < actions.Length; i++)
            {
                float left = x + i / 6 * 372, top = y + i % 6 * 55;
                Text(left, top + 7, actions[i], 15, Color.white);
                if (Button(left + 165, top, 180, binding == i ? "Press a key" : t.keys[i].ToString(), binding == i)) binding = i;
            }
        }
        if (tab == 1)
        {
            Slider("Mouse sensitivity", ref t.sensitivity, .1f, 4);
            Slider("Field of view", ref t.fov, 50, 105);
            Slider("Banking", ref t.roll, 0, 1);
            Slider("Speed zoom", ref t.zoom, 0, 1);
            Toggle("Invert mouse Y", ref t.invert);
            Toggle("Reduce motion and skip opening", ref t.reduced);
            Toggle("Speed and altitude", ref t.numbers);
            Toggle("Reticle", ref t.reticle);
        }
        if (tab == 2)
        {
            for (int i = 0; i < skies.Length; i++)
                if (Button(x + i % 3 * 242, y + i / 3 * 52, 235, skies[i], t.sky == i)) t.sky = i;
            Text(x, y + 186, "QUALITY", 14, cyan);
            for (int i = 0; i < 3; i++)
                if (Button(x + i * 242, y + 226, 235, new[] { "Low", "Medium", "High" }[i], t.quality == i)) t.quality = i;
        }
        if (tab == 3)
        {
            Slider("Master", ref t.master, 0, 1);
            Slider("Music", ref t.music, 0, 1);
            Slider("Opening music", ref t.opening, 0, 1);
            Slider("Wind", ref t.wind, 0, 1);
            Slider("Webs", ref t.web, 0, 1);
        }
        if (tab == 4)
        {
            Slider("Gravity", ref t.gravity, 5, 38);
            Slider("Drag", ref t.drag, 0, .005f);
            Slider("Steering", ref t.steering, 0, 2);
            Slider("Swing assistance", ref t.assist, 0, 1.5f);
            Slider("Elasticity", ref t.elasticity, .25f, 5);
            Slider("Damping", ref t.damping, 0, 2.5f);
            Slider("Reel speed", ref t.retraction, 3, 35);
            Slider("Acceleration", ref t.acceleration, 0, 26);
            Toggle("Auto-target when aim misses", ref t.autoAim);
        }
        if (Button(x, 610, 195, "RESET ALL")) { t = new Options(); binding = -1; }
        if (Button(x + 535, 610, 195, "SAVE AND BACK", true)) CloseSettings();
    }
}