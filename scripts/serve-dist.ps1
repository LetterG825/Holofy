param(
  [string]$Root = (Join-Path (Split-Path -Parent $PSScriptRoot) 'dist'),
  [int]$StartPort = 5173
)

$ErrorActionPreference = 'Stop'
$rootPath = [System.IO.Path]::GetFullPath($Root)
if (-not (Test-Path (Join-Path $rootPath 'index.html'))) {
  Write-Host "[错误] 未找到构建产物：$rootPath\index.html"
  exit 1
}

$mimeMap = @{
  '.html'  = 'text/html; charset=utf-8'
  '.js'    = 'application/javascript; charset=utf-8'
  '.mjs'   = 'application/javascript; charset=utf-8'
  '.css'   = 'text/css; charset=utf-8'
  '.json'  = 'application/json; charset=utf-8'
  '.png'   = 'image/png'
  '.jpg'   = 'image/jpeg'
  '.jpeg'  = 'image/jpeg'
  '.webp'  = 'image/webp'
  '.gif'   = 'image/gif'
  '.svg'   = 'image/svg+xml'
  '.ico'   = 'image/x-icon'
  '.woff'  = 'font/woff'
  '.woff2' = 'font/woff2'
}

$listener = $null
$boundPort = $StartPort
for ($p = $StartPort; $p -le ($StartPort + 50); $p++) {
  $tryListener = New-Object System.Net.HttpListener
  $tryListener.Prefixes.Add("http://127.0.0.1:$p/")
  try {
    $tryListener.Start()
    $listener = $tryListener
    $boundPort = $p
    break
  } catch {
    $tryListener.Close()
  }
}

if (-not $listener) {
  Write-Host "[错误] 无法在端口 $StartPort-$($StartPort + 50) 启动本地服务。"
  exit 1
}

$url = "http://127.0.0.1:$boundPort/"
Write-Host "  服务已就绪: $url (Windows 内置服务模式，免装 Node.js)"
Write-Host "  正在自动打开默认浏览器（关闭本窗口即可停止服务）..."
Write-Host ""

if ($env:HOLOFY_NO_OPEN -ne '1') {
  Start-Process $url
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    try {
      $rel = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)
      if ([string]::IsNullOrEmpty($rel) -or $rel -eq '/') {
        $rel = '/index.html'
      }
      $relTrim = $rel.TrimStart('/').Replace('/', '\')
      $fullPath = [System.IO.Path]::GetFullPath((Join-Path $rootPath $relTrim))

      $rootPrefix = if ($rootPath.EndsWith('\')) { $rootPath } else { $rootPath + '\' }
      if (-not ($fullPath.Equals($rootPath, [System.StringComparison]::OrdinalIgnoreCase) -or $fullPath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase))) {
        $res.StatusCode = 403
        $res.OutputStream.Close()
        continue
      }

      if (Test-Path $fullPath -PathType Container) {
        $fullPath = Join-Path $fullPath 'index.html'
      }

      if (-not (Test-Path $fullPath -PathType Leaf)) {
        $res.StatusCode = 404
        $res.OutputStream.Close()
        continue
      }

      $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
      $res.ContentType = if ($mimeMap.ContainsKey($ext)) { $mimeMap[$ext] } else { 'application/octet-stream' }
      $res.AddHeader('Cache-Control', 'no-cache')
      $bytes = [System.IO.File]::ReadAllBytes($fullPath)
      $res.ContentLength64 = $bytes.Length
      if ($req.HttpMethod -ne 'HEAD') {
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      }
      $res.OutputStream.Close()
    } catch {
      try { $res.StatusCode = 500; $res.OutputStream.Close() } catch {}
    }
  }
} finally {
  if ($listener) {
    try { $listener.Stop() } catch {}
    try { $listener.Close() } catch {}
  }
}
