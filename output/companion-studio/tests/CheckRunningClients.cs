using System;
using System.Diagnostics;
static class CheckRunningClients {
  static void Expect(string actual,string expected){
    if(actual!=expected)throw new Exception("unexpected detection "+actual+" expected "+expected);
  }
  public static void Main(){
    Expect(RunningClients.Product("DeepSeek Harness"),"dsh");
    Expect(RunningClients.Product("ChatGPT"),"chatgpt");
    Expect(RunningClients.Product("CoDeX"),"codex");
    Expect(RunningClients.Product("msedge"),null);
    Expect(RunningClients.Product("Code"),null);
    Expect(RunningClients.Product("codex-code-mode-host"),null);
    Expect(RunningClients.Entry("node.exe",@"""C:\Program Files\node.exe"" ""C:\App Data\node_modules\@google\gemini-cli\dist\index.js"" -p hello"),"gemini");
    Expect(RunningClients.Entry("node.exe",@"node --no-warnings C:\x\@anthropic-ai\claude-code\cli.js"),"claude");
    Expect(RunningClients.Entry("python.exe","python -B -m hermes_cli.main"),"hermes");
    Expect(RunningClients.Entry("python.exe","python -m unrelated --message aider"),null);
    Expect(RunningClients.Entry("node.exe","node ./unrelated.js @openai/codex/bin/codex.js"),null);
    Expect(RunningClients.Entry("node.exe","node -e ./@google/gemini-cli/dist/index.js"),null);
    Expect(RunningClients.Entry("python.exe","python other.py -m aider"),null);
    Expect(RunningClients.Entry("node.exe",null),null);
    var rules = new System.Collections.Generic.Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
    RunningClients.AddAliases(rules,new[]{"my-ai=My AI.exe","other=My AI.exe","bad=node.exe","other=*.exe","key=C:/app.exe","bad key=Foo.exe"});
    if(rules.Count!=1||rules["My AI"]!="my-ai")throw new Exception("invalid local rules");
    var timer=Stopwatch.StartNew();
    var ids=RunningClients.Snapshot();
    Console.WriteLine("15 registry, alias and CLI checks passed, current Windows session: "+String.Join(", ",ids)+" ("+timer.ElapsedMilliseconds+" ms)");
  }
}