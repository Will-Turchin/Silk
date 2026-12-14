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
        context.AddAdditionalPathToStreamingAssets(Path.Combine(Application.dataPath, "Resources/Barlow-License.txt"), "Barlow-License.txt");
    }

    [MenuItem("SILK/Build Windows")]
    public static void Windows() => Build(false);

    public static void Proof() => Build(true);

    static void Build(bool proof)
    {
        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = new[] { "Assets/Silk.unity" },
            locationPathName = proof ? "Build/Proof/SilkProof.exe" : "Build/SILK.exe",
            target = BuildTarget.StandaloneWindows64,
            extraScriptingDefines = proof ? new[] { "SILK_PROOF" } : new string[0]
        });
        if (report.summary.result != BuildResult.Succeeded) throw new BuildFailedException("SILK build failed");
    }
}