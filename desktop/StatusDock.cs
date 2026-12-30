using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("AI 状态台")]
[assembly: AssemblyProduct("ai-state-dock/ai桌宠2.5D")]
[assembly: AssemblyDescription("AI 状态台 Windows 客户端")]
[assembly: AssemblyVersion("0.9.0.0")]
[assembly: AssemblyFileVersion("0.9.0.0")]

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        if (args.Length == 1 && args[0] == "--studio-display")
        {
            using (var instance = new Mutex(false, "Local\\AIStateDock.StudioDisplay"))
            {
                if (!instance.WaitOne(0)) return;
                try { Application.Run(new StudioTray()); }
                finally { instance.ReleaseMutex(); }
            }
        }
        else Application.Run(new StatusDockWindow());
    }
}

internal sealed class StatusDockWindow : Form
{
    private static readonly Uri Dashboard = new Uri("http://127.0.0.1:8765/");
    private static readonly HttpClient Service = new HttpClient(new HttpClientHandler
    {
        UseProxy = false,
        AllowAutoRedirect = false
    }) { Timeout = TimeSpan.FromSeconds(1) };

    private readonly CancellationTokenSource lifetime = new CancellationTokenSource();
    private readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill };
    private readonly TableLayoutPanel loading = new TableLayoutPanel { Dock = DockStyle.Fill };
    private readonly Label detail = new Label();
    private readonly Button retry = new Button();
    private bool opening;

    public StatusDockWindow()
    {
        Text = "ai-state-dock/ai桌宠2.5D v0.9 · AI 状态台";
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Font = new Font("Microsoft YaHei UI", 10F);
        AutoScaleMode = AutoScaleMode.Dpi;
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(510, 470);
        var desktop = Screen.PrimaryScreen.WorkingArea;
        Size = new Size(Math.Min(1190, desktop.Width), Math.Min(820, desktop.Height));

        loading.BackColor = Color.FromArgb(238, 242, 249);
        loading.ColumnCount = 1;
        loading.RowCount = 5;
        loading.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        loading.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));
        for (int i = 1; i <= 3; i++) loading.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        loading.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));

        var heading = new Label
        {
            Text = "AI 状态台", AutoSize = true, Anchor = AnchorStyles.None,
            Font = new Font("Microsoft YaHei UI", 23F, FontStyle.Bold),
            ForeColor = Color.FromArgb(26, 39, 66)
        };
        detail.AutoSize = true;
        detail.Anchor = AnchorStyles.None;
        detail.TextAlign = ContentAlignment.MiddleCenter;
        detail.MaximumSize = new Size(430, 0);
        detail.Margin = new Padding(14);
        detail.ForeColor = Color.FromArgb(65, 83, 118);
        retry.Text = "重试";
        retry.Size = new Size(94, 35);
        retry.Anchor = AnchorStyles.None;
        retry.Visible = false;

        loading.Controls.Add(heading, 0, 1);
        loading.Controls.Add(detail, 0, 2);
        loading.Controls.Add(retry, 0, 3);
        Controls.Add(view);
        Controls.Add(loading);
        loading.BringToFront();
        detail.Text = "正在连接本机状态服务…";

        Shown += OpenDashboard;
        retry.Click += OpenDashboard;
        FormClosed += delegate { lifetime.Cancel(); };
    }

    private async void OpenDashboard(object sender, EventArgs e)
    {
        if (opening) return;
        opening = true;
        retry.Visible = false;
        loading.Visible = true;
        detail.Text = "正在连接本机状态服务…";
        try
        {
            if (!await WaitForServiceAsync())
            {
                ShowProblem("无法连接本机状态服务。请检查计划任务「AI State Dock」后重试。");
                return;
            }
            if (view.CoreWebView2 == null)
            {
                string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                              "ai-state-dock", "desktop-webview");
                var environment = await CoreWebView2Environment.CreateAsync(null, profile);
                if (lifetime.IsCancellationRequested) return;
                await view.EnsureCoreWebView2Async(environment);
                if (lifetime.IsCancellationRequested) return;
                view.CoreWebView2.Settings.IsStatusBarEnabled = false;
                view.CoreWebView2.Settings.AreHostObjectsAllowed = false;
                view.CoreWebView2.Settings.IsWebMessageEnabled = true;
                view.CoreWebView2.NavigationStarting += delegate(object _, CoreWebView2NavigationStartingEventArgs request)
                {
                    Uri target;
                    request.Cancel = !Uri.TryCreate(request.Uri, UriKind.Absolute, out target)
                                     || target.GetLeftPart(UriPartial.Authority) != Dashboard.GetLeftPart(UriPartial.Authority);
                };
                view.CoreWebView2.NewWindowRequested += delegate(object _, CoreWebView2NewWindowRequestedEventArgs request)
                {
                    request.Handled = true;
                };
                view.CoreWebView2.WebMessageReceived += delegate(object _, CoreWebView2WebMessageReceivedEventArgs request)
                {
                    if (request.Source != new Uri(Dashboard, "studio").AbsoluteUri) return;
                    string value;
                    try { value = request.TryGetWebMessageAsString(); }
                    catch (ArgumentException) { return; }
                    const string prefix = "codex://threads/";
                    Guid thread;
                    if (!value.StartsWith(prefix, StringComparison.Ordinal) ||
                        !Guid.TryParseExact(value.Substring(prefix.Length), "D", out thread)) return;
                    try
                    {
                        using (Process app = Process.Start(new ProcessStartInfo(prefix + thread.ToString("D"))
                        {
                            UseShellExecute = true
                        })) { }
                    }
                    catch (System.ComponentModel.Win32Exception)
                    {
                        view.CoreWebView2.PostWebMessageAsString("codex-link-unavailable");
                    }
                };
                view.CoreWebView2.NavigationCompleted += delegate(object _, CoreWebView2NavigationCompletedEventArgs result)
                {
                    if (lifetime.IsCancellationRequested) return;
                    if (result.IsSuccess) loading.Visible = false;
                    else ShowProblem("状态台页面加载失败，请重试。");
                };
                string studio = new Uri(Dashboard, "studio").AbsoluteUri;
                await WaitingWindow.Attach(view, source => source == studio,
                    () => !lifetime.IsCancellationRequested && !loading.Visible);
            }
            if (!lifetime.IsCancellationRequested) view.CoreWebView2.Navigate(Dashboard.AbsoluteUri);
        }
        catch (OperationCanceledException)
        {
            if (!lifetime.IsCancellationRequested) ShowProblem("连接本机状态服务超时，请重试。");
        }
        catch (WebView2RuntimeNotFoundException)
        {
            ShowProblem("找不到 Microsoft Edge WebView2 运行时。安装运行时后可以重试。");
        }
        catch (Exception)
        {
            ShowProblem("无法打开状态台窗口，请重试。");
        }
        finally
        {
            opening = false;
        }
    }

    private async Task<bool> WaitForServiceAsync()
    {
        if (await ServiceReadyAsync()) return true;

        detail.Text = "正在启动本机状态服务…";
        try
        {
            var start = new ProcessStartInfo
            {
                FileName = Path.Combine(Environment.SystemDirectory, "schtasks.exe"),
                Arguments = "/Run /TN \"AI State Dock\"",
                UseShellExecute = false,
                CreateNoWindow = true
            };
            using (Process task = Process.Start(start)) { }
        }
        catch (Win32Exception)
        {
            return false;
        }

        var wait = Stopwatch.StartNew();
        while (wait.Elapsed < TimeSpan.FromSeconds(8))
        {
            await Task.Delay(300, lifetime.Token);
            if (await ServiceReadyAsync()) return true;
        }
        return false;
    }

    private async Task<bool> ServiceReadyAsync()
    {
        try
        {
            using (var reply = await Service.GetAsync(new Uri(Dashboard, "board"), lifetime.Token))
            {
                if (!reply.IsSuccessStatusCode) return false;
                var board = new JavaScriptSerializer().Deserialize<BoardStatus>(await reply.Content.ReadAsStringAsync());
                return board != null && board.sources != null && board.limit > 0 && board.sources.Length <= board.limit;
            }
        }
        catch (HttpRequestException) { return false; }
        catch (OperationCanceledException)
        {
            if (lifetime.IsCancellationRequested) throw;
            return false;
        }
        catch (ArgumentException) { return false; }
        catch (InvalidOperationException) { return false; }
    }

    private void ShowProblem(string message)
    {
        if (lifetime.IsCancellationRequested) return;
        detail.Text = message;
        loading.Visible = true;
        retry.Visible = true;
    }

    private sealed class BoardStatus
    {
        public string[] sources { get; set; }
        public int limit { get; set; }
    }
}
