using System;
using System.IO;
using UnityEngine;

// Standalone managed checks, without an editor process.
static class SilkChecks
{
    static void Require(bool ok,string what)
    {
        if (!ok) throw new Exception(what);
    }

    static void Main()
    {
        var options=new Options();
        var anchor=new Vector3(0,50,0);
        var p=new Vector3(0,20,0);
        var v=new Vector3(5,0,0);
        var web=new Web(p,anchor);
        web.Pull(p+Vector3.up,ref v,options,1f/240);
        Require(web.tension==0 && v.y==0,"Slack");
        web.Pull(p-Vector3.up,ref v,options,1f/240);
        Require(web.tension>0 && v.y>0 && v.x==5,"Radial tension");
        v=Vector3.up*100;
        web.Pull(p-Vector3.up,ref v,options,1f/240);
        Require(web.tension==0 && v.y==100,"No outward push");
        web.Wind(p,Vector3.zero,options,1f/120,true,false);
        v=Vector3.zero;
        web.Pull(p,ref v,options,1f/240);
        Require(v.y>0,"Powered reel");
        for (int i=0;i<12000;i++)
        {
            web.Wind(p,v,options,1f/120,i<480,false);
            v.y-=19f/240;
            web.Pull(p,ref v,options,1f/240);
            p+=v/120;
            web.Pull(p,ref v,options,1f/240);
            v.y-=19f/240;
            Require(v.magnitude<100 && (p-anchor).magnitude<32,"Long swing stability");
        }
        using var data=new BinaryReader(File.OpenRead("Unity/Assets/Resources/Manhattan.bytes"));
        Vector3 Read()=>new Vector3(data.ReadSingle(),data.ReadSingle(),data.ReadSingle());
        var spawn=Read();
        int rails=(int)data.ReadSingle();
        data.BaseStream.Position+=16*rails;
        int count=(int)data.ReadSingle();
        bool launch=false;
        for (int i=0;i<count;i++)
        {
            var center=Read();
            var size=Read();
            data.ReadSingle();
            data.ReadSingle();
            Require(size.x>0 && size.y>0 && size.z>0,"Box dimensions");
            if (Math.Abs(spawn.x-center.x)<size.x/2 && Math.Abs(spawn.z-center.z)<size.z/2 &&
                Math.Abs(spawn.y-1.7f-center.y-size.y/2)<.001f) launch=true;
        }
        Require(launch && rails==9 && data.BaseStream.Position==data.BaseStream.Length,"City layout");
        Console.WriteLine($"Passed web checks, 12,000 steps, launch platform, {rails} rails, {count} boxes");
    }
}
