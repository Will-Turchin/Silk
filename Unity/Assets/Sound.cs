using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.Networking;
using UnityEngine.Video;

sealed class Sound : MonoBehaviour
{
    readonly string[] tracks ={"whats-up-danger","elevate","start-a-riot","home","hide","save-the-day",
        "scared-of-the-dark","memories","invincible","familia","way-up"};
    AudioSource wind, effects, music, intro;
    VideoPlayer video;
    int index, generation;
    bool loading, paused;
    public bool finished;
    public Texture Picture => video.texture;
    public string Title => tracks[index].Replace('-', ' ').ToUpperInvariant();

    static string Asset(string path)
    {
#if UNITY_EDITOR
        return Path.GetFullPath(Path.Combine(Application.dataPath,"../..",path));
#else
        return Path.Combine(Application.streamingAssetsPath, path.Replace("public/", ""));
#endif
    }

    public void Init()
    {
        wind = gameObject.AddComponent<AudioSource>();
        effects = gameObject.AddComponent<AudioSource>();
        music = gameObject.AddComponent<AudioSource>();
        intro = gameObject.AddComponent<AudioSource>();
        wind.clip = Noise(88200, false);
        effects.clip = Noise(8400, true);
        wind.loop = true;
        wind.volume = 0;
        wind.Play();
        video = gameObject.AddComponent<VideoPlayer>();
        video.playOnAwake = false;
        video.renderMode = VideoRenderMode.APIOnly;
        video.audioOutputMode = VideoAudioOutputMode.AudioSource;
        video.SetTargetAudioSource(0, intro);
        video.url = Asset("SILK-gameplay.mp4");
        video.errorReceived += (_, message) => { Debug.LogWarning(message); finished = true; };
        video.loopPointReached += _ => finished = true;
    }

    static AudioClip Noise(int count, bool snap)
    {
        var clip = AudioClip.Create("Air", count, 1, 44100, false);
        var samples = new float[count];
        var random = new System.Random(42);
        float low = 0;
        for (int i = 0; i < count; i++)
        {
            float t = (float)i / count;
            low = Mathf.Lerp(low, (float)random.NextDouble() * 2 - 1, snap ? .36f : .035f);
            samples[i] = snap ? (low + .25f * Mathf.Sin(310 * t + 190 * t * t)) * Mathf.Exp(-6 * t) : low;
        }
        clip.SetData(samples, 0);
        return clip;
    }

    public void Snap(float pitch) { effects.pitch = pitch; effects.Play(); }
    public void Open() { finished = false; video.Play(); }
    public void StopOpening() => video.Stop();
    public void Pause(bool value)
    {
        paused = value;
        if (value) { music.Pause(); video.Pause(); wind.Pause(); }
        else { music.UnPause(); wind.UnPause(); if (video.isPaused) video.Play(); }
    }
    public void StopMusic()
    {
        generation++;
        loading = false;
        music.Stop();
        if (music.clip) Destroy(music.clip);
        music.clip = null;
    }
    public void Song(int delta)
    {
        StopMusic();
        index = (index + tracks.Length + delta) % tracks.Length;
        StartCoroutine(Load(generation));
    }

    IEnumerator Load(int id)
    {
        loading = true;
        string file = Asset("public/songs/" + tracks[index] + ".mp3");
        using var request = UnityWebRequestMultimedia.GetAudioClip(new System.Uri(file).AbsoluteUri, AudioType.MPEG);
        yield return request.SendWebRequest();
        if (generation != id) yield break;
        loading = false;
        if (request.result != UnityWebRequest.Result.Success) { Debug.LogWarning(request.error); yield break; }
        music.clip = DownloadHandlerAudioClip.GetContent(request);
        music.Play();
        if (paused) music.Pause();
    }

    public void Mix(Options t, float speed, bool playing)
    {
        AudioListener.volume = t.master;
        intro.volume = t.opening;
        music.volume = t.music;
        effects.volume = t.web;
        wind.volume = t.wind * Mathf.Clamp01(speed / 65);
        wind.pitch = .65f + Mathf.Min(1, speed / 85);
        if (video.time >= 11.92) finished = true;
        if (playing && !loading && music.clip && !music.isPlaying) Song(1);
    }
}

