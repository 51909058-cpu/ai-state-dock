using System;
using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using System.Diagnostics;
using System.Threading.Tasks;

// Native-only identities. Discovery aliases, CLI entries and window titles
// never grant permission to activate a window.
internal sealed class CodexWindows
{
    const string Family = "OpenAI.Codex_2p2nqsd0c76g0";
    const uint QueryLimited = 0x1000, TokenQuery = 8;
    const uint Root = 2, Owner = 4, Cloaked = 14;
    const int Restore = 9;
    readonly uint session;
    readonly SecurityIdentifier user;

    private CodexWindows()
    {
        if (!ProcessIdToSessionId(GetCurrentProcessId(), out session)) return;
        using (var me = WindowsIdentity.GetCurrent()) user = me.User;
    }

    internal struct Target : IEquatable<Target>
    {
        internal readonly IntPtr Hwnd;
        internal readonly uint Pid, Tid;
        internal readonly long Birth;

        internal Target(IntPtr hwnd, uint pid, uint tid, long birth)
        {
            Hwnd = hwnd; Pid = pid; Tid = tid; Birth = birth;
        }
        public bool Equals(Target other)
        {
            return Hwnd == other.Hwnd && Pid == other.Pid && Tid == other.Tid && Birth == other.Birth;
        }
        public override bool Equals(object obj) { return obj is Target && Equals((Target)obj); }
        public override int GetHashCode()
        {
            return Hwnd.GetHashCode() ^ Pid.GetHashCode() ^ Tid.GetHashCode() ^ Birth.GetHashCode();
        }
    }

