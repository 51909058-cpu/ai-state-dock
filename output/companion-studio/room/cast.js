const CAST = {
  gpt: ["GPT","#cbb9ff"],
  claude: ["Claude","#f6aa7c"],
  deepseek: ["DeepSeek","#9ab8ff"],
  gemini: ["Gemini","#cf9afa"],
  glm: ["GLM","#b0cafe"],
  qwen: ["千问","#a5bafa"],
  kimi: ["Kimi","#becbff"],
  grok: ["Grok","#ffc491"],
  doubao: ["豆包","#a8cafb"],
  minimax: ["MiniMax","#ffab9d"],
};
function residentAccent(subject){
  const id=typeof subject==='string'?subject:subject.id;
  return outfitKey(subject)==='dsh'?'#dfc9a8':CAST[id][1];
}
