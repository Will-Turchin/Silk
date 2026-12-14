using UnityEngine;

public sealed partial class Silk : MonoBehaviour
{
    enum Mode { Menu, Opening, Flight, Paused, Settings }
    Mode mode, previous, parent;
    Camera view;
    City city;
    Sound sound;
    Traversal player;
    Hands[] hands;
    Options t;
    float pitch, yaw, elapsed, openingTime, bank, reach;
    bool debug;
    const string Prefs = "Silk.Options.1";
    static readonly string[] skies = { "Golden hour", "Midday", "Sunset", "Blue hour", "Night", "Overcast", "Light rain" };
    static readonly string[] horizons = { "#F6DCC2", "#C0DCF3", "#FDA97F", "#968CBB", "#514B95", "#C3D1DA", "#97A5B9" };
    static readonly float[] night = { 0, 0, .29f, .65f, 1, 0, .42f };

    void Awake()
    {
        t = JsonUtility.FromJson<Options>(PlayerPrefs.GetString(Prefs, JsonUtility.ToJson(new Options())));
        view = new GameObject("Main Camera").AddComponent<Camera>();
        view.tag = "MainCamera";
        view.nearClipPlane = .045f;
        view.farClipPlane = 3500;
        view.gameObject.AddComponent<AudioListener>();
        RenderSettings.skybox = new Material(Resources.Load<Shader>("Sky"));
        sound = gameObject.AddComponent<Sound>();
        sound.Init();
        player = new GameObject("Player").AddComponent<Traversal>();
        player.effect = sound.Snap;
        hands = new[] { new Hands(view.transform, -1), new Hands(view.transform, 1) };
        city = new City();
        Apply();
        ResetFlight();
        Change(Mode.Menu);
    }

    void Apply()
    {
        ColorUtility.TryParseHtmlString(horizons[t.sky], out var sky);
        Shader.SetGlobalColor("_Horizon", sky);
        Shader.SetGlobalFloat("_Night", night[t.sky]);
        Shader.SetGlobalFloat("_Rain", t.sky == 6 ? 1 : 0);
        reach = 1150 + t.quality * 620;
        Shader.SetGlobalFloat("_Reach", reach);
        QualitySettings.antiAliasing = t.quality == 0 ? 0 : 2 * t.quality;
        PlayerPrefs.SetString(Prefs, JsonUtility.ToJson(t));
        PlayerPrefs.Save();
    }

    void ResetFlight()
    {
        player.Warp(city.spawn);
        yaw = 4.58f;
        pitch = 14.9f;
        bank = elapsed = openingTime = 0;
        city.Update(city.spawn, 0, reach);
        CameraPose();
    }

    void Change(Mode next)
    {
        mode = next;
        bool locked = next == Mode.Flight || next == Mode.Opening;
        Cursor.lockState = locked ? CursorLockMode.Locked : CursorLockMode.None;
        Cursor.visible = !locked;
        if (!locked) player.Release();
        if (next == Mode.Menu)
        {
            sound.StopOpening();
            sound.StopMusic();
            ResetFlight();
        }
    }

    void Begin()
    {
        sound.Pause(false);
        ResetFlight();
        if (t.reduced) Fly();
        else { Change(Mode.Opening); sound.Open(); }
    }

    void Fly()
    {
        sound.StopOpening();
        sound.Song(0);
        Change(Mode.Flight);
    }

    void Pause()
    {
        previous = mode;
        sound.Pause(true);
        Change(Mode.Paused);
    }

    void Resume()
    {
        sound.Pause(false);
        Change(previous);
    }

    void OnApplicationFocus(bool focused)
    {
        if (!focused && (mode == Mode.Flight || mode == Mode.Opening)) Pause();
    }

    void CameraPose()
    {
        float speed = player.velocity.magnitude;
        float lean = Vector3.Dot(player.velocity, Quaternion.Euler(0, yaw, 0) * Vector3.right);
        bank = Mathf.Lerp(bank, Mathf.Clamp(-lean * .34f, -14, 14) * t.roll, Time.deltaTime * 5);
        view.transform.SetPositionAndRotation(player.Eye, Quaternion.Euler(pitch, yaw, t.reduced ? 0 : bank));
        view.fieldOfView = t.fov + (t.reduced ? 0 : Mathf.Min(18, speed * .24f) * t.zoom);
    }

    void Update()
    {
        if (Input.GetKeyDown(KeyCode.Escape))
        {
            if (mode == Mode.Settings) { if (binding >= 0) binding = -1; else CloseSettings(); }
            else if (mode == Mode.Paused) Resume();
            else if (mode != Mode.Menu) Pause();
            return;
        }
        if (mode == Mode.Menu && Input.GetKeyDown(KeyCode.Return)) { Begin(); return; }
        if (mode == Mode.Opening)
        {
            openingTime += Time.deltaTime;
            if (Input.GetKeyDown(KeyCode.Space) || Input.GetKeyDown(KeyCode.Return) ||
                Input.GetMouseButtonDown(0) || sound.finished || openingTime > 17) Fly();
        }
        else if (mode == Mode.Flight)
        {
            elapsed += Time.deltaTime;
            yaw += Input.GetAxisRaw("Mouse X") * t.sensitivity * 2;
            pitch = Mathf.Clamp(pitch + Input.GetAxisRaw("Mouse Y") * t.sensitivity * (t.invert ? 2 : -2), -89, 89);
            if (Input.GetKeyDown(KeyCode.F3)) debug = !debug;
            if (Input.GetKeyDown(t.keys[9])) player.Recover(city.spawn);
            if (Input.GetKeyDown(t.keys[10])) sound.Song(-1);
            if (Input.GetKeyDown(t.keys[11])) sound.Song(1);
            player.Advance(Time.deltaTime, Quaternion.Euler(pitch, yaw, 0) * Vector3.forward, t);
            if (player.Eye.y < -4) ResetFlight();
            city.Update(player.Eye, elapsed, reach);
            CameraPose();
        }
        for (int i = 0; i < 2; i++) hands[i].Draw(player.webs[i], mode == Mode.Flight, player.velocity.magnitude);
        sound.Mix(t, player.velocity.magnitude, mode == Mode.Flight);
    }
}
