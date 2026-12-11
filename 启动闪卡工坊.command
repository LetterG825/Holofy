#!/usr/bin/env bash
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR" || exit 1

# Ensure Finder-launched Terminal finds Homebrew, official Node.js, nvm, fnm, volta, asdf & mise
for p in \
  "/opt/homebrew/bin" \
  "/usr/local/bin" \
  "$HOME/.volta/bin" \
  "$HOME/.fnm/current/bin" \
  "$HOME/.local/share/mise/shims" \
  "$HOME/.asdf/shims"; do
  if [ -d "$p" ]; then
    case ":$PATH:" in
      *":$p:"*) ;;
      *) export PATH="$p:$PATH" ;;
    esac
  fi
done

if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NVM_BIN="$(ls -d "$HOME/.nvm/versions/node"/*/bin 2>/dev/null | sort -V | tail -n 1 || true)"
  if [ -n "$LATEST_NVM_BIN" ] && [ -d "$LATEST_NVM_BIN" ]; then
    export PATH="$LATEST_NVM_BIN:$PATH"
  fi
fi

printf '\033]0;闪卡工坊 Holofy\007'
echo "=================================================="
echo "  闪卡工坊 Holofy macOS 本地启动器"
echo "  默认地址: http://127.0.0.1:5173/"
echo "  (若 5173 端口被占用将自动顺延，请以下方实际地址为准)"
echo "  按 Ctrl+C 或直接关闭本终端窗口即可停止服务"
echo "=================================================="
echo ""

pause_exit() {
  local code="${1:-0}"
  echo ""
  read -r -p "按回车键退出..." _
  exit "$code"
}

find_real_python3() {
  for py in \
    "/opt/homebrew/bin/python3" \
    "/usr/local/bin/python3" \
    "/Library/Frameworks/Python.framework/Versions/Current/bin/python3"; do
    if [ -x "$py" ]; then
      echo "$py"
      return 0
    fi
  done
  # Avoid triggering macOS Xcode Command Line Tools popup when /usr/bin/python3 is only a stub
  if [ -x "/usr/bin/python3" ] && xcode-select -p >/dev/null 2>&1; then
    echo "/usr/bin/python3"
    return 0
  fi
  return 1
}

# Mode 1: Pre-built Release package (dist/ ready, zero npm install required)
if [ -f "dist/index.html" ] && [ ! -f "src/main.js" ]; then
  if command -v node >/dev/null 2>&1 && [ -f "scripts/serve-dist.mjs" ]; then
    node "scripts/serve-dist.mjs" "$SCRIPT_DIR/dist"
    STATUS=$?
    if [ "$STATUS" -ne 0 ]; then
      echo ""
      echo "[错误] 本地服务异常退出，请查看上方报错信息。"
      pause_exit "$STATUS"
    fi
    exit 0
  fi

  PY3="$(find_real_python3 || true)"
  if [ -n "$PY3" ]; then
    "$PY3" - "$SCRIPT_DIR/dist" <<'PYEOF'
import functools, http.server, os, socketserver, subprocess, sys, threading, time

root_dir = os.path.abspath(sys.argv[1])
host = "127.0.0.1"

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
        ".webp": "image/webp",
        ".woff2": "font/woff2",
    }
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()
    def log_message(self, format, *args):
        pass

class ReuseServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True

handler = functools.partial(QuietHandler, directory=root_dir)
httpd = None
bound_port = 5173
for p in range(5173, 5224):
    try:
        httpd = ReuseServer((host, p), handler)
        bound_port = p
        break
    except OSError:
        continue

if httpd is None:
    print("[错误] 无法在端口 5173-5223 启动本地服务。")
    sys.exit(1)

url = f"http://{host}:{bound_port}/"
print(f"  服务已就绪: {url} (Python 3 内置服务模式，免装 Node.js)")
print("  正在自动打开默认浏览器（按 Ctrl+C 或关闭窗口即可停止服务）...")
print("")
sys.stdout.flush()

if os.environ.get("HOLOFY_NO_OPEN") != "1":
    def _open():
        time.sleep(0.25)
        try:
            subprocess.Popen(["open", url])
        except Exception:
            pass
    threading.Thread(target=_open, daemon=True).start()

try:
    httpd.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    httpd.server_close()
PYEOF
    STATUS=$?
    if [ "$STATUS" -ne 0 ]; then
      echo ""
      echo "[错误] 本地服务异常退出，请查看上方报错信息。"
      pause_exit "$STATUS"
    fi
    exit 0
  fi

  echo "[错误] 未检测到 Node.js 或 Python 3 运行环境。"
  echo "请先前往 https://nodejs.org/ 安装 Node.js（或执行 brew install node），"
  echo "安装完成后重新双击本文件即可启动。"
  pause_exit 1
fi

# Mode 2: Source code repository (dev server via npm)
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[错误] 未检测到 Node.js 环境。"
  echo "请先前往 https://nodejs.org/ 安装 Node.js (18 及以上版本)，"
  echo "或执行 brew install node，安装完成后重新双击启动。"
  pause_exit 1
fi

if [ ! -x "node_modules/.bin/vite" ]; then
  echo "[首次启动] 未检测到本地依赖，正在自动执行 npm install，请稍候..."
  echo ""
  npm install
  if [ $? -ne 0 ]; then
    echo ""
    echo "[错误] 依赖安装失败，请检查网络连接后重试。"
    pause_exit 1
  fi
  echo ""
  echo "[完成] 依赖安装成功，正在启动本地服务..."
  echo ""
fi

npm run dev -- --open
STATUS=$?
if [ "$STATUS" -ne 0 ]; then
  echo ""
  echo "[错误] 服务启动失败，请查看上方报错信息。"
  pause_exit "$STATUS"
fi
exit 0
