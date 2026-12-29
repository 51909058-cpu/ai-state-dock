using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Net.Http;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Target = CodexWindows.Target;

// Narrow, opt-in bridge shared by both Windows hosts. No IDs supplied by
// the document select an executable, process, HWND or URL.
internal sealed class WaitingWindow
{
    internal const string Prefix = "waiting-window:codex:";
    const int MaxJson = 262144;
    static readonly HttpClient Local = new HttpClient(new HttpClientHandler {
        AllowAutoRedirect = false, UseCookies = false, UseProxy = false
    }) { Timeout = TimeSpan.FromMilliseconds(1300), MaxResponseContentBufferSize = MaxJson };

    // WebMessageReceived has no IsUserInitiated flag. Capture a trusted,
    // stationary press in the top frame before application handlers run.
    internal const string GestureScript = @"(()=>{
      if(top!==window)return;
      let down,until=0,choose=false;
      const now=performance.now.bind(performance);
      const valid=e=>e.isTrusted&&e.isPrimary&&e.button===0&&e.target===document.getElementById('stage');
      addEventListener('pointerdown',e=>{until=0;down=valid(e)?e:null},true);
      addEventListener('pointercancel',()=>{down=null;until=0},true);
      addEventListener('pointerup',e=>{
        choose=e.shiftKey;
        until=valid(e)&&down&&down.pointerId===e.pointerId&&
          Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)<=10?now()+900:0;
        down=null;
      },true);
      Object.defineProperty(window,'__qgTakeTap',{value:()=>{
        const expires=until;until=0;
        if(!(expires>now()&&document.hasFocus()&&navigator.userActivation.isActive))return false;
        return (choose?'choose:':'jump:')+window.__qgPendingJump?.();
      }});
    })()";
    // WebView2 may encode a 13-digit JS number as 1.78...e+12. Always
    // return a JS string so the JSON response has an exact, lossless form.
    internal const string Pending = "String(window.__qgPendingJump?.())";
    internal static string Expected(long stamp, string prefix = "")
    {
        return "\"" + prefix + stamp.ToString(CultureInfo.InvariantCulture) + "\"";
    }
    readonly WebView2 view;
    readonly CoreWebView2 core;
    readonly Func<string,bool> allowed;
    readonly Func<bool> ready;
    readonly Stopwatch clock = Stopwatch.StartNew();
    long next;
    int generation;
    bool loaded, busy, selectedByUser;
    Target? bound;
    ContextMenuStrip menu;

    WaitingWindow(WebView2 view, Func<string,bool> allowed, Func<bool> ready)
    {
        this.view = view;
        this.core = view.CoreWebView2;
        this.allowed = allowed;
        this.ready = ready;
    }

    internal static async Task Attach(WebView2 view, Func<string,bool> allowed, Func<bool> ready)
    {
        var bridge = new WaitingWindow(view, allowed, ready);
        var core = view.CoreWebView2;
        try { await core.AddScriptToExecuteOnDocumentCreatedAsync(GestureScript); }
        catch (Exception) { return; } // An unavailable bridge must never block the room.
        if (view.IsDisposed) return;
        core.NavigationStarting += (s,e) => { if (!e.Cancel) bridge.Reset(); };
        core.NavigationCompleted += (s,e) => { bridge.loaded = e.IsSuccess; };
        view.Disposed += (s,e) => bridge.Reset();
        core.WebMessageReceived += bridge.Receive;
    }

    void Reset()
    {
        generation++;
        loaded = busy = selectedByUser = false;
        bound = null;
        if (menu != null) menu.Close();
    }

    bool Current(int id, string source)
    {
        return id == generation && loaded && !view.IsDisposed && ready() &&
            allowed(source) && core.Source == source && view.FindForm() != null;
    }

    internal static bool Parse(string value, out long stamp)
    {
        stamp = 0;
        return value != null && value.Length <= Prefix.Length+16 &&
            value.StartsWith(Prefix, StringComparison.Ordinal) &&
            Int64.TryParse(value.Substring(Prefix.Length), NumberStyles.None, CultureInfo.InvariantCulture, out stamp) &&
            stamp > 0 && stamp <= 9007199254740991L && value == Prefix+stamp.ToString(CultureInfo.InvariantCulture);
    }

    // /sources is a freshness/consistency check, never an authority for a
    // window target. Only the registered local adapter and exact wait count.
    internal static bool StillWaiting(string json, long stamp)
    {
        var parser = new JavaScriptSerializer { MaxJsonLength = MaxJson, RecursionLimit = 8 };
        var rows = parser.DeserializeObject(json) as object[];
        if (rows == null) return false;
        bool found = false;
        foreach (var row in rows)
        {
            var item = row as Dictionary<string,object>;
            object name, kind, latest, source, state, ts;
            if (item == null || !item.TryGetValue("name", out name) || name as string != "codex") continue;
            if (found || !item.TryGetValue("kind", out kind) || kind as string != "adapter" ||
                !item.TryGetValue("latest", out latest)) return false;
            var m = latest as Dictionary<string,object>;
            if (m == null || !m.TryGetValue("source", out source) || source as string != "codex" ||
                !m.TryGetValue("state", out state) || state as string != "waiting" ||
                !m.TryGetValue("ts", out ts) || !(ts is long || ts is int) || Convert.ToInt64(ts) != stamp) return false;
            found = true;
        }
        return found;
    }

    async Task<bool> Confirm(int id, string source, long stamp, bool checkService)
    {
        if (!Current(id,source)) return false;
        if (checkService) {
            string body = await Local.GetStringAsync("http://127.0.0.1:8765/sources");
            if (!Current(id,source) || !StillWaiting(body, stamp)) return false;
        }
        string value = await core.ExecuteScriptAsync(Pending);
        return Current(id,source) && value == Expected(stamp);
    }

    // Never silently retarget an existing binding after a close or restart.
    internal static string Resolve(List<Target> windows, bool choose, ref Target? binding, out Target target)
    {
        target = default(Target);
        if (binding.HasValue && !windows.Contains(binding.Value))
        {
            binding = null;
            return "stale";
        }
        if (windows.Count == 0) return "missing";
        if (choose || (!binding.HasValue && windows.Count > 1)) return "choose";
        target = binding ?? windows[0];
        return "ready";
    }

    Task<Target?> Pick(List<Target> windows)
    {
        var result = new TaskCompletionSource<Target?>();
        var picker = menu = new ContextMenuStrip();
        var timeout = new Timer { Interval = 14000 };
        Target? chosen = null;
        foreach (Target window in windows)
        {
            Target candidate = window;
            string title = CodexWindows.Caption(candidate);
            string label = "Codex · " + (picker.Items.Count+1) + (title.Length > 0 ? "   " + title : "");
            var item = new ToolStripMenuItem(label) { Checked = bound.HasValue && bound.Value.Equals(candidate) };
            item.Click += (s,e) => { chosen = candidate; };
            picker.Items.Add(item);
        }
        timeout.Tick += (s,e) => picker.Close();
        picker.Closed += (s,e) => {
            timeout.Dispose();
            if (menu == picker) menu = null;
            // ItemClicked/Closed and Click can run in either order.
            if (!view.IsDisposed) view.BeginInvoke(new Action(() => {
                picker.Dispose();
                result.TrySetResult(chosen);
            }));
            else { picker.Dispose(); result.TrySetResult(null); }
        };
        picker.Show(view, view.PointToClient(Cursor.Position));
        timeout.Start();
        return result.Task;
    }

    void Reply(int id, string source, long stamp, string status)
    {
        if (Current(id,source))
            core.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(new { type="waiting-window-result", ts=stamp, status }));
    }

    async void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        int id = generation;
        string source = null;
        long stamp = 0;
        bool claimed = false;
        try
        {
            source = e.Source;
            if (busy || !Current(id,source) || !Parse(e.TryGetWebMessageAsString(), out stamp)) return;
            if (clock.ElapsedMilliseconds < next) { Reply(id,source,stamp,"cancelled"); return; }
            claimed = busy = true;
            next = clock.ElapsedMilliseconds + 600;
            // Use Shift from the trusted pointer event, even if it has been released by now.
            string token = await core.ExecuteScriptAsync("window.__qgTakeTap?.()");
            bool choose = token == Expected(stamp, "choose:");
            if (!Current(id,source) || (!choose && token != Expected(stamp, "jump:")) ||
                !await Confirm(id,source,stamp,true))
            {
                Reply(id,source,stamp,"unavailable");
                return;
            }
            Target target;
            var windows = CodexWindows.Find();
            // A previously unique window does not count as an explicit choice
            // if a second eligible window has since appeared.
            string action = Resolve(windows, choose || (windows.Count > 1 && !selectedByUser), ref bound, out target);
            if (!bound.HasValue) selectedByUser = false;
            if (action == "choose")
            {
                if (!CodexWindows.ForegroundOwner(view.FindForm().Handle)) { Reply(id,source,stamp,"denied"); return; }
                Reply(id,source,stamp,"choose");
                Target? selected = await Pick(windows);
                if (!selected.HasValue) { Reply(id,source,stamp,"cancelled"); return; }
                target = selected.Value;
            }
            else if (action != "ready") { Reply(id,source,stamp,action); return; }
            if (!await Confirm(id,source,stamp,action == "choose")) { Reply(id,source,stamp,"unavailable"); return; }
            // The native helper reopens and verifies the process and HWND,
            // including its creation time, immediately before activation.
            bool ok = await CodexWindows.ActivateAsync(target, view.FindForm().Handle);
            if (!Current(id,source)) return;
            if (ok) {
                bound = target;
                if (action == "choose") selectedByUser = true;
            }
            Reply(id,source,stamp,ok ? "ok" : "denied");
        }
        catch (Exception)
        {
            if (claimed) try { Reply(id,source,stamp,"unavailable"); } catch (Exception) { }
        }
        finally { if (claimed && id == generation) busy = false; }
    }
}
