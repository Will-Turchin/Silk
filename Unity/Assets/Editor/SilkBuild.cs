using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

public sealed class SilkBuild : BuildPlayerProcessor
{
    public override void PrepareForBuild(BuildPlayerContext context)
    {
        string root = Path.GetFullPath(Path.Combine(Application.dataPath, "../.."));
        context.AddAdditionalPathToStreamingAssets(Path.Combine(root, "public/songs"), "songs");
        context.AddAdditionalPathToStreamingAssets(Path.Combine(root, "SILK-gameplay.mp4"), "SILK-gameplay.mp4");
    }

    [MenuItem("SILK/Build Windows")]
    public static void Windows()
    {
        var report = BuildPipeline.BuildPlayer(new[] { "Assets/Silk.unity" }, "Build/SILK.exe",
            BuildTarget.StandaloneWindows64, BuildOptions.None);
        if (report.summary.result != BuildResult.Succeeded) throw new BuildFailedException("SILK build failed");
    }
}