    // The root comes solely from Windows' package registration for this process.
    internal static bool AllowedImage(string family, string packageRoot, string image)
    {
        if (family != Family || String.IsNullOrEmpty(packageRoot) || packageRoot.Length < 4 ||
            packageRoot[1] != ':' || packageRoot[2] != '\\') return false;
        char drive = Char.ToUpperInvariant(packageRoot[0]);
        if (drive < 'A' || drive > 'Z') return false;
        string root = packageRoot.TrimEnd('\\');
        if (root.Length < 4 || root.Contains("/") || root.Contains(@"\\") ||
            root.Contains(@"\..\") || root.EndsWith(@"\..", StringComparison.Ordinal) ||
            root.Contains(@"\.\") || root.EndsWith(@"\.", StringComparison.Ordinal)) return false;
        return String.Equals(image, root + @"\app\Codex.exe", StringComparison.OrdinalIgnoreCase) ||
               String.Equals(image, root + @"\app\ChatGPT.exe", StringComparison.OrdinalIgnoreCase);
    }

    bool MatchesProcess(IntPtr process)
    {
        uint length = 256;
        var family = new StringBuilder((int)length);
        if (GetPackageFamilyName(process, ref length, family) != 0 || family.ToString() != Family) return false;
        IntPtr token;
        if (!OpenProcessToken(process, TokenQuery, out token)) return false;
        try {
            using (var identity = new WindowsIdentity(token))
                if (!user.Equals(identity.User)) return false;
        } finally { CloseHandle(token); }

        length = 256;
        var full = new StringBuilder((int)length);
        if (GetPackageFullName(process, ref length, full) != 0) return false;
        length = 32768;
        var root = new StringBuilder((int)length);
        if (GetPackagePathByFullName(full.ToString(), ref length, root) != 0) return false;
        length = 32768;
        var image = new StringBuilder((int)length);
        return QueryFullProcessImageNameW(process, 0, image, ref length) &&
               AllowedImage(family.ToString(), root.ToString(), image.ToString());
    }

    static bool Usable(IntPtr hwnd)
    {
        const uint Child = 0x40000000, ToolWindow = 0x80, NoActivate = 0x08000000;
        var info = new WindowInfo { Size = (uint)Marshal.SizeOf(typeof(WindowInfo)) };
        uint cloaked;
        return hwnd != IntPtr.Zero && IsWindowVisible(hwnd) && IsWindowEnabled(hwnd) &&
               GetAncestor(hwnd, Root) == hwnd && GetWindow(hwnd, Owner) == IntPtr.Zero &&
               GetWindowInfo(hwnd, ref info) && (info.Style & Child) == 0 &&
               (info.ExStyle & (ToolWindow | NoActivate)) == 0 &&
               DwmGetWindowAttribute(hwnd, Cloaked, out cloaked, 4) == 0 && cloaked == 0;
    }

    bool Inspect(IntPtr hwnd, out Target target)
    {
        target = new Target();
        if (user == null || !Usable(hwnd)) return false;
        uint pid, sid;
        uint tid = GetWindowThreadProcessId(hwnd, out pid);
        if (tid == 0 || pid == 0 || !ProcessIdToSessionId(pid, out sid) || sid != session) return false;
        IntPtr process = OpenProcess(QueryLimited, false, pid);
        if (process == IntPtr.Zero) return false;
        try {
            long birth, exit, kernel, cpu;
            uint current, exitCode;
            const uint StillActive = 259;
            if (!MatchesProcess(process) || !GetProcessTimes(process, out birth, out exit, out kernel, out cpu) ||
                birth <= 0 || !GetExitCodeProcess(process, out exitCode) || exitCode != StillActive || !Usable(hwnd) ||
                GetWindowThreadProcessId(hwnd, out current) != tid || current != pid) return false;
            target = new Target(hwnd, pid, tid, birth);
            return true;
        } finally { CloseHandle(process); }
    }

    bool Valid(Target expected)
    {
        Target current;
        return Inspect(expected.Hwnd, out current) && current.Equals(expected);
    }

    internal static List<Target> Find()
    {
        var found = new List<Target>();
        try {
            var context = new CodexWindows();
            if (!EnumWindows(delegate(IntPtr hwnd, IntPtr ignored) {
                try {
                    Target target;
                    if (context.Inspect(hwnd, out target)) found.Add(target);
                    return true;
                } catch (Exception) { return false; }
            }, IntPtr.Zero)) found.Clear();
        } catch (Exception) { found.Clear(); }
        return found;
    }

    internal static bool ForegroundOwner(IntPtr owner)
    {
        uint pid;
        return owner != IntPtr.Zero && GetWindowThreadProcessId(owner, out pid) != 0 &&
               pid == GetCurrentProcessId() && GetForegroundWindow() == owner;
    }

    internal static async Task<bool> ActivateAsync(Target target, IntPtr owner)
    {
        try {
            if (!ForegroundOwner(owner)) return false;
            var context = new CodexWindows();
            if (!context.Valid(target) || !ForegroundOwner(owner)) return false;
            IntPtr hwnd = target.Hwnd;
            // SW_RESTORE requests activation itself. During the handoff the
            // foreground HWND may briefly be null, and the window still iconic.
            // Issue one request, then observe the actual outcome without retrying.
            if (IsIconic(hwnd)) ShowWindowAsync(hwnd, Restore);
            else SetForegroundWindow(hwnd);

            var elapsed = Stopwatch.StartNew();
            do {
                IntPtr front = GetForegroundWindow();
                if (front == hwnd && !IsIconic(hwnd) && context.Valid(target))
                    return GetForegroundWindow() == hwnd && !IsIconic(hwnd);
                if (front != IntPtr.Zero && front != owner && front != hwnd) return false;
                await Task.Delay(25);
            } while (elapsed.ElapsedMilliseconds < 1200);
            return false;
        } catch (Exception) { return false; }
    }

    // Only the native multi-window picker calls this. Bound both the read
    // and the label, removing control characters and menu mnemonics.
    internal static string Caption(Target target)
    {
        try {
            var context = new CodexWindows();
            if (!context.Valid(target)) return "";
            var title = new StringBuilder(128);
            if (GetWindowTextW(target.Hwnd, title, title.Capacity) <= 0 || !context.Valid(target)) return "";
            var clean = new StringBuilder(64);
            foreach (char c in title.ToString()) {
                if (clean.Length >= 64) break;
                if (Char.IsSurrogate(c) || Char.GetUnicodeCategory(c) == UnicodeCategory.Format) continue;
                if (Char.IsControl(c) || Char.IsWhiteSpace(c)) {
                    if (clean.Length > 0 && clean[clean.Length - 1] != ' ') clean.Append(' ');
                } else clean.Append(c == '&' ? '＆' : c);
            }
            return clean.ToString().TrimEnd();
        } catch (Exception) { return ""; }
    }

    [StructLayout(LayoutKind.Sequential)]
    struct Rect { internal int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)]
    struct WindowInfo
    {
        internal uint Size;
        internal Rect Window, Client;
        internal uint Style, ExStyle, Status, BorderX, BorderY;
        internal ushort Atom, Version;
    }
    delegate bool Visitor(IntPtr hwnd, IntPtr parameter);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visitor visitor, IntPtr parameter);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool GetWindowInfo(IntPtr hwnd, ref WindowInfo info);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint cmd);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr hwnd, int cmd);
    [DllImport("user32.dll", ExactSpelling=true, CharSet=CharSet.Unicode)] static extern int GetWindowTextW(IntPtr hwnd, StringBuilder text, int length);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, uint attribute, out uint value, uint size);
    [DllImport("kernel32.dll")] static extern uint GetCurrentProcessId();
    [DllImport("kernel32.dll")] static extern bool ProcessIdToSessionId(uint pid, out uint session);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr process, out uint code);
    [DllImport("kernel32.dll")] static extern bool GetProcessTimes(IntPtr process, out long created, out long exit, out long kernel, out long user);
    [DllImport("advapi32.dll")] static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Unicode)] static extern int GetPackageFamilyName(IntPtr process, ref uint size, StringBuilder name);
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Unicode)] static extern int GetPackageFullName(IntPtr process, ref uint size, StringBuilder name);
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Unicode)] static extern int GetPackagePathByFullName(string package, ref uint size, StringBuilder path);
    [DllImport("kernel32.dll", ExactSpelling=true, CharSet=CharSet.Unicode)] static extern bool QueryFullProcessImageNameW(IntPtr process, uint flags, StringBuilder image, ref uint size);
}
