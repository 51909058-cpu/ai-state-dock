using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed class LiveCompanion : Form
{
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    readonly Uri page;
    readonly bool check, discoveryCheck;
    bool scanning;
    readonly WebView2 view = new WebView2();
    readonly Timer clock = new Timer { Interval = 5000 };
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 131072, RecursionLimit = 16 };
    readonly HttpClient http = new HttpClient(new HttpClientHandler {
        UseProxy = false, AllowAutoRedirect = false, UseCookies = false
    }) { Timeout = TimeSpan.FromSeconds(4), MaxResponseContentBufferSize = 131072 };
    bool busy, done, ready;
    int navId;
    CoreWebView2 core;
    LiveCompanion(bool testing, bool discovery)
    {
        check = testing; discoveryCheck = discovery;
        string file = Path.Combine(Root, "AI-2.5D-工作间.html");
        if (!File.Exists(file)) file = Path.Combine(Root, "room", "AI-2.5D-工作间.html");
        if (!File.Exists(file)) throw new FileNotFoundException("请把工作间 HTML 和程序放在同一目录，或完整解压便携版。");
        page = new Uri(file);
        Text = "ai-state-dock/ai桌宠2.5D v0.9";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(390, 460);
        Size = new Size(Math.Min(Screen.PrimaryScreen.WorkingArea.Width, 1360),
                        Math.Min(Screen.PrimaryScreen.WorkingArea.Height, 940));
        BackColor = Color.FromArgb(29, 40, 34);
        if (check) { ShowInTaskbar = false; Opacity = 0; ShowIcon = false; }
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor;
        Controls.Add(view);
        Shown += async delegate {
            try { await Boot(); }
            catch (Exception e) { Fail("启动 WebView2", e); }
        };
        clock.Tick += async delegate { await Task.WhenAll(ScanClients(), ReadQuota()); };
        FormClosing += delegate { done = true; clock.Stop(); http.Dispose(); };
    }
    bool Allowed(string raw, bool live)
    {
        if (String.IsNullOrEmpty(raw)) return false;
        string url = raw.Split('#')[0];
        int offset = url.IndexOf('?');
        string query = offset < 0 ? "" : url.Substring(offset);
        if (query != "?live=1" && (live || query != "")) return false;
        // Framework 4 may interpret '?' in a file URL as part of LocalPath.
        Uri target;
        return Uri.TryCreate(offset < 0 ? url : url.Substring(0,offset), UriKind.Absolute, out target)
            && target.IsFile && !target.IsUnc
            && String.Equals(target.LocalPath, page.LocalPath, StringComparison.OrdinalIgnoreCase);
    }
    string phase = "webview";
    void Step(string name) { phase = name; }
    async Task Boot()
    {
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ai-state-dock", check ? "companion-check" : "companion-view");
        var options = check ? new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows") : null;
        var env = await CoreWebView2Environment.CreateAsync(null, profile, options);
        if (done) return;
        await view.EnsureCoreWebView2Async(env);
        if (done) return;
        core = view.CoreWebView2;
        core.Settings.AreHostObjectsAllowed = false;
        core.Settings.IsWebMessageEnabled = true;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.AreDefaultContextMenusEnabled = false;
        if (discoveryCheck) {
            // Isolate the native integration smoke test from all real input.
            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                "window.WebSocket=class extends EventTarget {close(){}};window.fetch=()=>Promise.reject(Error('offline'));");
        }
        core.NavigationStarting += (sender, e) => {
            e.Cancel = !Allowed(e.Uri, false);
            Step("navigation " + e.Cancel);
            if (!e.Cancel) { ready = false; navId++; clock.Stop(); }
        };
        core.NewWindowRequested += (sender, e) => {
            e.Handled = true;
            Uri uri;
            if (!check && e.IsUserInitiated && Allowed(core.Source, false) &&
                Uri.TryCreate(e.Uri, UriKind.Absolute, out uri) &&
                (uri.Scheme == "https" || (uri.Scheme == "http" && uri.IsLoopback)))
            {
                try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); }
                catch (Exception) { MessageBox.Show("无法打开外部链接，请检查默认浏览器。"); }
            }
        };
        core.WebMessageReceived += (sender, e) => {
            if (check) return;
            try {
                if (e.TryGetWebMessageAsString() == "start-service") StartBundledService();
            } catch (Exception) {
                // Ignore unrelated page messages.
            }
        };
        core.NavigationCompleted += async (sender, e) => {
            Step("loaded " + e.IsSuccess + " " + Allowed(core.Source, true) + " " + e.WebErrorStatus);
            if (!done && !e.IsSuccess && (check || e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)) { Fail(phase,new InvalidOperationException("页面加载失败。"));return; }
            if (done || !Allowed(core.Source, true)) return;
            int id = navId;
            try {
                if (!e.IsSuccess || !await WaitFor("document.getElementById('stage').dataset.ready==='true'", 220))
                    throw new TimeoutException("工作间未能载入。");
                if (done || id != navId) return;
                Step("ready");ready = true;
                if (discoveryCheck) {
                    await ScanClients();
                    bool received = await WaitFor("localClients.ready", 40);
                    await core.ExecuteScriptAsync("document.querySelector('[data-do=tab-status]').click()");
                    bool listed = await WaitFor("localClients.ready && [...localClients.ids].every(k=>Array.from(document.querySelectorAll('.sourcePick')).some(b=>b.dataset.pick===k))", 30);
                    string count = await core.ExecuteScriptAsync("localClients.ids.size");
                    WriteCheck(new { ready, received, listed, count }, received && listed);
                } else if (check) await CheckLive();
                else { clock.Start(); await Task.WhenAll(ScanClients(), ReadQuota()); }
            } catch (Exception ex) { if (!done && id == navId) Fail("加载工作间", ex); }
        };
        if (check) {
            var watchdog = new Timer { Interval = 58000 };
            watchdog.Tick += delegate { watchdog.Stop(); if (!done) Fail(phase, new TimeoutException()); };
            watchdog.Start();
        }
        if (!check) await WaitingWindow.Attach(view,
            source => Allowed(source, true) && !source.Contains("#"), () => ready && !done);
        if (done) return;
        Step("load");core.Navigate(page.AbsoluteUri + "?live=1");
    }
    void StartBundledService()
    {
        string python = Path.Combine(Root, "python", "python.exe");
        string script = Path.Combine(Root, "start_service.py");
        if (!File.Exists(python) || !File.Exists(script)) {
            MessageBox.Show("当前目录没有内置状态服务。请使用包含 python 文件夹的便携版，或先运行源码目录的「启动状态台.cmd」。",
                "ai-state-dock/ai桌宠2.5D");
            return;
        }
        try {
            var start = new ProcessStartInfo {
                FileName = python,
                Arguments = "-B \"" + script + "\"",
                WorkingDirectory = Root,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            Process.Start(start);
        } catch (Exception e) {
            MessageBox.Show("无法启动本机状态服务：" + e.Message, "ai-state-dock/ai桌宠2.5D");
        }
    }
    async Task<bool> WaitFor(string condition, int attempts)
    {
        for (int i = 0; i < attempts && !done && Allowed(core.Source, true); i++) {
            if (await core.ExecuteScriptAsync("Boolean(" + condition + ")") == "true") return true;
            await Task.Delay(100);
        }
        return false;
    }
    // Whitelist only timing, duration and a zero/positive bit. Never pass
    // usage JSON, credit metadata or precise balances to page scripts.
    static long? Whole(object value)
    {
        return value is int || value is long ? (long?)Convert.ToInt64(value) : null;
    }
    // The official feed sends Unix time. Local token_count records use
    // ISO 8601 with an explicit zone. Keep millisecond ordering like Date.parse.
    static long? Observation(object value)
    {
        string iso = value as string;
        if (iso == null) return Whole(value);
        DateTimeOffset parsed;
        string[] formats = { "yyyy-MM-dd'T'HH:mm:ss'Z'", "yyyy-MM-dd'T'HH:mm:ss.FFFFFFF'Z'",
                             "yyyy-MM-dd'T'HH:mm:sszzz", "yyyy-MM-dd'T'HH:mm:ss.FFFFFFFzzz" };
        if (!DateTimeOffset.TryParseExact(iso, formats, CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out parsed)) return null;
        long ms = (parsed.UtcTicks - new DateTime(1970, 1, 1).Ticks) / TimeSpan.TicksPerMillisecond;
        return ms >= 100000000000L ? (long?)ms : null;
    }
    internal static string Project(string payload)
    {
        var json = new JavaScriptSerializer { MaxJsonLength = 131072, RecursionLimit = 16 };
        var root = json.DeserializeObject(payload) as Dictionary<string, object>;
        object x;
        if (root == null || !root.TryGetValue("codex", out x)) return null;
        var data = x as Dictionary<string, object>;
        if (data == null || !data.TryGetValue("observed_at", out x)) return null;
        long? stamp = Observation(x);
        if (stamp == null || stamp <= 0 || !data.TryGetValue("windows", out x)) return null;
        var rows = x as object[];
        if (rows == null || rows.Length < 1 || rows.Length > 12) return null;
        var windows = new List<object>();
        foreach (object row in rows) {
            var w = row as Dictionary<string, object>;
            if (w == null || !w.TryGetValue("minutes", out x)) return null;
            long? minutes = Whole(x), reset = null;
            if (minutes == null || minutes <= 0 || minutes > 525600) return null;
            if (w.TryGetValue("resets_at", out x) && x != null) {
                reset = Whole(x);
                if (reset == null || reset <= 0) return null;
            }
            int? bit = null;
            if (w.TryGetValue("remaining", out x) && (x is int || x is long || x is decimal || x is double)) {
                double n = Convert.ToDouble(x);
                if (n >= 0 && n <= 100) bit = n == 0 ? 0 : 1;
            }
            windows.Add(new { minutes, remaining = bit, resets_at = reset });
        }
        return json.Serialize(new { type = "codex-limits", codex = new { observed_at = stamp, windows } });
    }
    // Presence is independent of /usage and of the status WebSocket. Never
    // post process names, PIDs, command lines or paths to the WebView.
    async Task ScanClients()
    {
        if (!ready || scanning || done || !Allowed(core.Source, true)) return;
        scanning = true;
        int id = navId;
        try {
            if (await core.ExecuteScriptAsync("typeof liveMode !== 'undefined' && liveMode") != "true") return;
            if (done || !ready || navId != id) return;
            string[] sources = await Task.Run(() => RunningClients.Snapshot());
            if (done || !ready || navId != id || !Allowed(core.Source, true)) return;
            core.PostWebMessageAsJson(json.Serialize(new {type = "running-clients", sources}));
        } catch (Exception) {
            // A transient enumeration or navigation failure is retried on the
            // next tick. The page expires stale native observations on its own.
        } finally { scanning = false; }
    }
    async Task<bool> ReadQuota()
    {
        if (!ready || busy || done || !Allowed(core.Source, true)) return false;
        busy = true;
        int id = navId;
        try {
            string payload = await http.GetStringAsync("http://127.0.0.1:8765/usage");
            string clean = Project(payload);
            if (clean == null || done || !ready || id != navId || !Allowed(core.Source, true)) return false;
            core.PostWebMessageAsJson(clean);
            return true;
        } catch (Exception) {
            // A timeout, disconnect or invalid response cannot release the sofa.
            return false;
        } finally { busy = false; }
    }
    async Task CheckLive()
    {
        // The check runs in a separate WebView2 profile. No test data goes to
        // the status service or the user's normal room preferences.
        const string clean = "localStorage.removeItem(quotaKey); codexQuota={at:0,empty:false,required:[]};quotaSeen=false;";
        await core.ExecuteScriptAsync(clean + "sourceBindings.clear();applyRoster(['gpt'],true);");
        bool connected = await WaitFor("connected && messages.size>0", 80);
        Step("socket " + connected);bool projected = await ReadQuota();
        bool quota = projected && await WaitFor("quotaSeen && codexQuota.required.length>0", 25);
        Step("usage " + quota);await core.ExecuteScriptAsync(clean);
        long at = DateTimeOffset.UtcNow.ToUnixTimeSeconds() - 5;
        Action<int,int> send = (index, bit) => core.PostWebMessageAsJson(json.Serialize(new {
            type = "codex-limits", codex = new { observed_at = at + index, windows = new[] {
                new { minutes = 300, remaining = bit }, new { minutes = 10080, remaining = 1 } } }
        }));
        send(0, 0);
        bool locked = await WaitFor("codexQuota.empty && slots[0].position.quota", 30);
        bool sat = locked && await WaitFor("quotaSeated(slots[0].position)", 160);
        send(1, 1);
        bool released = await WaitFor("!codexQuota.empty && !slots[0].position.quota && quotaSeen", 40);
        await core.ExecuteScriptAsync(clean);
        WriteCheck(new { ready, connected, projected, quota, simulated = new { locked, sat, released } },
            ready && connected && quota && locked && sat && released);
    }
    void WriteCheck(object report, bool ok)
    {
        string dir = Path.Combine(Root, "evidence");
        Directory.CreateDirectory(dir);
        File.WriteAllText(Path.Combine(dir, "live-check.json"), json.Serialize(report), new UTF8Encoding(false));
        Environment.ExitCode = ok ? 0 : 1;
        Close();
    }
    void Fail(string stage, Exception e)
    {
        if (check) { WriteCheck(new { failed = stage, reason = e.GetType().Name }, false); return; }
        MessageBox.Show(stage + "失败。请确认已完整解压，并安装 Microsoft Edge WebView2 运行时。\n" +
            "也可用浏览器打开 AI-2.5D-工作间.html。\n" + e.Message, "ai-state-dock/ai桌宠2.5D");
        Close();
    }
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();
    [STAThread]
    static void Main(string[] args)
    {
        bool discovery = Array.IndexOf(args, "--check-discovery") >= 0;
        bool check = discovery || Array.IndexOf(args, "--check") >= 0;
        try {
            SetProcessDPIAware();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var app = new LiveCompanion(check, discovery)) Application.Run(app);
        } catch (Exception ex) {
            Environment.ExitCode = 1;
            if (!check) MessageBox.Show(ex.Message, "ai-state-dock/ai桌宠2.5D");
        }
    }
}
