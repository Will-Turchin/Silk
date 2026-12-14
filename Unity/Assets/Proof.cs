#if SILK_PROOF
using System.Collections;
using System.IO;
using UnityEngine;

// Only compiled by SilkBuild.Proof. Exercise the real player with isolated settings.
public sealed partial class Silk
{
    IEnumerator Start()
    {
        Application.runInBackground = true;
        Time.timeScale = 0;
        string folder = Path.GetFullPath(Path.Combine(Application.dataPath, "../../../../artifacts/unity"));
        Directory.CreateDirectory(folder);
        yield return new WaitForSecondsRealtime(1);
        var target = new RenderTexture(1440,810,24, RenderTextureFormat.ARGB32);
        view.targetTexture = target;
        Texture2D Capture()
        {
            // A manual post-frame render has its own transient instance queue.
            city.kit.Draw(view,reach);
            view.Render();
            var old = RenderTexture.active;
            RenderTexture.active = target;
            var image = new Texture2D(target.width, target.height, TextureFormat.RGB24, false);
            image.ReadPixels(new Rect(0, 0, target.width, target.height), 0, 0);
            RenderTexture.active = old;
            image.Apply();
            float lo = 1, hi = 0;
            for (int y = 8; y < target.height; y += 19)
                for (int x = 8; x < target.width; x += 19)
                {
                    float luma = image.GetPixel(x,y).grayscale;
                    lo = Mathf.Min(lo,luma);
                    hi = Mathf.Max(hi,luma);
                }
            if (hi - lo < .31f)
            {
                Debug.LogError("Camera capture has insufficient contrast");
                Application.Quit(1);
            }
            return image;
        }
        IEnumerator Shot(string name)
        {
            yield return null;
            yield return new WaitForEndOfFrame();
            var tex = Capture();
            File.WriteAllBytes(Path.Combine(folder, name + ".png"), tex.EncodeToPNG());
            Destroy(tex);
            Debug.Log("Proof " + name);
        }
        yield return Shot("cover");
        parent = mode;
        Change(Mode.Settings);
        tab=2;
        CloseSettings();
        t.quality=0;
        Apply();
        Begin();
        foreach(float stamp in new[] { .6f, 1.8f, 2.8f, 4.5f, 7.16f, 7.93f, 9.31f, 11.54f })
        {
            openingTime = stamp;
            yield return Shot("frame" + Mathf.RoundToInt(stamp * 100));
        }
        Pause();
        Resume();
        openingTime = Opening.Duration;
        yield return Shot("roof");
        if (mode != Mode.Flight || Vector3.Distance(player.Eye,city.spawn) > .1f)
        {
            Debug.LogError("Opening did not transition to launch");
            Application.Quit(1);
            yield break;
        }
        t.quality=2;
        Apply();
        elapsed = 8;
        pitch = 54;
        yield return Shot("dive");
        pitch = 0;
        player.Warp(new Vector3(0, 4, -160));
        yaw = 182;
        yield return Shot("street");
        player.Warp(new Vector3(-7, 2.2f, -201));
        yaw = -14;
        pitch = -6;
        yield return Shot("avenue");
        player.Warp(new Vector3(0, 163, 462));
        yaw = 128;
        pitch = 33;
        yield return Shot("roofs");
        player.Warp(new Vector3(-1277,41,3285));
        yaw=-44;
        pitch=20;
        yield return Shot("cistern");
        player.Warp(new Vector3(0, 168, -137));
        yaw = 7;
        pitch = -9;
        for (int j = 0; j < skies.Length; j++)
        {
            t.sky = j;
            Apply();
            yield return Shot("sky" + j);
        }
        t.sky = 4;
        Apply();
        player.Warp(new Vector3(0, 53, 45));
        yaw = 3;
        pitch = 8;
        yield return null;
        CameraPose();
        for (int i = 0; i < 2; i++)
            hands[i].Draw(new Web(player.Eye,new Vector3((i*2-1)*18,74,106)),true,32,0,70);
        yield return new WaitForEndOfFrame();
        var dual=Capture();
        File.WriteAllBytes(Path.Combine(folder, "dual.png"), dual.EncodeToPNG());
        Destroy(dual);
        Pause();
        Change(Mode.Menu);
        t.reduced=true;
        Begin();
        if (mode != Mode.Flight)
        {
            Debug.LogError("Reduced motion did not skip the opening");
            Application.Quit(1);
            yield break;
        }
        view.targetTexture = null;
        target.Release();
        Debug.Log("Proof complete");
        Application.Quit();
    }
}
#endif