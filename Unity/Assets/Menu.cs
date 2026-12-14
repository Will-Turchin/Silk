using UnityEngine;

public sealed partial class Silk
{
    static readonly string[] tabs = { "Controls", "Camera", "Graphics", "Audio", "Physics" };
    static readonly string[] actions ={"Forward","Back","Left","Right","Left web","Right web","Jump / pull up",
        "Dive","Reel in","Recover","Previous song","Next song"};
    static readonly Color cyan = new Color(.25f, .95f, .93f);
    int tab, binding = -1;
    GUIStyle label, button;
    float width;

    void CloseSettings()
    {
        binding = -1;
        Apply();
        city.Update(player.Eye, elapsed, reach);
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
        Box(x, y, w, 40, active ? cyan : new Color(.14f, .19f, .29f, .93f));
        button.normal.textColor = button.hover.textColor = button.active.textColor = active ? Color.black : Color.white;
        return GUI.Button(rect, text, button);
    }

    void OnGUI()
    {
        float scale = Mathf.Min(Screen.height / 720f, Screen.width / 960f);
        width = Screen.width / scale;
        GUI.matrix = Matrix4x4.Scale(new Vector3(scale, scale, 1));
        label ??= new GUIStyle(GUI.skin.label) { fontStyle = FontStyle.Bold };
        button ??= new GUIStyle(GUIStyle.none) { alignment = TextAnchor.MiddleCenter, fontSize = 15, fontStyle = FontStyle.Bold };
        if (mode == Mode.Opening)
        {
            Box(0, 0, width, 720, Color.black);
            if (sound.Picture) GUI.DrawTexture(new Rect(0, 0, width, 720), sound.Picture, ScaleMode.ScaleToFit);
            Text(32, 660, "SPACE   /   SKIP", 13, Color.white);
            return;
        }
        if (mode == Mode.Flight) { Hud(); return; }
        Box(0, 0, width, 720, new Color(.02f, .03f, .08f, .23f));
        if (mode == Mode.Settings) { Settings(); return; }
        Box(0, 0, 410, 720, new Color(.018f, .033f, .078f, .88f));
        Box(56, 119, 45, 4, cyan);
        Text(54, 135, mode == Mode.Menu ? "MANHATTAN    /    01" : "FLIGHT PAUSED", 15, cyan);
        Text(46, 150, "SILK", 112, Color.white);
        if (Button(56, 351, 290, mode == Mode.Menu ? "START" : "RESUME", true))
        {
            if (mode == Mode.Menu) Begin(); else Resume();
            return;
        }
        if (Button(56, 403, 290, "SETTINGS")) { parent = mode; Change(Mode.Settings); return; }
        if (Button(56, 455, 290, mode == Mode.Menu ? "QUIT" : "MAIN MENU"))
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
        Text(54, 605, "HOLD EITHER MOUSE BUTTON TO SWING", 13, cyan);
        Text(54, 631, "Release to coast. Hold both for two lines.", 14, Color.white);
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
            Box(28, 615, 560, 71, new Color(.02f, .04f, .1f, .85f));
            Text(44, 625, "WASD   Move      SPACE   Jump / pull      SHIFT   Dive      E   Reel      R   Recover", 14, Color.white);
            Text(44, 652, "NOW PLAYING    /    " + sound.Title, 13, cyan);
        }
        if (t.numbers || debug)
            Text(25, 23, $"{player.velocity.magnitude:F1} m/s     {player.Eye.y:F0} m", 19, Color.white);
        if (debug)
            Text(25, 56, $"{1 / Time.smoothDeltaTime:F0} FPS     L {player.webs[0]?.tension ?? 0:F0}     R {player.webs[1]?.tension ?? 0:F0}", 15, cyan);
    }

    void Settings()
    {
        float x = width / 2 - 365;
        Box(x - 30, 44, 790, 632, new Color(.025f, .043f, .085f, .97f));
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
