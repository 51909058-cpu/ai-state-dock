// Windows-only, read-only client presence. Return product IDs, not process
// details. Multiple windows, helpers and workers count as one source.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

internal static class RunningClients
{
    // Exact executable stems. Never classify an editor, shell or browser
    // by its title, and never treat an installation as a running session.
    static readonly string[] products = {
        "codex|Codex Desktop|codex-cli|codex-x86_64-pc-windows-msvc|codex-aarch64-pc-windows-msvc",
        "chatgpt|ChatGPT Desktop", "claude|Claude Code|claude-code", "dsh|DeepSeek Harness|DeepSeekHarness|deepseek-harness",
        "deepseek|DeepSeek Desktop|深度求索", "coopanion", "gemini|Gemini CLI|gemini-cli", "antigravity|Antigravity IDE",
        "qwen|Qwen Code|qwen-code|通义千问|千问|通义", "grok", "glm|智谱清言|ZhipuQingyan|Z.ai", "zcode|Z Code",
        "kimi|Kimi Chat|Kimi Desktop|Kimi Code|kimi-cli|Kimi 智能助手", "doubao|豆包|Doubao Desktop",
        "minimax|MiniMax Agent|MiniMaxCode|MiniMax Code|海螺AI", "yuanbao|腾讯元宝|Tencent Yuanbao|TencentYuanbao",
        "opencode|OpenCode Desktop|opencode-cli", "hermes|Hermes Agent|hermes-agent", "openclaw|openclaw-gateway",
        "cursor", "windsurf", "trae|TRAE CN|TraeCN|TRAE SOLO|TRAE SOLO CN", "codebuddy|CodeBuddy CN|CodeBuddy IDE",
        "lingma|通义灵码", "kiro|kiro-cli|kiro-cli-chat", "copilot|Microsoft.Copilot|GitHub Copilot|github-copilot",
        "perplexity", "poe", "mistral|Le Chat|Mistral Vibe", "cherry-studio|Cherry Studio|CherryStudio",
        "chatbox|Chatbox AI", "lm-studio|LM Studio|LMStudio", "ollama|ollama app",
        "gpt4all|gpt4all-chat", "jan", "anythingllm|AnythingLLMDesktop", "open-webui",
        "llama-server", "koboldcpp", "comfyui", "aider", "goose|Goose Desktop", "cline",
        "iflow|iFlow CLI", "crush", "tabbyml", "metaso|秘塔AI搜索"
    };
    static readonly Dictionary<string,string> names = MakeNames();
    static Dictionary<string,string> MakeNames()
    {
        var map = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        foreach (string row in products) {
            string[] fields = row.Split('|');
            foreach (string name in fields) map[name] = fields[0];
        }
        // Optional local aliases: source-id=Client.exe. Only an exact
        // executable name is accepted, never a path, wildcard or command.
        try {
            string path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "本机AI扩展.txt");
            if (File.Exists(path) && new FileInfo(path).Length <= 16384)
                AddAliases(map, File.ReadLines(path));
        } catch (IOException) { } catch (UnauthorizedAccessException) { }
        return map;
    }
    internal static void AddAliases(Dictionary<string,string> map, IEnumerable<string> lines)
    {
        int accepted = 0;
        foreach (string line in lines) {
            string[] pair = line.Split('=');
            if (pair.Length != 2) continue;
            string id = pair[0].Trim().ToLowerInvariant(), file = pair[1].Trim();
            if (!Regex.IsMatch(id, @"^[a-z][a-z0-9-]{0,47}$") ||
                !Regex.IsMatch(file, @"^[\p{L}\p{N} ._()+-]{1,80}\.exe$", RegexOptions.IgnoreCase)) continue;
            string name = Path.GetFileNameWithoutExtension(file);
            if (IsRuntime(name) || map.ContainsKey(name)) continue;
            map[name] = id;
            if (++accepted >= 64) break;
        }
    }
    internal static string Product(string stem)
    {
        string id;
        return stem != null && names.TryGetValue(stem, out id) ? id : null;
    }
    // Only inspect the launch entry of generic CLI hosts, never search
    // argument text for a product word. A prompt mentioning AI is not a CLI.
    static readonly Dictionary<string,string> scripts = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase) {
        { "@openai/codex/bin/codex.js", "codex" }, { "@anthropic-ai/claude-code/cli.js", "claude" },
        { "@google/gemini-cli/dist/index.js", "gemini" }, { "@google/gemini-cli/bundle/gemini.js", "gemini" },
        { "@qwen-code/qwen-code/cli.js", "qwen" }, { "@qwen-code/qwen-code/dist/index.js", "qwen" },
        { "@github/copilot/index.js", "copilot" }, { "@github/copilot-loader/index.js", "copilot" },
        { "opencode-ai/bin/opencode", "opencode" }, { "openclaw/openclaw.mjs", "openclaw" },
        { "openclaw/dist/index.js", "openclaw" }, { "@iflow-ai/iflow-cli/bundle/iflow.js", "iflow" },
        { "@tencent-ai/codebuddy-code/cli.js", "codebuddy" }, { "@anthropic-ai/claude-code/bin/claude.js", "claude" }
    };
    static readonly Dictionary<string,string> modules = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase) {
        { "aider", "aider" }, { "aider.main", "aider" }, { "hermes_cli", "hermes" }, { "hermes_cli.main", "hermes" },
        { "kimi_cli", "kimi" }, { "open_webui", "open-webui" }, { "vibe", "mistral" }
    };
    static readonly Regex token = new Regex(@"(?:^|\s+)(?:""([^""]*)""|(\S+))");
    internal static string Entry(string host, string command)
    {
        if (String.IsNullOrEmpty(command) || !IsRuntime(Path.GetFileNameWithoutExtension(host))) return null;
        Match first = token.Match(command);
        if (!first.Success) return null;
        bool python = host.StartsWith("python", StringComparison.OrdinalIgnoreCase);
        for (int n = 0; n < 6; n++) {
            first = first.NextMatch();
            if (!first.Success) break;
            string arg = first.Groups[1].Success ? first.Groups[1].Value : first.Groups[2].Value;
            if (python && (arg == "-u" || arg == "-B") ||
                !python && (arg == "--no-warnings" || arg == "--enable-source-maps" || arg == "--experimental-vm-modules")) continue;
            if (python && arg == "-m") {
                Match module = first.NextMatch();
                string id;
                return module.Success && modules.TryGetValue(module.Value.Trim().Trim('"'), out id) ? id : null;
            }
            if (arg.StartsWith("-")) return null;
            string path = "/" + arg.Replace('\\','/');
            if (python) {
                if (path.EndsWith("/ComfyUI/main.py", StringComparison.OrdinalIgnoreCase)) return "comfyui";
                if (path.EndsWith("/hermes-agent/cli.py", StringComparison.OrdinalIgnoreCase)) return "hermes";
                if (path.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) {
                    string id = Product(Path.GetFileNameWithoutExtension(arg));
                    return id == "hermes" || id == "aider" || id == "kimi" || id == "open-webui" ? id : null;
                }
            } else foreach (var item in scripts)
                if (path.EndsWith("/" + item.Key, StringComparison.OrdinalIgnoreCase)) return item.Value;
            return null;
        }
        return null;
    }
    internal static string[] Snapshot()
    {
        var found = new SortedSet<string>(StringComparer.Ordinal);
        int session;
        using (var me = Process.GetCurrentProcess()) session = me.SessionId;
        bool wrappers = false;
        foreach (var p in Process.GetProcesses()) using (p) {
            try {
                string name = p.ProcessName, id = Product(name);
                bool host = IsRuntime(name);
                if ((id == null && !host) || p.SessionId != session) continue;
                if (host) wrappers = true;
                if (id != null) found.Add(id);
            } catch (InvalidOperationException) { } catch (System.ComponentModel.Win32Exception) { }
        }
        if (wrappers) try {
            string query = "SELECT Name,CommandLine FROM Win32_Process WHERE SessionId=" + session +
                " AND (Name='node.exe' OR Name='bun.exe' OR Name='python.exe' OR Name='pythonw.exe')";
            using (var search = new ManagementObjectSearcher(query)) {
                search.Options.Timeout = TimeSpan.FromSeconds(2);
                using (var results = search.Get()) foreach (ManagementObject item in results) using (item) {
                    string id = Entry((string)item["Name"], item["CommandLine"] as string);
                    if (id != null) found.Add(id);
                }
            }
        } catch (ManagementException) { } catch (UnauthorizedAccessException) { }
          catch (COMException) { } catch (TimeoutException) { } catch (ArgumentException) { }
        var result = new string[found.Count];found.CopyTo(result);return result;
    }
    static bool IsRuntime(string name)
    {
        switch (name.ToLowerInvariant()) {
            case "node": case "bun": case "python": case "pythonw": return true;
            default: return false;
        }
    }
}
