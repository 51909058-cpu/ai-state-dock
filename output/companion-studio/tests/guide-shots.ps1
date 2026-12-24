# Convert actual action stills into portable card photos.
$ErrorActionPreference='Stop'
$room=Join-Path $PSScriptRoot '../room'
$assets=Join-Path $room assets/guide
New-Item -ItemType Directory -Path $assets -Force | Out-Null
$book=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $room 'guide.json') | ConvertFrom-Json
foreach($r in $book.residents){
  $id=$r.id
  $shot=Join-Path $PSScriptRoot "../evidence/acts/$id-$($r.shot).jpg"
  & $env:FFMPEG -loglevel error -y -i $shot -frames:v 1 -c:v libwebp -quality 87 (Join-Path $assets "$id.webp")
  if($LASTEXITCODE -ne 0){ throw "Cannot prepare $shot" }
}

foreach($item in @(@('duo','mail'),@('quad','voyage'))){
  $name=$item[0]
  $shot=Join-Path $PSScriptRoot "../evidence/acts/$name-$($item[1]).jpg"
  & $env:FFMPEG -loglevel error -y -i $shot -frames:v 1 -c:v libwebp -quality 87 (Join-Path $assets "$name.webp")
  if($LASTEXITCODE -ne 0){ throw "Cannot prepare $shot" }
}
