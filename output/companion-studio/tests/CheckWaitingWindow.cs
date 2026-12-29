// Compiled by python -B lab/check_interfaces.py. These targets are values,
// never OS handles. No real processes, service, menu or desktop are touched.
using System;
using System.Collections.Generic;
using Target = CodexWindows.Target;

internal static class CheckWaitingWindow
{
    static void Require(bool ok, string check)
    {
        if (!ok) throw new InvalidOperationException("Waiting window: " + check);
    }

    internal static void Verify()
    {
        const long stamp = 1780001234567;
        Require(WaitingWindow.Expected(stamp) == "\"1780001234567\"", "WebView2 pending as JSON string");
        Require(WaitingWindow.Expected(stamp,"jump:") == "\"jump:1780001234567\"", "trusted tap");
        Require(WaitingWindow.Expected(stamp,"choose:") == "\"choose:1780001234567\"", "trusted Shift tap");
        const string request = "waiting-window:codex:1780001234567";
        long ts;
        Require(WaitingWindow.Parse(request, out ts) && ts == stamp, "canonical request");
        foreach (string bad in new[] {
            null, "", "start-service", "codex://threads/123", request+"\n", request+":1", request+"\0",
            request.Replace("codex", "Codex"), request.Replace("codex", "codex-cli"),
            request.Replace("codex", "chatgpt"), request.Replace("codex", "extension"),
            request.Replace("codex", @"C:\app\Codex.exe"), "waiting-window:codex:0",
            "waiting-window:codex:+1", "waiting-window:codex:01", "waiting-window:codex:9007199254740992"
        }) Require(!WaitingWindow.Parse(bad, out ts), "reject non-canonical message");

        const string row = "{\"name\":\"codex\",\"kind\":\"adapter\",\"latest\":" +
            "{\"source\":\"codex\",\"state\":\"waiting\",\"ts\":1780001234567}}";
        const string data = "["+row+"]";
        Require(WaitingWindow.StillWaiting(data, stamp), "matching wait");
        Require(!WaitingWindow.StillWaiting(data, stamp+1), "another turn");
        foreach (string bad in new[] {
            "[]", "{}", "[null]", "["+row+","+row+"]", data.Replace("adapter","http"),
            data.Replace("codex","codex-cli"), data.Replace("source\":\"codex","source\":\"chatgpt"),
            data.Replace("1780001234567","\"1780001234567\""), data.Replace("waiting","unknown"),
            data.Replace("waiting","expired"), data.Replace("waiting","done"), data.Replace("waiting","error")
        }) Require(!WaitingWindow.StillWaiting(bad, stamp), "reject unconfirmed state");

        const string family = "OpenAI.Codex_2p2nqsd0c76g0";
        const string root = @"D:\Program Files\WindowsApps\OpenAI.Codex_1.2.3.4_x64__2p2nqsd0c76g0";
        const string image = root+@"\app\ChatGPT.exe";
        Require(CodexWindows.AllowedImage(family, root, image), "registered UI");
        Require(CodexWindows.AllowedImage(family, root, root+@"\APP\codex.exe"), "previous UI");
        Require(!CodexWindows.AllowedImage(family+"1", root, image), "different package");
        foreach (string bad in new[] {
            null, @"C:\ChatGPT.exe", @"\\host\app\Codex.exe", root+@"\app\resources\Codex.exe",
            root+@"\app\codex-command-runner.exe", root+@"\app\bin\..\Codex.exe",
            root+@".copy\app\ChatGPT.exe", image+".bak", image+" --test"
        }) Require(!CodexWindows.AllowedImage(family, root, bad), "non-UI image");

        var a = new Target((IntPtr)1,2,3,4);
        var b = new Target((IntPtr)2,2,3,4);
        var windows = new List<Target>();
        Target target;
        Target? binding = null;
        Require(WaitingWindow.Resolve(windows,false,ref binding,out target)=="missing","empty");
        windows.Add(a);
        Require(WaitingWindow.Resolve(windows,false,ref binding,out target)=="ready" && target.Equals(a),"unique");
        windows.Add(b);
        Require(WaitingWindow.Resolve(windows,false,ref binding,out target)=="choose","ambiguous");
        binding = b;
        windows.Reverse();
        Require(WaitingWindow.Resolve(windows,false,ref binding,out target)=="ready" && target.Equals(b),"bound");
        Require(WaitingWindow.Resolve(windows,true,ref binding,out target)=="choose","rebind");
        foreach (var gone in new[] { a, new Target((IntPtr)2,5,3,4),
            new Target((IntPtr)2,2,5,4), new Target((IntPtr)2,2,3,5) })
        {
            binding = gone;
            Require(WaitingWindow.Resolve(new List<Target>{b},false,ref binding,out target)=="stale" &&
                !binding.HasValue, "closed, reused or restarted");
        }
    }
}
