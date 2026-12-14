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
    Opening opening;
    float coverTime;
    Options t;
    float pitch, yaw, elapsed, openingTime, bank, reach;
    bool debug;
    const string Prefs = "Silk.Options.1";
    static readonly string[] skies = { "Golden hour", "Midday", "Sunset", "Blue hour", "Night", "Overcast", "Light rain" };
    static readonly string[] horizons = { "#F6DCC2", "#C0DCF3", "#FDA97F", "#968CBB", "#585293", "#C3D1DA", "#97A5B9" };
    static readonly string[] zeniths = { "#4679C1", "#2966B1", "#492A71", "#211849", "#0D0B2A", "#686B8B", "#292644" };
    static readonly string[] flares = { "#FFB666", "#FFEEDE", "#FC6163", "#FF8196", "#EA697B", "#F0CCB8", "#BB7192" };
    static readonly float[] night = { 0, 0, .29f, .65f, 1, 0, .42f };

    void Awake()
    {
#if SILK_PROOF
        t = new Options();
#else
        t = JsonUtility.FromJson<Options>(PlayerPrefs.GetString(Prefs, JsonUtility.ToJson(new Options())));
#endif
        view = new GameObject("Main Camera").AddComponent<Camera>();
        view.tag = "MainCamera";
        view.nearClipPlane = .045f;
        view.farClipPlane = 3500;
        view.gameObject.AddComponent<AudioListener>();
        view.gameObject.AddComponent<Press>();
        LoadArt();
        RenderSettings.skybox = new Material(Resources.Load<Shader>("Sky"));
        sound = gameObject.AddComponent<Sound>();
        sound.Init();
        player = new GameObject("Player").AddComponent<Traversal>();
        player.effect = sound.Snap;
        hands = new[] { new Hands(view.transform, -1), new Hands(view.transform, 1) };
        city = new City();
        opening = new Opening(view, city.spawn);
        Apply();
        Change(Mode.Menu);
    }

    void Apply()
    {
        ColorUtility.TryParseHtmlString(horizons[t.sky], out var sky);
        Shader.SetGlobalColor("_Horizon", sky);
        ColorUtility.TryParseHtmlString(zeniths[t.sky], out var zenith);
        ColorUtility.TryParseHtmlString(flares[t.sky], out var flare);
        Shader.SetGlobalColor("_Zenith", zenith);
        Shader.SetGlobalColor("_Flare", flare);
        Shader.SetGlobalFloat("_Night", night[t.sky]);
        Shader.SetGlobalFloat("_Rain", t.sky == 6 ? 1 : 0);
        reach = 1150 + t.quality * 620;
        Shader.SetGlobalFloat("_Reach", reach);
        view.allowMSAA = t.quality > 0;
        QualitySettings.antiAliasing = t.quality == 0 ? 0 : 2 * t.quality;
#if !SILK_PROOF
        PlayerPrefs.SetString(Prefs, JsonUtility.ToJson(t));
        PlayerPrefs.Save();
#endif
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
            opening.Cover(0);
            city.Update(view.transform.position, coverTime, reach);
        }
    }

    void Begin()
    {
        sound.Pause(false);
        ResetFlight();
        if (t.reduced) Fly();
        else
        {
            Change(Mode.Opening);
            opening.Frame(0);
            city.Update(view.transform.position, 0, reach);
            sound.Open();
        }
    }

    void Fly()
    {
        sound.StopOpening();
        opening.Hide();
        CameraPose();
        city.Update(player.Eye, elapsed, reach);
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

    void LateUpdate() => city.kit.Draw(view, reach);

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
        if (mode == Mode.Menu)
        {
            coverTime += Time.deltaTime;
            opening.Cover(t.reduced ? 0 : coverTime);
            city.Update(view.transform.position, coverTime, reach);
        }
        if (mode == Mode.Opening)
        {
            openingTime += Time.deltaTime;
            if (Input.GetKeyDown(KeyCode.Space) || Input.GetKeyDown(KeyCode.Return) ||
                Input.GetMouseButtonDown(0) || openingTime >= Opening.Duration) Fly();
            else
            {
                opening.Frame(openingTime);
                city.Update(view.transform.position, openingTime, reach);
            }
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
        float clock = mode == Mode.Flight ? elapsed : mode == Mode.Opening ? openingTime : coverTime;
        if (mode != Mode.Paused && mode != Mode.Settings)
        {
            float beat = Mathf.Floor(clock * 12) / 12;
            Shader.SetGlobalFloat("_Beat", beat);
            float rush = mode == Mode.Opening ? Mathf.SmoothStep(0, 1, Mathf.InverseLerp(4, 7.6f, openingTime))
                * (1 - Mathf.InverseLerp(8.1f, 10.1f, openingTime)) : Mathf.InverseLerp(27, 85, player.velocity.magnitude);
            Shader.SetGlobalFloat("_Rush", t.reduced || mode == Mode.Menu ? 0 : rush);
            for (int i = 0; i < 2; i++) hands[i].Draw(player.webs[i], mode == Mode.Flight,
                player.velocity.magnitude, t.reduced ? 0 : beat, view.fieldOfView);
        }
        sound.Mix(t, player.velocity.magnitude, mode == Mode.Flight);
    }
}